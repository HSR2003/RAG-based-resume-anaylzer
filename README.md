# RAG-Based Resume Analyzer

A full-stack application that uses Retrieval-Augmented Generation (RAG) to intelligently analyze resumes against job descriptions. Built with React, Node.js, Pinecone vector database, and Google's Gemini AI.

## Features

- **Resume Analysis**: Upload PDF resumes and compare them against job descriptions
- **Match Scoring**: Get detailed match scores (0-100) with strengths and gaps analysis
- **RAG-Powered Chat**: Interactive chat interface with context-aware responses about candidates
- **Vector Search**: Semantic search through resume content using embeddings
- **Multi-Candidate Management**: Store and query multiple candidate profiles
- **Dark/Light Mode**: Comfortable viewing experience with theme toggle

## Architecture

### Frontend (React + TypeScript)
- Built with Vite for fast development
- Tailwind CSS + shadcn/ui for modern UI components
- React Markdown for formatted responses
- File upload with PDF support

### Backend (Node.js + Express)
- PDF parsing and text extraction
- Resume chunking by sections (experience, education, projects, etc.)
- Vector embeddings using Google Gemini
- Pinecone vector database integration
- RAG-based chat with recruiter persona

## Prerequisites

- Node.js 18+
- Pinecone account with an index created
- Google Gemini API key
- Docker (optional, for containerized deployment)

## Environment Variables

Create a `.env` file in the `testbackend` directory:

```env
# Required
GEMINI_API_KEY=your_gemini_api_key
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX=resume-index

# Optional
PORT=8090
GEMINI_MODEL=gemini-2.5-flash
TOP_K=5
PINECONE_BATCH_SIZE=50
EMBED_CONCURRENCY=4
DEFAULT_JOB_DESCRIPTION="Software Engineer with React and Node.js experience"
USE_SAMPLE_RESUME=false
SAMPLE_RESUME_PATH=/path/to/sample/resume.pdf
```

For the frontend, create a `.env` file in the root directory:

```env
VITE_API_URL=http://localhost:8090
```

## Installation

### Standard Setup

1. **Install Frontend Dependencies**
```bash
npm install
```

2. **Install Backend Dependencies**
```bash
cd testbackend
npm install
cd ..
```

3. **Start Backend Server**
```bash
cd testbackend
npm start
```

4. **Start Frontend Development Server**
```bash
npm run dev
```

The frontend will be available at `http://localhost:8501` and the backend at `http://localhost:8090`.

### Docker Setup

1. **Build and Run with Docker Compose**
```bash
docker-compose up --build
```

Or build individually:

```bash
# Frontend
docker build -t resume-analyzer-frontend .
docker run -p 8501:8501 resume-analyzer-frontend

# Backend
cd testbackend
docker build -t resume-analyzer-backend .
docker run -p 8090:8090 --env-file .env resume-analyzer-backend
```

## Usage

### Analyzing a Resume

1. Upload a PDF resume using the file upload button
2. Enter or paste a job description in the first text area
3. Click the submit button to analyze
4. View the match score, summary, strengths, and gaps

### Chat Interface

After analyzing a resume, you can use the chat interface to:

- Ask about specific candidates: "Who are the top 3 candidates?"
- Query specific skills: "Which candidates have React experience?"
- Compare candidates: "What are the common gaps across all candidates?"
- Get hiring recommendations: "Should we interview candidate X?"

The chat supports both:
- **RAG queries**: Questions about candidates trigger semantic search through the vector database
- **General queries**: Other questions get answered by the recruiter persona LLM

## API Endpoints

### POST `/analyze-resume`
Analyze a resume against a job description.

**Request:**
- `resume`: PDF file (multipart/form-data)
- `jobDescription`: Text describing the position

**Response:**
```json
{
  "resumeId": "resume-abc123",
  "matchScore": 85,
  "summary": "Strong technical background with relevant experience",
  "strengths": ["5+ years React experience", "Led team projects"],
  "gaps": ["Missing AWS certification", "No mobile development"],
  "retrievedCount": 5,
  "jobDescriptionUsed": "..."
}
```

### POST `/chat`
Chat interface for querying candidates.

**Request:**
```json
{
  "message": "Who are the top candidates?",
  "jobDescription": "Optional JD for context"
}
```

**Response:**
```json
{
  "response": "Based on the analysis...",
  "jdProvided": true,
  "candidatesCount": 5,
  "usedRAG": true
}
```

### GET `/health`
Check backend and Pinecone connection health.

## Technology Stack

### Frontend
- React 18
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui components
- React Markdown
- Framer Motion
- React Router

### Backend
- Node.js
- Express
- Google Generative AI (Gemini)
- Pinecone Vector Database
- pdf-parse
- multer (file uploads)

## Project Structure

```
├── src/                    # Frontend source
│   ├── components/         # React components
│   │   ├── custom/        # Custom components
│   │   └── ui/            # shadcn/ui components
│   ├── pages/             # Page components
│   ├── context/           # React context
│   └── lib/               # Utilities
├── testbackend/           # Backend source
│   └── src/
│       ├── routes/        # API endpoints
│       ├── utils/         # RAG utilities
│       ├── middleware/    # Express middleware
│       ├── config.js      # Configuration
│       └── server.js      # Express app
├── Dockerfile             # Frontend container
└── testbackend/Dockerfile # Backend container
```

## Key Features Explained

### Resume Chunking
Resumes are automatically split into semantic sections:
- Personal Details/Summary
- Experience
- Projects
- Education
- Other relevant sections

Each section is embedded separately for better semantic matching.

### RAG Pipeline
1. Resume text is extracted and chunked
2. Each chunk is embedded using Gemini's text-embedding-004 model
3. Embeddings are stored in Pinecone with metadata
4. Job descriptions are embedded at query time
5. Top-K most similar resume sections are retrieved
6. LLM generates analysis based on retrieved context

### Chat Intelligence
The chat system detects:
- **RAG queries**: Triggers vector search (keywords: candidate, resume, top k, gaps, etc.)
- **General queries**: Answered by recruiter persona
- **Missing context**: Requests job description or resume uploads when needed

## Development

### Build for Production

Frontend:
```bash
npm run build
npm run serve  # Serve production build
```

Backend:
```bash
# Backend runs in production mode by default
npm start
```

### Linting
```bash
npm run lint
```

## Troubleshooting

### PDF Upload Issues
- Ensure file size is under 15MB
- Check that the file is a valid PDF
- Verify backend is running and accessible

### Pinecone Connection
- Confirm API key is correct
- Ensure index exists with correct dimension (768 for text-embedding-004)
- Check index region matches your account

### Gemini API
- Verify API key is valid
- Check quota limits
- Ensure model name is correct (gemini-2.5-flash or gemini-2.0-flash-exp)

### Docker Issues
- Ensure ports 8501 and 8090 are available
- Check Docker daemon is running
- Verify environment variables are properly mounted

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

This project is open source and available under the MIT License.

## Support

For issues, questions, or suggestions, please open an issue on the GitHub repository.

---

Built with ❤️ using React, Node.js, Pinecone, and Google Gemini