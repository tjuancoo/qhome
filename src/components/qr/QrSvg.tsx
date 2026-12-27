'use client';

import React, { useMemo } from 'react';
import QRCode from 'qrcode';
import { QR_QUIET_ZONE_MODULES } from '@/codec/limits';
import type { QrEccLevel } from '@/types';

export interface QrVectorGeometry {
  totalModules: number;
  symbolModules: number;
  pathData: string;
}

/**
 * Generates an optimized SVG path string from QRCode matrix modules
 * with guaranteed minimum 4-module quiet zone on every side.
 */
export function buildQrVectorGeometry(
  value: string,
  ecc: QrEccLevel,
  quietZone: number = QR_QUIET_ZONE_MODULES,
): QrVectorGeometry | null {
  if (!value) return null;
  const safeQuietZone = Math.max(QR_QUIET_ZONE_MODULES, quietZone);

  try {
    const qr = QRCode.create(value, { errorCorrectionLevel: ecc });
    const size = qr.modules.size;
    const parts: string[] = [];

    for (let row = 0; row < size; row += 1) {
      let col = 0;
      while (col < size) {
        if (qr.modules.get(row, col)) {
          const startCol = col;
          while (col < size && qr.modules.get(row, col)) {
            col += 1;
          }
          const runLength = col - startCol;
          const x = startCol + safeQuietZone;
          const y = row + safeQuietZone;
          parts.push(`M${x} ${y}h${runLength}v1h-${runLength}z`);
        } else {
          col += 1;
        }
      }
    }

    return {
      totalModules: size + safeQuietZone * 2,
      symbolModules: size,
      pathData: parts.join(''),
    };
  } catch {
    return null;
  }
}

interface QrSvgProps {
  value: string;
  ecc: QrEccLevel;
  className?: string;
  ariaLabel?: string;
}

/**
 * Pure React vector QR renderer:
 * - Renders native JSX <svg><rect /><path /></svg> elements with zero raw HTML injection
 * - Strict #000000 modules on #FFFFFF background
 * - Enforces >= 4-module ISO/IEC 18004 quiet zone
 */
export function QrSvg({ value, ecc, className = 'h-full w-full', ariaLabel = 'QR Code' }: QrSvgProps) {
  const geometry = useMemo(() => buildQrVectorGeometry(value, ecc), [value, ecc]);

  if (!geometry) {
    return (
      <div
        className={`flex items-center justify-center border border-dashed border-red-400 bg-white p-2 text-center text-xs font-medium text-red-700 ${className}`}
        role="img"
        aria-label={ariaLabel}
      >
        QR overflow
      </div>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${geometry.totalModules} ${geometry.totalModules}`}
      className={className}
      role="img"
      aria-label={ariaLabel}
      shapeRendering="crispEdges"
    >
      <rect
        x={0}
        y={0}
        width={geometry.totalModules}
        height={geometry.totalModules}
        fill="#FFFFFF"
      />
      <path d={geometry.pathData} fill="#000000" />
    </svg>
  );
}
