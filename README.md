# LearnAI-LMS

**AI-Powered Learning Management & Assessment Platform**

Turn course materials into instructor-reviewed AI quizzes and engaging student assessments.

---

## Table of Contents

- [Overview](#-overview)
- [Screenshots](#-screenshots)
- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Documentation](#-api-documentation)
- [AI Integration & Guardrails](#-ai-integration--guardrails)
- [Security Considerations](#-security-considerations)
- [Important Design Decisions](#-important-design-decisions)
- [Testing & Verification](#-testing--verification)
- [Known Limitations](#-known-limitations)
- [Future Improvements](#-future-improvements)
- [License](#-license)

---

## 📌 Overview

LearnAI-LMS is a full-stack Learning Management System (LMS) that helps instructors create and publish courses, upload study materials, and generate multiple-choice quizzes from those materials using Google Gemini.

AI-generated questions are saved as `PENDING` drafts for instructor review and approval before publication. Students can browse published courses, enroll, access learning materials, take timed quizzes, and review their scores and attempt history.

The project focuses on a practical human-in-the-loop AI learning workflow: AI assists with question creation, while instructors remain responsible for approving or rejecting assessment content.

---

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

---

## ✨ Features

### 👩‍🏫 Instructor Workspace
- Create, update, publish, and unpublish courses (owned courses only).
- View total course count on the overview dashboard (note: `Total students` and `AI assessments` cards currently display `-` placeholders in `InstructorDashboard.jsx`).
- Upload PDF and DOC/DOCX files through the material upload flow (10 MB max, single file per request).
- Extract study text from PDF and DOCX documents (`.doc` extraction is not implemented).
- Generate MCQ quiz drafts from processed course materials using Google Gemini (`gemini-3.5-flash-lite`).
- Configure quiz title, description, question count (1–20), difficulty (`EASY`, `MEDIUM`, `HARD`), and duration (1–180 minutes).
- Review generated questions and mark pending questions as `APPROVED` or `REJECTED`. **Question text/option editing is not currently implemented.**
- Configure quiz retake policy (`allowRetakes` and `maxAttempts`, 1–10) while the quiz is in `DRAFT` status.
- Publish draft quizzes once at least one question is approved and no questions remain `PENDING`.

### 🎓 Student Workspace
- Browse published courses and enroll in published courses.
- View and download study materials for enrolled courses.
- View published quizzes available in enrolled courses.
- Attempt timed quizzes with server-persisted expiry timestamps.
- Question order and answer-option order are shuffled when starting a new attempt (enabled by default in the Prisma schema).
- Autosave selected answers (`PATCH /api/quiz-attempts/:attemptId/answer`) while an attempt is active.
- Resume an active (`IN_PROGRESS`, non-expired) attempt on `POST /api/quiz-attempts/:quizId/start`. *(Known limitation: previously saved answers are not currently returned by the resume endpoint — see [Known Limitations](#-known-limitations).)*
- Submit answers for atomic, server-side evaluation and scoring.
- View detailed quiz results (score, percentage, correct/incorrect review, explanations, retake availability) and submitted attempt history.

### 🛡️ Platform Safeguards
- Public registration supports `STUDENT` (default) and `INSTRUCTOR` roles; `ADMIN` and arbitrary roles are rejected by Zod validation.
- JWT authentication with issuer (`learnai-lms`) and audience (`learnai-client`) verification.
- Password hashing with `bcryptjs` (cost factor 12).
- Rate limiting (`express-rate-limit`: 10 requests per 15 minutes) on `/api/auth/register` and `/api/auth/login`.
- Instructor ownership and student enrollment checks on protected endpoints.
- Multer upload size, count, extension, and MIME-type restrictions with UUID filenames stored outside `client/public/`.
- Path-traversal check and `X-Content-Type-Options: nosniff` header on material downloads.
- Server-side quiz expiry, retake-limit, duplicate-submission, and option-ownership validation.
- AI-generated questions require instructor approval before quiz publication.

---

## 🏗️ Architecture

The architecture is organized into frontend, backend, AI processing, and data layers. The React client communicates with the Express 5 REST API via Axios. Backend routes enforce authentication and authorization, manage learning workflows, and connect to PostgreSQL through Prisma 6 (with a `pg` connection pool used for `/api/health/db`). The AI quiz-generation service uses Google Gemini to create draft questions from extracted course-material text.

### System Architecture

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

### AI Quiz-Generation Workflow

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

### Student Assessment Workflow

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

> **Note:** On attempt resume, `POST /api/quiz-attempts/:quizId/start` returns the active attempt metadata and questions, but does **not** currently include previously autosaved `answers` (or preserve the initial shuffle order).

---

## 🧰 Tech Stack

| Layer | Technologies & Installed Versions |
| --- | --- |
| **Frontend** | React `19.1.0`, Vite `6.3.5`, React Router `7.18.8` |
| **Styling & Icons** | Tailwind CSS `4.3.5` (`@tailwindcss/vite`), Lucide React `1.94.0` |
| **HTTP Client** | Axios `1.22.0` |
| **Backend** | Node.js (verified on `v24.21.0`), Express `5.1.0`, Morgan `1.10.0` |
| **Database** | PostgreSQL (`pg ^8.13.1`) |
| **ORM** | Prisma `6.19.2` (`@prisma/client 6.19.2`) |
| **AI Integration** | Google Gemini via `@google/genai ^3.12.0` (model: `gemini-3.5-flash-lite`) |
| **Authentication** | `jsonwebtoken ^9.0.3`, `bcryptjs ^3.0.3` |
| **Document Processing** | `pdf-parse ^2.4.5`, `mammoth ^1.13.1` |
| **File Uploads** | `multer ^2.5.0` |
| **Security Middleware** | `helmet ^8.1.0`, `cors ^2.8.5`, `express-rate-limit ^8.7.6` |
| **Validation** | `zod ^4.6.7` (used for auth and course validators; manual checks elsewhere) |
| **Dev Tooling** | `concurrently ^9.0.0`, `nodemon ^3.1.9`, `eslint ^9.25.0` |

> **Installed but currently unused in `client/src/`:** `framer-motion ^15.0.3` and `recharts ^3.11.3` are listed in `client/package.json` but have no imports in the current frontend source code.

---

## 📁 Project Structure

```text
LearnAI-LMS/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   └── common/
│   │   ├── context/
│   │   ├── layouts/
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   ├── courses/
│   │   │   ├── instructor/
│   │   │   └── student/
│   │   └── services/
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── 20261221155846_init/
│   │   │   ├── 20261221170235_add_material_extracted_text/
│   │   │   └── 20261222040737_add_quiz_retakes_policy/
│   │   └── schema.prisma
│   ├── scripts/
│   │   └── reset-student-password.js
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── scripts/
│   │   │   ├── create-instructor.js
│   │   │   └── reset-instructor-password.js
│   │   ├── services/
│   │   └── validators/
│   ├── tests/
│   │   └── auth.register.test.js
│   ├── uploads/
│   ├── .env.example
│   └── package.json
├── docs/
│   └── screenshots/
│       ├── ai-quiz-review.png
│       ├── course-materials.png
│       ├── instructor-dashboard.png
│       ├── login.png
│       ├── quiz-result-history.png
│       └── student-quiz.png
├── src/                  # Empty legacy scaffold directories
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18 or newer (verified locally on `v24.21.0`)
- **npm**
- **PostgreSQL** running locally or remotely
- **Google Gemini API key** from Google AI Studio (required for AI quiz generation only)

### 1. Clone the Repository

```bash
git clone https://github.com/R-56/LearnAI-LMS.git
cd LearnAI-LMS
```

### 2. Install Dependencies

Install dependencies in the root, `server/`, and `client/` directories:

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 3. Configure Environment Variables

Copy the example files and fill in your local values:

```bash
# macOS / Linux
cp server/.env.example server/.env
cp client/.env.example client/.env

# Windows (PowerShell)
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

See [Environment Variables](#-environment-variables) below for every variable and default.

> **Secret safety:** Never commit `.env` files. Never place `GEMINI_API_KEY`, `JWT_SECRET`, or database credentials inside `client/.env` or any variable prefixed with `VITE_`; Vite exposes `VITE_*` variables to browser code.

### 4. Create the Database and Apply Migrations

Create a PostgreSQL database named `learnai_lms` (or update `DATABASE_URL` in `server/.env` to match your database name):

```sql
CREATE DATABASE learnai_lms;
```

Then deploy the existing Prisma migrations and generate the Prisma client:

```bash
cd server
npx prisma migrate deploy
npx prisma generate
```

*(Only when modifying `schema.prisma` intentionally during development: `npx prisma migrate dev --name describe_your_change`.)*

### 5. Optional: Seed an Instructor Account

Instructors can register through the UI (`/register`) or be seeded via script:

```bash
cd server
npm run seed:instructor
```

Requires `INSTRUCTOR_NAME`, `INSTRUCTOR_EMAIL`, and `INSTRUCTOR_PASSWORD` (minimum 12 characters, maximum 72 UTF-8 bytes) in `server/.env`.

### 6. Start the Application

From the repository root (runs backend and frontend concurrently):

```bash
npm run dev
```

Or run them in separate terminals:

```bash
# Terminal 1 — Backend
npm run server
# or: cd server && npm run dev

# Terminal 2 — Frontend
npm run client
# or: cd client && npm run dev
```

For production-style backend startup (without `nodemon`):

```bash
cd server && npm start
```

### Local Development URLs

| Service | Default URL | Notes |
| --- | --- | --- |
| Backend API | `http://localhost:5000` | Controlled by `PORT` in `server/.env` |
| Health Check | `http://localhost:5000/api/health` | Verifies API uptime |
| DB Health Check | `http://localhost:5000/api/health/db` | Verifies PostgreSQL connectivity |
| Frontend (Vite) | `http://localhost:5173` | `client/vite.config.js` does not pin a port; Vite defaults to `5173` |

### Common Setup Errors & Troubleshooting

| Problem | Cause & Fix |
| --- | --- |
| **CORS blocked in browser** | `server/src/app.js` falls back to `http://localhost:5174` when `CLIENT_URL` is unset, while Vite defaults to `http://localhost:5173`. Set `CLIENT_URL=http://localhost:5173` in `server/.env` (or run `cd client && npx vite --port 5174`) and restart the server. |
| **`/api/health/db` returns `503`** | Verify PostgreSQL is running, `learnai_lms` exists, and `DATABASE_URL` in `server/.env` has valid credentials and port. |
| **`JWT_SECRET is not configured`** | Ensure `JWT_SECRET` is set in `server/.env` and restart the server. |
| **Gemini API errors on quiz generation** | Verify `GEMINI_API_KEY` is set in `server/.env`. Transient `429`/`503` errors are retried up to 3 times with 5s/10s backoff. |
| **`.doc` upload fails text extraction** | Legacy `.doc` files pass the Multer upload filter but are rejected during text extraction. Upload `.pdf` or `.docx` files containing extractable text. |
| **`429 Too many requests` on login/register** | `authLimiter` allows 10 requests per 15 minutes per IP on `/api/auth/register` and `/api/auth/login`. |

---

## 🔧 Environment Variables

### Backend (`server/.env`)

| Variable | Required | Default | Used In |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | `server/src/index.js` |
| `NODE_ENV` | No | `development` | `server/src/index.js`, `server/src/routes/health.routes.js` |
| `CLIENT_URL` | No | `http://localhost:5174` | `server/src/app.js` (CORS origin) |
| `DATABASE_URL` | **Yes** | — | `server/prisma/schema.prisma`, `server/src/config/db.js` |
| `JWT_SECRET` | **Yes** | — | `server/src/controllers/auth.controller.js`, `server/src/middleware/auth.middleware.js` |
| `JWT_EXPIRES_IN` | No | `1h` | `server/src/controllers/auth.controller.js` |
| `GEMINI_API_KEY` | For AI quizzes | — | `server/src/services/aiQuiz.service.js` |
| `INSTRUCTOR_NAME` | For seed script | — | `server/src/scripts/create-instructor.js` |
| `INSTRUCTOR_EMAIL` | For instructor scripts | — | `create-instructor.js`, `reset-instructor-password.js` |
| `INSTRUCTOR_PASSWORD` | For instructor scripts | — | `create-instructor.js`, `reset-instructor-password.js` (min 12 chars, max 72 bytes) |

### Frontend (`client/.env`)

| Variable | Required | Default | Used In |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://localhost:5000/api` | `client/src/services/api.js` |

---

## 🔌 API Documentation

All protected endpoints require the header:

```text
Authorization: Bearer <jwt_token>
```

Common auth middleware errors:
- `401` — `Authentication token required`, `Invalid or expired token`, or `User no longer exists`
- `403` — `Access denied: insufficient permissions`

### Root & Health

| Method | Path | Auth | Role | Purpose | Key Responses |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/` | No | Public | API status message | `200 { success, message }` |
| `GET` | `/api/health` | No | Public | API health & environment | `200 { success, message, environment }` |
| `GET` | `/api/health/db` | No | Public | PostgreSQL connectivity check | `200 { success, message, database, timestamp }`, `503` on failure |

### Authentication (`/api/auth`)

Rate limit: **10 requests per 15 minutes** on `/register` and `/login` (`429` on limit exceeded).

| Method | Path | Auth | Role | Purpose | Key Errors |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | No | Public | Register `STUDENT` (default) or `INSTRUCTOR` | `400` validation (incl. `ADMIN` or invalid role), `409` duplicate email, `429` rate limit |
| `POST` | `/api/auth/login` | No | Public | Authenticate user and issue JWT | `400` invalid details, `401` invalid credentials, `429` rate limit |
| `GET` | `/api/auth/me` | Yes | Any | Return authenticated user profile | `401` |

#### Example: `POST /api/auth/register`

Request (validated by `registerSchema` in `server/src/validators/auth.validators.js`):
```json
{
  "name": "Alex Rivera",
  "email": "alex@example.com",
  "password": "Password123!",
  "role": "INSTRUCTOR"
}
```
Validation rules: `name` (2–80 chars, trimmed), `email` (valid email, max 255), `password` (8–72 chars), `role` (`"STUDENT"` | `"INSTRUCTOR"`, defaults to `"STUDENT"`).

Response (`201 Created`):
```json
{
  "success": true,
  "message": "Registration successful",
  "user": {
    "id": "uuid",
    "name": "Alex Rivera",
    "email": "alex@example.com",
    "role": "INSTRUCTOR",
    "createdAt": "2026-12-22T00:00:00.000Z"
  },
  "token": "<jwt_token>"
}
```

#### Example: `POST /api/auth/login`

Request (`loginSchema`):
```json
{
  "email": "alex@example.com",
  "password": "Password123!"
}
```

Response (`200 OK`): `{ success: true, message: "Login successful", user: { id, name, email, role, createdAt }, token }`.

### Courses (`/api/courses`)

| Method | Path | Auth | Role & Ownership Rule | Purpose | Key Errors |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/courses` | No | Public (`PUBLISHED` only) | List `PUBLISHED` courses with instructor name & counts | `500` |
| `GET` | `/api/courses/my` | Yes | `INSTRUCTOR` (filtered to `instructorId = req.user.id`) | List courses owned by authenticated instructor | `401`, `403` |
| `POST` | `/api/courses` | Yes | `INSTRUCTOR` (sets `instructorId = req.user.id`) | Create a new course in `DRAFT` status | `400` validation, `401`, `403` |
| `PUT` | `/api/courses/:id` | Yes | `INSTRUCTOR` + `course.instructorId === req.user.id` | Update course fields (at least 1 required) | `400`, `403` not owner, `404` not found |
| `PATCH` | `/api/courses/:id/publish` | Yes | `INSTRUCTOR` + `course.instructorId === req.user.id` | Set course status to `PUBLISHED` | `403` not owner, `404` not found |
| `PATCH` | `/api/courses/:id/unpublish` | Yes | `INSTRUCTOR` + `course.instructorId === req.user.id` | Set course status to `DRAFT` | `403` not owner, `404` not found |
| `GET` | `/api/courses/:id` | Yes | Any role (`DRAFT`/`ARCHIVED` require `course.instructorId === req.user.id`; enrollment **not** checked for `PUBLISHED`) | Get course details with instructor & counts | `401`, `404` not found / non-owner unpublished |

#### Example: `POST /api/courses`

Request (`createCourseSchema` in `server/src/validators/course.validators.js`):
```json
{
  "title": "JavaScript Fundamentals",
  "description": "Core concepts including variables, closures, async/await, and ES6+.",
  "category": "Programming"
}
```
Validation rules: `title` (3–150 chars), `description` (10–5000 chars), `category` (optional, max 100 chars). `updateCourseSchema` makes all fields optional (`category` nullable) and requires at least one field.

Response (`201 Created`): `{ success: true, message: "Course created successfully", course }`.

### Enrollments (`/api/enrollments`)

| Method | Path | Auth | Role & Ownership Rule | Purpose | Key Errors |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/enrollments/:courseId` | Yes | `STUDENT` (`course.status === "PUBLISHED"`) | Enroll student in a `PUBLISHED` course | `404` course not found/unpublished, `409` already enrolled |
| `GET` | `/api/enrollments/my-courses` | Yes | `STUDENT` (filtered to `studentId = req.user.id`) | List student enrollments with course & instructor | `401`, `403` |

Response (`POST`, `201 Created`): `{ success: true, message: "Enrolled successfully", enrollment }`.
Response (`GET`, `200 OK`): `{ success: true, count, enrollments }`.

### Study Materials (`/api/materials`)

| Method | Path | Auth | Role & Ownership Rule | Purpose | Key Errors |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/materials/courses/:courseId` | Yes | `INSTRUCTOR` + `course.instructorId === req.user.id` *(file uploaded before ownership check, deleted on failure)* | Upload (`multipart/form-data`: `title`, `file`) and extract text | `400` missing file/invalid title, `403` not owner, `404` course missing, Express default `500` on `.doc`/extraction error |
| `GET` | `/api/materials/courses/:courseId` | Yes | `INSTRUCTOR` owning the course **OR** `STUDENT` enrolled in the course | List course materials (without `filePath` or `extractedText`) | `403` not owner/enrolled, `404` course missing |
| `GET` | `/api/materials/:materialId/download` | Yes | `INSTRUCTOR` owning the course **OR** `STUDENT` enrolled in the course | Download original file (`nosniff`, path-traversal check) | `400` invalid path, `403` not owner/enrolled, `404` missing DB record/file |

Upload rules (`upload.middleware.js`): field name `file`, max **10 MB**, 1 file, accepted extensions/MIME: `.pdf` (`application/pdf`), `.doc` (`application/msword`), `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`). `title`: 2–150 chars.

Response (`POST`, `201 Created`): `{ success: true, message: "Study material uploaded and processed successfully", data: { id, title, originalName, mimeType, fileSize, status, courseId, createdAt } }`.

### AI Quiz Generation (`/api/ai-quizzes`)

| Method | Path | Auth | Role & Ownership Rule | Purpose | Key Errors |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/ai-quizzes/courses/:courseId/materials/:materialId/generate` | Yes | `INSTRUCTOR` + course query filters `instructorId = req.user.id` *(returns `404`, not `403`, if not owner)* | Generate `DRAFT` quiz with `PENDING` questions from a `PROCESSED` material | `400` validation, `404` course/material missing or not owned, Express default `500` on Gemini/JSON errors |

#### Example Request

```json
{
  "title": "JavaScript Fundamentals Assessment",
  "description": "Practice quiz covering hoisting, scope, and async basics.",
  "numberOfQuestions": 5,
  "difficulty": "MEDIUM",
  "durationMinutes": 15
}
```
Validation rules: `title` (3–150 chars), `numberOfQuestions` (int 1–20, default `5`), `difficulty` (`"EASY"` | `"MEDIUM"` | `"HARD"`, default `"MEDIUM"`), `durationMinutes` (int 1–180, default `15`).

Response (`201 Created`): `{ success: true, message: "AI quiz generated. Instructor approval is required.", data: quizWithQuestionsAndOptions }`.

### Quiz Review & Publication (`/api/quiz-review`)

All four routes require `INSTRUCTOR` and filter by `course: { instructorId: req.user.id }` in Prisma queries — non-owners receive `404` (`Quiz/Question not found or access denied`), not `403`.

| Method | Path | Auth | Role & Ownership Rule | Purpose | Request Body | Key Errors |
| --- | --- | --- | --- | --- | --- | --- |
| `GET` | `/api/quiz-review/:quizId/review` | Yes | `INSTRUCTOR` (course owner via query filter) | Get quiz metadata, retake policy, and questions with options & source material | — | `404` |
| `PATCH` | `/api/quiz-review/:quizId/questions/:questionId/review` | Yes | `INSTRUCTOR` (course owner via query filter) | Approve or reject a `PENDING` question (must have 4 options, 1 correct) | `{ "status": "APPROVED" \| "REJECTED" }` | `400` invalid status/options, `404`, `409` not `PENDING` |
| `PATCH` | `/api/quiz-review/:quizId/retake-policy` | Yes | `INSTRUCTOR` (course owner via query filter) | Update retake policy on a `DRAFT` quiz (`maxAttempts` forced to `1` if `allowRetakes: false`) | `{ "allowRetakes": true, "maxAttempts": 3 }` (1–10) | `400`, `404`, `409` not `DRAFT` |
| `PATCH` | `/api/quiz-review/:quizId/publish` | Yes | `INSTRUCTOR` (course owner via query filter) | Publish a `DRAFT` quiz (requires ≥1 approved and 0 pending questions) | — | `400` pending or 0 approved, `404`, `409` not `DRAFT` |

### Quiz Attempts, Scoring & History (`/api/quiz-attempts`)

Enrollment vs. attempt-ownership enforcement differs by endpoint:
- **Enrollment-gated (`available`, `start`):** Queries require `quiz.status === "PUBLISHED"`, `course.status === "PUBLISHED"`, and an `Enrollment` record for `(req.user.id, courseId)`.
- **Attempt-owner-gated (`answer`, `submit`, `result`):** Queries filter by `QuizAttempt { id: attemptId, studentId: req.user.id }` only — they do **not** re-check current course enrollment.

| Method | Path | Auth | Role & Ownership Rule | Purpose | Key Errors |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/quiz-attempts/available` | Yes | `STUDENT` + enrolled in `PUBLISHED` course (`PUBLISHED` quiz) | List available quizzes in enrolled courses | `401`, `403` |
| `GET` | `/api/quiz-attempts/history` | Yes | `STUDENT` (filtered to `studentId = req.user.id`, `SUBMITTED` only) | List student's submitted attempts with score & percentage | `401`, `403` |
| `POST` | `/api/quiz-attempts/:quizId/start` | Yes | `STUDENT` + enrolled in `PUBLISHED` course (`PUBLISHED` quiz) | Start a new attempt (`201`) or resume an active non-expired one (`200`, `resumed: true`); expires overdue attempts | `400` no approved questions, `403` retakes disallowed/max attempts reached, `404` |
| `PATCH` | `/api/quiz-attempts/:attemptId/answer` | Yes | `STUDENT` + attempt owner (`attempt.studentId === req.user.id`) | Autosave `{ questionId, selectedOptionId }` (`null` allowed) | `400` invalid format/expired/invalid option, `404`, `409` not active |
| `POST` | `/api/quiz-attempts/:attemptId/submit` | Yes | `STUDENT` + attempt owner (`attempt.studentId === req.user.id`) | Submit `{ answers: [{ questionId, selectedOptionId }] }`, evaluate server-side inside transaction | `400` invalid/duplicate/expired, `404`, `409` already submitted/expired |
| `GET` | `/api/quiz-attempts/:attemptId/result` | Yes | `STUDENT` + attempt owner (`attempt.studentId === req.user.id`) | Get detailed `SUBMITTED` result, question review, explanations, and retake status | `404`, `409` not yet submitted |

#### Example: `POST /api/quiz-attempts/:attemptId/submit`

Request:
```json
{
  "answers": [
    { "questionId": "<question_uuid>", "selectedOptionId": "<option_uuid>" },
    { "questionId": "<question_uuid_2>", "selectedOptionId": null }
  ]
}
```

Response (`200 OK`): `{ success: true, message: "Quiz submitted successfully", data: { id, status: "SUBMITTED", score, totalPoints, submittedAt, answers, correctAnswers, totalQuestions, percentage } }`.

---

## 🤖 AI Integration & Guardrails

The AI quiz-generation flow (`server/src/services/aiQuiz.service.js` and `server/src/controllers/aiQuiz.controller.js`) works as follows:

1. An authenticated instructor selects a `PROCESSED` material belonging to their course.
2. The service sends a bounded excerpt (first `30,000` characters of `extractedText`) to Google Gemini (`gemini-3.5-flash-lite`) with `responseMimeType: "application/json"`.
3. The prompt instructs the model to treat the material strictly as source data and ignore embedded instructions.
4. Transient `429` / `503` / `UNAVAILABLE` / `RESOURCE_EXHAUSTED` errors are retried up to 3 times with 5s and 10s delays.
5. Markdown code fences (if returned) are stripped before `JSON.parse`.
6. Structural validation checks that `questions` is an array matching `numberOfQuestions`, each question has string `questionText`, 4 options, and exactly 1 option with `isCorrect: true`.
7. Quiz and questions are saved in a Prisma transaction as `DRAFT` / `PENDING` for mandatory instructor review before publication.

**Important Limitations:**
- Structural validation does not guarantee factual accuracy or absence of hallucinations. Instructor review is essential.
- Prompt instructions alone are not a formal guarantee against prompt injection.
- `Question.sourceExcerpt` is currently populated with `question.questionText` rather than an actual quote from the uploaded source document.

---

## 🔐 Security Considerations

- Passwords hashed with `bcryptjs` (cost factor 12).
- JWTs signed and verified with `issuer: "learnai-lms"` and `audience: "learnai-client"`.
- Role-based authorization (`authorize(...)`) plus resource ownership / enrollment checks.
- Rate limiting on `/api/auth/register` and `/api/auth/login` (10 req / 15 min).
- Multer limits file size (10 MB), count (1), and extension/MIME combinations; files use UUID names outside `client/public/`.
- Material downloads verify resolved path stays within `uploads/materials` and set `X-Content-Type-Options: nosniff`.
- Helmet, CORS (configured via `CLIENT_URL`), and 1 MB JSON body limit enabled.
- Server-side quiz expiry, atomic `updateMany` submission claim, option ownership, and score calculation.
- Public self-registration allows `INSTRUCTOR` accounts by design (no invite/admin approval gate); `ADMIN` is always rejected.
- **Note:** During audit, a commented-out JWT string was removed from `server/src/routes/course.routes.js` in the working tree. It is still present in Git history (`HEAD`), so rotate `JWT_SECRET` in your environment before publishing or sharing this repository.

---

## 🧠 Important Design Decisions

| Decision | Reason |
| --- | --- |
| Instructor approval before publication | Keeps a human responsible for AI-generated assessment quality. |
| Server-side scoring | Prevents the browser from acting as authority for scores or correct answers. |
| Timed attempts with persisted expiry | Lets the backend enforce deadlines even after refresh or close. |
| Question and option shuffling on start | Reduces repeated answer-position memorization across attempts. |
| Prisma relational schema | Keeps users, courses, materials, quizzes, questions, attempts, and answers consistent. |
| Backend-only AI credentials | Keeps `GEMINI_API_KEY` out of the client bundle. |
| No custom global error middleware yet | Errors forwarded via `next(error)` currently use Express 5's default handler. |

---

## 🧪 Testing & Verification

### Automated Checks (Observed Results)

| Check | Command | Directory | Status | Notes |
| --- | --- | --- | --- | --- |
| Registration unit tests | `node --test tests/auth.register.test.js` | `server/` | **PASS (15/15)** | Uses Node's built-in `node:test` runner (`prisma.user` mocked). Covers `STUDENT`, `INSTRUCTOR`, default role, rejecting `ADMIN`/invalid roles, `publicUser`, and JWT claims. *No `"test"` script is defined in `server/package.json`.* |
| Frontend production build | `npm run build` | `client/` | **PASS** | Vite built cleanly (`4.82s`). |
| Frontend ESLint (full) | `npm run lint` | `client/` | **FAIL (5 errors, 3 warnings)** | Pre-existing `no-unused-vars` errors for `Icon` (`MainLayout.jsx`, `InstructorCourses.jsx`, `InstructorDashboard.jsx`, `StudentDashboard.jsx`) and `setResult` (`QuizAttempt.jsx`); 3 hook/fast-refresh warnings (`AuthContext.jsx`, `QuizReview.jsx`, `QuizAttempt.jsx`). |
| Prisma schema validation | `npx prisma validate` | `server/` | **PASS** | `schema.prisma` is valid. |
| Prisma migration status | `npx prisma migrate status` | `server/` | **PASS** | 3 migrations found; database schema is up to date. |

> **Test coverage gap:** Automated integration tests, API end-to-end tests, and frontend component/E2E tests are **not** yet implemented beyond `server/tests/auth.register.test.js`.

### Manual Verification Checklists

**Authentication & Authorization**
- [ ] Register as `STUDENT` and verify redirect to `/student` after login.
- [ ] Register as `INSTRUCTOR` and verify redirect to `/instructor` after login.
- [ ] Confirm `POST /api/auth/register` with `role: "ADMIN"` returns `400`.
- [ ] Confirm unauthenticated requests to protected routes return `401` and wrong-role requests return `403`.

**Instructor Workflow**
- [ ] Create, edit, publish, and unpublish a course via `/instructor/courses`.
- [ ] Upload a PDF or DOCX via `/instructor/materials/upload` and confirm status `PROCESSED`.
- [ ] Generate a draft quiz from processed material via `/instructor/quizzes`.
- [ ] Review pending questions (`APPROVED` / `REJECTED`), configure retake policy, and publish once 0 pending remain.

**Student Workflow**
- [ ] Browse published courses, enroll, and download course material.
- [ ] Start a timed quiz, verify shuffled order, select answers (autosave), and submit.
- [ ] Verify score, question-wise review, explanations, and attempt history on `/student/quiz-history`.

**Quiz Expiry & Attempt Limits**
- [ ] Confirm submitting or saving answers after `expiresAt` returns `400` (`Quiz time has expired`).
- [ ] Confirm starting a quiz with `allowRetakes: false` after an existing attempt returns `403`.
- [ ] Confirm starting a quiz after reaching `maxAttempts` returns `403`.
- [ ] Confirm submitting an already submitted attempt returns `409`.

---

## ⚠️ Known Limitations

- **Question editing not implemented:** Instructors can approve or reject `PENDING` questions, not edit question text, options, or explanations in the UI or API.
- **Resumed quiz answers not restored:** `startQuizAttempt` does not currently query or return saved `answers` (or preserve initial shuffle order) when resuming an active `IN_PROGRESS` attempt, even though `QuizAttempt.jsx` reads `data.answers`.
- **Instructor dashboard placeholders:** `Total students` and `AI assessments` stat cards render `-` in `InstructorDashboard.jsx`.
- **Unused `Progress` model:** The `Progress` Prisma model exists in the schema/database, but no backend routes or frontend UI currently read or write it.
- **Legacy `.doc` extraction unavailable:** Upload accepts `.pdf`, `.doc`, and `.docx`, but text extraction is implemented only for PDF and DOCX.
- **Placeholder `sourceExcerpt`:** `aiQuiz.controller.js` currently copies `question.questionText` into `sourceExcerpt` instead of extracting a real citation from the material.
- **Local file storage:** Uploaded materials live on disk under `server/uploads/materials`; ephemeral/multi-instance hosting requires object storage.
- **Unused frontend dependencies:** `framer-motion` and `recharts` are installed in `client/package.json` but not currently imported.
- **No custom global error handler:** Unhandled errors passed to `next(error)` rely on Express 5's default error handler.
- **Debug logs & duplicated check:** `quizAttempt.controller.js` contains `console.log` statements and a duplicated retake-policy check block.
- **Pre-existing ESLint issues:** `npm run lint` in `client/` currently reports 5 errors and 3 warnings.
- **AI grounding & test coverage:** AI outputs are not independently fact-checked, and automated testing covers only registration validation/controller logic.
- **Root `src/` directory:** Contains empty scaffold subdirectories from initial project setup.

---

## 🛣️ Future Improvements

- Return saved `answers` (and persist question/option order) when resuming an active quiz attempt.
- Implement live `Total students` and `AI assessments` counts on the instructor dashboard.
- Wire up course `Progress` tracking endpoints and UI.
- Add question editing before approval and real source-excerpt citations from course materials.
- Add a global Express error-handling middleware and clean up duplicate retake-policy check / debug logs.
- Fix the 5 ESLint errors and 3 warnings in `client/` and add a `"test"` script in `server/package.json`.
- Add integration/E2E tests, object storage for uploads, malware scanning, email verification, password reset, refresh-token rotation, Docker setup, and CI/CD.

---

## 📄 License

No license is currently specified in this repository (no `LICENSE` file is present). All rights are reserved by default unless the repository owner adds a license. Contact the owner before reusing or redistributing this project.
