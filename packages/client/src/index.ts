import { validate, type Contract, type Shape, type ValidationResult } from "@schemapulse/core";

/** Validate data received by any HTTP client against a shared contract. */
export function validateResponse<S extends Shape>(contract: Contract<S>, response: unknown): ValidationResult {
  return validate(contract, response);
}
