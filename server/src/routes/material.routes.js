import { Router } from "express";
import {
  uploadCourseMaterial,
  getCourseMaterials,
  downloadCourseMaterial
} from "../controllers/material.controller.js";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import { uploadMaterial } from "../middleware/upload.middleware.js";

const router = Router();

router.post(
  "/courses/:courseId",
  authenticate,
  authorize("INSTRUCTOR"),
  uploadMaterial.single("file"),
  uploadCourseMaterial
);

router.get(
  "/courses/:courseId",
  authenticate,
  authorize("INSTRUCTOR", "STUDENT"),
  getCourseMaterials
);

router.get(
  "/:materialId/download",
  authenticate,
  authorize("INSTRUCTOR", "STUDENT"),
  downloadCourseMaterial
);

export default router;
