import { base64UrlToBytes, bytesToBase64Url } from '@/codec/base64url';
import { compressBytes, safeDecompressBytes } from '@/codec/compression';
import {
  AES_GCM_IV_BYTES,
  AES_GCM_KEY_BITS,
  AES_GCM_TAG_BITS,
  MAX_COMPRESSED_BYTES,
  MAX_DECOMPRESSED_BYTES,
  MAX_PIN_LENGTH,
  MIN_PIN_LENGTH,
  PBKDF2_DEFAULT_ITERATIONS,
  PBKDF2_MAX_ITERATIONS,
  PBKDF2_MIN_ITERATIONS,
  PBKDF2_SALT_BYTES,
  SCHEMA_VERSION,
} from '@/codec/limits';
import { migratePayload } from '@/codec/migrate';
import { qrEncryptedPayloadV1Schema } from '@/schemas/payloadSchema';
import type {
  CryptoError,
  LabelCategory,
  QrEncryptedPayloadV1,
  QrPlainPayloadV1,
  Result,
} from '@/types';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Copies a Uint8Array into a standalone ArrayBuffer so TypeScript 5.9 strict mode
 * never confuses ArrayBufferLike (SharedArrayBuffer) with BufferSource.
 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function getSubtleCrypto(): SubtleCrypto | null {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    return null;
  }
  return globalThis.crypto.subtle;
}

/**
 * Builds Additional Authenticated Data (AAD) binding unencrypted envelope metadata
 * (schema version, category, public title, review date) to the AES-GCM tag.
 * Tampering with any visible metadata breaks decryption authentication.
 */
function buildEncryptionAad(meta: {
  v: 1;
  cat: LabelCategory;
  title: string;
  rev: string;
}): ArrayBuffer {
  const canonical = `qhome:v${meta.v}|${meta.cat}|${meta.rev}|${meta.title}`;
  return toArrayBuffer(textEncoder.encode(canonical));
}

async function deriveAesGcmKey(
  subtle: SubtleCrypto,
  pin: string,
  salt: Uint8Array,
  iterations: number,
  usage: 'encrypt' | 'decrypt',
): Promise<CryptoKey> {
  const keyMaterial = await subtle.importKey(
    'raw',
    toArrayBuffer(textEncoder.encode(pin)),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: AES_GCM_KEY_BITS,
    },
    false,
    [usage],
  );
}

/**
 * Client-side PIN encryption using Web Crypto API (PBKDF2-SHA256 + AES-256-GCM).
 * Inner plaintext JSON is deflated before encryption to minimize QR symbol density.
 */
export async function encryptPayloadWithPin(
  plain: QrPlainPayloadV1,
  pin: string,
  iterations: number = PBKDF2_DEFAULT_ITERATIONS,
): Promise<Result<QrEncryptedPayloadV1, CryptoError>> {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    return {
      ok: false,
      error: {
        code: 'WEB_CRYPTO_UNAVAILABLE',
        message: 'Web Crypto API is not available in this context (requires HTTPS or localhost).',
      },
    };
  }

  const trimmedPin = pin.trim();
  if (trimmedPin.length < MIN_PIN_LENGTH || trimmedPin.length > MAX_PIN_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PIN',
        message: `PIN must be between ${MIN_PIN_LENGTH} and ${MAX_PIN_LENGTH} characters.`,
      },
    };
  }

  if (
    !Number.isInteger(iterations) ||
    iterations < PBKDF2_MIN_ITERATIONS ||
    iterations > PBKDF2_MAX_ITERATIONS
  ) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PARAMETERS',
        message: `PBKDF2 iterations must be between ${PBKDF2_MIN_ITERATIONS} and ${PBKDF2_MAX_ITERATIONS}.`,
      },
    };
  }

  try {
    const salt = new Uint8Array(PBKDF2_SALT_BYTES);
    const iv = new Uint8Array(AES_GCM_IV_BYTES);
    globalThis.crypto.getRandomValues(salt);
    globalThis.crypto.getRandomValues(iv);

    const serialized = textEncoder.encode(JSON.stringify(plain));
    const compressedInner = compressBytes(serialized);

    const key = await deriveAesGcmKey(subtle, trimmedPin, salt, iterations, 'encrypt');
    const aad = buildEncryptionAad({
      v: SCHEMA_VERSION,
      cat: plain.cat,
      title: plain.title,
      rev: plain.rev,
    });

    const encryptedBuffer = await subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: aad,
        tagLength: AES_GCM_TAG_BITS,
      },
      key,
      toArrayBuffer(compressedInner),
    );

    const envelope: QrEncryptedPayloadV1 = {
      v: SCHEMA_VERSION,
      enc: true,
      cat: plain.cat,
      title: plain.title,
      icon: plain.icon,
      rev: plain.rev,
      kdf: 'PBKDF2-SHA256',
      iter: iterations,
      salt: bytesToBase64Url(salt),
      iv: bytesToBase64Url(iv),
      ct: bytesToBase64Url(new Uint8Array(encryptedBuffer)),
    };

    return { ok: true, value: envelope };
  } catch {
    return {
      ok: false,
      error: {
        code: 'ENCRYPTION_FAILED',
        message: 'Failed to encrypt label payload.',
      },
    };
  }
}

/**
 * Client-side PIN decryption with strict parameter bounds, AAD verification,
 * post-decryption zip-bomb protection, and Zod v1 schema validation.
 */
export async function decryptPayloadWithPin(
  envelopeInput: QrEncryptedPayloadV1,
  pin: string,
): Promise<Result<QrPlainPayloadV1, CryptoError>> {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    return {
      ok: false,
      error: {
        code: 'WEB_CRYPTO_UNAVAILABLE',
        message: 'Web Crypto API is not available in this browser context.',
      },
    };
  }

  const trimmedPin = pin.trim();
  if (trimmedPin.length < MIN_PIN_LENGTH || trimmedPin.length > MAX_PIN_LENGTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PIN',
        message: `PIN must be between ${MIN_PIN_LENGTH} and ${MAX_PIN_LENGTH} characters.`,
      },
    };
  }

  // Re-validate envelope parameters (including PBKDF2 iteration bounds to prevent CPU DoS)
  const parsedEnvelope = qrEncryptedPayloadV1Schema.safeParse(envelopeInput);
  if (!parsedEnvelope.success) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PARAMETERS',
        message: 'Encrypted QR envelope parameters are invalid or out of allowed bounds.',
      },
    };
  }

  const envelope = parsedEnvelope.data;
  const saltRes = base64UrlToBytes(envelope.salt, PBKDF2_SALT_BYTES);
  const ivRes = base64UrlToBytes(envelope.iv, AES_GCM_IV_BYTES);
  const ctRes = base64UrlToBytes(envelope.ct, MAX_COMPRESSED_BYTES + 64);

  if (
    !saltRes.ok ||
    !ivRes.ok ||
    !ctRes.ok ||
    saltRes.value.byteLength !== PBKDF2_SALT_BYTES ||
    ivRes.value.byteLength !== AES_GCM_IV_BYTES
  ) {
    return {
      ok: false,
      error: {
        code: 'INVALID_PARAMETERS',
        message: 'Encrypted QR cryptographic fields have invalid sizes.',
      },
    };
  }

  let decryptedCompressed: Uint8Array;
  try {
    const key = await deriveAesGcmKey(
      subtle,
      trimmedPin,
      saltRes.value,
      envelope.iter,
      'decrypt',
    );
    const aad = buildEncryptionAad({
      v: envelope.v,
      cat: envelope.cat,
      title: envelope.title,
      rev: envelope.rev,
    });

    const plainBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(ivRes.value),
        additionalData: aad,
        tagLength: AES_GCM_TAG_BITS,
      },
      key,
      toArrayBuffer(ctRes.value),
    );

    decryptedCompressed = new Uint8Array(plainBuffer);
  } catch {
    return {
      ok: false,
      error: {
        code: 'DECRYPTION_FAILED',
        message: 'Incorrect PIN or tampered QR payload.',
      },
    };
  }

  // Apply anti-zip-bomb limit to inner compressed payload as well
  const decompressed = safeDecompressBytes(
    decryptedCompressed,
    MAX_DECOMPRESSED_BYTES,
    MAX_COMPRESSED_BYTES,
  );
  if (!decompressed.ok) {
    return {
      ok: false,
      error: {
        code: 'POST_DECRYPT_INVALID',
        message: decompressed.error.message,
      },
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(textDecoder.decode(decompressed.value));
  } catch {
    return {
      ok: false,
      error: {
        code: 'POST_DECRYPT_INVALID',
        message: 'Decrypted payload is not valid JSON.',
      },
    };
  }

  const migrated = migratePayload(parsedJson);
  if (!migrated.ok || migrated.value.enc) {
    return {
      ok: false,
      error: {
        code: 'POST_DECRYPT_INVALID',
        message: 'Decrypted payload failed v1 schema verification.',
      },
    };
  }

  return { ok: true, value: migrated.value };
}
