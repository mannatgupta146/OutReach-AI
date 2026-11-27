import type { JsonSchema } from './types.ts';

export function sanitizeErrorDetail(val: unknown): string {
  if (!val) return '';
  const text = typeof val === 'object' ? JSON.stringify(val) : String(val);
  return text
    .replace(/Bearer\s+[A-Za-z0-9_\-\.]+/gi, 'Bearer [redacted]')
    .replace(/(?:api[-_ ]?key|token|secret|password)[=:\s]+[A-Za-z0-9_\-\.]+/gi, '$1=[redacted]');
}

export function cleanAndParseJSON(content: string): any {
  let cleaned = content.replace(/^\s*```(json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    // If it still fails, try to extract just the first JSON object using regex
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]);
      } catch (innerError) {
        throw new Error(`JSON parse error: ${(innerError as Error).message}. Output was: ${content.substring(0, 150)}...`);
      }
    } else {
      throw new Error(`Failed to extract JSON. Output was: ${content.substring(0, 150)}...`);
    }
  }

  // Deep-sanitize strings in parsed JSON: unescape literal \n if present, standardize dashes
  const sanitizeValue = (val: any): any => {
    if (typeof val === 'string') {
      let str = val;
      if (str.includes('\\n') || str.includes('\\r')) {
        str = str.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\r/g, '');
      }
      str = str.replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g, '-');
      return str;
    }
    if (Array.isArray(val)) {
      return val.map(sanitizeValue);
    }
    if (val && typeof val === 'object') {
      const res: any = {};
      for (const [k, v] of Object.entries(val)) {
        res[k] = sanitizeValue(v);
      }
      return res;
    }
    return val;
  };

  return sanitizeValue(parsed);
}

export function toJsonSchema(schema: unknown): JsonSchema | undefined {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return undefined;
  const converted: JsonSchema = { ...(schema as JsonSchema) };
  if (typeof converted.type === 'string') converted.type = converted.type.toLowerCase();
  if (converted.properties && typeof converted.properties === 'object') {
    const properties = converted.properties as Record<string, unknown>;
    const required = Array.isArray(converted.required)
      ? converted.required.filter((key): key is string => typeof key === 'string')
      : [];
    converted.properties = Object.fromEntries(
      Object.entries(properties).map(([key, value]) => {
        const normalized = toJsonSchema(value) || {};
        if (!required.includes(key)) {
          return [key, { anyOf: [normalized, { type: 'null' }] }];
        }
        return [key, normalized];
      })
    );
    converted.required = Object.keys(properties);
    converted.additionalProperties = false;
  }
  if (converted.items) converted.items = toJsonSchema(converted.items) || converted.items;
  if (Array.isArray(converted.anyOf)) {
    converted.anyOf = converted.anyOf.map((item) => toJsonSchema(item) || item);
  }
  if (Array.isArray(converted.oneOf)) {
    converted.oneOf = converted.oneOf.map((item) => toJsonSchema(item) || item);
  }
  return converted;
}

export function toCohereJsonSchema(schema: unknown): JsonSchema | undefined {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return undefined;
  const unsupportedKeys = new Set([
    'minLength', 'maxLength', 'pattern', 'minimum', 'maximum',
    'minItems', 'maxItems', 'minProperties', 'maxProperties',
    'exclusiveMinimum', 'exclusiveMaximum'
  ]);

  const converted: JsonSchema = {};
  for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
    if (unsupportedKeys.has(k)) continue;
    if (k === 'type' && typeof v === 'string') {
      converted[k] = v.toLowerCase();
    } else if (k === 'properties' && v && typeof v === 'object' && !Array.isArray(v)) {
      converted[k] = Object.fromEntries(
        Object.entries(v as Record<string, unknown>).map(([propKey, propVal]) => [propKey, toCohereJsonSchema(propVal) || {}])
      );
    } else if (k === 'items' && v && typeof v === 'object') {
      converted[k] = toCohereJsonSchema(v) || v;
    } else if (Array.isArray(v) && (k === 'anyOf' || k === 'oneOf')) {
      converted[k] = v.map((item) => toCohereJsonSchema(item) || item);
    } else {
      converted[k] = v;
    }
  }
  return converted;
}

export function validateStructuredResult(result: unknown, schema?: JsonSchema): void {
  if (!schema) {
    if (
      result === null ||
      result === undefined ||
      typeof result !== 'object' ||
      (!Array.isArray(result) && Object.keys(result).length === 0)
    ) {
      throw new Error('Structured response was empty');
    }
    return;
  }

  const validateValue = (value: unknown, definition: JsonSchema, path: string): void => {
    const alternatives = Array.isArray(definition.anyOf)
      ? definition.anyOf
      : Array.isArray(definition.oneOf) ? definition.oneOf : null;
    if (alternatives) {
      const matches = alternatives.filter((alternative) => {
        try {
          if (alternative && typeof alternative === 'object') {
            validateValue(value, alternative as JsonSchema, path);
            return true;
          }
        } catch {
          return false;
        }
        return false;
      });
      if (matches.length === 0 || (Array.isArray(definition.oneOf) && matches.length !== 1)) {
        throw new Error(`Structured response failed schema validation: "${path}" did not match its alternatives`);
      }
      return;
    }
    const declaredTypes = Array.isArray(definition.type)
      ? definition.type.filter((item): item is string => typeof item === 'string').map((item) => item.toLowerCase())
      : typeof definition.type === 'string' ? [definition.type.toLowerCase()] : [];
    const validType =
      declaredTypes.length === 0 || declaredTypes.some((type) =>
        (type === 'null' && value === null) ||
        (type === 'string' && typeof value === 'string') ||
        (type === 'number' && typeof value === 'number' && Number.isFinite(value)) ||
        (type === 'integer' && typeof value === 'number' && Number.isInteger(value)) ||
        (type === 'boolean' && typeof value === 'boolean') ||
        (type === 'array' && Array.isArray(value)) ||
        (type === 'object' && value !== null && typeof value === 'object' && !Array.isArray(value))
      );
    if (!validType) throw new Error(`Structured response failed schema validation: "${path}" has type "${declaredTypes.join('|')}"`);

    if (typeof value === 'string') {
      if (definition.minLength !== undefined && value.length < Number(definition.minLength)) {
        throw new Error(`Structured response failed schema validation: "${path}" is too short`);
      }
      if (definition.maxLength !== undefined && value.length > Number(definition.maxLength)) {
        throw new Error(`Structured response failed schema validation: "${path}" is too long`);
      }
      if (definition.pattern !== undefined && !(new RegExp(String(definition.pattern))).test(value)) {
        throw new Error(`Structured response failed schema validation: "${path}" does not match its pattern`);
      }
    }
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error(`Structured response failed schema validation: "${path}" is not finite`);
    }
    if (typeof value === 'number') {
      if (definition.minimum !== undefined && value < Number(definition.minimum)) {
        throw new Error(`Structured response failed schema validation: "${path}" is below the minimum`);
      }
      if (definition.maximum !== undefined && value > Number(definition.maximum)) {
        throw new Error(`Structured response failed schema validation: "${path}" is above the maximum`);
      }
    }
    if (Array.isArray(value)) {
      if (definition.minItems !== undefined && value.length < Number(definition.minItems)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too few items`);
      }
      if (definition.items && typeof definition.items === 'object') {
        value.forEach((item, index) => validateValue(item, definition.items as JsonSchema, `${path}[${index}]`));
      }
      if (definition.maxItems !== undefined && value.length > Number(definition.maxItems)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too many items`);
      }
    }
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const objectValue = value as Record<string, unknown>;
      if (definition.minProperties !== undefined && Object.keys(objectValue).length < Number(definition.minProperties)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too few properties`);
      }
      if (definition.maxProperties !== undefined && Object.keys(objectValue).length > Number(definition.maxProperties)) {
        throw new Error(`Structured response failed schema validation: "${path}" has too many properties`);
      }
      const properties = definition.properties && typeof definition.properties === 'object'
        ? definition.properties as Record<string, unknown>
        : {};
      const required = Array.isArray(definition.required)
        ? definition.required.filter((key): key is string => typeof key === 'string')
        : [];
      for (const key of required) {
        if (!(key in objectValue)) throw new Error(`Structured response failed schema validation: missing required field "${path}.${key}"`);
      }
      if (definition.additionalProperties === false) {
        for (const key of Object.keys(objectValue)) {
          if (!(key in properties)) throw new Error(`Structured response failed schema validation: unexpected property "${path}.${key}"`);
        }
      }
      for (const [key, property] of Object.entries(properties)) {
        if (key in objectValue && property && typeof property === 'object') {
          validateValue(objectValue[key], property as JsonSchema, `${path}.${key}`);
        }
      }
    }
    if (Array.isArray(definition.enum) && !definition.enum.some((allowed) => Object.is(allowed, value))) {
      throw new Error(`Structured response failed schema validation: "${path}" has an invalid value`);
    }
  };

  validateValue(result, schema, '$');
}
