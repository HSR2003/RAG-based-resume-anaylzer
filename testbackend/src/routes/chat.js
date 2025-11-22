import { Router } from "express";
import {
  llmModel,
  getGlobalJobDescription,
  setGlobalJobDescription,
} from "../config.js";
import {
  isRAGQuery,
  extractJDFromQuery,
  getAllCandidates,
  buildChatRAGPrompt,
  buildRecruiterPersonaPrompt,
} from "../utils/rag.js";

const router = Router();

router.post("/chat", async (req, res) => {
  try {
    const { message, jobDescription } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Missing or invalid message field" });
    }

    const incomingJD =
      typeof jobDescription === "string" && jobDescription.trim().length > 0
        ? jobDescription.trim()
        : null;

    if (incomingJD) {
      setGlobalJobDescription(incomingJD);
    }

    const globalJD = getGlobalJobDescription();
    let candidates = [];

    if (incomingJD || globalJD) {
      candidates = await getAllCandidates(incomingJD || globalJD, 20);
    }

    let response;
    let usedRAG = false;

    if (isRAGQuery(message)) {
      const extractedJD = extractJDFromQuery(message);
      const effectiveJD = incomingJD || extractedJD || globalJD || null;
      candidates = await getAllCandidates(effectiveJD, 20);

      if (candidates.length === 0) {
        return res.json({
          response:
            "No candidates found in the database. Please upload resumes first using the /analyze-resume endpoint.",
          jdProvided: Boolean(effectiveJD),
          candidatesCount: 0,
          usedRAG: true,
        });
      }

      const ragPrompt = buildChatRAGPrompt(message, candidates, effectiveJD);
      const result = await llmModel.generateContent(ragPrompt);
      response = result.response.text().trim();
      usedRAG = true;
    } else {
      const personaPrompt = buildRecruiterPersonaPrompt({
        message,
        jobDescription: incomingJD || globalJD,
        candidates,
      });
      const result = await llmModel.generateContent(personaPrompt);
      response = result.response.text().trim();
    }

    res.json({
      response,
      jdProvided: Boolean(incomingJD || globalJD),
      candidatesCount: candidates.length,
      usedRAG,
    });
  } catch (error) {
    console.error("Chat error:", error);
    res.status(500).json({
      error: "Failed to process chat message",
      details: error.message || String(error),
    });
  }
});

export default router;

