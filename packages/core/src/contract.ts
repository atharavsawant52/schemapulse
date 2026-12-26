import type { ArraySchema, Contract, ObjectSchema, Schema, SchemaKind, Shape } from "./types.js";

class ValueSchema<T, IsOptional extends boolean = false, IsNullable extends boolean = false>
  implements Schema<T, IsOptional, IsNullable>
{
  readonly isOptional: IsOptional;
  readonly isNullable: IsNullable;

  constructor(readonly kind: SchemaKind, optional: IsOptional = false as IsOptional, nullable: IsNullable = false as IsNullable) {
    this.isOptional = optional;
    this.isNullable = nullable;
  }

  /** Return a schema that permits this field to be absent. */
  optional(): Schema<T | undefined, true, IsNullable> {
    return new ValueSchema<T | undefined, true, IsNullable>(this.kind, true, this.isNullable);
  }

  /** Return a schema that permits this field to be null. */
  nullable(): Schema<T | null, IsOptional, true> {
    return new ValueSchema<T | null, IsOptional, true>(this.kind, this.isOptional, true);
  }
}

/** Create a string schema. */
export function string(): Schema<string> {
  return new ValueSchema("string");
}

/** Create a number schema. */
export function number(): Schema<number> {
  return new ValueSchema("number");
}

/** Create a boolean schema. */
export function boolean(): Schema<boolean> {
  return new ValueSchema("boolean");
}

/** Create an object schema from a typed field shape. */
export function object<const S extends Shape>(shape: S): ObjectSchema<S> {
  return createObjectSchema(shape, false) as ObjectSchema<S>;
}

function createObjectSchema<S extends Shape, Strict extends boolean>(shape: S, isStrict: Strict): ObjectSchema<S, Strict> {
  const schema = Object.assign(new ValueSchema("object"), { shape, isStrict }) as ObjectSchema<S, Strict>;
  return Object.assign(schema, { strict: () => createObjectSchema(shape, true) }) as ObjectSchema<S, Strict>;
}

/** Create an array schema from its item schema. */
export function array<const Item extends Schema<unknown, boolean, boolean>>(item: Item): ArraySchema<Item> {
  return Object.assign(new ValueSchema("array"), { item }) as ArraySchema<Item>;
}

/** Define a contract from its top-level fields. */
export function defineContract<const S extends Shape>(shape: S): Contract<S> {
  return object(shape);
}
