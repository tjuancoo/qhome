/**
 * Security, compression, cryptographic, and QR density limits for QHome v1.
 * All limits are strictly enforced before untrusted input is expanded or rendered.
 */

export const SCHEMA_VERSION = 1 as const;

/** Maximum accepted raw length of window.location.hash (characters) before decoding. */
export const MAX_HASH_LENGTH = 4096;

/** Maximum accepted compressed byte length after Base64URL decode (bytes). */
export const MAX_COMPRESSED_BYTES = 2560;

/**
 * Hard cap on inflated UTF-8 payload size (bytes).
 * Enforced incrementally during streaming decompression to stop zip bombs early.
 */
export const MAX_DECOMPRESSED_BYTES = 8192;

/** Chunk size (bytes) fed per step into streaming fflate.Inflate. */
export const INFLATE_INPUT_CHUNK_BYTES = 64;

/** Default configurable hard cap for final QR content (UTF-8 bytes). */
export const DEFAULT_QR_HARD_CAP_BYTES = 900;
export const MIN_QR_HARD_CAP_BYTES = 300;
export const MAX_QR_HARD_CAP_BYTES = 1600;

/** Minimum ISO/IEC 18004 quiet zone around the QR symbol (in modules). */
export const QR_QUIET_ZONE_MODULES = 4;

/**
 * QR readability traffic-light thresholds (UTF-8 byte capacities by ECC level):
 * - optimal: up to QR Version 10 (57x57 modules) — effortless scanning even on 30–50mm labels
 * - dense: QR Versions 11–18 (61x61 to 89x89 modules) — reliable on 50–70mm labels
 * - critical: QR Version 19+ (93x93+ modules) — avoid on small stickers
 */
export const QR_DENSITY_THRESHOLDS = {
  M: {
    optimalMaxBytes: 213,
    denseMaxBytes: 586,
    maxVersion40Bytes: 2331,
  },
  Q: {
    optimalMaxBytes: 151,
    denseMaxBytes: 415,
    maxVersion40Bytes: 1663,
  },
} as const;

/** Web Crypto PBKDF2-HMAC-SHA256 + AES-256-GCM parameters. */
export const PBKDF2_DEFAULT_ITERATIONS = 210_000;
export const PBKDF2_MIN_ITERATIONS = 100_000;
export const PBKDF2_MAX_ITERATIONS = 600_000;
export const PBKDF2_SALT_BYTES = 16;
export const AES_GCM_IV_BYTES = 12;
export const AES_GCM_KEY_BITS = 256;
export const AES_GCM_TAG_BITS = 128;

export const MIN_PIN_LENGTH = 4;
export const MAX_PIN_LENGTH = 64;

/** Local persistence & JSON backup import caps. */
export const MAX_IMPORT_JSON_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MAX_STORED_LABELS = 500;
