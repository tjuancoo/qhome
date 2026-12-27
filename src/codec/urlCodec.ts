import { base64UrlToBytes, bytesToBase64Url } from '@/codec/base64url';
import { compressBytes, safeDecompressBytes } from '@/codec/compression';
import {
  MAX_COMPRESSED_BYTES,
  MAX_DECOMPRESSED_BYTES,
  MAX_HASH_LENGTH,
  SCHEMA_VERSION,
} from '@/codec/limits';
import { migratePayload } from '@/codec/migrate';
import type { CodecError, QrWirePayloadV1, Result } from '@/types';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

const DEFAULT_FALLBACK_URL = 'https://qhome.example.com';

/**
 * Resolves the active base URL for URL-mode QR codes.
 * Priority: explicit override -> NEXT_PUBLIC_APP_URL -> window.location origin -> safe fallback.
 */
export function getConfiguredBaseUrl(override?: string): string {
  const candidate =
    override?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/, '')}`
      : DEFAULT_FALLBACK_URL);

  return candidate.replace(/\/+$/, '');
}

/**
 * Encodes a v1 wire payload (plain or PIN-encrypted) into the zero-backend URL hash format:
 * {BASE_URL}/#v=1&d=<base64url(deflate(JSON))>
 * Data lives exclusively in the fragment (#) and is never sent to any HTTP server.
 */
export function encodeUrlHashPayload(
  wirePayload: QrWirePayloadV1,
  baseUrl?: string,
): { hash: string; fullUrl: string; compressedBytes: number } {
  const jsonBytes = textEncoder.encode(JSON.stringify(wirePayload));
  const compressed = compressBytes(jsonBytes);
  const encoded = bytesToBase64Url(compressed);
  const hash = `#v=${SCHEMA_VERSION}&d=${encoded}`;
  const cleanBase = getConfiguredBaseUrl(baseUrl);

  return {
    hash,
    fullUrl: `${cleanBase}/${hash}`,
    compressedBytes: compressed.byteLength,
  };
}

/**
 * Safely decodes and validates a QHome URL hash fragment (#v=1&d=<payload>).
 * Enforces strict length, compressed size, anti-zip-bomb streaming inflate, JSON, and Zod checks.
 */
export function decodeUrlHashPayload(
  rawHash: string,
): Result<QrWirePayloadV1, CodecError> {
  if (!rawHash || rawHash === '#') {
    return {
      ok: false,
      error: {
        code: 'HASH_EMPTY',
        message: 'No QHome payload found in URL fragment.',
      },
    };
  }

  if (rawHash.length > MAX_HASH_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'HASH_TOO_LONG',
        message: `URL hash exceeds hard safety limit of ${MAX_HASH_LENGTH} characters.`,
      },
    };
  }

  const normalized = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const params = new URLSearchParams(normalized);
  const vParam = params.get('v');
  const dParam = params.get('d');

  if (!vParam || !dParam) {
    return {
      ok: false,
      error: {
        code: 'INVALID_HASH_FORMAT',
        message: 'URL fragment must contain v and d parameters (#v=1&d=...).',
      },
    };
  }

  if (vParam !== String(SCHEMA_VERSION)) {
    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_VERSION',
        message: `Unsupported URL fragment version: v=${vParam}.`,
      },
    };
  }

  const decodedBytes = base64UrlToBytes(dParam, MAX_COMPRESSED_BYTES);
  if (!decodedBytes.ok) {
    return decodedBytes;
  }

  const inflated = safeDecompressBytes(
    decodedBytes.value,
    MAX_DECOMPRESSED_BYTES,
    MAX_COMPRESSED_BYTES,
  );
  if (!inflated.ok) {
    return inflated;
  }

  let jsonText: string;
  try {
    jsonText = textDecoder.decode(inflated.value);
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Decompressed payload is not valid UTF-8.',
      },
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Decompressed payload is not valid JSON.',
      },
    };
  }

  return migratePayload(parsed);
}

/**
 * Checks whether a window.location.hash string looks like a QHome viewer payload.
 */
export function isQHomePayloadHash(hash: string): boolean {
  if (!hash || hash.length < 4) return false;
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  return /(^|&)v=/.test(clean) && /(^|&)d=/.test(clean);
}
