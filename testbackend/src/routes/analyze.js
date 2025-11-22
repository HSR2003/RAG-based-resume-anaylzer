import { Router } from "express";
import pdfParse from "pdf-parse";
import fs from "fs/promises";
import pLimit from "p-limit";
import { upload } from "../middleware/upload.js";
import {
  config,
  llmModel,
  pineconeIndex,
  getGlobalJobDescription,
  setGlobalJobDescription,
} from "../config.js";
import {
  sha1,
  safeParseJSON,
  chunkResumeBySection,
  embedText,
  upsertBatched,
  buildRAGPrompt,
  validateEvalJSON,
} from "../utils/rag.js";

const router = Router();

router.post("/analyze-resume", upload.single("resume"), async (req, res) => {
  try {
    let fileBuffer = req.file?.buffer;

    if (!fileBuffer && config.USE_SAMPLE_RESUME) {
      try {
        fileBuffer = await fs.readFile(config.SAMPLE_RESUME_PATH);
      } catch (err) {
        console.warn("Sample resume not found:", config.SAMPLE_RESUME_PATH);
      }
    }

    const jobDescription = req.body.jobDescription;
    if (!fileBuffer) {
      return res
        .status(400)
        .json({ error: "Missing resume PDF (upload or enable USE_SAMPLE_RESUME)" });
    }
    if (!jobDescription || typeof jobDescription !== "string") {
      return res.status(400).json({ error: "Missing jobDescription field" });
    }

    setGlobalJobDescription(jobDescription);

    const pdfData = await pdfParse(fileBuffer);
    const resumeText = (pdfData?.text || "").trim();
    if (!resumeText) {
      return res.status(400).json({ error: "Could not extract text from PDF" });
    }

    const resumeId = "resume-" + sha1(resumeText).slice(0, 12);
    const chunks = chunkResumeBySection(resumeText);

    const limit = pLimit(config.CONCURRENCY);

    const upsertItems = await Promise.all(
      chunks.map((chunk, idx) =>
        limit(async () => {
          const embedVec = await embedText(chunk.content);
          return {
            id: `${resumeId}--${chunk.id}--${idx}`,
            values: embedVec,
            metadata: { resumeId, section: chunk.id, text: chunk.content },
          };
        }),
      ),
    );

    await upsertBatched(upsertItems);

    const jdVec = await embedText(jobDescription);
    const queryResp = await pineconeIndex.query({
      vector: jdVec,
      topK: config.TOP_K,
      includeMetadata: true,
    });

    const matches = (queryResp.matches || []).slice(0, config.TOP_K);
    const retrievedTexts = [];
    const seen = new Set();
    for (const match of matches) {
      const mid = match.id || match.metadata?.id || JSON.stringify(match);
      if (seen.has(mid)) continue;
      seen.add(mid);
      const metaText = match.metadata?.text || "";
      if (metaText) retrievedTexts.push(metaText);
    }
    const retrievedBlocks = retrievedTexts.join("\n\n");

    const ragPrompt = buildRAGPrompt(jobDescription, retrievedBlocks);
    const llmResp = await llmModel.generateContent(ragPrompt);
    const raw = llmResp.response.text().trim();

    const parsed = safeParseJSON(raw);
    if (!parsed || !validateEvalJSON(parsed)) {
      console.error("Invalid LLM response:", raw.slice(0, 1000));
      return res.status(500).json({ error: "Invalid JSON from LLM", rawResponse: raw });
    }

    res.json({
      resumeId,
      matchScore: parsed.matchScore,
      summary: parsed.summary,
      strengths: parsed.strengths,
      gaps: parsed.gaps,
      retrievedCount: retrievedTexts.length,
      jobDescriptionUsed: getGlobalJobDescription(),
    });
  } catch (error) {
    console.error("Analyze error:", error);
    res.status(500).json({
      error: "Failed to analyze resume",
      details: error.message || String(error),
    });
  }
});

export default router;

