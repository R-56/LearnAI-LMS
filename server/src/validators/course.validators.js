import { z } from "zod";

export const createCourseSchema = z.object({
  title: z.string().trim().min(3).max(150),

  description: z.string().trim().min(10).max(5000),

  category: z.string().trim().max(100).optional()
});

export const updateCourseSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),

  description: z.string().trim().min(10).max(5000).optional(),

  category: z.string().trim().max(100).nullable().optional()
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: "At least one field is required" }
);
