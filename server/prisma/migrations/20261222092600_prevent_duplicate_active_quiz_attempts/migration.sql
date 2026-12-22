-- Enforce at most one active IN_PROGRESS quiz attempt per (studentId, quizId).
-- Prisma schema DSL does not natively represent PostgreSQL partial unique indexes.
-- Note: verify future `prisma migrate dev` SQL does not drop this index.
CREATE UNIQUE INDEX IF NOT EXISTS "QuizAttempt_active_student_quiz_unique"
ON "QuizAttempt" ("studentId", "quizId")
WHERE "status" = 'IN_PROGRESS';
