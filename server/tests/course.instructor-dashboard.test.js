import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import dotenv from "dotenv";
import { getMyCourses } from "../src/controllers/course.controller.js";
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

describe("CB-3 unit test: getMyCourses scoping", () => {
  let originalCourse;

  beforeEach(() => {
    originalCourse = prisma.course;
  });

  afterEach(() => {
    prisma.course = originalCourse;
    mock.restoreAll();
  });

  it("queries strictly by req.user.id without filtering out DRAFT or ARCHIVED courses", async () => {
    const findManyMock = mock.fn(async () => [
      { id: "c-1", title: "Draft Course", status: "DRAFT", instructorId: "inst-1" },
      { id: "c-2", title: "Published Course", status: "PUBLISHED", instructorId: "inst-1" },
      { id: "c-3", title: "Archived Course", status: "ARCHIVED", instructorId: "inst-1" }
    ]);
    prisma.course = { ...originalCourse, findMany: findManyMock };

    const res = createMockRes();
    await getMyCourses({ user: { id: "inst-1" } }, res);

    assert.equal(findManyMock.mock.calls.length, 1);
    assert.deepEqual(findManyMock.mock.calls[0].arguments[0].where, { instructorId: "inst-1" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.count, 3);
    assert.deepEqual(
      res.body.courses.map((c) => c.status),
      ["DRAFT", "PUBLISHED", "ARCHIVED"]
    );
  });
});

describe("CB-3 PostgreSQL integration tests: getMyCourses ownership isolation", () => {
  let instAId;
  let instBId;
  let createdCourseIds = [];

  beforeEach(async () => {
    createdCourseIds = [];
    const instA = await prisma.user.create({
      data: {
        name: "CB3 Instructor A",
        email: `cb3-insta-${crypto.randomUUID()}@test.local`,
        passwordHash: "hash-not-used",
        role: "INSTRUCTOR"
      }
    });
    instAId = instA.id;

    const instB = await prisma.user.create({
      data: {
        name: "CB3 Instructor B",
        email: `cb3-instb-${crypto.randomUUID()}@test.local`,
        passwordHash: "hash-not-used",
        role: "INSTRUCTOR"
      }
    });
    instBId = instB.id;

    const cPub = await prisma.course.create({
      data: {
        title: "CB3 InstA Published",
        description: "Published course belonging to instructor A.",
        status: "PUBLISHED",
        instructorId: instAId
      }
    });
    const cDraft = await prisma.course.create({
      data: {
        title: "CB3 InstA Draft",
        description: "Draft course belonging to instructor A.",
        status: "DRAFT",
        instructorId: instAId
      }
    });
    const cArch = await prisma.course.create({
      data: {
        title: "CB3 InstA Archived",
        description: "Archived course belonging to instructor A.",
        status: "ARCHIVED",
        instructorId: instAId
      }
    });
    const cOther = await prisma.course.create({
      data: {
        title: "CB3 InstB Published",
        description: "Published course belonging to instructor B.",
        status: "PUBLISHED",
        instructorId: instBId
      }
    });

    createdCourseIds = [cPub.id, cDraft.id, cArch.id, cOther.id];
  });

  afterEach(async () => {
    if (createdCourseIds.length > 0) {
      await prisma.course.deleteMany({ where: { id: { in: createdCourseIds } } }).catch(() => {});
    }
    if (instAId) await prisma.user.delete({ where: { id: instAId } }).catch(() => {});
    if (instBId) await prisma.user.delete({ where: { id: instBId } }).catch(() => {});
  });

  it("returns only the authenticated instructor's PUBLISHED, DRAFT, and ARCHIVED courses", async () => {
    const resA = createMockRes();
    await getMyCourses({ user: { id: instAId } }, resA);

    assert.equal(resA.statusCode, 200);
    assert.equal(resA.body.success, true);
    assert.equal(resA.body.count, 3);
    assert.deepEqual(
      resA.body.courses.map((c) => c.title).sort(),
      ["CB3 InstA Archived", "CB3 InstA Draft", "CB3 InstA Published"]
    );
    assert.equal(resA.body.courses.every((c) => c.instructorId === instAId), true);

    const resB = createMockRes();
    await getMyCourses({ user: { id: instBId } }, resB);

    assert.equal(resB.statusCode, 200);
    assert.equal(resB.body.count, 1);
    assert.equal(resB.body.courses[0].title, "CB3 InstB Published");
  });
});
