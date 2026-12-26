import { validate, type Contract, type Shape, type ValidationIssue } from "@schemapulse/core";

/** Error passed to Express when a handler attempts to send an invalid response. */
export class ResponseValidationError extends Error {
  override readonly name = "ResponseValidationError";
  constructor(readonly issues: readonly ValidationIssue[]) {
    super(`Response did not match its SchemaPulse contract (${issues.length} issue${issues.length === 1 ? "" : "s"})`);
  }
}

interface JsonResponse {
  statusCode: number;
  json(body: unknown): unknown;
}

interface MiddlewareRequest {}
type Next = (error?: unknown) => void;
const wrappedResponses = new WeakSet<object>();

/** Validate values passed to Express res.json(); invalid values go to next(error). */
export function validateResponse<S extends Shape>(contract: Contract<S>) {
  return (_request: MiddlewareRequest, response: JsonResponse, next: Next): void => {
    if (wrappedResponses.has(response)) {
      next();
      return;
    }
    wrappedResponses.add(response);
    const sendJson = response.json;
    response.json = function (body: unknown): unknown {
      if (response.statusCode >= 400) return sendJson.call(response, body);
      const result = validate(contract, body);
      if (!result.success) {
        response.json = sendJson;
        wrappedResponses.delete(response);
        next(new ResponseValidationError(result.issues));
        return response;
      }
      return sendJson.call(response, body);
    };
    next();
  };
}
