import { Inflate, deflateSync } from 'fflate';
import {
  INFLATE_INPUT_CHUNK_BYTES,
  MAX_COMPRESSED_BYTES,
  MAX_DECOMPRESSED_BYTES,
} from '@/codec/limits';
import type { CodecError, Result } from '@/types';

/**
 * Compresses UTF-8 bytes with raw deflate (RFC 1951) at maximum level for compact QRs.
 */
export function compressBytes(data: Uint8Array): Uint8Array {
  return deflateSync(data, { level: 9 });
}

/**
 * Streaming deflate decompression with strict pre-check and incremental output cap.
 * Feeds small input slices to fflate.Inflate and aborts immediately when inflated output
 * exceeds maxOutputBytes, preventing client-side zip-bomb memory exhaustion (DoS).
 */
export function safeDecompressBytes(
  compressed: Uint8Array,
  maxOutputBytes: number = MAX_DECOMPRESSED_BYTES,
  maxCompressedBytes: number = MAX_COMPRESSED_BYTES,
): Result<Uint8Array, CodecError> {
  if (compressed.byteLength === 0) {
    return {
      ok: false,
      error: {
        code: 'CORRUPTED_COMPRESSION',
        message: 'Compressed payload is empty.',
      },
    };
  }

  if (compressed.byteLength > maxCompressedBytes) {
    return {
      ok: false,
      error: {
        code: 'COMPRESSED_SIZE_EXCEEDED',
        message: `Compressed payload (${compressed.byteLength} bytes) exceeds limit (${maxCompressedBytes} bytes).`,
      },
    };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  let abortedForSize = false;
  let completed = false;

  const inflator = new Inflate((chunk, final) => {
    if (abortedForSize) {
      return;
    }
    totalBytes += chunk.byteLength;
    if (totalBytes > maxOutputBytes) {
      abortedForSize = true;
      chunks.length = 0;
      return;
    }
    if (chunk.byteLength > 0) {
      chunks.push(chunk.slice());
    }
    if (final) {
      completed = true;
    }
  });

  try {
    for (
      let offset = 0;
      offset < compressed.byteLength;
      offset += INFLATE_INPUT_CHUNK_BYTES
    ) {
      const end = Math.min(offset + INFLATE_INPUT_CHUNK_BYTES, compressed.byteLength);
      const isFinal = end >= compressed.byteLength;
      inflator.push(compressed.subarray(offset, end), isFinal);

      if (abortedForSize) {
        return {
          ok: false,
          error: {
            code: 'ZIP_BOMB_DETECTED',
            message: `Decompressed output exceeded hard security limit of ${maxOutputBytes} bytes.`,
          },
        };
      }
    }
  } catch {
    if (abortedForSize) {
      return {
        ok: false,
        error: {
          code: 'ZIP_BOMB_DETECTED',
          message: `Decompressed output exceeded hard security limit of ${maxOutputBytes} bytes.`,
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'CORRUPTED_COMPRESSION',
        message: 'Compressed QR stream is corrupted or malformed.',
      },
    };
  }

  if (abortedForSize) {
    return {
      ok: false,
      error: {
        code: 'ZIP_BOMB_DETECTED',
        message: `Decompressed output exceeded hard security limit of ${maxOutputBytes} bytes.`,
      },
    };
  }

  if (!completed) {
    return {
      ok: false,
      error: {
        code: 'CORRUPTED_COMPRESSION',
        message: 'Compressed QR stream ended prematurely (truncated data).',
      },
    };
  }

  const output = new Uint8Array(totalBytes);
  let writeOffset = 0;
  for (const chunk of chunks) {
    output.set(chunk, writeOffset);
    writeOffset += chunk.byteLength;
  }

  return { ok: true, value: output };
}
