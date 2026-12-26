import { array, boolean, defineContract, number, object, string, validate } from "../index.js";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function test(name: string, run: () => void): void {
  try {
    run();
  } catch (error) {
    throw new Error(`Test failed: ${name}`, { cause: error });
  }
}

const contract = defineContract({
  id: number(),
  name: string(),
  active: boolean(),
  age: number().optional(),
  nickname: string().nullable(),
  maybe: string().optional().nullable(),
  address: object({ city: string(), zip: number() }),
  tags: array(string()),
});

test("accepts valid primitive, nested, optional, nullable, and array values", () => {
  assert(validate(contract, { id: 4, name: "Mira", active: true, nickname: null, maybe: null, address: { city: "A", zip: 1 }, tags: [] }).success, "valid response rejected");
});

test("accepts all primitive builders and array elements", () => {
  assert(validate(defineContract({ text: string(), count: number(), enabled: boolean(), values: array(number()) }), { text: "x", count: 0, enabled: false, values: [1, 2] }).success, "valid primitives rejected");
});

test("reports required fields missing but accepts missing optional fields", () => {
  const result = validate(contract, { name: "Mira", active: true, nickname: "M", maybe: "ok", address: { city: "A", zip: 1 }, tags: [] });
  assert(!result.success, "missing required id accepted");
  assert(result.issues.length === 1 && result.issues[0]?.code === "REQUIRED_FIELD_MISSING" && result.issues[0].path === "id", "required issue incorrect");
});

test("distinguishes an absent optional property from present undefined", () => {
  const absent = validate(contract, { id: 1, name: "x", active: true, nickname: null, address: { city: "x", zip: 1 }, tags: [] });
  const present = validate(contract, { id: 1, name: "x", active: true, age: undefined, nickname: null, address: { city: "x", zip: 1 }, tags: [] });
  assert(absent.success, "absent optional property rejected");
  assert(!present.success && present.issues.some((issue) => issue.path === "age" && issue.received === "undefined"), "present undefined should be invalid");
});

test("reports nullable and non-nullable null behavior", () => {
  const valid = validate(contract, { id: 1, name: "x", active: true, nickname: null, maybe: null, address: { city: "x", zip: 1 }, tags: [] });
  const invalid = validate(contract, { id: 1, name: "x", active: true, nickname: null, address: { city: "x", zip: 1 }, tags: [], age: null });
  assert(valid.success, "nullable properties rejected null");
  assert(!invalid.success && invalid.issues.some((issue) => issue.code === "INVALID_NULL" && issue.path === "age"), "non-nullable null not reported");
});

test("reports nested paths and invalid array elements", () => {
  const result = validate(contract, { id: 1, name: "x", active: true, nickname: "x", address: { city: 4, zip: "bad" }, tags: ["ok", 3] });
  assert(!result.success, "invalid nested values accepted");
  const paths = result.issues.map((issue) => `${issue.code}:${issue.path}`);
  assert(paths.includes("INVALID_TYPE:address.city"), "nested city path missing");
  assert(paths.includes("INVALID_TYPE:address.zip"), "nested zip path missing");
  assert(paths.includes("INVALID_ARRAY_ELEMENT:tags[1]"), "array element path/code missing");
});

test("collects multiple errors and handles unexpected JavaScript values", () => {
  const result = validate(contract, null);
  assert(!result.success && result.issues[0]?.code === "INVALID_NULL", "null root should fail cleanly");
  const invalid = validate(contract, { id: NaN, name: undefined, active: 1, nickname: 8, address: [], tags: {} });
  assert(!invalid.success && invalid.issues.length >= 5, "multiple unexpected values should produce multiple issues");
});

test("accepts empty arrays and rejects undefined array elements", () => {
  assert(validate(contract, { id: 1, name: "x", active: true, nickname: "x", address: { city: "x", zip: 1 }, tags: [] }).success, "empty array rejected");
  const result = validate(contract, { id: 1, name: "x", active: true, nickname: "x", address: { city: "x", zip: 1 }, tags: [undefined] });
  assert(!result.success && result.issues[0]?.path === "tags[0]", "undefined array item should fail");
});

test("strict objects report unexpected fields at accurate nested and array paths", () => {
  const strictContract = defineContract({
    profile: object({ id: number() }).strict(),
    rows: array(object({ label: string() }).strict()),
  });
  const result = validate(strictContract, { profile: { id: 1, extra: true }, rows: [{ label: "a", stray: 1 }] });
  assert(!result.success, "strict objects accepted extra properties");
  assert(result.issues.some((issue) => issue.path === "profile.extra" && issue.code === "UNEXPECTED_FIELD"), "nested strict path missing");
  assert(result.issues.some((issue) => issue.path === "rows[0].stray" && issue.code === "UNEXPECTED_FIELD"), "array strict path missing");
  assert(validate(defineContract({ id: number() }), { id: 1, extra: true }).success, "non-strict object behavior changed");
});

test("accepts finite positive, negative, decimal, and zero numbers", () => {
  const numeric = defineContract({ value: number() });
  for (const value of [10, -10, 10.5, 0]) {
    assert(validate(numeric, { value }).success, `finite number ${value} rejected`);
  }
});

test("rejects NaN, infinities, and numeric strings", () => {
  const numeric = defineContract({ value: number() });
  for (const value of [NaN, Infinity, -Infinity, "10"]) {
    const result = validate(numeric, { value });
    assert(!result.success && result.issues[0]?.code === "INVALID_TYPE" && result.issues[0].expected === "finite number", `${String(value)} was accepted`);
  }
});

test("accepts plain and null-prototype objects", () => {
  const item = defineContract({ value: number() });
  const nullPrototype = Object.create(null) as { value: number };
  nullPrototype.value = 2;
  assert(validate(item, { value: 1 }).success, "object literal rejected");
  assert(validate(item, nullPrototype).success, "null-prototype object rejected");
});

test("rejects arrays, null, and non-plain object instances as objects", () => {
  const item = defineContract({ value: number() });
  class CustomValue { value = 1; }
  for (const value of [[], null, new Date(), /pattern/, new CustomValue()]) {
    const result = validate(item, value);
    assert(!result.success, `${Object.prototype.toString.call(value)} was accepted as a plain object`);
  }
});

test("validates nested objects in arrays and rejects non-plain entries", () => {
  const item = defineContract({ records: array(object({ name: string() })) });
  assert(validate(item, { records: [{ name: "ok" }] }).success, "nested plain object rejected");
  const result = validate(item, { records: [new Date()] });
  assert(!result.success && result.issues[0]?.path === "records[0]", "invalid object array entry path incorrect");
});
