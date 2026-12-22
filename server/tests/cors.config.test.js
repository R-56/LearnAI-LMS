import { describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import app, { buildAllowedOrigins, createCorsOptions } from "../src/app.js";

function checkOrigin(options, origin) {
  return new Promise((resolve) => {
    options.origin(origin, (err, allowed) => resolve({ err, allowed }));
  });
}

async function startTempServer(envOptions) {
  const testApp = express();
  testApp.use(cors(createCorsOptions(envOptions)));
  testApp.get("/api/ping", (req, res) => res.json({ ok: true }));

  const server = http.createServer(testApp);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/api/ping`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

describe("CB-4 CORS allowlist configuration", () => {
  it("allows localhost:5173, localhost:5174, and configured CLIENT_URL in development", async () => {
    const options = createCorsOptions({
      nodeEnv: "development",
      clientUrl: "http://127.0.0.1:4173, https://staging.example.com/"
    });

    for (const origin of [
      "http://localhost:5173",
      "http://localhost:5174",
      "http://127.0.0.1:4173",
      "https://staging.example.com"
    ]) {
      const res = await checkOrigin(options, origin);
      assert.equal(res.err, null);
      assert.equal(res.allowed, true, `Expected ${origin} to be allowed`);
    }

    const rejected = await checkOrigin(options, "https://evil.example");
    assert.equal(rejected.err, null);
    assert.equal(rejected.allowed, false);
  });

  it("allows requests without an Origin header", async () => {
    const devOpts = createCorsOptions({ nodeEnv: "development", clientUrl: "" });
    const prodOpts = createCorsOptions({ nodeEnv: "production", clientUrl: "https://lms.example.com" });

    assert.deepEqual(await checkOrigin(devOpts, undefined), { err: null, allowed: true });
    assert.deepEqual(await checkOrigin(prodOpts, undefined), { err: null, allowed: true });
  });

  it("allows ONLY explicitly configured CLIENT_URL origins in production", async () => {
    const options = createCorsOptions({
      nodeEnv: "production",
      clientUrl: "https://lms.example.com, https://instructor.example.com/"
    });

    assert.deepEqual(await checkOrigin(options, "https://lms.example.com"), { err: null, allowed: true });
    assert.deepEqual(await checkOrigin(options, "https://instructor.example.com"), { err: null, allowed: true });
    assert.deepEqual(await checkOrigin(options, "http://localhost:5173"), { err: null, allowed: false });
    assert.deepEqual(await checkOrigin(options, "http://localhost:5174"), { err: null, allowed: false });
    assert.deepEqual(await checkOrigin(options, "https://evil.example"), { err: null, allowed: false });
  });

  it("ignores wildcard '*' and malformed origin entries and fails closed in production when unset", async () => {
    const allowed = buildAllowedOrigins({
      nodeEnv: "production",
      clientUrl: "*, not-a-url, javascript:alert(1), https://ok.example.com/path"
    });
    assert.equal(allowed.size, 0);

    const options = createCorsOptions({ nodeEnv: "production", clientUrl: undefined });
    assert.deepEqual(await checkOrigin(options, "https://anything.example"), { err: null, allowed: false });
    assert.deepEqual(await checkOrigin(options, "http://localhost:5173"), { err: null, allowed: false });
  });

  it("sets Access-Control-Allow-Origin for allowed origins and omits it for rejected origins over HTTP", async () => {
    const srv = await startTempServer({
      nodeEnv: "production",
      clientUrl: "https://lms.example.com"
    });
    try {
      const okRes = await fetch(srv.url, { headers: { Origin: "https://lms.example.com" } });
      assert.equal(okRes.status, 200);
      assert.equal(okRes.headers.get("access-control-allow-origin"), "https://lms.example.com");

      const badRes = await fetch(srv.url, { headers: { Origin: "https://evil.example" } });
      assert.equal(badRes.status, 200);
      assert.equal(badRes.headers.get("access-control-allow-origin"), null);

      const cliRes = await fetch(srv.url);
      assert.equal(cliRes.status, 200);
      assert.equal(cliRes.headers.get("access-control-allow-origin"), null);
    } finally {
      await srv.close();
    }
  });

  it("respects NODE_ENV=production and CLIENT_URL loaded from dotenv AFTER app import (lazy evaluation)", async () => {
    const origNodeEnv = process.env.NODE_ENV;
    const origClientUrl = process.env.CLIENT_URL;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "learnai-cors-env-"));
    const tmpEnvPath = path.join(tmpDir, ".env");

    // Start with empty env BEFORE dotenv loads, simulating hoisted ESM import order.
    delete process.env.NODE_ENV;
    delete process.env.CLIENT_URL;

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const url = `http://127.0.0.1:${port}/api/health`;

    try {
      fs.writeFileSync(
        tmpEnvPath,
        "NODE_ENV=production\nCLIENT_URL=https://prod-lms.example.com,https://admin-lms.example.com\n"
      );
      dotenv.config({ path: tmpEnvPath, override: true });

      const prodRes = await fetch(url, { headers: { Origin: "https://prod-lms.example.com" } });
      assert.equal(prodRes.status, 200);
      assert.equal(prodRes.headers.get("access-control-allow-origin"), "https://prod-lms.example.com");

      const secondProdRes = await fetch(url, { headers: { Origin: "https://admin-lms.example.com" } });
      assert.equal(secondProdRes.status, 200);
      assert.equal(secondProdRes.headers.get("access-control-allow-origin"), "https://admin-lms.example.com");

      const local5173 = await fetch(url, { headers: { Origin: "http://localhost:5173" } });
      assert.equal(local5173.status, 200);
      assert.equal(local5173.headers.get("access-control-allow-origin"), null);

      const local5174 = await fetch(url, { headers: { Origin: "http://localhost:5174" } });
      assert.equal(local5174.status, 200);
      assert.equal(local5174.headers.get("access-control-allow-origin"), null);

      const evilRes = await fetch(url, { headers: { Origin: "https://evil.example" } });
      assert.equal(evilRes.status, 200);
      assert.equal(evilRes.headers.get("access-control-allow-origin"), null);

      const cliRes = await fetch(url);
      assert.equal(cliRes.status, 200);
      assert.equal(cliRes.headers.get("access-control-allow-origin"), null);
    } finally {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpDir, { recursive: true, force: true });
      if (origNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = origNodeEnv;
      if (origClientUrl === undefined) delete process.env.CLIENT_URL;
      else process.env.CLIENT_URL = origClientUrl;
    }
  });
});
