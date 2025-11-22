import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Pinecone } from "@pinecone-database/pinecone";

dotenv.config();

export const config = {
  PORT: process.env.PORT || 8090,
  TOP_K: parseInt(process.env.TOP_K || "5", 10),
  BATCH_SIZE: parseInt(process.env.PINECONE_BATCH_SIZE || "50", 10),
  CONCURRENCY: parseInt(process.env.EMBED_CONCURRENCY || "4", 10),
  SAMPLE_RESUME_PATH: process.env.SAMPLE_RESUME_PATH || "/mnt/data/Harisankar_R_resume.pdf",
  USE_SAMPLE_RESUME: process.env.USE_SAMPLE_RESUME === "true",
};

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const EMBED_MODEL_NAME = "models/text-embedding-004";
const LLM_MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export const embedModel = genAI.getGenerativeModel({ model: EMBED_MODEL_NAME });
export const llmModel = genAI.getGenerativeModel({ model: LLM_MODEL_NAME });

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const INDEX_NAME = process.env.PINECONE_INDEX || "resume-index";
export const pineconeIndex = pinecone.index(INDEX_NAME);

let globalJobDescription = process.env.DEFAULT_JOB_DESCRIPTION?.trim() || null;

export function getGlobalJobDescription() {
  return globalJobDescription;
}

export function setGlobalJobDescription(value) {
  if (typeof value !== "string") return;
  const trimmed = value.trim();
  if (!trimmed) return;
  globalJobDescription = trimmed;
}

