import quizAttemptRoutes from "./routes/quizAttempt.routes.js";
import quizReviewRoutes from "./routes/quizReview.routes.js";
import aiQuizRoutes from "./routes/aiQuiz.routes.js";
import materialRoutes from "./routes/material.routes.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import courseRoutes from "./routes/course.routes.js";
import enrollmentRoutes from "./routes/enrollment.routes.js";

const app = express();

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));
app.use("/api/materials", materialRoutes);
app.use("/api/ai-quizzes", aiQuizRoutes);
app.use("/api/quiz-review", quizReviewRoutes);
app.use("/api/quiz-attempts", quizAttemptRoutes);

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/courses", courseRoutes);
app.use("/api/enrollments", enrollmentRoutes);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "LearnAI LMS API is running"
  });
});

export default app;
