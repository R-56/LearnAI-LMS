
import { Router } from "express";

import {
  getAvailableQuizzes,
  startQuizAttempt,
  submitQuizAttempt,
  getQuizAttemptResult,
  getQuizAttemptHistory,
  saveQuizAnswer

} from "../controllers/quizAttempt.controller.js";
import {
  authenticate,
  authorize
} from "../middleware/auth.middleware.js";

const router = Router();
router.patch(
  "/:attemptId/answer",
  authenticate,
  authorize("STUDENT"),
  saveQuizAnswer
);

router.get(
  "/history",
  authenticate,
  authorize("STUDENT"),
  getQuizAttemptHistory
);
router.get(
  "/available",
  authenticate,
  authorize("STUDENT"),
  getAvailableQuizzes
);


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
