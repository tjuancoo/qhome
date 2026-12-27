import { z } from 'zod';
import type { Result } from '@/types';

export const ALLOWED_URL_PROTOCOLS = new Set<string>([
  'https:',
  'http:',
  'tel:',
  'mailto:',
]);

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const TEL_BODY_REGEX = /^\+?[0-9*#()\-.\s]{3,32}$/;
const MAILTO_BODY_REGEX = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export type SafeUrlErrorCode = 'EMPTY_URL' | 'CONTROL_CHARS' | 'INVALID_URL' | 'UNSAFE_SCHEME';

/**
 * Strictly validates an action/reference URL against an allow-list of safe schemes.
 * Blocks javascript:, data:, vbscript:, file:, blob:, and control-character smuggling.
 */
export function sanitizeAndValidateUrl(
  raw: string,
): Result<string, SafeUrlErrorCode> {
  if (CONTROL_CHAR_REGEX.test(raw)) {
    return { ok: false, error: 'CONTROL_CHARS' };
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'EMPTY_URL' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'INVALID_URL' };
  }

  const protocol = parsed.protocol.toLowerCase();
  if (!ALLOWED_URL_PROTOCOLS.has(protocol)) {
    return { ok: false, error: 'UNSAFE_SCHEME' };
  }

  if (protocol === 'tel:') {
    const numberPart = trimmed.slice(4).trim();
    if (!TEL_BODY_REGEX.test(numberPart)) {
      return { ok: false, error: 'INVALID_URL' };
    }
    const normalized = numberPart.replace(/[\s().-]/g, '');
    return { ok: true, value: `tel:${normalized}` };
  }

  if (protocol === 'mailto:') {
    const addr = parsed.pathname.trim();
    if (!MAILTO_BODY_REGEX.test(addr)) {
      return { ok: false, error: 'INVALID_URL' };
    }
    return { ok: true, value: parsed.toString() };
  }

  // http: or https:
  if (!parsed.hostname) {
    return { ok: false, error: 'INVALID_URL' };
  }

  return { ok: true, value: parsed.toString() };
}

/**
 * Normalizes a human phone string ("+52 55 1234 5678") or tel: URI to a strict tel: URI.
 */
export function normalizePhoneToTel(
  raw: string,
): Result<string, 'INVALID_PHONE' | 'UNSAFE_SCHEME'> {
  if (CONTROL_CHAR_REGEX.test(raw)) {
    return { ok: false, error: 'INVALID_PHONE' };
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'INVALID_PHONE' };
  }

  // Reject explicit non-tel schemes (e.g. javascript:1234)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (!trimmed.toLowerCase().startsWith('tel:')) {
      return { ok: false, error: 'UNSAFE_SCHEME' };
    }
    const res = sanitizeAndValidateUrl(trimmed);
    return res.ok
      ? { ok: true, value: res.value }
      : { ok: false, error: res.error === 'UNSAFE_SCHEME' ? 'UNSAFE_SCHEME' : 'INVALID_PHONE' };
  }

  if (!TEL_BODY_REGEX.test(trimmed)) {
    return { ok: false, error: 'INVALID_PHONE' };
  }

  const normalized = trimmed.replace(/[\s().-]/g, '');
  if (normalized.replace(/^\+/, '').length < 3) {
    return { ok: false, error: 'INVALID_PHONE' };
  }

  return { ok: true, value: `tel:${normalized}` };
}

/**
 * Returns whether a validated URL is an external web link (http/https)
 * requiring target="_blank" rel="noopener noreferrer".
 */
export function isExternalWebUrl(url: string): boolean {
  const res = sanitizeAndValidateUrl(url);
  if (!res.ok) return false;
  return res.value.startsWith('https://') || res.value.startsWith('http://');
}

export const safeUrlZodSchema = z
  .string()
  .max(512)
  .transform((val, ctx) => {
    const res = sanitizeAndValidateUrl(val);
    if (!res.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsafe or invalid URL (${res.error})`,
      });
      return z.NEVER;
    }
    return res.value;
  });

export const safeTelZodSchema = z
  .string()
  .max(48)
  .transform((val, ctx) => {
    const res = normalizePhoneToTel(val);
    if (!res.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid or unsafe phone URI (${res.error})`,
      });
      return z.NEVER;
    }
    return res.value;
  });
