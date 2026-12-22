import { describe, it, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { registerSchema } from "../src/validators/auth.validators.js";
import { register } from "../src/controllers/auth.controller.js";
import { prisma } from "../src/config/prisma.js";

const TEST_JWT_SECRET = "test-jwt-secret-for-registration-tests";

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

describe("registerSchema role validation", () => {
  const basePayload = {
    name: "Test User",
    email: "test@example.com",
    password: "Password123!"
  };

  it("defaults role to STUDENT when omitted", () => {
    const result = registerSchema.safeParse(basePayload);
    assert.equal(result.success, true);
    assert.equal(result.data.role, "STUDENT");
  });

  it("accepts STUDENT role", () => {
    const result = registerSchema.safeParse({ ...basePayload, role: "STUDENT" });
    assert.equal(result.success, true);
    assert.equal(result.data.role, "STUDENT");
  });

  it("accepts INSTRUCTOR role", () => {
    const result = registerSchema.safeParse({ ...basePayload, role: "INSTRUCTOR" });
    assert.equal(result.success, true);
    assert.equal(result.data.role, "INSTRUCTOR");
  });

  it("rejects ADMIN role", () => {
    const result = registerSchema.safeParse({ ...basePayload, role: "ADMIN" });
    assert.equal(result.success, false);
    assert.ok(result.error.flatten().fieldErrors.role);
  });

  for (const invalidRole of ["admin", "instructor", "student", "", null, "SUPERADMIN"]) {
    it(`rejects invalid role: ${JSON.stringify(invalidRole)}`, () => {
      const result = registerSchema.safeParse({ ...basePayload, role: invalidRole });
      assert.equal(result.success, false);
      assert.ok(result.error.flatten().fieldErrors.role);
    });
  }
});

describe("register controller", () => {
  let originalJwtSecret;
  let originalUser;
  let findUniqueMock;
  let createMock;

  beforeEach(() => {
    originalJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    originalUser = prisma.user;
    findUniqueMock = mock.fn(async () => null);
    createMock = mock.fn(async ({ data }) => ({
      id: "user-uuid-123",
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: new Date("2026-12-22T00:00:00.000Z")
    }));
    prisma.user = {
      ...originalUser,
      findUnique: findUniqueMock,
      create: createMock
    };
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    prisma.user = originalUser;
    mock.restoreAll();
  });

  it("creates a STUDENT account with matching publicUser and JWT when role is STUDENT", async () => {
    const req = {
      body: {
        name: "Alice Student",
        email: "Alice@Example.com",
        password: "Password123!",
        role: "STUDENT"
      }
    };
    const res = createMockRes();

    await register(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(findUniqueMock.mock.calls.length, 1);
    assert.equal(createMock.mock.calls.length, 1);
    assert.equal(createMock.mock.calls[0].arguments[0].data.role, "STUDENT");
    assert.equal(res.body.user.role, "STUDENT");
    assert.equal(res.body.user.email, "alice@example.com");
    assert.equal("passwordHash" in res.body.user, false);

    const decoded = jwt.verify(res.body.token, TEST_JWT_SECRET, {
      issuer: "learnai-lms",
      audience: "learnai-client"
    });
    assert.equal(decoded.sub, "user-uuid-123");
    assert.equal(decoded.role, "STUDENT");
  });

  it("creates an INSTRUCTOR account with matching publicUser and JWT when role is INSTRUCTOR", async () => {
    const req = {
      body: {
        name: "Bob Instructor",
        email: "Bob@Example.com",
        password: "Password123!",
        role: "INSTRUCTOR"
      }
    };
    const res = createMockRes();

    await register(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(findUniqueMock.mock.calls.length, 1);
    assert.equal(createMock.mock.calls.length, 1);
    assert.equal(createMock.mock.calls[0].arguments[0].data.role, "INSTRUCTOR");
    assert.equal(res.body.user.role, "INSTRUCTOR");
    assert.equal(res.body.user.email, "bob@example.com");
    assert.equal("passwordHash" in res.body.user, false);

    const decoded = jwt.verify(res.body.token, TEST_JWT_SECRET, {
      issuer: "learnai-lms",
      audience: "learnai-client"
    });
    assert.equal(decoded.sub, "user-uuid-123");
    assert.equal(decoded.role, "INSTRUCTOR");
  });

  it("defaults to STUDENT when no role is provided in request body", async () => {
    const req = {
      body: {
        name: "Carol Default",
        email: "carol@example.com",
        password: "Password123!"
      }
    };
    const res = createMockRes();

    await register(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(createMock.mock.calls[0].arguments[0].data.role, "STUDENT");
    assert.equal(res.body.user.role, "STUDENT");

    const decoded = jwt.verify(res.body.token, TEST_JWT_SECRET, {
      issuer: "learnai-lms",
      audience: "learnai-client"
    });
    assert.equal(decoded.role, "STUDENT");
  });

  it("rejects ADMIN role with 400 and does not touch Prisma", async () => {
    const req = {
      body: {
        name: "Mallory Admin",
        email: "mallory@example.com",
        password: "Password123!",
        role: "ADMIN"
      }
    };
    const res = createMockRes();

    await register(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "Invalid registration details");
    assert.equal(findUniqueMock.mock.calls.length, 0);
    assert.equal(createMock.mock.calls.length, 0);
  });

  it("builds publicUser and JWT from the actual saved Prisma user role", async () => {
    createMock.mock.mockImplementationOnce(async ({ data }) => ({
      id: "user-saved-999",
      name: data.name,
      email: data.email,
      passwordHash: data.passwordHash,
      role: "STUDENT",
      createdAt: new Date("2026-12-22T00:00:00.000Z")
    }));

    const req = {
      body: {
        name: "Dana Saved",
        email: "dana@example.com",
        password: "Password123!",
        role: "INSTRUCTOR"
      }
    };
    const res = createMockRes();

    await register(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.user.role, "STUDENT");

    const decoded = jwt.verify(res.body.token, TEST_JWT_SECRET, {
      issuer: "learnai-lms",
      audience: "learnai-client"
    });
    assert.equal(decoded.sub, "user-saved-999");
    assert.equal(decoded.role, "STUDENT");
  });
});
