import { z } from 'zod';
import {
  PBKDF2_MAX_ITERATIONS,
  PBKDF2_MIN_ITERATIONS,
  SCHEMA_VERSION,
} from '@/codec/limits';
import { safeTelZodSchema, safeUrlZodSchema } from '@/schemas/safeUrl';

export const labelCategorySchema = z.enum([
  'emergency_home',
  'wifi',
  'vehicle',
  'appliance',
  'custom',
]);

export const labelSeveritySchema = z.enum(['critical', 'warning', 'info']);

export const labelIconSchema = z.enum([
  'droplets',
  'flame',
  'zap',
  'wifi',
  'car',
  'wrench',
  'refrigerator',
  'shield-alert',
  'key-round',
  'file-text',
  'phone',
]);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date format');

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.trim())
    .optional()
    .transform((s) => (s && s.length > 0 ? s : undefined));

const optionalSafeTelSchema = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined))
  .pipe(safeTelZodSchema.optional());

const optionalSafeUrlSchema = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined))
  .pipe(safeUrlZodSchema.optional());

export const emergencyHomeDataSchema = z.object({
  subtype: z.enum(['water', 'gas', 'electric', 'general']),
  shutoffInstruction: z.string().trim().min(1).max(240),
  location: z.string().trim().min(1).max(160),
  breakerOrValveId: optionalTrimmedString(80),
  notes: optionalTrimmedString(400),
});

export const wifiDataSchema = z.object({
  ssid: z.string().trim().min(1).max(64),
  security: z.enum(['WPA', 'WEP', 'nopass']),
  password: optionalTrimmedString(128),
  hidden: z.boolean().default(false),
  routerLocation: optionalTrimmedString(160),
});

export const vehicleDataSchema = z.object({
  vehicleName: z.string().trim().min(1).max(80),
  oilSpec: z.string().trim().min(1).max(100),
  filters: optionalTrimmedString(180),
  tirePressurePsi: z.string().trim().min(1).max(80),
  lastServiceDate: optionalTrimmedString(20),
  lastServiceKm: optionalTrimmedString(40),
  notes: optionalTrimmedString(400),
});

export const applianceDataSchema = z.object({
  brandModel: z.string().trim().min(1).max(100),
  serialOrLocation: optionalTrimmedString(120),
  spareParts: optionalTrimmedString(240),
  quickSteps: z.string().trim().min(1).max(400),
  notes: optionalTrimmedString(300),
});

export const customFieldPairSchema = z.object({
  key: z.string().trim().min(1).max(60),
  value: z.string().trim().min(1).max(200),
});

export const customDataSchema = z.object({
  fields: z.array(customFieldPairSchema).min(1).max(12),
  notes: optionalTrimmedString(400),
});

const plainBaseFields = {
  v: z.literal(SCHEMA_VERSION),
  enc: z.literal(false),
  title: z.string().trim().min(1).max(60),
  sub: optionalTrimmedString(90),
  icon: labelIconSchema,
  sev: labelSeveritySchema,
  rev: isoDateSchema,
  tel: optionalSafeTelSchema,
  url: optionalSafeUrlSchema,
};

/**
 * Notice: Zod objects strip unknown fields by default (NOT .strict()),
 * ensuring forward compatibility with future v1.x fields without passing unvalidated data to React.
 */
export const qrPlainPayloadV1Schema = z.discriminatedUnion('cat', [
  z.object({
    ...plainBaseFields,
    cat: z.literal('emergency_home'),
    data: emergencyHomeDataSchema,
  }),
  z.object({
    ...plainBaseFields,
    cat: z.literal('wifi'),
    data: wifiDataSchema,
  }),
  z.object({
    ...plainBaseFields,
    cat: z.literal('vehicle'),
    data: vehicleDataSchema,
  }),
  z.object({
    ...plainBaseFields,
    cat: z.literal('appliance'),
    data: applianceDataSchema,
  }),
  z.object({
    ...plainBaseFields,
    cat: z.literal('custom'),
    data: customDataSchema,
  }),
]);

const b64UrlPattern = /^[A-Za-z0-9\-_]+$/;

export const qrEncryptedPayloadV1Schema = z.object({
  v: z.literal(SCHEMA_VERSION),
  enc: z.literal(true),
  cat: labelCategorySchema,
  title: z.string().trim().min(1).max(60),
  icon: labelIconSchema,
  rev: isoDateSchema,
  kdf: z.literal('PBKDF2-SHA256'),
  iter: z.number().int().min(PBKDF2_MIN_ITERATIONS).max(PBKDF2_MAX_ITERATIONS),
  salt: z.string().min(16).max(40).regex(b64UrlPattern),
  iv: z.string().min(12).max(32).regex(b64UrlPattern),
  ct: z.string().min(16).max(3600).regex(b64UrlPattern),
});

export const qrWirePayloadV1Schema = z.union([
  qrPlainPayloadV1Schema,
  qrEncryptedPayloadV1Schema,
]);
