
import { prisma } from "../config/prisma.js";

const shuffleArray = (items) => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

// Student starts a published quiz
export const startQuizAttempt = async (req, res, next) => {
  try {
    const { quizId } = req.params;
    const studentId = req.user.id;

    // Verify quiz is published and student is enrolled
    const quiz = await prisma.quiz.findFirst({
      where: {
        id: quizId,
        status: "PUBLISHED",
        course: {
          status: "PUBLISHED",
          enrollments: {
            some: { studentId }
          }
        }
      },
      include: {
        questions: {
          where: { status: "APPROVED" },
          include: {
            options: {
              select: {
                id: true,
                text: true
              }
            }
          }
        }
      }
    });

    if (!quiz) {
      return res.status(404).json({
        success: false,
        message: "Published quiz not found or you are not enrolled in this course"
      });
    }

    if (quiz.questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: "This quiz has no approved questions"
      });
    }

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + quiz.durationMinutes * 60 * 1000
    );

    const questions = quiz.shuffleQuestions
      ? shuffleArray(quiz.questions)
      : quiz.questions;

    const safeQuestions = questions.map((question) => ({
      id: question.id,
      text: question.text,
      points: question.points,
      options: quiz.shuffleOptions
        ? shuffleArray(question.options)
        : question.options
    }));

    const totalPoints = quiz.questions.reduce(
      (sum, question) => sum + question.points,
      0
    );

    const attempt = await prisma.quizAttempt.create({
      data: {
        studentId,
        quizId,
        status: "IN_PROGRESS",
        startedAt: now,
        expiresAt,
        totalPoints
      }
    });

    return res.status(201).json({
      success: true,
      message: "Quiz started successfully",
      data: {
        attemptId: attempt.id,
        quizId,
        title: quiz.title,
        durationMinutes: quiz.durationMinutes,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        totalQuestions: safeQuestions.length,
        totalPoints,
        questions: safeQuestions
      }
    });
  } catch (error) {
    next(error);
  }
};

export const submitQuizAttempt = async (req, res, next) => {
  try {
    const { attemptId } = req.params;
    const { answers } = req.body;

    if (!Array.isArray(answers)) {
      return res.status(400).json({
        success: false,
        message: "Answers must be an array"
      });
    }

    const attempt = await prisma.quizAttempt.findFirst({
      where: {
        id: attemptId,
        studentId: req.user.id
      },
      include: {
        quiz: {
          include: {
            questions: {
              where: { status: "APPROVED" },
              include: { options: true }
            }
          }
        }
      }
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Quiz attempt not found"
      });
    }

    if (attempt.status !== "IN_PROGRESS") {
      return res.status(409).json({
        success: false,
        message: "This quiz attempt has already been submitted"
      });
    }

    const now = new Date();

    if (now > attempt.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "Quiz time has expired"
      });
    }

    const questionMap = new Map(
      attempt.quiz.questions.map(q => [q.id, q])
    );

    const submittedQuestionIds = new Set();

    for (const answer of answers) {
      if (
        !answer ||
        typeof answer.questionId !== "string" ||
        (answer.selectedOptionId !== null &&
          typeof answer.selectedOptionId !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid answer format"
        });
      }

      if (submittedQuestionIds.has(answer.questionId)) {
        return res.status(400).json({
          success: false,
          message: "Duplicate question answers are not allowed"
        });
      }

      submittedQuestionIds.add(answer.questionId);

      const question = questionMap.get(answer.questionId);

      if (!question) {
        return res.status(400).json({
          success: false,
          message: "Invalid question in submission"
        });
      }

      if (
        answer.selectedOptionId !== null &&
        !question.options.some(
          option => option.id === answer.selectedOptionId
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Selected option does not belong to this question"
        });
      }
    }

    const answerRecords = attempt.quiz.questions.map(question => {
      const submittedAnswer = answers.find(
        answer => answer.questionId === question.id
      );

      const selectedOptionId =
        submittedAnswer?.selectedOptionId ?? null;

      const selectedOption = question.options.find(
        option => option.id === selectedOptionId
      );

      const isCorrect = selectedOption?.isCorrect === true;

      return {
        attemptId,
        questionId: question.id,
        selectedOptionId,
        isCorrect,
        awardedPoints: isCorrect ? question.points : 0
      };
    });

    const score = answerRecords.reduce(
      (total, answer) => total + answer.awardedPoints,
      0
    );

    const correctAnswers = answerRecords.filter(
      answer => answer.isCorrect
    ).length;

    const result = await prisma.$transaction(async (tx) => {
      // Atomically prevent duplicate submissions and late submissions.
      const claim = await tx.quizAttempt.updateMany({
        where: {
          id: attemptId,
          studentId: req.user.id,
          status: "IN_PROGRESS",
          expiresAt: { gte: now }
        },
        data: {
          status: "SUBMITTED",
          submittedAt: now,
          score
        }
      });

      if (claim.count !== 1) {
        throw new Error("ATTEMPT_ALREADY_SUBMITTED_OR_EXPIRED");
      }

      await tx.answer.createMany({
        data: answerRecords
      });

      return tx.quizAttempt.findUnique({
        where: { id: attemptId },
        select: {
          id: true,
          status: true,
          score: true,
          totalPoints: true,
          submittedAt: true,
          answers: {
            select: {
              questionId: true,
              selectedOptionId: true,
              isCorrect: true,
              awardedPoints: true
            }
          }
        }
      });
    });

    return res.status(200).json({
      success: true,
      message: "Quiz submitted successfully",
      data: {
        ...result,
        correctAnswers,
        totalQuestions: answerRecords.length,
        percentage: result.totalPoints > 0
          ? Math.round((score / result.totalPoints) * 100)
          : 0
      }
    });

  } catch (error) {
    if (error.message === "ATTEMPT_ALREADY_SUBMITTED_OR_EXPIRED") {
      return res.status(409).json({
        success: false,
        message: "Attempt already submitted or time expired"
      });
    }

    next(error);
  }
};

export const getQuizAttemptResult = async (req, res, next) => {
  try {
    const { attemptId } = req.params;

    const attempt = await prisma.quizAttempt.findFirst({
      where: {
        id: attemptId,
        studentId: req.user.id
      },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            durationMinutes: true
          }
        },
        answers: {
          include: {
            question: {
              include: {
                options: {
                  select: {
                    id: true,
                    text: true,
                    isCorrect: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Quiz attempt not found"
      });
    }

    if (attempt.status !== "SUBMITTED") {
      return res.status(409).json({
        success: false,
        message: "Result is available after quiz submission"
      });
    }

    const review = attempt.answers.map(answer => {
      const correctOption = answer.question.options.find(
        option => option.isCorrect
      );

      const selectedOption = answer.question.options.find(
        option => option.id === answer.selectedOptionId
      );

      return {
        questionId: answer.questionId,
        question: answer.question.text,
        selectedAnswer: selectedOption?.text ?? null,
        correctAnswer: correctOption?.text ?? null,
        isCorrect: answer.isCorrect,
        awardedPoints: answer.awardedPoints,
        totalPoints: answer.question.points,
        explanation: answer.question.explanation
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        attemptId: attempt.id,
        quiz: attempt.quiz,
        status: attempt.status,
        score: attempt.score,
        totalPoints: attempt.totalPoints,
        percentage: attempt.totalPoints > 0
          ? Math.round(
              (attempt.score / attempt.totalPoints) * 100
            )
          : 0,
        submittedAt: attempt.submittedAt,
        review
      }
    });

  } catch (error) {
    next(error);
  }
};
