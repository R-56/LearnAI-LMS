import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  register,
  login,
  getProfile
} from "../controllers/auth.controller.js";

import {
  authenticate
} from "../middleware/auth.middleware.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get("/me", authenticate, getProfile);

export default router;
