
import { Router } from "express";

import {
  startQuizAttempt,
  submitQuizAttempt,
  getQuizAttemptResult
} from "../controllers/quizAttempt.controller.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/:quizId/start",
  authenticate,
  authorize("STUDENT"),
  startQuizAttempt
);
router.post(
  "/:attemptId/submit",
  authenticate,
  authorize("STUDENT"),
  submitQuizAttempt
);
router.get(
  "/:attemptId/result",
  authenticate,
  authorize("STUDENT"),
  getQuizAttemptResult
);
export default router;
