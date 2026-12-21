
import express from "express";
import { testDatabaseConnection } from "../config/db.js";

const router = express.Router();

router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "LearnAI API is running",
    environment: process.env.NODE_ENV || "development"
  });
});

router.get("/db", async (req, res) => {
  try {
    const database = await testDatabaseConnection();

    res.status(200).json({
      success: true,
      message: "PostgreSQL connected successfully",
      database: database.database_name,
      timestamp: database.current_time
    });
  } catch (error) {
    console.error("Database health check:", error.message);

    res.status(503).json({
      success: false,
      message: "Database connection failed"
    });
  }
});

export default router;
