import type { ArraySchema, Contract, ObjectSchema, Schema, Shape } from "./types.js";

/** Stable categories for contract validation diagnostics. */
export type ValidationIssueCode = "REQUIRED_FIELD_MISSING" | "INVALID_TYPE" | "INVALID_NULL" | "INVALID_ARRAY_ELEMENT" | "UNEXPECTED_FIELD";

/** A single mismatch between a contract and a runtime value. */
export interface ValidationIssue {
  readonly code: ValidationIssueCode;
  readonly path: string;
  readonly expected: string;
  readonly received: string;
  readonly message: string;
}

/** Discriminated result returned by {@link validate}. */
export type ValidationResult =
  | { readonly success: true; readonly issues: readonly [] }
  | { readonly success: false; readonly issues: readonly ValidationIssue[] };

function receivedType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function addIssue(issues: ValidationIssue[], code: ValidationIssueCode, path: string, expected: string, value: unknown): void {
  const received = receivedType(value);
  issues.push({ code, path, expected, received, message: `${path || "value"} expected ${expected}, received ${received}` });
}

function childPath(parent: string, key: string): string {
  return parent ? `${parent}.${key}` : key;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateObject<S extends Shape, Strict extends boolean>(schema: ObjectSchema<S, Strict>, value: unknown, path: string, issues: ValidationIssue[]): void {
  if (value === null) {
    addIssue(issues, "INVALID_NULL", path, "object", value);
    return;
  }
  if (!isPlainObject(value)) {
    addIssue(issues, "INVALID_TYPE", path, "object", value);
    return;
  }

  for (const key of Object.keys(schema.shape)) {
    const field = schema.shape[key];
    if (!field) continue;
    const exists = Object.prototype.hasOwnProperty.call(value, key);
    const fieldPath = childPath(path, key);
    if (!exists && field.isOptional) continue;
    if (!exists) {
      issues.push({ code: "REQUIRED_FIELD_MISSING", path: fieldPath, expected: field.kind, received: "missing", message: `${fieldPath} is required` });
      continue;
    }
    validateValue(field, (value as Record<string, unknown>)[key], fieldPath, issues);
  }
  if (schema.isStrict) {
    for (const key of Object.keys(value)) {
      if (!Object.prototype.hasOwnProperty.call(schema.shape, key)) {
        const unexpected = (value as Record<string, unknown>)[key];
        issues.push({ code: "UNEXPECTED_FIELD", path: childPath(path, key), expected: "no additional property", received: receivedType(unexpected), message: `${childPath(path, key)} is not declared in the contract` });
      }
    }
  }
}

function validateArray(schema: ArraySchema<Schema<unknown, boolean, boolean>>, value: unknown, path: string, issues: ValidationIssue[]): void {
  if (!Array.isArray(value)) {
    addIssue(issues, value === null ? "INVALID_NULL" : "INVALID_TYPE", path, "array", value);
    return;
  }
  value.forEach((item: unknown, index: number) => {
    const before = issues.length;
    validateValue(schema.item, item, `${path}[${index}]`, issues);
    for (let position = before; position < issues.length; position += 1) {
      const issue = issues[position];
      if (issue && issue.code === "INVALID_TYPE") issues[position] = { ...issue, code: "INVALID_ARRAY_ELEMENT" };
    }
  });
}

function validateValue(schema: Schema<unknown, boolean, boolean>, value: unknown, path: string, issues: ValidationIssue[]): void {
  if (value === null) {
    if (!schema.isNullable) addIssue(issues, "INVALID_NULL", path, schema.kind, value);
    return;
  }

  switch (schema.kind) {
    case "string":
      if (typeof value !== "string") addIssue(issues, "INVALID_TYPE", path, "string", value);
      return;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) addIssue(issues, "INVALID_TYPE", path, "finite number", value);
      return;
    case "boolean":
      if (typeof value !== "boolean") addIssue(issues, "INVALID_TYPE", path, "boolean", value);
      return;
    case "object":
      validateObject(schema as ObjectSchema<Shape>, value, path, issues);
      return;
    case "array":
      validateArray(schema as ArraySchema<Schema<unknown, boolean, boolean>>, value, path, issues);
  }
}

/** Validate unknown runtime data against a defined contract without mutating it. */
export function validate<S extends Shape>(contract: Contract<S>, value: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  validateObject(contract, value, "", issues);
  return issues.length === 0 ? { success: true, issues: [] } : { success: false, issues };
}
