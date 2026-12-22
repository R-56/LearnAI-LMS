
import { prisma } from "../config/prisma.js";

// List generated questions for instructor review
export const getQuizQuestionsForReview = async (req, res, next) => {
  try {
    const { quizId } = req.params;

    const quiz = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        course: { instructorId: req.user.id }
      },



      select: {
        id: true,
        title: true,
        status: true,
         allowRetakes: true,
  maxAttempts: true,
        questions: {
          orderBy: { createdAt: "asc" },
          include: {
            options: true,
            sourceMaterial: {
              select: { id: true, title: true }
            }
          }
        }
      }
    });

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found or access denied"
      });
    }

    return res.status(200).json({
      success: true,
      data: quiz
    });
  } catch (error) {
    next(error);
  }
};

// Approve or reject an individual question
export const reviewQuizQuestion = async (req, res, next) => {
  try {
    const { quizId, questionId } = req.params;
    const { status } = req.body;

    if (!["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be APPROVED or REJECTED"
      });
    }

    const question = await prisma.question.findFirst({
      where: {
        id: questionId,
        quizId,
        quiz: {
          course: { instructorId: req.user.id }
        }
      },
      include: { options: true }
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found or access denied"
      });
    }

    if (question.status !== "PENDING") {
      return res.status(409).json({
        success: false,
        message: "Only pending questions can be reviewed"
      });
    }

    if (
      question.options.length !== 4 ||
      question.options.filter(option => option.isCorrect).length !== 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Question must have four options and exactly one correct answer"
      });
    }

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: { status },
      include: { options: true }
    });

    return res.status(200).json({
      success: true,
      message: `Question ${status.toLowerCase()} successfully`,
      data: updatedQuestion
    });
  } catch (error) {
    next(error);
  }
};

// Publish quiz
export const publishQuiz = async (req, res, next) => {
  try {
    const { quizId } = req.params;

    const quiz = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        course: { instructorId: req.user.id }
      },
      include: {
        questions: {
          select: { id: true, status: true }
        }
      }
    });

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found or access denied"
      });
    }

    if (quiz.status !== "DRAFT") {
      return res.status(409).json({
        success: false,
        message: "Only draft quizzes can be published"
      });
    }

    const pendingCount = quiz.questions.filter(
      q => q.status === "PENDING"
    ).length;

    const approvedCount = quiz.questions.filter(
      q => q.status === "APPROVED"
    ).length;

    if (quiz.questions.length === 0 || approvedCount === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one approved question is required"
      });
    }

    if (pendingCount > 0) {
      return res.status(400).json({
        success: false,
        message: `${pendingCount} questions are still pending review`
      });
    }

    const publishedQuiz = await prisma.quiz.update({
      where: { id: quizId },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date()
      },
      select: {
        id: true,
        title: true,
        status: true,
        publishedAt: true
      }
    });

    return res.status(200).json({
      success: true,
      message: "Quiz published successfully",
      data: {
        ...publishedQuiz,
        approvedQuestions: approvedCount,
        rejectedQuestions: quiz.questions.length - approvedCount
      }
    });
  } catch (error) {
    next(error);
  }
};
// Update quiz retake policy
export const updateQuizRetakePolicy = async (req, res, next) => {
  try {
    const { quizId } = req.params;
    const { allowRetakes, maxAttempts } = req.body;

    if (typeof allowRetakes !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "allowRetakes must be a boolean"
      });
    }

    if (
      !Number.isInteger(maxAttempts) ||
      maxAttempts < 1 ||
      maxAttempts > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Maximum attempts must be between 1 and 10"
      });
    }

    const quiz = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        course: { instructorId: req.user.id }
      }
    });

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Quiz not found or access denied"
      });
    }

    if (quiz.status !== "DRAFT") {
      return res.status(409).json({
        success: false,
        message: "Retake policy can only be changed while quiz is in draft"
      });
    }

    const updatedQuiz = await prisma.quiz.update({
      where: { id: quizId },
      data: {
        allowRetakes,
        maxAttempts: allowRetakes ? maxAttempts : 1
      },
      select: {
        id: true,
        allowRetakes: true,
        maxAttempts: true
      }
    });

    return res.status(200).json({
      success: true,
      message: "Quiz retake policy updated successfully",
      data: updatedQuiz
    });
  } catch (error) {
    next(error);
  }
};
