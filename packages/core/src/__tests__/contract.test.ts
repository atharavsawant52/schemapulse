import { array, boolean, defineContract, number, object, string } from "../index.js";
import type { Infer } from "../index.js";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function equal(actual: unknown, expected: unknown, message: string): void {
  assert(actual === expected, `${message}: expected ${String(expected)}, received ${String(actual)}`);
}

function test(name: string, run: () => void): void {
  try {
    run();
  } catch (error) {
    throw new Error(`Test failed: ${name}`, { cause: error });
  }
}

test("creates a string schema", () => equal(string().kind, "string", "kind"));
test("creates a number schema", () => equal(number().kind, "number", "kind"));
test("creates a boolean schema", () => equal(boolean().kind, "boolean", "kind"));
test("configures optional fields", () => {
  const schema = string().optional();
  equal(schema.kind, "string", "kind");
  equal(schema.isOptional, true, "optional flag");
});
test("configures nullable fields", () => {
  const schema = number().nullable();
  equal(schema.kind, "number", "kind");
  equal(schema.isNullable, true, "nullable flag");
});
test("creates nested object schemas", () => {
  const schema = object({ address: object({ city: string() }) });
  equal(schema.kind, "object", "kind");
  equal(schema.shape.address.shape.city.kind, "string", "nested field kind");
});
test("creates array schemas", () => {
  const schema = array(string());
  equal(schema.kind, "array", "kind");
  equal(schema.item.kind, "string", "item kind");
});

const userContract = defineContract({
  id: number(),
  name: string(),
  age: number().optional(),
  nickname: string().nullable(),
  address: object({ city: string(), country: string() }),
  tags: array(string()),
});

test("defines a contract with its top-level shape", () => {
  equal(userContract.kind, "object", "kind");
  equal(userContract.shape.tags.kind, "array", "tags kind");
});

type User = Infer<typeof userContract>;
const inferredUser: User = {
  id: 1,
  name: "Ari",
  nickname: null,
  address: { city: "Oslo", country: "Norway" },
  tags: ["api"],
};
assert(inferredUser.age === undefined, "optional fields should be optional in inferred objects");
assert(inferredUser.nickname === null, "nullable fields should include null in their inferred value");
assert(inferredUser.tags.every((tag) => typeof tag === "string"), "array elements should infer as strings");
assert(inferredUser.address.city === "Oslo", "nested object properties should infer correctly");

const userWithOptionalAge: User = { ...inferredUser, age: 42 };
assert(userWithOptionalAge.age === 42, "optional fields should accept their value type");

// @ts-expect-error Required properties remain required in inferred contract values.
const missingName: User = { id: 1, nickname: null, address: { city: "Oslo", country: "Norway" }, tags: [] };
// @ts-expect-error Nullable fields accept null or their base type, not unrelated types.
const invalidNickname: User = { ...inferredUser, nickname: 7 };
// @ts-expect-error Array element types come from the item schema.
const invalidTags: User = { ...inferredUser, tags: [7] };
void missingName;
void invalidNickname;
void invalidTags;
