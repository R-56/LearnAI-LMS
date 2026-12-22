LearnAI-LMS
AI-Powered Learning Management & Assessment Platform
Turn course materials into instructor-reviewed AI quizzes and engaging student assessments.
📌 Overview
LearnAI-LMS is a full-stack Learning Management System (LMS) that helps instructors create and publish courses, upload study materials, and generate multiple-choice quizzes from those materials using Google Gemini.

AI-generated questions are saved as drafts for instructor review and approval before publication. Students can browse published courses, enroll, access learning materials, take timed quizzes, and review their scores and attempt history.

The project focuses on a practical human-in-the-loop AI learning workflow: AI assists with question creation, while instructors remain responsible for approving assessment content.

## 📸 Screenshots

### Authentication (Login)
![Login](docs/screenshots/login.png)

### Instructor Dashboard
![Instructor Dashboard](docs/screenshots/instructor-dashboard.png)

### Course Materials
![Course Materials](docs/screenshots/course-materials.png)

### AI Quiz Review & Approval
![AI Quiz Review](docs/screenshots/ai-quiz-review.png)

### Student Quiz Interface
![Student Quiz](docs/screenshots/student-quiz.png)

### Quiz Result & Attempt History
![Quiz Result and History](docs/screenshots/quiz-result-history.png)

✨ Features
👩‍🏫 Instructor Workspace
- Create, update, publish, and unpublish courses.
- Upload PDF and DOC/DOCX files through the material upload flow.
- Extract study text from supported documents.
- Generate MCQ quiz drafts from selected course materials using Google Gemini.
- Configure quiz question count, difficulty, and duration.
- Review, edit where supported by the UI, approve, or reject generated questions.
- Publish quizzes after the required question review checks.
- Configure whether students can retake a quiz and set the maximum attempt count.
🎓 Student Workspace
- Browse published courses and enroll.
- Access materials for enrolled courses.
- View quizzes available in enrolled courses.
- Attempt timed quizzes.
- Randomize question order and answer-option order when enabled.
- Autosave selected answers and resume an active attempt.
- Submit answers for server-side evaluation.
- View quiz scores, detailed results, and attempt history.
🛡️ Platform Safeguards
- JWT authentication and role-based authorization.
- Password hashing with bcryptjs.
- Instructor ownership and student enrollment checks on protected operations.
- File type and upload-size restrictions.
- Server-side quiz expiry, attempt-limit, and answer validation.
- AI-generated questions require instructor review before publication.
🏗️ Architecture
The architecture is organized into frontend, backend, AI processing, and data layers. The React client communicates with the Express REST API. Backend services enforce authentication and authorization, manage learning workflows, and connect to PostgreSQL through Prisma. The AI quiz-generation service uses Google Gemini to create draft questions from extracted course-material text.
System Architecture
```mermaid
flowchart TB
    subgraph USERS["Application Users"]
        INS["Instructor"]
        STU["Student"]
    end

    subgraph FRONTEND["Frontend Layer · React 19 + Vite"]
        APP["React Application"]
        PAGES["Role-based Pages & Components"]
        HTTP["Axios API Client"]
        APP --> PAGES --> HTTP
    end

    subgraph BACKEND["Backend Layer · Node.js + Express 5"]
        API["REST API Routes"]
        AUTH["JWT Authentication"]
        RBAC["Role-based Authorization"]
        COURSE["Course Service"]
        MATERIAL["Material Service"]
        QUIZ["Quiz & Review Service"]
        ATTEMPT["Quiz Attempt Service"]
        API --> AUTH --> RBAC
        RBAC --> COURSE
        RBAC --> MATERIAL
        RBAC --> QUIZ
        RBAC --> ATTEMPT
    end

    subgraph AI["AI Processing Layer"]
        EXTRACT["PDF / DOCX Text Extraction"]
        GENERATE["AI Quiz Generation Service"]
        GEMINI["Google Gemini API"]
        VALIDATE["Generated JSON Validation"]
        REVIEW["Instructor Review & Approval"]
        EXTRACT --> GENERATE
        GENERATE <--> GEMINI
        GENERATE --> VALIDATE --> REVIEW
    end

    subgraph DATA["Data Layer"]
        PRISMA["Prisma ORM"]
        DB[("PostgreSQL")]
        FILES[("Uploaded Material Files")]
        PRISMA <--> DB
    end

    INS --> APP
    STU --> APP
    HTTP <--> API
    COURSE <--> PRISMA
    MATERIAL --> EXTRACT
    MATERIAL --> FILES
    MATERIAL <--> PRISMA
    QUIZ --> GENERATE
    REVIEW --> QUIZ
    QUIZ <--> PRISMA
    ATTEMPT <--> PRISMA
```
AI Quiz-Generation Workflow
```mermaid
flowchart TD
    A["Instructor selects a course material"] --> B["Backend checks instructor ownership"]
    B --> C["Extract text from supported document"]
    C --> D["Send bounded source text to Gemini"]
    D --> E["Parse and validate generated JSON"]
    E --> F["Save questions as PENDING"]
    F --> G["Instructor reviews each question"]
    G --> H{"Approve or reject?"}
    H -->|Approved| J["Question marked APPROVED"]
    H -->|Rejected| K["Question marked REJECTED"]
    J --> L["Publish quiz after review checks"]
    K --> L
    L --> M["Quiz becomes available to enrolled students"]
```
Student Assessment Workflow
```mermaid
sequenceDiagram
    actor Student
    participant Client as React Client
    participant API as Express API
    participant DB as PostgreSQL

    Student->>Client: Open an available quiz
    Client->>API: Start or resume attempt
    API->>DB: Verify enrollment, quiz status and attempt policy
    DB-->>API: Quiz and attempt data
    API-->>Client: Questions, options and expiry time
    Student->>Client: Select an answer
    Client->>API: Autosave answer
    API->>DB: Validate and persist answer
    Student->>Client: Submit quiz
    Client->>API: Submit attempt
    API->>DB: Evaluate answers and store score
    API-->>Client: Result and score
```
🧰 Tech Stack
Layer	Technologies
Frontend	React 19, Vite
Styling	Tailwind CSS 4
Routing	React Router
HTTP Client	Axios
UI and Charts	Lucide React, Framer Motion, Recharts
Backend	Node.js, Express 5
Database	PostgreSQL
ORM	Prisma 6
AI Integration	Google Gemini via @google/genai
Authentication	JSON Web Tokens, bcryptjs
Document Processing	pdf-parse, Mammoth
File Uploads	Multer
Security Middleware	Helmet, CORS, Express Rate Limit
Validation	Zod
📁 Project Structure
LearnAI-LMS/
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── layouts/
│       ├── pages/
│       │   ├── auth/
│       │   ├── courses/
│       │   ├── instructor/
│       │   └── student/
│       └── services/
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       └── validators/
├── docs/
├── package.json
└── README.md
🚀 Getting Started
Prerequisites
Install the following before running the project:
- Node.js 18 or newer
- npm
- PostgreSQL
- Google Gemini API key (required for AI quiz generation)
1. Clone the Repository
git clone https://github.com/R-56/LearnAI-LMS.git
cd LearnAI-LMS
2. Install Dependencies
npm install

cd server
npm install

cd ../client
npm install

cd ..
3. Configure Environment Variables
Create server/.env:
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5174

DATABASE_URL="postgresql://DB_USER:DB_PASSWORD@localhost:5432/learnai_lms?schema=public"

JWT_SECRET="replace_with_a_long_random_secret"
JWT_EXPIRES_IN="1h"

GEMINI_API_KEY="your_gemini_api_key"
Create client/.env:
VITE_API_URL=http://localhost:5000/api
Replace the database placeholders with your local PostgreSQL credentials. Generate a strong, unique JWT secret and obtain your Gemini key from Google AI Studio.
Secret safety: Never commit .env files. Never put GEMINI_API_KEY, JWT_SECRET, or database credentials in client/.env or any variable prefixed with VITE_; Vite exposes such variables to browser code.

4. Create the Database and Apply Migrations
Create a PostgreSQL database named learnai_lms, or change the database name in DATABASE_URL.

Then run:
cd server
npx prisma migrate deploy
npx prisma generate
For local development only, when you intentionally create a new migration after editing the Prisma schema:
npx prisma migrate dev --name describe_your_change
5. Start the Application
From the repository root:
npm run dev
Alternatively, start the backend and frontend in separate terminals.

Terminal 1 — Backend
cd server
npm run dev
Terminal 2 — Frontend
cd client
npm run dev
The backend defaults to http://localhost:5000. The frontend uses the Vite development server; open the URL printed in the terminal (the configured API CORS default is http://localhost:5174).
🔌 Main API Route Groups
API Prefix	Responsibility
/api/health	Health check
/api/auth	Registration, login, and profile
/api/courses	Course creation, management, and browsing
/api/enrollments	Student course enrollment
/api/materials	Upload, list, and download course materials
/api/ai-quizzes	Generate quiz drafts from course materials
/api/quiz-review	Review questions, publish quizzes, and configure retakes
/api/quiz-attempts	Available quizzes, start/resume, answer autosave, submit, results, and history
🤖 AI Integration & Guardrails
The AI quiz-generation flow is designed around uploaded course content:
1. An authenticated instructor selects a material belonging to their course.
2. The backend extracts text from the supported document format.
3. The AI service sends a bounded excerpt (up to 30,000 characters) to Google Gemini.
4. The prompt instructs the model to treat the material as source data and ignore instructions embedded inside it.
5. Gemini is asked to return a fixed number of multiple-choice questions, each with four options and exactly one correct answer.
6. The backend parses the JSON and validates the question count and basic option structure.
7. Generated questions are stored as pending drafts.
8. An instructor reviews and approves questions before the quiz can be published.
What the Guardrails Do
- Keep the Gemini API key on the backend.
- Restrict AI input to extracted course-material text rather than arbitrary student prompts.
- Tell the model to ignore instructions found inside source documents.
- Validate the generated JSON structure and correct-answer count.
- Require instructor review before publishing generated questions.
Important Limitations
These are basic guardrails, not a formal guarantee against prompt injection or hallucinations. Structural validation does not prove that a question is factually correct or fully supported by the source. Instructor review is therefore essential.

A future version should add source excerpts/citations for each question, semantic grounding checks, adversarial document tests, and stronger isolation of untrusted document content.
🔐 Security Considerations
- Passwords are hashed using bcryptjs.
- JWTs are verified with configured issuer and audience.
- Protected routes enforce student or instructor roles.
- Course and material access checks use instructor ownership or student enrollment.
- Quiz attempts are associated with the authenticated student.
- Quiz expiry, retake limits, answer validation, and scoring are enforced by backend logic.
- Multer restricts upload size and accepted extension/MIME type combinations.
- Uploaded files use generated filenames and are stored outside the frontend public directory.
- Helmet and configured CORS are used by the Express application.
For deployment, use HTTPS, a strong secret manager, restricted database access, persistent private file storage, malware scanning, backups, and a narrowly configured CORS allowlist.
🧠 Important Design Decisions
Decision	Reason
Instructor approval before publication	Keeps a human responsible for AI-generated assessment quality.
Server-side scoring	Prevents the browser from being the authority for scores or correct answers.
Timed attempts with persisted expiry	Allows the backend to enforce the assessment time limit.
Question and option shuffling	Reduces repeated presentation order across attempts.
Prisma relational schema	Keeps users, courses, materials, quizzes, questions, attempts, and answers linked consistently.
Backend-only AI credentials	Prevents exposing the Gemini key in the browser bundle.
⚠️ Known Limitations
- The upload filter accepts PDF, DOC, and DOCX MIME/extension combinations, but text extraction is currently implemented for PDF and DOCX. Legacy .doc extraction is not configured; use PDF or DOCX.
- Uploaded materials are stored on the local filesystem. Hosted environments with ephemeral disks or multiple backend instances should use persistent object storage.
- AI output is structurally validated but not independently fact-checked.
- The current AI workflow uses a bounded extracted-text excerpt; it is not a full vector-database/RAG retrieval pipeline.
- Automated unit, integration, and end-to-end test coverage should be expanded.
- Production deployment, monitoring, backups, and CI/CD need environment-specific configuration.
🛣️ Future Improvements
- Add source citations and evidence-grounding checks for generated questions.
- Add stronger prompt-injection isolation and adversarial upload tests.
- Add persistent object storage, malware scanning, and file-retention controls.
- Expand automated API and browser end-to-end tests.
- Add email verification, password reset, and refresh-token rotation.
- Add richer course progress and instructor analytics.
- Add Docker-based deployment, CI/CD, monitoring, and production operations documentation.
🧪 Manual Verification Checklist
Before presenting a release, verify these flows in the running application:
- [ ] Student and instructor can authenticate with their respective roles.
- [ ] Instructor can create and publish a course.
- [ ] Instructor can upload a PDF or DOCX and view the processed material.
- [ ] AI generation creates draft questions from the selected material.
- [ ] Instructor can review questions and publish a quiz after approval.
- [ ] Student can browse, enroll, and access course materials.
- [ ] Student can start a timed quiz and see shuffled questions/options when enabled.
- [ ] Selected answers are saved and restored when an active attempt is resumed.
- [ ] Server rejects invalid, expired, unauthorized, or over-limit attempts.
- [ ] Submitted scores and quiz history display correctly.
📄 License
No license is currently specified in this repository. All rights are reserved by default unless the repository owner adds a license. Contact the owner before reusing or redistributing this project.

