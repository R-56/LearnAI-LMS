
import { prisma } from "../config/prisma.js";
import { generateQuizQuestions } from "../services/aiQuiz.service.js";

export const generateCourseQuiz = async (req, res, next) => {
  try {
    const { courseId, materialId } = req.params;

    const {
      title,
      description,
      numberOfQuestions = 5,
      difficulty = "MEDIUM",
      durationMinutes = 15
    } = req.body;

    // Validate request
    if (!title || title.trim().length < 3 || title.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Quiz title must contain 3 to 150 characters"
      });
    }

    if (
      !Number.isInteger(numberOfQuestions) ||
      numberOfQuestions < 1 ||
      numberOfQuestions > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Number of questions must be between 1 and 20"
      });
    }

    if (!["EASY", "MEDIUM", "HARD"].includes(difficulty)) {
      return res.status(400).json({
        success: false,
        message: "Invalid difficulty level"
      });
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < 1 ||
      durationMinutes > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Duration must be between 1 and 180 minutes"
      });
    }

    // Verify instructor owns the course
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        instructorId: req.user.id
      }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found or access denied"
      });
    }

    // Verify uploaded material belongs to this course
    const material = await prisma.studyMaterial.findFirst({
      where: {
        id: materialId,
        courseId,
        status: "PROCESSED"
      }
    });

    if (!material || !material.extractedText?.trim()) {
      return res.status(404).json({
        success: false,
        message: "Processed study material not found"
      });
    }

    // Generate questions using Gemini
    const generatedQuestions = await generateQuizQuestions({
      extractedText: material.extractedText,
      numberOfQuestions,
      difficulty
    });

    // Save quiz and questions in a database transaction
    const quiz = await prisma.$transaction(async (tx) => {
      return tx.quiz.create({
        data: {
          title: title.trim(),
          description: description?.trim() || null,
          durationMinutes,
          status: "DRAFT",
          courseId,
          questions: {
            create: generatedQuestions.map((question) => ({
              text: question.questionText,
              explanation: question.explanation || null,
              sourceExcerpt: question.questionText,
              status: "PENDING",
              points: 1,
              sourceMaterialId: materialId,
              options: {
                create: question.options.map((option) => ({
                  text: option.text,
                  isCorrect: option.isCorrect
                }))
              }
            }))
          }
        },
        include: {
          questions: {
            include: {
              options: true
            }
          }
        }
      });
    });

    return res.status(201).json({
      success: true,
      message: "AI quiz generated. Instructor approval is required.",
      data: quiz
    });

  } catch (error) {
    console.error("AI Quiz Generation Error:", error.message);
    next(error);
  }
};
