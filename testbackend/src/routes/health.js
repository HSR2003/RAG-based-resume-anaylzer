import { Router } from "express";
import { pineconeIndex } from "../config.js";

const router = Router();

router.get("/health", async (_req, res) => {
  try {
    await pineconeIndex.describeIndexStats?.();
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: "Pinecone unavailable",
      details: error.message,
    });
  }
});

export default router;

