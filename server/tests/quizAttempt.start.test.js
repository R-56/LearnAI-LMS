import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import dotenv from "dotenv";
import { startQuizAttempt } from "../src/controllers/quizAttempt.controller.js";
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

const sampleQuiz = {
  id: "quiz-1",
  title: "Concurrency Test Quiz",
  durationMinutes: 15,
  allowRetakes: true,
  maxAttempts: 3,
  shuffleQuestions: false,
  shuffleOptions: false,
  questions: [
    {
      id: "q-1",
      text: "What is 2 + 2?",
      points: 1,
      options: [
        { id: "o-1", text: "3" },
        { id: "o-2", text: "4" }
      ]
    }
  ]
};

describe("CB-1 unit tests: startQuizAttempt concurrency safety", () => {
  let originalQuiz;
  let originalAttempt;
  let originalTransaction;

  beforeEach(() => {
    originalQuiz = prisma.quiz;
    originalAttempt = prisma.quizAttempt;
    originalTransaction = prisma.$transaction;
  });

  afterEach(() => {
    prisma.quiz = originalQuiz;
    prisma.quizAttempt = originalAttempt;
    prisma.$transaction = originalTransaction;
    mock.restoreAll();
  });

  it("serializes concurrent calls with $queryRaw advisory lock and creates only one IN_PROGRESS attempt", async () => {
    prisma.quiz = { ...originalQuiz, findFirst: mock.fn(async () => sampleQuiz) };

    const dbAttempts = [];
    let lockChain = Promise.resolve();
    let lockQueryCalls = 0;
    let createCalls = 0;

    prisma.$transaction = mock.fn(async (fn) => {
      let release;
      const prev = lockChain;
      lockChain = new Promise((resolve) => {
        release = resolve;
      });
      await prev;
      try {
        const tx = {
          $queryRaw: mock.fn(async () => {
            lockQueryCalls++;
            return [{ locked: "" }];
          }),
          quizAttempt: {
            findMany: mock.fn(async () => [...dbAttempts]),
            updateMany: mock.fn(async () => ({ count: 0 })),
            create: mock.fn(async ({ data }) => {
              createCalls++;
              // Yield to verify lock serialization prevents duplicate inserts
              await new Promise((r) => setTimeout(r, 20));
              const created = { id: `attempt-${createCalls}`, ...data };
              dbAttempts.push(created);
              return created;
            })
          },
          answer: {
            findMany: mock.fn(async () => [])
          }
        };
        return await fn(tx);
      } finally {
        release();
      }
    });

    const req = { params: { quizId: "quiz-1" }, user: { id: "student-1" } };
    const res1 = createMockRes();
    const res2 = createMockRes();
    const next1 = mock.fn();
    const next2 = mock.fn();

    await Promise.all([
      startQuizAttempt(req, res1, next1),
      startQuizAttempt(req, res2, next2)
    ]);

    assert.equal(next1.mock.calls.length, 0);
    assert.equal(next2.mock.calls.length, 0);
    assert.equal(lockQueryCalls, 2);
    assert.equal(createCalls, 1);
    assert.equal(dbAttempts.length, 1);

    const statuses = [res1.statusCode, res2.statusCode].sort();
    assert.deepEqual(statuses, [200, 201]);
    assert.equal(res1.body.data.attemptId, res2.body.data.attemptId);

    const resumed = [res1, res2].find((r) => r.statusCode === 200);
    assert.equal(resumed.body.data.resumed, true);
  });

  it("falls back to resuming active attempt on P2002 unique index conflict", async () => {
    prisma.quiz = { ...originalQuiz, findFirst: mock.fn(async () => sampleQuiz) };

    const activeRow = {
      id: "attempt-existing",
      studentId: "student-1",
      quizId: "quiz-1",
      status: "IN_PROGRESS",
      startedAt: new Date(),
      expiresAt: new Date(Date.now() + 600000),
      totalPoints: 1
    };

    prisma.quizAttempt = {
      ...originalAttempt,
      findFirst: mock.fn(async () => activeRow)
    };

    prisma.$transaction = mock.fn(async () => {
      const err = new Error("Unique constraint failed");
      err.code = "P2002";
      throw err;
    });

    const req = { params: { quizId: "quiz-1" }, user: { id: "student-1" } };
    const res = createMockRes();
    const next = mock.fn();

    await startQuizAttempt(req, res, next);

    assert.equal(next.mock.calls.length, 0);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.attemptId, "attempt-existing");
    assert.equal(res.body.data.resumed, true);
  });

  it("expires overdue IN_PROGRESS attempts before enforcing retake rules", async () => {
    const noRetakeQuiz = { ...sampleQuiz, allowRetakes: false, maxAttempts: 1 };
    prisma.quiz = { ...originalQuiz, findFirst: mock.fn(async () => noRetakeQuiz) };

    const updateManyMock = mock.fn(async () => ({ count: 1 }));
    const overdueRow = {
      id: "attempt-overdue",
      studentId: "student-1",
      quizId: "quiz-1",
      status: "IN_PROGRESS",
      startedAt: new Date(Date.now() - 3600000),
      expiresAt: new Date(Date.now() - 60000),
      totalPoints: 1
    };

    prisma.$transaction = mock.fn(async (fn) =>
      fn({
        $queryRaw: mock.fn(async () => [{ locked: "" }]),
        quizAttempt: {
          findMany: mock.fn(async () => [overdueRow]),
          updateMany: updateManyMock,
          create: mock.fn(async () => {
            throw new Error("Should not create when retakes disabled");
          })
        }
      })
    );

    const req = { params: { quizId: "quiz-1" }, user: { id: "student-1" } };
    const res = createMockRes();
    const next = mock.fn();

    await startQuizAttempt(req, res, next);

    assert.equal(next.mock.calls.length, 0);
    assert.equal(updateManyMock.mock.calls.length, 1);
    assert.equal(updateManyMock.mock.calls[0].arguments[0].data.status, "EXPIRED");
    assert.equal(res.statusCode, 403);
  });
});

describe("CB-1 PostgreSQL integration tests: partial unique index + advisory lock", () => {
  const tag = crypto.randomUUID();
  let instructorId;
  let studentId;
  let courseId;
  let quizId;

  beforeEach(async () => {
    const instructor = await prisma.user.create({
      data: {
        name: "CB1 Test Instructor",
        email: `cb1-inst-${tag}-${crypto.randomUUID()}@test.local`,
        passwordHash: "hash-not-used",
        role: "INSTRUCTOR"
      }
    });
    instructorId = instructor.id;

    const student = await prisma.user.create({
      data: {
        name: "CB1 Test Student",
        email: `cb1-stu-${tag}-${crypto.randomUUID()}@test.local`,
        passwordHash: "hash-not-used",
        role: "STUDENT"
      }
    });
    studentId = student.id;

    const course = await prisma.course.create({
      data: {
        title: "CB1 Test Course",
        description: "Temporary course for concurrency regression test.",
        status: "PUBLISHED",
        instructorId
      }
    });
    courseId = course.id;

    await prisma.enrollment.create({
      data: { studentId, courseId }
    });

    const quiz = await prisma.quiz.create({
      data: {
        title: "CB1 Test Quiz",
        status: "PUBLISHED",
        allowRetakes: true,
        maxAttempts: 5,
        durationMinutes: 15,
        courseId,
        questions: {
          create: [
            {
              text: "1 + 1 = ?",
              status: "APPROVED",
              points: 1,
              options: {
                create: [
                  { text: "2", isCorrect: true },
                  { text: "3", isCorrect: false },
                  { text: "4", isCorrect: false },
                  { text: "5", isCorrect: false }
                ]
              }
            }
          ]
        }
      }
    });
    quizId = quiz.id;
  });

  afterEach(async () => {
    if (courseId) await prisma.course.delete({ where: { id: courseId } }).catch(() => {});
    if (studentId) await prisma.user.delete({ where: { id: studentId } }).catch(() => {});
    if (instructorId) await prisma.user.delete({ where: { id: instructorId } }).catch(() => {});
  });

  it("handles 5 concurrent real DB startQuizAttempt calls with exactly 1 active row created", async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, async () => {
        const res = createMockRes();
        const next = mock.fn();
        await startQuizAttempt({ params: { quizId }, user: { id: studentId } }, res, next);
        assert.equal(next.mock.calls.length, 0);
        return res;
      })
    );

    const createdResponses = responses.filter((r) => r.statusCode === 201);
    const resumedResponses = responses.filter((r) => r.statusCode === 200);
    assert.equal(createdResponses.length, 1);
    assert.equal(resumedResponses.length, 4);

    const uniqueAttemptIds = new Set(responses.map((r) => r.body.data.attemptId));
    assert.equal(uniqueAttemptIds.size, 1);

    const activeCount = await prisma.quizAttempt.count({
      where: { studentId, quizId, status: "IN_PROGRESS" }
    });
    assert.equal(activeCount, 1);
  });

  it("rejects duplicate IN_PROGRESS insert at DB level while allowing new attempt after SUBMITTED", async () => {
    const first = await prisma.quizAttempt.create({
      data: {
        studentId,
        quizId,
        status: "IN_PROGRESS",
        expiresAt: new Date(Date.now() + 600000),
        totalPoints: 1
      }
    });

    await assert.rejects(
      () =>
        prisma.quizAttempt.create({
          data: {
            studentId,
            quizId,
            status: "IN_PROGRESS",
            expiresAt: new Date(Date.now() + 600000),
            totalPoints: 1
          }
        }),
      (err) => err.code === "P2002"
    );

    await prisma.quizAttempt.update({
      where: { id: first.id },
      data: { status: "SUBMITTED", submittedAt: new Date() }
    });

    const second = await prisma.quizAttempt.create({
      data: {
        studentId,
        quizId,
        status: "IN_PROGRESS",
        expiresAt: new Date(Date.now() + 600000),
        totalPoints: 1
      }
    });
    assert.notEqual(second.id, first.id);
  });
});
