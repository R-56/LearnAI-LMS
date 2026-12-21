import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { generateCourseQuiz } from "../controllers/aiQuiz.controller.js";

const router = Router();

// Generate AI quiz from uploaded course material
router.post(
  "/courses/:courseId/materials/:materialId/generate",
  authenticate,
  authorize("INSTRUCTOR"),
  generateCourseQuiz
);

export default router;
