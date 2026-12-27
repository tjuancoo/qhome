import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { bytesToBase64Url } from '@/codec/base64url';
import { safeDecompressBytes } from '@/codec/compression';
import { MAX_DECOMPRESSED_BYTES, MAX_HASH_LENGTH } from '@/codec/limits';
import { decodeUrlHashPayload } from '@/codec/urlCodec';
import { normalizePhoneToTel, sanitizeAndValidateUrl } from '@/schemas/safeUrl';

function listSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx|css)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('QHome Security Controls', () => {
  it('aborts zip-bomb payloads during streaming inflate before memory exhaustion', () => {
    // 1 MB of zeros compresses to ~1 KB — classic high-ratio deflate zip bomb
    const oneMegabyteZeros = new Uint8Array(1_000_000);
    const bombCompressed = deflateSync(oneMegabyteZeros, { level: 9 });
    expect(bombCompressed.byteLength).toBeLessThan(2048);

    const directResult = safeDecompressBytes(bombCompressed, MAX_DECOMPRESSED_BYTES);
    expect(directResult.ok).toBe(false);
    if (!directResult.ok) {
      expect(directResult.error.code).toBe('ZIP_BOMB_DETECTED');
    }

    // Same bomb embedded in a URL hash must also be rejected cleanly
    const bombHash = `#v=1&d=${bytesToBase64Url(bombCompressed)}`;
    const hashResult = decodeUrlHashPayload(bombHash);
    expect(hashResult.ok).toBe(false);
    if (!hashResult.ok) {
      expect(hashResult.error.code).toBe('ZIP_BOMB_DETECTED');
    }
  });

  it('rejects oversized hashes (> MAX_HASH_LENGTH) prior to decoding', () => {
    const giantHash = `#v=1&d=${'A'.repeat(MAX_HASH_LENGTH + 50)}`;
    const res = decodeUrlHashPayload(giantHash);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('HASH_TOO_LONG');
    }
  });

  it('rejects corrupted Base64URL and truncated deflate payloads safely', () => {
    const badChars = decodeUrlHashPayload('#v=1&d=abc$%!*');
    expect(badChars.ok).toBe(false);
    if (!badChars.ok) {
      expect(badChars.error.code).toBe('INVALID_BASE64URL');
    }

    const garbageBytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x01, 0x02]);
    const badDeflate = decodeUrlHashPayload(`#v=1&d=${bytesToBase64Url(garbageBytes)}`);
    expect(badDeflate.ok).toBe(false);
    if (!badDeflate.ok) {
      expect(badDeflate.error.code).toBe('CORRUPTED_COMPRESSION');
    }
  });

  it('blocks dangerous URL schemes (javascript:, data:, vbscript:, file:, control chars)', () => {
    const maliciousUrls = [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(document.cookie)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'blob:https://example.com/uuid',
    ];

    for (const url of maliciousUrls) {
      const res = sanitizeAndValidateUrl(url);
      expect(res.ok, `Expected "${url}" to be blocked`).toBe(false);
    }

    expect(normalizePhoneToTel('javascript:alert(1)').ok).toBe(false);
  });

  it('permits strictly validated safe schemes (https:, http:, tel:, mailto:)', () => {
    expect(sanitizeAndValidateUrl('https://example.com/manual?id=42').ok).toBe(true);
    expect(sanitizeAndValidateUrl('http://router.local/status').ok).toBe(true);
    expect(sanitizeAndValidateUrl('tel:+52 55 1234 5678')).toEqual({
      ok: true,
      value: 'tel:+525512345678',
    });
    expect(sanitizeAndValidateUrl('mailto:soporte@example.com').ok).toBe(true);
    expect(normalizePhoneToTel('+1 (555) 234-5678')).toEqual({
      ok: true,
      value: 'tel:+15552345678',
    });
  });

  it('enforces zero usage of dangerouslySetInnerHTML across the entire src/ tree', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const files = listSourceFiles(srcRoot);
    expect(files.length).toBeGreaterThan(10);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(
        content.includes('dangerouslySetInnerHTML'),
        `Forbidden dangerouslySetInnerHTML found in ${file}`,
      ).toBe(false);
    }
  });

  it('enforces physical mm/cm units only (zero px units) inside @media print rules', () => {
    const globalsCssPath = path.resolve(process.cwd(), 'src/app/globals.css');
    const css = fs.readFileSync(globalsCssPath, 'utf8');
    const printIdx = css.indexOf('@media print');
    expect(printIdx).toBeGreaterThan(-1);

    const printSection = css.slice(printIdx);
    expect(printSection).toMatch(/\d+(\.\d+)?(mm|cm)/);
    expect(printSection).not.toMatch(/\dpx\b/);
  });
});
