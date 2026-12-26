/** A schema describing a value and its presence/nullability options. */
export interface Schema<T, IsOptional extends boolean = false, IsNullable extends boolean = false> {
  readonly kind: SchemaKind;
  readonly isOptional: IsOptional;
  readonly isNullable: IsNullable;
  /** Allow this field to be absent from its containing object. */
  optional(): Schema<T | undefined, true, IsNullable>;
  /** Allow this field's value to be null. */
  nullable(): Schema<T | null, IsOptional, true>;
}

/** Schema kinds supported by the core contract definition API. */
export type SchemaKind = "string" | "number" | "boolean" | "object" | "array";

/** The value represented by a schema. */
export type Infer<S> = S extends Schema<infer Value, boolean, boolean> ? Value : never;

/** The shape accepted by an object schema or contract. */
export type Shape = Readonly<Record<string, Schema<unknown, boolean, boolean>>>;

type OptionalKeys<S extends Shape> = {
  [Key in keyof S]-?: S[Key] extends Schema<unknown, true, boolean> ? Key : never;
}[keyof S];

type RequiredKeys<S extends Shape> = Exclude<keyof S, OptionalKeys<S>>;

/** Infer an object value, including optional properties as optional keys. */
export type InferShape<S extends Shape> =
  { [Key in RequiredKeys<S>]: Infer<S[Key]> } &
  { [Key in OptionalKeys<S>]?: Exclude<Infer<S[Key]>, undefined> };

/** Schema describing a nested object. */
export interface ObjectSchema<S extends Shape, IsStrict extends boolean = false> extends Schema<InferShape<S>> {
  readonly kind: "object";
  readonly shape: S;
  readonly isStrict: IsStrict;
  /** Reject undeclared own enumerable properties at this object level. */
  strict(): ObjectSchema<S, true>;
}

/** Schema describing an array and its item schema. */
export interface ArraySchema<Item extends Schema<unknown, boolean, boolean>> extends Schema<Infer<Item>[]> {
  readonly kind: "array";
  readonly item: Item;
}

/** A defined API contract, represented by its object schema. */
export type Contract<S extends Shape> = ObjectSchema<S, boolean>;
