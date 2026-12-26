import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import { array, defineContract, number, object, string } from "@schemapulse/core";
import { ResponseValidationError, validateResponse } from "../dist/index.js";

const app = express();
const contract = defineContract({
  id: number(),
  profile: object({ name: string() }),
  tags: array(string()),
});
const strictContract = defineContract({ id: number() }).strict();

app.get("/valid", validateResponse(contract), (_request, response) => {
  response.json({ id: 1, profile: { name: "Ada" }, tags: ["api"] });
});
app.get("/invalid", validateResponse(contract), (_request, response) => {
  response.json({ id: "bad", profile: { name: 3 }, tags: ["ok", 4] });
});
app.get("/missing-nested", validateResponse(contract), (_request, response) => {
  response.json({ id: 1, profile: {}, tags: [] });
});
app.get("/strict", validateResponse(strictContract), (_request, response) => {
  response.json({ id: 1, extra: true });
});
app.get("/send-only", validateResponse(contract), (_request, response) => {
  response.send("bypassed json validation");
});
app.get("/application-error", validateResponse(contract), () => {
  throw new Error("application failure");
});
app.use((error, _request, response, _next) => {
  if (error instanceof ResponseValidationError) {
    response.status(422).json({ kind: error.name, issues: error.issues });
    return;
  }
  response.status(500).json({ kind: error.message });
});

let server;
let baseUrl;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("real HTTP request returns valid JSON unchanged", async () => {
  const response = await fetch(`${baseUrl}/valid`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { id: 1, profile: { name: "Ada" }, tags: ["api"] });
});

test("invalid JSON is withheld and diagnostics reach Express error middleware", async () => {
  const response = await fetch(`${baseUrl}/invalid`);
  const body = await response.json();
  assert.equal(response.status, 422);
  assert.equal(body.kind, "ResponseValidationError");
  assert.deepEqual(body.issues.map((issue) => issue.path), ["id", "profile.name", "tags[1]"]);
  assert.equal(body.issues[2].code, "INVALID_ARRAY_ELEMENT");
});

test("missing nested fields and strict extras expose paths", async () => {
  const missing = await fetch(`${baseUrl}/missing-nested`).then((response) => response.json());
  assert.equal(missing.issues[0].path, "profile.name");
  const strict = await fetch(`${baseUrl}/strict`).then((response) => response.json());
  assert.equal(strict.issues[0].path, "extra");
  assert.equal(strict.issues[0].code, "UNEXPECTED_FIELD");
});

test("non-json sends and unrelated errors retain normal Express behavior", async () => {
  const sent = await fetch(`${baseUrl}/send-only`);
  assert.equal(sent.status, 200);
  assert.equal(await sent.text(), "bypassed json validation");
  const failed = await fetch(`${baseUrl}/application-error`).then((response) => response.json());
  assert.deepEqual(failed, { kind: "application failure" });
});

test("stacked validators do not send invalid payloads or double-send valid payloads", async () => {
  const stacked = express();
  stacked.get("/", validateResponse(contract), validateResponse(contract), (_request, response) => response.json({ id: 1, profile: { name: "A" }, tags: [] }));
  const temporary = stacked.listen(0);
  await new Promise((resolve) => temporary.once("listening", resolve));
  try {
    const result = await fetch(`http://127.0.0.1:${temporary.address().port}/`);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { id: 1, profile: { name: "A" }, tags: [] });
  } finally {
    await new Promise((resolve, reject) => temporary.close((error) => error ? reject(error) : resolve()));
  }
});
