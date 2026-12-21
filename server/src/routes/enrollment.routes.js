import { Router } from "express";

import {
  enrollInCourse,
  getMyEnrollments
} from "../controllers/enrollment.controller.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.middleware.js";

const router = Router();

router.post(
  "/:courseId",
  authenticate,
  authorize("STUDENT"),
  enrollInCourse
);

router.get(
  "/my-courses",
  authenticate,
  authorize("STUDENT"),
  getMyEnrollments
);

export default router;
