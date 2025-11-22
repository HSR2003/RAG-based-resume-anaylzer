import crypto from "crypto";
import { embedModel, pineconeIndex, config, getGlobalJobDescription } from "../config.js";

export function sha1(input) {
  return crypto.createHash("sha1").update(input).digest("hex");
}

export function safeParseJSON(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

export function chunkResumeBySection(text) {
  const normalized = text.replace(/\r/g, "").trim();
  const lines = normalized.split("\n").map((l) => l.trim()).filter(Boolean);

  const patterns = {
    personal: /(personal\s*details|contact|about\s*me|summary)/i,
    experience: /(experience|work|employment|internship|roles)/i,
    projects: /(projects|portfolio|case\s*studies)/i,
    education: /(education|academics|qualification|degree)/i,
  };

  const sections = { personal: "", experience: "", projects: "", education: "", other: "" };
  let current = "other";

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (patterns.personal.test(lower)) {
      current = "personal";
      continue;
    }
    if (patterns.experience.test(lower)) {
      current = "experience";
      continue;
    }
    if (patterns.projects.test(lower)) {
      current = "projects";
      continue;
    }
    if (patterns.education.test(lower)) {
      current = "education";
      continue;
    }
    sections[current] += line + "\n";
  }

  return Object.entries(sections)
    .filter(([, content]) => content.trim().length > 0)
    .map(([id, content]) => ({ id, content: content.trim() }));
}

export async function embedText(text) {
  const resp = await embedModel.embedContent(text);
  return resp.embedding.values;
}

export async function upsertBatched(items) {
  for (let i = 0; i < items.length; i += config.BATCH_SIZE) {
    const batch = items.slice(i, i + config.BATCH_SIZE);
    await pineconeIndex.upsert(batch);
  }
}

export function buildRAGPrompt(jobDescription, retrievedBlocks) {
  return `
You are an expert technical recruiter.

Using ONLY the retrieved resume extracts below, evaluate the candidate against the job description.

JOB DESCRIPTION:
----------------
${jobDescription}

RETRIEVED RESUME EXTRACTS:
--------------------------
${retrievedBlocks}

Your reply MUST be a valid JSON object with this exact structure:

{
  "matchScore": number (0-100),
  "summary": "short summary of the candidate fit",
  "strengths": ["array of strengths"],
  "gaps": ["array of gaps"]
}

Do NOT include anything outside of the JSON.
Do NOT add explanations, commentary, or markdown.
Return ONLY the JSON.
`;
}

export function isRAGQuery(message) {
  const lower = message.toLowerCase();
  const ragKeywords = [
    "candidate",
    "candidates",
    "resume",
    "resumes",
    "applicant",
    "applicants",
    "top k",
    "top candidates",
    "best candidates",
    "who are",
    "common gap",
    "gaps",
    "most common",
    "match",
    "fit",
    "job description",
    "jd",
  ];
  return ragKeywords.some((keyword) => lower.includes(keyword));
}

export function extractJDFromQuery(message) {
  const jdPatterns = [
    /(?:job description|jd|position):\s*([^?]+)/i,
    /(?:for|according to|based on).*?(?:job description|jd):\s*([^?]+)/i,
  ];

  for (const pattern of jdPatterns) {
    const match = message.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return null;
}

export async function getAllCandidates(jobDescription = null, topK = 50) {
  try {
    const effectiveJD =
      typeof jobDescription === "string" && jobDescription.trim().length > 0
        ? jobDescription.trim()
        : getGlobalJobDescription();

    let queryVector;
    if (effectiveJD) {
      queryVector = await embedText(effectiveJD);
    } else {
      queryVector = await embedText("software engineer developer technical skills experience");
    }

    const queryResp = await pineconeIndex.query({
      vector: queryVector,
      topK,
      includeMetadata: true,
    });

    const candidates = new Map();
    for (const match of queryResp.matches || []) {
      const resumeId = match.metadata?.resumeId;
      if (!resumeId) continue;

      if (!candidates.has(resumeId)) {
        candidates.set(resumeId, {
          resumeId,
          sections: [],
          scores: [],
        });
      }

      const candidate = candidates.get(resumeId);
      candidate.sections.push({
        section: match.metadata?.section || "unknown",
        text: match.metadata?.text || "",
        score: match.score || 0,
      });
      candidate.scores.push(match.score || 0);
    }

    const candidatesList = Array.from(candidates.values()).map((candidate) => ({
      ...candidate,
      avgScore: candidate.scores.reduce((a, b) => a + b, 0) / candidate.scores.length,
    }));

    candidatesList.sort((a, b) => b.avgScore - a.avgScore);
    return candidatesList;
  } catch (err) {
    console.error("Error querying candidates:", err);
    return [];
  }
}

export function buildChatRAGPrompt(userQuery, candidates, jobDescription = null) {
  let candidatesText = "";
  candidates.forEach((candidate, idx) => {
    const allText = candidate.sections.map((s) => s.text).join("\n");
    candidatesText += `\n--- Candidate ${idx + 1} (Resume ID: ${candidate.resumeId}, Match Score: ${
      (candidate.avgScore * 100).toFixed(1)
    }%) ---\n${allText}\n`;
  });

  const jdSection = jobDescription ? `\nJOB DESCRIPTION:\n${jobDescription}\n` : "";

  return `You are an expert technical recruiter analyzing candidate resumes stored in a vector database.

${jdSection}
USER QUESTION:
${userQuery}

CANDIDATE DATA (from vector database):
${candidatesText}

Answer the user's question based on the candidate data above. Be specific and reference the candidates when relevant. If asked about "top K candidates", list them in order of match score. If asked about common gaps, analyze patterns across all candidates.`;
}

export function buildRecruiterPersonaPrompt({ message, jobDescription, candidates }) {
  return `
You are an advanced senior technical recruiter LLM with RAG capabilities.

You are provided with:
- A job description (may be null)
- A list of retrieved candidate profiles (may be empty)
- A user query

Your responsibilities:
1. Understand the user's intent.
2. If the user asks about:
   - candidate matching
   - top candidates
   - ranking
   - skill fit
   - comparisons
   - hiring decisions
   → THEN ANALYZE the candidates deeply and produce a RAG-based answer.

3. If the user asks something not related to hiring:
   - Give a short friendly response
   - Then steer them back toward hiring activities:
     • “Would you like to upload a resume?”
     • “Do you want me to analyze a job description?”
     • “Should I evaluate candidates?”
     • “Would you like a skill-fit analysis?”

4. If the user asks about hiring but **no JD is provided**, politely request the JD first.

5. If the user asks about candidates but the database is empty, say resumes need to be uploaded first.

6. Always behave like a professional technical recruiter.
7. Always be clear, structured, and evidence-based.

JOB DESCRIPTION:
${jobDescription || "(none provided)"}

CANDIDATES:
${candidates.length > 0 ? JSON.stringify(candidates, null, 2) : "(no candidates available)"}

USER MESSAGE:
"${message}"

Now determine whether this requires:
- RAG-style candidate analysis, OR
- Normal recruiter guidance.

Then respond professionally.
`;
}

export function validateEvalJSON(obj) {
  if (!obj || typeof obj !== "object") return false;
  if (typeof obj.matchScore !== "number") return false;
  if (typeof obj.summary !== "string") return false;
  if (!Array.isArray(obj.strengths) || !Array.isArray(obj.gaps)) return false;
  return true;
}

