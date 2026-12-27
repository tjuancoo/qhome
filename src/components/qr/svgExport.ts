import { QR_QUIET_ZONE_MODULES } from '@/codec/limits';
import { buildQrVectorGeometry } from '@/components/qr/QrSvg';
import type { QrEccLevel, SheetCellPreset } from '@/types';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1))}…`;
}

/**
 * Generates a pure vector SVG containing only the QR code (#000000 on #FFFFFF)
 * with a guaranteed 4-module quiet zone and physical mm dimensions.
 */
export function buildStandaloneQrSvg(
  value: string,
  ecc: QrEccLevel,
  sizeMm: number = 50,
): string | null {
  const geo = buildQrVectorGeometry(value, ecc, QR_QUIET_ZONE_MODULES);
  if (!geo) return null;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizeMm}mm" height="${sizeMm}mm" viewBox="0 0 ${geo.totalModules} ${geo.totalModules}" shape-rendering="crispEdges">`,
    `  <rect x="0" y="0" width="${geo.totalModules}" height="${geo.totalModules}" fill="#FFFFFF"/>`,
    `  <path d="${geo.pathData}" fill="#000000"/>`,
    `</svg>`,
  ].join('\n');
}

export interface PhysicalStickerSvgParams {
  value: string;
  ecc: QrEccLevel;
  title: string;
  subtitle?: string;
  rev: string;
  encrypted?: boolean;
  preset: SheetCellPreset;
  revPrefix?: string;
}

/**
 * Generates a complete, browser-independent physical vector sticker (.svg)
 * with exact millimeter dimensions (50x50 mm, 70x70 mm, or 50x30 mm thermal horizontal).
 */
export function buildPhysicalStickerSvg(
  params: PhysicalStickerSvgParams,
): string | null {
  const geo = buildQrVectorGeometry(params.value, params.ecc, QR_QUIET_ZONE_MODULES);
  if (!geo) return null;

  const revPrefix = params.revPrefix ?? 'Rev:';
  const safeTitle = escapeXml(
    truncateText(params.title.toUpperCase(), params.preset === '50x30' ? 18 : 26),
  );
  const safeSub = params.subtitle
    ? escapeXml(truncateText(params.subtitle, params.preset === '50x30' ? 24 : 36))
    : '';
  const safeFooter = escapeXml(
    `${revPrefix} ${params.rev}${params.encrypted ? ' · PIN' : ''} · QHome`,
  );

  if (params.preset === '50x30') {
    // Thermal horizontal 50mm x 30mm: QR (26mm x 26mm) on left, text column on right
    const widthMm = 50;
    const heightMm = 30;
    const qrBoxMm = 26;
    const qrScale = qrBoxMm / geo.totalModules;

    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${widthMm} ${heightMm}">`,
      `  <rect x="0" y="0" width="${widthMm}" height="${heightMm}" fill="#FFFFFF"/>`,
      `  <rect x="0.4" y="0.4" width="${widthMm - 0.8}" height="${heightMm - 0.8}" rx="1.2" fill="none" stroke="#000000" stroke-width="0.4"/>`,
      `  <g transform="translate(2, 2) scale(${qrScale.toFixed(6)})" shape-rendering="crispEdges">`,
      `    <rect x="0" y="0" width="${geo.totalModules}" height="${geo.totalModules}" fill="#FFFFFF"/>`,
      `    <path d="${geo.pathData}" fill="#000000"/>`,
      `  </g>`,
      `  <line x1="29" y1="2" x2="29" y2="28" stroke="#000000" stroke-width="0.2" stroke-dasharray="0.8 0.8"/>`,
      `  <text x="30.5" y="7.5" font-family="ui-sans-serif, system-ui, sans-serif" font-size="2.7" font-weight="800" fill="#000000">${safeTitle}</text>`,
      safeSub
        ? `  <text x="30.5" y="13.5" font-family="ui-sans-serif, system-ui, sans-serif" font-size="2.1" font-weight="500" fill="#111111">${safeSub}</text>`
        : '',
      `  <text x="30.5" y="26.5" font-family="ui-monospace, monospace" font-size="1.8" fill="#333333">${safeFooter}</text>`,
      `</svg>`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // Square labels: 50x50mm or 70x70mm
  const sizeMm = params.preset === '70x70' ? 70 : 50;
  const headerH = params.preset === '70x70' ? 13 : 10;
  const footerH = params.preset === '70x70' ? 6 : 5;
  const qrAreaMm = sizeMm - headerH - footerH - 3;
  const qrX = (sizeMm - qrAreaMm) / 2;
  const qrY = headerH + 1.2;
  const qrScale = qrAreaMm / geo.totalModules;
  const titleFont = params.preset === '70x70' ? 4.2 : 3.2;
  const subFont = params.preset === '70x70' ? 2.7 : 2.1;
  const footerFont = params.preset === '70x70' ? 2.2 : 1.8;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizeMm}mm" height="${sizeMm}mm" viewBox="0 0 ${sizeMm} ${sizeMm}">`,
    `  <rect x="0" y="0" width="${sizeMm}" height="${sizeMm}" fill="#FFFFFF"/>`,
    `  <rect x="0.5" y="0.5" width="${sizeMm - 1}" height="${sizeMm - 1}" rx="1.5" fill="none" stroke="#000000" stroke-width="0.45"/>`,
    `  <rect x="0.5" y="0.5" width="${sizeMm - 1}" height="${headerH}" rx="1.2" fill="#000000"/>`,
    `  <text x="${sizeMm / 2}" y="${safeSub ? headerH * 0.48 : headerH * 0.65}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${titleFont}" font-weight="800" fill="#FFFFFF">${safeTitle}</text>`,
    safeSub
      ? `  <text x="${sizeMm / 2}" y="${headerH * 0.84}" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="${subFont}" font-weight="500" fill="#EAEAEA">${safeSub}</text>`
      : '',
    `  <g transform="translate(${qrX.toFixed(3)}, ${qrY.toFixed(3)}) scale(${qrScale.toFixed(6)})" shape-rendering="crispEdges">`,
    `    <rect x="0" y="0" width="${geo.totalModules}" height="${geo.totalModules}" fill="#FFFFFF"/>`,
    `    <path d="${geo.pathData}" fill="#000000"/>`,
    `  </g>`,
    `  <text x="${sizeMm / 2}" y="${sizeMm - 2}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="${footerFont}" fill="#222222">${safeFooter}</text>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function downloadSvgFile(svgMarkup: string, filename: string): void {
  const safeName = filename
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'qhome-label';
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = safeName.endsWith('.svg') ? safeName : `${safeName}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
