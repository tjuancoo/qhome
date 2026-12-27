import type { CodecError, Result } from '@/types';

const BASE64URL_REGEX = /^[A-Za-z0-9\-_]+$/;

/**
 * Encodes arbitrary bytes into URL-safe Base64 without padding (RFC 4648 §5).
 */
export function bytesToBase64Url(bytes: Uint8Array): string {
  const CHUNK_SIZE = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += CHUNK_SIZE) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.byteLength));
    let chunkStr = '';
    for (let j = 0; j < slice.length; j += 1) {
      chunkStr += String.fromCharCode(slice[j] ?? 0);
    }
    binary += chunkStr;
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decodes unpadded Base64URL with strict alphabet checks and pre-allocation size cap.
 */
export function base64UrlToBytes(
  input: string,
  maxBytes?: number,
): Result<Uint8Array, CodecError> {
  if (input.length === 0 || input.length % 4 === 1 || !BASE64URL_REGEX.test(input)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_BASE64URL',
        message: 'Payload contains invalid Base64URL characters or malformed length.',
      },
    };
  }

  const estimatedBytes = Math.floor((input.length * 3) / 4);
  if (maxBytes !== undefined && estimatedBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: 'COMPRESSED_SIZE_EXCEEDED',
        message: `Encoded payload exceeds maximum allowed size of ${maxBytes} bytes.`,
      },
    };
  }

  const padded =
    input.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (input.length % 4)) % 4);

  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_BASE64URL',
        message: 'Failed to decode Base64URL payload.',
      },
    };
  }

  if (maxBytes !== undefined && binary.length > maxBytes) {
    return {
      ok: false,
      error: {
        code: 'COMPRESSED_SIZE_EXCEEDED',
        message: `Decoded payload exceeds maximum allowed size of ${maxBytes} bytes.`,
      },
    };
  }

  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }

  return { ok: true, value: out };
}
