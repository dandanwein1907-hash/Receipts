/**
 * Best-effort repair of model JSON against a JSON Schema: coerces numeric
 * strings, fills missing strings/arrays, and DROPS array items that can't be
 * fixed (bad enum, missing ids) instead of failing the whole response.
 */
type JS = { type?: string | string[]; properties?: Record<string, JS>; required?: string[]; items?: JS; enum?: unknown[]; anyOf?: JS[]; const?: unknown };

const BAD = Symbol("bad");
type Out = unknown | typeof BAD;

function fix(s: JS, v: unknown): Out {
  if (s.anyOf) {
    for (const o of s.anyOf) {
      const r = fix(o, v);
      if (r !== BAD) return r;
    }
    return BAD;
  }
  if (s.enum) {
    if (s.enum.includes(v)) return v;
    const hit = typeof v === "string" && s.enum.find((e) => typeof e === "string" && e.toLowerCase() === v.trim().toLowerCase());
    return hit ?? BAD;
  }
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  switch (type) {
    case "object": {
      if (!v || typeof v !== "object" || Array.isArray(v)) return BAD;
      const o = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [k, ps] of Object.entries(s.properties ?? {})) {
        const req = s.required?.includes(k);
        if (o[k] === undefined || o[k] === null) {
          const d = fallback(ps);
          if (d !== BAD) out[k] = d;
          else if (req) return BAD;
          continue;
        }
        const r = fix(ps, o[k]);
        if (r !== BAD) out[k] = r;
        else {
          const d = fallback(ps);
          if (d !== BAD) out[k] = d;
          else if (req) return BAD;
        }
      }
      return out;
    }
    case "array": {
      const arr = Array.isArray(v) ? v : v == null ? [] : [v];
      return s.items ? arr.map((x) => fix(s.items!, x)).filter((x) => x !== BAD) : arr;
    }
    case "integer":
    case "number": {
      const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v.replace(/^#/, "")) : NaN;
      if (!Number.isFinite(n)) return BAD;
      return type === "integer" ? Math.round(n) : n;
    }
    case "string":
      return typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : BAD;
    case "boolean":
      return typeof v === "boolean" ? v : v === "true" ? true : v === "false" ? false : BAD;
    default:
      return v;
  }
}

/** Safe defaults for fields the model forgot. Numbers/enums/objects have none: the item is dropped. */
function fallback(s: JS): Out {
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  if (s.enum || s.anyOf) return BAD;
  if (type === "string") return "";
  if (type === "array") return [];
  return BAD;
}

export function salvage(schema: object, value: unknown): unknown {
  const r = fix(schema as JS, value);
  return r === BAD ? undefined : r;
}

/** Strip keys Gemini's responseJsonSchema rejects. */
export function forGemini(schema: object): object {
  const drop = new Set(["$schema", "additionalProperties", "$id"]);
  const walk = (x: unknown): unknown =>
    Array.isArray(x) ? x.map(walk) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([k]) => !drop.has(k)).map(([k, v]) => [k, walk(v)])) : x;
  return walk(schema) as object;
}
