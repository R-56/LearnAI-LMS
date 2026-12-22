import { Router } from "express";

import {
  createCourse,
  updateCourse,
  publishCourse,
  unpublishCourse,
  getPublishedCourses,
  getCourseById,
  getMyCourses
} from "../controllers/course.controller.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.middleware.js";

const router = Router();

// Public course catalogue
router.get("/", getPublishedCourses);

// Instructor-only operations

router.get(
  "/my",
  authenticate,
  authorize("INSTRUCTOR"),
  getMyCourses
);

router.post(
  "/",
  authenticate,
  authorize("INSTRUCTOR"),
  createCourse
);

router.put(
  "/:id",
  authenticate,
  authorize("INSTRUCTOR"),
  updateCourse
);

router.patch(
  "/:id/publish",
  authenticate,
  authorize("INSTRUCTOR"),
  publishCourse
);

router.patch(
  "/:id/unpublish",
  authenticate,
  authorize("INSTRUCTOR"),
  unpublishCourse
);

// Authenticated course details
router.get("/:id", authenticate, getCourseById);

export default router;
// eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzMjM3ZjJkYS0yN2YyLTQ1NTMtYWUyOC02YmFhMWY0ZjcwYmIiLCJyb2xlIjoiSU5TVFJVQ1RPUiIsImlhdCI6MTc5Nzg4NDgwNywiZXhwIjoxNzk3ODg4NDA3LCJhdWQiOiJsZWFybmFpLWNsaWVudCIsImlzcyI6ImxlYXJuYWktbG1zIn0.wIi-4P_FanTcP7shUw9lO8GYYSDX4sS577qfqhNjOjs