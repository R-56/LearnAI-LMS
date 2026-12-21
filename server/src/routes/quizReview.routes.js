
import { Router } from "express";

import {
  getQuizQuestionsForReview,
  reviewQuizQuestion,
  publishQuiz
} from "../controllers/quizReview.controller.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.middleware.js";

const router = Router();

router.get(
  "/:quizId/review",
  authenticate,
  authorize("INSTRUCTOR"),
  getQuizQuestionsForReview
);

router.patch(
  "/:quizId/questions/:questionId/review",
  authenticate,
  authorize("INSTRUCTOR"),
  reviewQuizQuestion
);

router.patch(
  "/:quizId/publish",
  authenticate,
  authorize("INSTRUCTOR"),
  publishQuiz
);

export default router;
