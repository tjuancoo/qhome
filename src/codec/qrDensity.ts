import QRCode from 'qrcode';
import { DEFAULT_QR_HARD_CAP_BYTES } from '@/codec/limits';
import type { QrDensityReport, QrDensityStatus, QrEccLevel } from '@/types';

const textEncoder = new TextEncoder();

/**
 * Computes exact UTF-8 byte count, QR symbol version (1..40), module dimension,
 * and scannability traffic light (optimal / dense / critical / overflow).
 */
export function analyzeQrDensity(
  content: string,
  ecc: QrEccLevel,
  hardCapBytes: number = DEFAULT_QR_HARD_CAP_BYTES,
): QrDensityReport {
  const byteLength = textEncoder.encode(content).byteLength;
  const exceedsHardCap = byteLength > hardCapBytes;
  const remainingToHardCap = hardCapBytes - byteLength;

  if (byteLength === 0) {
    return {
      byteLength: 0,
      estimatedVersion: null,
      modulesCount: null,
      ecc,
      hardCapBytes,
      exceedsHardCap: false,
      status: 'optimal',
      remainingToHardCap: hardCapBytes,
    };
  }

  let version: number | null = null;
  let modulesCount: number | null = null;

  try {
    const qr = QRCode.create(content, { errorCorrectionLevel: ecc });
    version = qr.version;
    modulesCount = qr.modules.size;
  } catch {
    return {
      byteLength,
      estimatedVersion: null,
      modulesCount: null,
      ecc,
      hardCapBytes,
      exceedsHardCap: true,
      status: 'overflow',
      remainingToHardCap,
    };
  }

  let status: QrDensityStatus;
  if (exceedsHardCap) {
    status = 'overflow';
  } else if (version <= 10) {
    status = 'optimal';
  } else if (version <= 18) {
    status = 'dense';
  } else {
    status = 'critical';
  }

  return {
    byteLength,
    estimatedVersion: version,
    modulesCount,
    ecc,
    hardCapBytes,
    exceedsHardCap,
    status,
    remainingToHardCap,
  };
}
