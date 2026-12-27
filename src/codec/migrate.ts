import { SCHEMA_VERSION } from '@/codec/limits';
import {
  qrPlainPayloadV1Schema,
  qrWirePayloadV1Schema,
} from '@/schemas/payloadSchema';
import type { CodecError, QrWirePayloadV1, Result } from '@/types';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Versioned payload migration and validation layer.
 * - Guarantees backward compatibility for legacy (unversioned v0) objects where possible.
 * - Tolerates unknown extra fields on v1 payloads (forward-compatible minor upgrades)
 *   while stripping unvalidated fields before they reach React components.
 * - Rejects unknown future major versions with a typed UNSUPPORTED_VERSION error.
 */
export function migratePayload(raw: unknown): Result<QrWirePayloadV1, CodecError> {
  if (!isPlainRecord(raw)) {
    return {
      ok: false,
      error: {
        code: 'SCHEMA_VALIDATION_FAILED',
        message: 'Payload root must be a JSON object.',
      },
    };
  }

  const version = raw['v'];

  // Defensive v0 -> v1 migration if a legacy object lacked explicit v field
  if (version === undefined) {
    const today = new Date().toISOString().slice(0, 10);
    const candidate = {
      ...raw,
      v: SCHEMA_VERSION,
      enc: false,
      icon: typeof raw['icon'] === 'string' ? raw['icon'] : 'file-text',
      sev: typeof raw['sev'] === 'string' ? raw['sev'] : 'info',
      rev: typeof raw['rev'] === 'string' ? raw['rev'] : today,
    };

    const parsedV0 = qrPlainPayloadV1Schema.safeParse(candidate);
    if (!parsedV0.success) {
      return {
        ok: false,
        error: {
          code: 'SCHEMA_VALIDATION_FAILED',
          message: 'Unversioned payload failed v1 migration validation.',
          details: parsedV0.error.issues[0]?.message,
        },
      };
    }

    return { ok: true, value: parsedV0.data };
  }

  if (version !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_VERSION',
        message: `Unsupported payload schema version: ${String(version)}.`,
      },
    };
  }

  const parsed = qrWirePayloadV1Schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'SCHEMA_VALIDATION_FAILED',
        message: 'Payload does not conform to QHome v1 schema.',
        details: parsed.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
          .join('; '),
      },
    };
  }

  return { ok: true, value: parsed.data };
}
