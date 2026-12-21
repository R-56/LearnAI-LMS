import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../config/prisma.js";
import { extractDocumentText } from "../services/document.service.js";

const uploadDirectory = path.resolve("uploads/materials");

export const uploadCourseMaterial = async (req, res, next) => {
  let uploadedFilePath;

  try {
    const { courseId } = req.params;
    const title = req.body.title?.trim();

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a PDF or DOCX file"
      });
    }

    uploadedFilePath = req.file.path;

    if (!title || title.length < 2 || title.length > 150) {
      await fs.unlink(uploadedFilePath).catch(() => {});
      return res.status(400).json({
        success: false,
        message: "Title must contain between 2 and 150 characters"
      });
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true }
    });

    if (!course) {
      await fs.unlink(uploadedFilePath).catch(() => {});
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    if (course.instructorId !== req.user.id) {
      await fs.unlink(uploadedFilePath).catch(() => {});
      return res.status(403).json({
        success: false,
        message: "You can upload materials only to your own courses"
      });
    }

    const extractedText = await extractDocumentText(uploadedFilePath);

    const material = await prisma.studyMaterial.create({
      data: {
        title,
        originalName: req.file.originalname,
        filePath: path.relative(process.cwd(), uploadedFilePath),
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        extractedText,
        status: "PROCESSED",
        courseId
      },
      select: {
        id: true,
        title: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        courseId: true,
        createdAt: true
      }
    });

    return res.status(201).json({
      success: true,
      message: "Study material uploaded and processed successfully",
      data: material
    });
  } catch (error) {
    if (uploadedFilePath) {
      await fs.unlink(uploadedFilePath).catch(() => {});
    }
    next(error);
  }
};

export const getCourseMaterials = async (req, res, next) => {
  try {
    const { courseId } = req.params;

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found"
      });
    }

    const isInstructor = req.user.role === "INSTRUCTOR" &&
      course.instructorId === req.user.id;

    const isEnrolled = req.user.role === "STUDENT"
      ? await prisma.enrollment.findUnique({
          where: {
            studentId_courseId: {
              studentId: req.user.id,
              courseId
            }
          }
        })
      : null;

    if (!isInstructor && !isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "Enroll in this course to access its materials"
      });
    }

    const materials = await prisma.studyMaterial.findMany({
      where: { courseId },
      select: {
        id: true,
        title: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        status: true,
        createdAt: true
      },
      orderBy: { createdAt: "desc" }
    });

    return res.status(200).json({
      success: true,
      count: materials.length,
      data: materials
    });
  } catch (error) {
    next(error);
  }
};

export const downloadCourseMaterial = async (req, res, next) => {
  try {
    const material = await prisma.studyMaterial.findUnique({
      where: { id: req.params.materialId },
      include: {
        course: {
          select: {
            instructorId: true
          }
        }
      }
    });

    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Material not found"
      });
    }

    const isInstructor = req.user.role === "INSTRUCTOR" &&
      material.course.instructorId === req.user.id;

    const isEnrolled = req.user.role === "STUDENT"
      ? await prisma.enrollment.findUnique({
          where: {
            studentId_courseId: {
              studentId: req.user.id,
              courseId: material.courseId
            }
          }
        })
      : null;

    if (!isInstructor && !isEnrolled) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to download this material"
      });
    }

    const absolutePath = path.resolve(process.cwd(), material.filePath);
    const relativePath = path.relative(uploadDirectory, absolutePath);

    if (
      relativePath.startsWith("..") ||
      path.isAbsolute(relativePath)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid material file path"
      });
    }

    await fs.access(absolutePath);

    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.download(
      absolutePath,
      material.originalName,
      (error) => {
        if (error && !res.headersSent) {
          next(error);
        }
      }
    );
  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({
        success: false,
        message: "Material file is missing from storage"
      });
    }
    next(error);
  }
};
