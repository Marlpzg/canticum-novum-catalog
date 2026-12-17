// Checks a value against a JSON Schema. Covers only the keywords used in schema/, and refuses any
// other, so a rule added to a schema is never ignored by accident. Returns a list of problems.
const KNOWN = new Set([
  "$schema", "$defs", "$ref", "title", "type", "const", "enum", "pattern", "minLength", "minimum", "maximum",
  "exclusiveMinimum", "required", "properties", "additionalProperties", "items", "minItems", "uniqueItems",
]);

const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);
const hasType = (v, t) => (t === "integer" ? Number.isInteger(v) : typeOf(v) === t);

export function validate(value, schema, root = schema, path = "") {
  const unknown = Object.keys(schema).find((k) => !KNOWN.has(k));
  if (unknown) throw new Error(`Schema keyword not supported: ${unknown}`);
  if (schema.$ref) {
    const target = schema.$ref.replace("#/", "").split("/").reduce((s, k) => s[k], root);
    return validate(value, target, root, path);
  }
  const at = path || "file";
  const problems = [];
  const fail = (message) => problems.push(`${at}: ${message}`);

  if (schema.type) {
    const types = [schema.type].flat();
    if (!types.some((t) => hasType(value, t))) return [`${at}: must be ${types.join(" or ")}`];
  }
  if ("const" in schema && value !== schema.const) fail(`must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) fail(`${JSON.stringify(value)} is not one of: ${schema.enum.join(", ")}`);

  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) fail(`"${value}" must match ${schema.pattern}`);
    if (schema.minLength !== undefined && [...value].length < schema.minLength) fail("must not be empty");
  }
  if (typeof value === "number") {
    if (value < schema.minimum) fail(`must be at least ${schema.minimum}`);
    if (value > schema.maximum) fail(`must be at most ${schema.maximum}`);
    if (value <= schema.exclusiveMinimum) fail(`must be more than ${schema.exclusiveMinimum}`);
  }
  if (Array.isArray(value)) {
    if (value.length < schema.minItems) fail(`needs at least ${schema.minItems} item(s)`);
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size < value.length) fail("has repeated items");
    if (schema.items) value.forEach((v, i) => problems.push(...validate(v, schema.items, root, `${path}[${i}]`)));
  }
  if (typeOf(value) === "object") {
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) fail(`"${key}" is missing`);
    for (const [key, child] of Object.entries(value)) {
      const rule = Object.hasOwn(schema.properties ?? {}, key) ? schema.properties[key] : schema.additionalProperties;
      if (rule === false) fail(`"${key}" is not a known field`);
      else if (rule) problems.push(...validate(child, rule, root, path ? `${path}.${key}` : key));
    }
  }
  return problems;
}
