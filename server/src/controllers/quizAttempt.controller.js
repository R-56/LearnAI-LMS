import { prisma } from "../config/prisma.js";

const shuffleArray = (items) => {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

// List published quizzes for courses the authenticated student is enrolled in.
export const getAvailableQuizzes = async (req, res, next) => {
  try {
    const quizzes = await prisma.quiz.findMany({
      where: {
        status: "PUBLISHED",
        course: {
          status: "PUBLISHED",
          enrollments: {
            some: { studentId: req.user.id }
          }
        }
      },
      select: {
        id: true,
        title: true,
        description: true,
        durationMinutes: true,
        createdAt: true,
        course: {
          select: { id: true, title: true }
        },
        _count: {
          select: {
            questions: {
              where: { status: "APPROVED" }
            }
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    return res.status(200).json({
      success: true,
      count: quizzes.length,
      data: quizzes
    });
  } catch (error) {
    next(error);
  }
};

const buildResumePayload = (quiz, activeAttempt, savedAnswers = []) => {
  const resumeQuestions = quiz.questions.map((question) => ({
    id: question.id,
    text: question.text,
    points: question.points,
    options: question.options.map((option) => ({
      id: option.id,
      text: option.text
    }))
  }));

  const totalPoints = quiz.questions.reduce(
    (sum, question) => sum + question.points,
    0
  );

  return {
    attemptId: activeAttempt.id,
    quizId: quiz.id,
    title: quiz.title,
    durationMinutes: quiz.durationMinutes,
    startedAt: activeAttempt.startedAt,
    expiresAt: activeAttempt.expiresAt,
    totalQuestions: resumeQuestions.length,
    totalPoints,
    questions: resumeQuestions,
    answers: savedAnswers,
    resumed: true
  };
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

    const lockKey = `${studentId}:${quizId}`;

    let outcome;
    try {
      outcome = await prisma.$transaction(async (tx) => {
        // Serialize concurrent start attempts for the same (studentId, quizId).
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))::text AS locked`;

        // Check existing attempts
        const attempts = await tx.quizAttempt.findMany({
          where: {
            studentId,
            quizId
          },
          orderBy: {
            startedAt: "desc"
          }
        });

        // Mark expired attempts before checking active attempts
        const currentTime = new Date();
        const expiredAttempts = attempts.filter(
          (item) =>
            item.status === "IN_PROGRESS" &&
            item.expiresAt <= currentTime
        );

        if (expiredAttempts.length > 0) {
          await tx.quizAttempt.updateMany({
            where: {
              id: {
                in: expiredAttempts.map((item) => item.id)
              },
              status: "IN_PROGRESS"
            },
            data: {
              status: "EXPIRED"
            }
          });
        }

        // Prevent duplicate active attempts
        const activeAttempt = attempts.find(
          (item) =>
            item.status === "IN_PROGRESS" &&
            item.expiresAt > currentTime
        );

        if (activeAttempt) {
          const savedAnswers = await tx.answer.findMany({
            where: { attemptId: activeAttempt.id },
            select: {
              questionId: true,
              selectedOptionId: true
            }
          });

          return {
            statusCode: 200,
            message: "Existing quiz attempt resumed successfully",
            data: buildResumePayload(quiz, activeAttempt, savedAnswers)
          };
        }

        // Enforce retake policy
        if (attempts.length > 0 && !quiz.allowRetakes) {
          return {
            statusCode: 403,
            error: "Retakes are not allowed for this quiz."
          };
        }

        if (attempts.length >= quiz.maxAttempts) {
          return {
            statusCode: 403,
            error: `Maximum attempts reached. You can attempt this quiz only ${quiz.maxAttempts} time(s).`
          };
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

        const attempt = await tx.quizAttempt.create({
          data: {
            studentId,
            quizId,
            status: "IN_PROGRESS",
            startedAt: now,
            expiresAt,
            totalPoints
          }
        });

        return {
          statusCode: 201,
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
        };
      });
    } catch (error) {
      // Defensive fallback if the partial unique index rejects a concurrent insert.
      if (error?.code === "P2002") {
        const existingActive = await prisma.quizAttempt.findFirst({
          where: {
            studentId,
            quizId,
            status: "IN_PROGRESS",
            expiresAt: { gt: new Date() }
          },
          orderBy: { startedAt: "desc" }
        });

        if (existingActive) {
          const savedAnswers = await prisma.answer.findMany({
            where: { attemptId: existingActive.id },
            select: {
              questionId: true,
              selectedOptionId: true
            }
          });

          return res.status(200).json({
            success: true,
            message: "Existing quiz attempt resumed successfully",
            data: buildResumePayload(quiz, existingActive, savedAnswers)
          });
        }
      }

      throw error;
    }

    if (outcome.error) {
      return res.status(outcome.statusCode).json({
        success: false,
        message: outcome.error
      });
    }

    return res.status(outcome.statusCode).json({
      success: true,
      message: outcome.message,
      data: outcome.data
    });

  } catch (error) {
    next(error);
  }
};


export const saveQuizAnswer = async (req, res, next) => {
  try {
    const { attemptId } = req.params;
    const { questionId, selectedOptionId } = req.body;
    const studentId = req.user.id;

    if (
      typeof questionId !== "string" ||
      (selectedOptionId !== null &&
        typeof selectedOptionId !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid answer format"
      });
    }

    const attempt = await prisma.quizAttempt.findFirst({
      where: {
        id: attemptId,
        studentId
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
        message: "This attempt is no longer active"
      });
    }

    if (new Date() > attempt.expiresAt) {
      return res.status(400).json({
        success: false,
        message: "Quiz time has expired"
      });
    }

    const question = await prisma.question.findFirst({
      where: {
        id: questionId,
        quizId: attempt.quizId,
        status: "APPROVED"
      },
      include: {
        options: {
          select: { id: true }
        }
      }
    });

    if (!question) {
      return res.status(400).json({
        success: false,
        message: "Invalid question"
      });
    }

    if (
      selectedOptionId !== null &&
      !question.options.some(
        option => option.id === selectedOptionId
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Selected option does not belong to this question"
      });
    }

    const answer = await prisma.answer.upsert({
      where: {
        attemptId_questionId: {
          attemptId,
          questionId
        }
      },
      create: {
        attemptId,
        questionId,
        selectedOptionId,
        isCorrect: false,
        awardedPoints: 0
      },
      update: {
        selectedOptionId,
        isCorrect: false,
        awardedPoints: 0
      }
    });

    return res.status(200).json({
      success: true,
      message: "Answer saved successfully",
      data: {
        questionId: answer.questionId,
        selectedOptionId: answer.selectedOptionId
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
        answers: {
          select: {
            questionId: true,
            selectedOptionId: true
          }
        },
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

    const existingAnswerMap = new Map(
      (attempt.answers || []).map((answer) => [
        answer.questionId,
        answer.selectedOptionId
      ])
    );

    const answerRecords = attempt.quiz.questions.map(question => {
      const submittedAnswer = answers.find(
        answer => answer.questionId === question.id
      );

      // Preserve saved DB answer if question is omitted; honor explicit null to clear.
      const selectedOptionId =
        submittedAnswer !== undefined
          ? submittedAnswer.selectedOptionId
          : (existingAnswerMap.get(question.id) ?? null);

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

     await Promise.all(
  answerRecords.map(answer =>
    tx.answer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: answer.attemptId,
          questionId: answer.questionId
        }
      },
      create: answer,
      update: {
        selectedOptionId: answer.selectedOptionId,
        isCorrect: answer.isCorrect,
        awardedPoints: answer.awardedPoints
      }
    })
  )
);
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
    const studentId = req.user.id;

    const attempt = await prisma.quizAttempt.findFirst({
      where: {
        id: attemptId,
        studentId,
      },
      include: {
        quiz: {
          select: {
            id: true,
            title: true,
            durationMinutes: true,
            allowRetakes: true,
            maxAttempts: true,
          },
        },
        answers: {
          include: {
            question: {
              include: {
                options: {
                  select: {
                    id: true,
                    text: true,
                    isCorrect: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!attempt) {
      return res.status(404).json({
        success: false,
        message: "Quiz attempt not found",
      });
    }

    if (attempt.status !== "SUBMITTED") {
      return res.status(409).json({
        success: false,
        message: "Result is available after quiz submission",
      });
    }

    // Count all attempts made by this student for this quiz.
    const attemptsUsed = await prisma.quizAttempt.count({
      where: {
        studentId,
        quizId: attempt.quizId,
      },
    });

    const remainingAttempts = Math.max(
      0,
      attempt.quiz.maxAttempts - attemptsUsed
    );

    const canRetake =
      attempt.quiz.allowRetakes === true &&
      attemptsUsed < attempt.quiz.maxAttempts;

    const review = attempt.answers.map((answer) => {
      const correctOption = answer.question.options.find(
        (option) => option.isCorrect
      );

      const selectedOption = answer.question.options.find(
        (option) => option.id === answer.selectedOptionId
      );

      return {
        questionId: answer.questionId,
        question: answer.question.text,
        selectedAnswer: selectedOption?.text ?? null,
        correctAnswer: correctOption?.text ?? null,
        isCorrect: answer.isCorrect,
        awardedPoints: answer.awardedPoints,
        totalPoints: answer.question.points,
        explanation: answer.question.explanation,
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
        percentage:
          attempt.totalPoints > 0
            ? Math.round(
                (attempt.score / attempt.totalPoints) * 100
              )
            : 0,
        submittedAt: attempt.submittedAt,
        review,

        // Retake information
        allowRetakes: attempt.quiz.allowRetakes,
        maxAttempts: attempt.quiz.maxAttempts,
        attemptsUsed,
        remainingAttempts,
        canRetake,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get quiz attempt history for authenticated student
export const getQuizAttemptHistory = async (req, res, next) => {
  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: {
        studentId: req.user.id,
        status: "SUBMITTED"
      },
      select: {
        id: true,
        status: true,
        score: true,
        totalPoints: true,
        startedAt: true,
        submittedAt: true,
        quiz: {
          select: {
            id: true,
            title: true,
            durationMinutes: true,
            course: {
              select: {
                title: true
              }
            }
          }
        }
      },
      orderBy: {
        submittedAt: "desc"
      }
    });

    const data = attempts.map((attempt) => ({
      attemptId: attempt.id,
      quiz: attempt.quiz,
      status: attempt.status,
      score: attempt.score,
      totalPoints: attempt.totalPoints,
      percentage: attempt.totalPoints > 0
        ? Math.round((attempt.score / attempt.totalPoints) * 100)
        : 0,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt
    }));

    return res.status(200).json({
      success: true,
      count: data.length,
      data
    });

  } catch (error) {
    next(error);
  }
};

