# SchemaPulse

**Keep Your APIs in Sync.** SchemaPulse provides explicit, shared API contracts, inferred TypeScript types, and runtime diagnostics. It does not discover frontend expectations automatically.

## Core quick start

```ts
import { array, defineContract, number, object, string, validate, type Infer } from "@schemapulse/core";

const userContract = defineContract({
  id: number(), name: string(), age: number().optional(), nickname: string().nullable(),
  address: object({ city: string(), country: string() }), tags: array(string()),
});
type User = Infer<typeof userContract>;

const result = validate(userContract, responseData);
if (!result.success) console.error(result.issues);
```

Optional fields may be absent; a present `undefined` is invalid. Nullable fields accept `null`. Objects ignore undeclared properties by default; call `.strict()` to report them. Validation returns all discovered issues and does not mutate data.

Issue codes: `REQUIRED_FIELD_MISSING`, `INVALID_TYPE`, `INVALID_NULL`, `INVALID_ARRAY_ELEMENT`, `UNEXPECTED_FIELD`.

## Workspace development

Run `npm run build --workspace=@schemapulse/core` and `npm test --workspace=@schemapulse/core`.

The Express package validates calls to `res.json()` and forwards `ResponseValidationError` to Express error middleware. The client package exports `validateResponse(contract, data)` for use with any HTTP client.

## Current limitations

Package output is currently ESM only. Express/client integration tests, a runnable MERN demo, CI, npm packing checks, and a showcase website are not yet provided. See [docs/roadmap.md](docs/roadmap.md).
