import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import dotenv from "dotenv";
import {
  startQuizAttempt,
  saveQuizAnswer,
  submitQuizAttempt
} from "../src/controllers/quizAttempt.controller.js";
import { prisma } from "../src/config/prisma.js";

dotenv.config();

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

describe("CB-2 unit tests: P2002 fallback includes saved answers", () => {
  let originalQuiz;
  let originalAttempt;
  let originalAnswer;
  let originalTransaction;

  beforeEach(() => {
    originalQuiz = prisma.quiz;
    originalAttempt = prisma.quizAttempt;
    originalAnswer = prisma.answer;
    originalTransaction = prisma.$transaction;
  });

  afterEach(() => {
    prisma.quiz = originalQuiz;
    prisma.quizAttempt = originalAttempt;
    prisma.answer = originalAnswer;
    prisma.$transaction = originalTransaction;
    mock.restoreAll();
  });

  it("returns saved answers when P2002 fallback resumes an existing active attempt", async () => {
    prisma.quiz = {
      ...originalQuiz,
      findFirst: mock.fn(async () => ({
        id: "quiz-cb2",
        title: "Resume Test",
        durationMinutes: 15,
        allowRetakes: true,
        maxAttempts: 2,
        shuffleQuestions: false,
        shuffleOptions: false,
        questions: [
          {
            id: "q-1",
            text: "Q1",
            points: 1,
            options: [{ id: "o-1", text: "A" }, { id: "o-2", text: "B" }]
          }
        ]
      }))
    };

    prisma.quizAttempt = {
      ...originalAttempt,
      findFirst: mock.fn(async () => ({
        id: "attempt-cb2",
        studentId: "student-cb2",
        quizId: "quiz-cb2",
        status: "IN_PROGRESS",
        startedAt: new Date(),
        expiresAt: new Date(Date.now() + 600000),
        totalPoints: 1
      }))
    };

    prisma.answer = {
      ...originalAnswer,
      findMany: mock.fn(async () => [{ questionId: "q-1", selectedOptionId: "o-2" }])
    };

    prisma.$transaction = mock.fn(async () => {
      const err = new Error("Unique constraint failed");
      err.code = "P2002";
      throw err;
    });

    const res = createMockRes();
    const next = mock.fn();
    await startQuizAttempt({ params: { quizId: "quiz-cb2" }, user: { id: "student-cb2" } }, res, next);

    assert.equal(next.mock.calls.length, 0);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.resumed, true);
    assert.deepEqual(res.body.data.answers, [{ questionId: "q-1", selectedOptionId: "o-2" }]);
  });
});

describe("CB-2 PostgreSQL integration tests: resume answers, partial submit, explicit null clear & grading", () => {
  const tag = crypto.randomUUID();
  let instructorId;
  let studentId;
  let courseId;
  let quizId;
  let q1;
  let q2;
  let q1Correct;
  let q1Wrong;
  let q2Correct;
  let q2Wrong;

  beforeEach(async () => {
    const instructor = await prisma.user.create({
      data: {
        name: "CB2 Test Instructor",
        email: `cb2-inst-${tag}-${crypto.randomUUID()}@test.local`,
        passwordHash: "hash-not-used",
        role: "INSTRUCTOR"
      }
    });
    instructorId = instructor.id;

    const student = await prisma.user.create({
      data: {
        name: "CB2 Test Student",
        email: `cb2-stu-${tag}-${crypto.randomUUID()}@test.local`,
        passwordHash: "hash-not-used",
        role: "STUDENT"
      }
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        title: "CB2 Test Course",
        description: "Temporary course for quiz resume regression tests.",
        status: "PUBLISHED",
        instructorId
      }
    });
    courseId = course.id;

    await prisma.enrollment.create({ data: { studentId, courseId } });

    const quiz = await prisma.quiz.create({
      data: {
        title: "CB2 Resume Quiz",
        status: "PUBLISHED",
        allowRetakes: false,
        maxAttempts: 1,
        durationMinutes: 15,
        shuffleQuestions: false,
        shuffleOptions: false,
        courseId,
        questions: {
          create: [
            {
              text: "Question 1",
              status: "APPROVED",
              points: 1,
              options: {
                create: [
                  { text: "Q1 Correct", isCorrect: true },
                  { text: "Q1 Wrong", isCorrect: false },
                  { text: "Q1 Wrong 2", isCorrect: false },
                  { text: "Q1 Wrong 3", isCorrect: false }
                ]
              }
            },
            {
              text: "Question 2",
              status: "APPROVED",
              points: 1,
              options: {
                create: [
                  { text: "Q2 Correct", isCorrect: true },
                  { text: "Q2 Wrong", isCorrect: false },
                  { text: "Q2 Wrong 2", isCorrect: false },
                  { text: "Q2 Wrong 3", isCorrect: false }
                ]
              }
            }
          ]
        }
      },
      include: {
        questions: {
          include: { options: true },
          orderBy: { text: "asc" }
        }
      }
    });

    quizId = quiz.id;
    q1 = quiz.questions[0];
    q2 = quiz.questions[1];
    q1Correct = q1.options.find((o) => o.isCorrect).id;
    q1Wrong = q1.options.find((o) => !o.isCorrect).id;
    q2Correct = q2.options.find((o) => o.isCorrect).id;
    q2Wrong = q2.options.find((o) => !o.isCorrect).id;
  });

  afterEach(async () => {
    if (quizId) {
      await prisma.answer.deleteMany({ where: { attempt: { quizId } } }).catch(() => {});
      await prisma.quizAttempt.deleteMany({ where: { quizId } }).catch(() => {});
    }
    if (courseId) await prisma.course.delete({ where: { id: courseId } }).catch(() => {});
    if (studentId) await prisma.user.delete({ where: { id: studentId } }).catch(() => {});
    if (instructorId) await prisma.user.delete({ where: { id: instructorId } }).catch(() => {});
  });

  it("returns previously autosaved answers when resuming an active attempt", async () => {
    const startRes = createMockRes();
    await startQuizAttempt({ params: { quizId }, user: { id: studentId } }, startRes, mock.fn());
    assert.equal(startRes.statusCode, 201);
    const attemptId = startRes.body.data.attemptId;

    const save1 = createMockRes();
    await saveQuizAnswer(
      { params: { attemptId }, user: { id: studentId }, body: { questionId: q1.id, selectedOptionId: q1Correct } },
      save1,
      mock.fn()
    );
    assert.equal(save1.statusCode, 200);

    const save2 = createMockRes();
    await saveQuizAnswer(
      { params: { attemptId }, user: { id: studentId }, body: { questionId: q2.id, selectedOptionId: q2Wrong } },
      save2,
      mock.fn()
    );
    assert.equal(save2.statusCode, 200);

    const resumeRes = createMockRes();
    await startQuizAttempt({ params: { quizId }, user: { id: studentId } }, resumeRes, mock.fn());
    assert.equal(resumeRes.statusCode, 200);
    assert.equal(resumeRes.body.data.resumed, true);
    assert.equal(resumeRes.body.data.attemptId, attemptId);

    const returnedMap = new Map(
      resumeRes.body.data.answers.map((a) => [a.questionId, a.selectedOptionId])
    );
    assert.equal(returnedMap.get(q1.id), q1Correct);
    assert.equal(returnedMap.get(q2.id), q2Wrong);
  });

  it("preserves omitted saved answers on partial submit and grades accurately", async () => {
    const startRes = createMockRes();
    await startQuizAttempt({ params: { quizId }, user: { id: studentId } }, startRes, mock.fn());
    const attemptId = startRes.body.data.attemptId;

    // Autosave Q1 (correct) and Q2 (wrong)
    await saveQuizAnswer(
      { params: { attemptId }, user: { id: studentId }, body: { questionId: q1.id, selectedOptionId: q1Correct } },
      createMockRes(),
      mock.fn()
    );
    await saveQuizAnswer(
      { params: { attemptId }, user: { id: studentId }, body: { questionId: q2.id, selectedOptionId: q2Wrong } },
      createMockRes(),
      mock.fn()
    );

    // Submit only Q2 updated to correct; Q1 is omitted
    const submitRes = createMockRes();
    await submitQuizAttempt(
      {
        params: { attemptId },
        user: { id: studentId },
        body: {
          answers: [{ questionId: q2.id, selectedOptionId: q2Correct }]
        }
      },
      submitRes,
      mock.fn()
    );

    assert.equal(submitRes.statusCode, 200);
    assert.equal(submitRes.body.data.score, 2);
    assert.equal(submitRes.body.data.totalPoints, 2);
    assert.equal(submitRes.body.data.correctAnswers, 2);
    assert.equal(submitRes.body.data.percentage, 100);

    const q1Answer = submitRes.body.data.answers.find((a) => a.questionId === q1.id);
    const q2Answer = submitRes.body.data.answers.find((a) => a.questionId === q2.id);
    assert.equal(q1Answer.selectedOptionId, q1Correct);
    assert.equal(q1Answer.isCorrect, true);
    assert.equal(q2Answer.selectedOptionId, q2Correct);
    assert.equal(q2Answer.isCorrect, true);
  });

  it("honors explicit null to clear a previously saved answer and grades accordingly", async () => {
    const startRes = createMockRes();
    await startQuizAttempt({ params: { quizId }, user: { id: studentId } }, startRes, mock.fn());
    const attemptId = startRes.body.data.attemptId;

    // Autosave Q1 (correct)
    await saveQuizAnswer(
      { params: { attemptId }, user: { id: studentId }, body: { questionId: q1.id, selectedOptionId: q1Correct } },
      createMockRes(),
      mock.fn()
    );

    // Explicitly clear Q1 with null and answer Q2 correctly
    const submitRes = createMockRes();
    await submitQuizAttempt(
      {
        params: { attemptId },
        user: { id: studentId },
        body: {
          answers: [
            { questionId: q1.id, selectedOptionId: null },
            { questionId: q2.id, selectedOptionId: q2Correct }
          ]
        }
      },
      submitRes,
      mock.fn()
    );

    assert.equal(submitRes.statusCode, 200);
    assert.equal(submitRes.body.data.score, 1);
    assert.equal(submitRes.body.data.totalPoints, 2);
    assert.equal(submitRes.body.data.correctAnswers, 1);
    assert.equal(submitRes.body.data.percentage, 50);

    const q1Answer = submitRes.body.data.answers.find((a) => a.questionId === q1.id);
    const q2Answer = submitRes.body.data.answers.find((a) => a.questionId === q2.id);
    assert.equal(q1Answer.selectedOptionId, null);
    assert.equal(q1Answer.isCorrect, false);
    assert.equal(q1Answer.awardedPoints, 0);
    assert.equal(q2Answer.selectedOptionId, q2Correct);
    assert.equal(q2Answer.isCorrect, true);
    assert.equal(q2Answer.awardedPoints, 1);
  });
});
