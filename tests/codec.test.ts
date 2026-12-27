import { describe, expect, it } from 'vitest';
import { compressBytes, safeDecompressBytes } from '@/codec/compression';
import { encodePlainTextQr } from '@/codec/plainText';
import { analyzeQrDensity } from '@/codec/qrDensity';
import {
  decodeUrlHashPayload,
  encodeUrlHashPayload,
  isQHomePayloadHash,
} from '@/codec/urlCodec';
import {
  buildPhysicalStickerSvg,
  buildStandaloneQrSvg,
} from '@/components/qr/svgExport';
import { createDefaultPayload } from '@/templates';
import type { LabelCategory } from '@/types';

const ALL_CATEGORIES: LabelCategory[] = [
  'emergency_home',
  'wifi',
  'vehicle',
  'appliance',
  'custom',
];

describe('QHome Codec Round-Trip & Density Analysis', () => {
  it('round-trips raw deflate compression/decompression losslessly', () => {
    const sample = new TextEncoder().encode(
      'Llave de paso agua — girar 90° sentido horario · Emergencias +52 55 1234 5678',
    );
    const compressed = compressBytes(sample);
    const restored = safeDecompressBytes(compressed);

    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(new TextDecoder().decode(restored.value)).toBe(
        new TextDecoder().decode(sample),
      );
    }
  });

  it.each(ALL_CATEGORIES)(
    'round-trips #v=1&d=<payload> URL encoding and decoding for category "%s"',
    (category) => {
      const original = createDefaultPayload(category, 'es');
      const { hash, fullUrl } = encodeUrlHashPayload(original, 'https://qhome.test/');

      expect(fullUrl.startsWith('https://qhome.test/#v=1&d=')).toBe(true);
      expect(isQHomePayloadHash(hash)).toBe(true);

      const decoded = decodeUrlHashPayload(hash);
      expect(decoded.ok).toBe(true);
      if (decoded.ok) {
        expect(decoded.value).toEqual(original);
      }
    },
  );

  it('generates readable offline plain-text QR output in Spanish and English', () => {
    const payload = createDefaultPayload('vehicle', 'es');
    const esText = encodePlainTextQr(payload, 'es');
    const enText = encodePlainTextQr(payload, 'en');

    expect(esText).toContain('[QHOME]');
    expect(esText).toContain('Aceite:');
    expect(esText).toContain('Rev:');
    expect(enText).toContain('Oil:');
    expect(enText).toContain('Tires:');
  });

  it('computes accurate QR density traffic-light states for M and Q ECC levels', () => {
    const shortUrl = 'https://qhome.test/#v=1&d=abc123';
    const optimalReport = analyzeQrDensity(shortUrl, 'Q', 900);
    expect(optimalReport.status).toBe('optimal');
    expect(optimalReport.exceedsHardCap).toBe(false);
    expect(optimalReport.estimatedVersion).toBeGreaterThanOrEqual(1);
    expect(optimalReport.estimatedVersion).toBeLessThanOrEqual(10);

    const mediumPayload = 'A'.repeat(320);
    const denseReport = analyzeQrDensity(mediumPayload, 'Q', 900);
    expect(['dense', 'critical']).toContain(denseReport.status);
    expect(denseReport.exceedsHardCap).toBe(false);

    const cappedReport = analyzeQrDensity('B'.repeat(500), 'M', 400);
    expect(cappedReport.exceedsHardCap).toBe(true);
    expect(cappedReport.status).toBe('overflow');
  });

  it('builds pure black-on-white vector SVGs with physical mm units and XML escaping', () => {
    const qrOnly = buildStandaloneQrSvg('https://qhome.test/#v=1&d=test', 'Q', 50);
    expect(qrOnly).not.toBeNull();
    expect(qrOnly).toContain('width="50mm" height="50mm"');
    expect(qrOnly).toContain('fill="#FFFFFF"');
    expect(qrOnly).toContain('fill="#000000"');

    const sticker = buildPhysicalStickerSvg({
      value: 'https://qhome.test/#v=1&d=test',
      ecc: 'Q',
      title: 'GAS & <AGUA>',
      subtitle: 'Cerrar "rápido" 90°',
      rev: '2026-12-27',
      preset: '50x30',
    });
    expect(sticker).not.toBeNull();
    expect(sticker).toContain('width="50mm" height="30mm"');
    expect(sticker).toContain('GAS &amp; &lt;AGUA&gt;');
    expect(sticker).not.toContain('<AGUA>');
  });
});
