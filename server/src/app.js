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

const DEV_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174"
];

export const buildAllowedOrigins = ({
  clientUrl = process.env.CLIENT_URL,
  nodeEnv = process.env.NODE_ENV
} = {}) => {
  const allowed = new Set();

  if (typeof clientUrl === "string" && clientUrl.trim()) {
    for (const rawOrigin of clientUrl.split(",")) {
      const candidate = rawOrigin.trim();
      if (!candidate || candidate === "*") continue;

      try {
        const parsed = new URL(candidate);
        if (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          parsed.pathname === "/" &&
          !parsed.search &&
          !parsed.hash
        ) {
          allowed.add(parsed.origin);
        }
      } catch {
        // Ignore invalid origin entries safely.
      }
    }
  }

  if (nodeEnv !== "production") {
    for (const origin of DEV_ALLOWED_ORIGINS) {
      allowed.add(origin);
    }
  }

  return allowed;
};

export const createCorsOptions = (envOptions) => {
  let cachedKey = null;
  let cachedAllowed = null;

  return {
    origin: (origin, callback) => {
      // Allow requests without an Origin header (CLI, server-to-server, health checks).
      if (!origin) {
        return callback(null, true);
      }

      const clientUrl =
        envOptions && Object.prototype.hasOwnProperty.call(envOptions, "clientUrl")
          ? envOptions.clientUrl
          : process.env.CLIENT_URL;
      const nodeEnv =
        envOptions && Object.prototype.hasOwnProperty.call(envOptions, "nodeEnv")
          ? envOptions.nodeEnv
          : process.env.NODE_ENV;
      const cacheKey = `${nodeEnv ?? ""}\0${clientUrl ?? ""}`;

      if (cacheKey !== cachedKey) {
        cachedAllowed = buildAllowedOrigins({ clientUrl, nodeEnv });
        cachedKey = cacheKey;
      }

      if (cachedAllowed.has(origin)) {
        return callback(null, true);
      }

      // Omit Access-Control-Allow-Origin without throwing a 500 error.
      return callback(null, false);
    }
  };
};

app.use(cors(createCorsOptions()));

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
