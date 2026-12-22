# LearnAI-LMS
An AI-powered Learning Management System (LMS) built with React, Node.js, Express, and PostgreSQL. Features include course management, student assessments, quiz history, and configurable quiz retake policies.
# LearnAI-LMS 🚀
### AI-Powered Learning Management & Assessment Platform

LearnAI-LMS is a full-stack Learning Management System designed to make online learning and assessment more interactive, organized, and intelligent. It enables instructors to manage courses, upload learning materials, generate AI-powered quizzes, and review questions before publication. Students can enroll in courses, attempt assessments, track their results, and review their quiz history.

---

## ✨ Key Features

### 🔐 Authentication & Authorization
- Student and Instructor registration and login.
- Role-based access control.
- Protected routes and authenticated API requests.
- Secure password hashing and JWT-based authentication.

### 📚 Course Management
- Create and manage courses.
- Publish and unpublish courses.
- Browse published courses.
- Student course enrollment.
- Instructor course dashboard.

### 📄 Study Material Management
- Upload PDF and DOCX study materials.
- Extract text from uploaded documents.
- View available course materials.
- Authorized material downloads.

### 🤖 AI-Powered Quiz Generation
- Generate multiple-choice questions from uploaded course materials.
- Google Gemini API integration.
- Configure question count, difficulty, and duration.
- AI-generated questions are saved as drafts.
- Instructors review and approve questions before publishing.

### 📝 Online Quiz & Assessment
- Available quizzes for enrolled students.
- Timed quiz attempts.
- Question navigation and answer selection.
- Automatic evaluation and scoring.
- Detailed quiz results and answer review.
- Configurable quiz retake policies.

### 📊 Quiz History
- View previous quiz attempts.
- Track scores and percentages.
- Review assessment performance.
- Access detailed results for submitted attempts.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS 4 |
| Routing | React Router |
| HTTP Client | Axios |
| UI & Animation | Lucide React, Framer Motion |
| Charts | Recharts |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| AI Integration | Google Gemini API |
| Authentication | JWT, bcryptjs |
| Document Processing | pdf-parse, Mammoth |
| File Upload | Multer |
| Security | Helmet, CORS, Express Rate Limit |
| Version Control | Git and GitHub |

---

## 🏗️ Project Architecture

```text
LearnAI-LMS/
│
├── client/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       │   └── common/
│       ├── context/
│       ├── layouts/
│       ├── pages/
│       │   ├── auth/
│       │   ├── courses/
│       │   ├── instructor/
│       │   └── student/
│       ├── services/
│       ├── App.jsx
│       └── main.jsx
│
├── server/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── routes
