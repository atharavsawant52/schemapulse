import { array, defineContract, number, object, string } from "@schemapulse/core";
import { validateResponse } from "../index.js";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function test(name: string, run: () => void): void {
  try { run(); } catch (error) { throw new Error(`Test failed: ${name}`, { cause: error }); }
}

const contract = defineContract({
  id: number(),
  alias: string().optional(),
  nickname: string().nullable(),
  profile: object({ city: string() }),
  tags: array(string()),
});

test("accepts valid data with omitted optional and null nullable values", () => {
  assert(validateResponse(contract, { id: 1, nickname: null, profile: { city: "A" }, tags: [] }).success, "valid response rejected");
});

test("accepts optional and nullable fields with valid values", () => {
  assert(validateResponse(contract, { id: 1, alias: "a", nickname: "n", profile: { city: "A" }, tags: ["x"] }).success, "optional or nullable valid value rejected");
});

test("reports missing, nested, array, strict, and multiple mismatches", () => {
  const strictContract = defineContract({ user: object({ id: number() }).strict(), entries: array(object({ label: string() })) });
  const result = validateResponse(strictContract, { user: { id: "bad", extra: true }, entries: [{ label: 1 }, { label: "ok", more: true }] });
  assert(!result.success, "invalid response accepted");
  assert(result.issues.some((issue) => issue.path === "user.id" && issue.expected === "finite number" && issue.received === "string"), "nested diagnostic incomplete");
  assert(result.issues.some((issue) => issue.code === "UNEXPECTED_FIELD" && issue.path === "user.extra"), "strict diagnostic missing");
  assert(result.issues.some((issue) => issue.path === "entries[0].label"), "array nested path missing");
  assert(result.issues.some((issue) => issue.path === "entries[1].more" && issue.code === "UNEXPECTED_FIELD") === false, "permissive object unexpectedly became strict");
  assert(result.issues.length >= 2, "multiple diagnostics were not returned");
});

test("strict client contracts report extra properties", () => {
  const result = validateResponse(defineContract({ id: number() }).strict(), { id: 1, extra: true });
  assert(!result.success && result.issues[0]?.path === "extra", "strict mismatch missing");
});
