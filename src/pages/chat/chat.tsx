import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { toast } from "sonner";
import { ChatInput } from "@/components/custom/chatinput";
import { PreviewMessage, ThinkingMessage } from "../../components/custom/message";
import { useScrollToBottom } from "@/components/custom/use-scroll-to-bottom";
import { message } from "../../interfaces/interfaces";
import { Overview } from "@/components/custom/overview";
import { Header } from "@/components/custom/header";
import { FileUpload } from "@/components/custom/file-upload";

interface ResumeAnalysisResponse {
  jobDescription: string;
  matchScore: number;
  summary: string;
  strengths: string[];
  gaps: string[];
  error?: string;
  details?: string;
}

const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, "");
  if (envUrl) return envUrl;
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  return `${protocol}//${host}:8090`;
};

const API_BASE_URL = getApiBaseUrl();

const formatAnalysisResponse = (data: ResumeAnalysisResponse) => {
  const scoreLine = `**Match score:** ${Math.round(data.matchScore)} / 100`;
  const summarySection = data.summary ? `\n**Summary**\n${data.summary.trim()}\n` : "";
  const strengthsSection = Array.isArray(data.strengths) && data.strengths.length
    ? `\n**Strengths**\n${data.strengths.map((item) => `- ${item}`).join("\n")}\n`
    : "\n**Strengths**\n- Not specified\n";
  const gapsSection = Array.isArray(data.gaps) && data.gaps.length
    ? `\n**Gaps / Risks**\n${data.gaps.map((item) => `- ${item}`).join("\n")}`
    : "\n**Gaps / Risks**\n- Not specified";

  return [scoreLine, summarySection, strengthsSection, gapsSection].join("\n").trim();
};

export function Chat() {
  const [messagesContainerRef, messagesEndRef] = useScrollToBottom<HTMLDivElement>();
  const [messages, setMessages] = useState<message[]>([]);
  const [question, setQuestion] = useState<string>("");
  const [chatMessage, setChatMessage] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  const hasResume = uploadedFiles.length > 0;
  const canSubmit = question.trim().length > 0 && hasResume && !isLoading;
  const canSubmitChat = chatMessage.trim().length > 0 && !isLoading;

  const handleChatSubmit = async () => {
    if (isLoading) return;

    const message = chatMessage.trim();
    if (!message) {
      toast.error("Please enter a message.");
      return;
    }

    const userMessage: message = {
      id: uuidv4(),
      role: "user",
      content: message,
    };

    setMessages((prev) => [...prev, userMessage]);
    setChatMessage("");
    setIsLoading(true);

    try {
      // Call chat endpoint with optional job description for RAG queries
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          message,
          jobDescription: question.trim() || undefined // Pass JD if available
        }),
      });

      if (!response.ok) {
        throw new Error("Chat request failed.");
      }

      const data = await response.json();
      const assistantMessage: message = {
        id: uuidv4(),
        role: "assistant",
        content: data.response || data.message || "No response received.",
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMsg =
        error instanceof Error ? error.message : "Unable to send message right now.";
      toast.error(errorMsg);

      setMessages((prev) => [
        ...prev,
        {
          id: uuidv4(),
          role: "assistant",
          content: `Error: ${errorMsg}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (text?: string) => {
    if (isLoading) return;

    const jobDescription = (text ?? question).trim();
    if (!jobDescription) {
      toast.error("Please enter a job description to compare with.");
      return;
    }

    if (!hasResume) {
      toast.error("Please upload a resume PDF before analyzing.");
      return;
    }

    const resume = uploadedFiles[0];

    const userMessage: message = {
      id: uuidv4(),
      role: "user",
      content: jobDescription,
    };

    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append("jobDescription", jobDescription);
      formData.append("resume", resume, resume.name || "resume.pdf");

      const response = await fetch(`${API_BASE_URL}/analyze-resume`, {
        method: "POST",
        body: formData,
      });

      const data: ResumeAnalysisResponse = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Resume analysis failed.");
      }

      const assistantMessage: message = {
        id: uuidv4(),
        role: "assistant",
        content: formatAnalysisResponse(data),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to analyze resume right now.";
      toast.error(message);

      setMessages((prev) => [
        ...prev,
        {
          id: uuidv4(),
          role: "assistant",
          content: `Unable to analyze resume: ${message}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-w-0 h-dvh bg-background">
      <Header />
      <div
        className="flex flex-col min-w-0 gap-6 flex-1 overflow-y-scroll pt-4"
        ref={messagesContainerRef}
      >
        {messages.length === 0 && <Overview />}
        {messages.map((message, index) => (
          <PreviewMessage key={index} message={message} />
        ))}
        {isLoading && <ThinkingMessage />}
        <div ref={messagesEndRef} className="shrink-0 min-w-[24px] min-h-[24px]" />
      </div>
      <div className="flex flex-col mx-auto px-4 bg-background pb-4 md:pb-6 gap-2 w-full md:max-w-3xl">
        <FileUpload onFilesChange={setUploadedFiles} />
        <ChatInput
          question={question}
          setQuestion={setQuestion}
          chatMessage={chatMessage}
          setChatMessage={setChatMessage}
          onSubmit={handleSubmit}
          onChatSubmit={handleChatSubmit}
          isLoading={isLoading}
          canSubmit={canSubmit}
          canSubmitChat={canSubmitChat}
        />
      </div>
    </div>
  );
}
