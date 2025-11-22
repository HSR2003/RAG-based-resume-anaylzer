import express from "express";
import cors from "cors";
import analyzeRouter from "./routes/analyze.js";
import chatRouter from "./routes/chat.js";
import healthRouter from "./routes/health.js";

export function createServer() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "5mb" }));

  app.get("/", (_req, res) => {
    res.json({ status: "ok", message: "RAG resume backend running." });
  });

  app.use(analyzeRouter);
  app.use(chatRouter);
  app.use(healthRouter);

  return app;
}

