import { z } from 'zod';
import {
  MAX_QR_HARD_CAP_BYTES,
  MAX_STORED_LABELS,
  MIN_QR_HARD_CAP_BYTES,
  SCHEMA_VERSION,
} from '@/codec/limits';
import { qrPlainPayloadV1Schema } from '@/schemas/payloadSchema';

export const qrEncodingModeSchema = z.enum(['url', 'wifi', 'text']);
export const qrEccLevelSchema = z.enum(['M', 'Q']);

export const storedLabelV1Schema = z.object({
  id: z.string().min(1).max(64),
  createdAt: z.string().min(1).max(40),
  updatedAt: z.string().min(1).max(40),
  mode: qrEncodingModeSchema,
  ecc: qrEccLevelSchema,
  payload: qrPlainPayloadV1Schema,
});

export const storedLabelsArraySchema = z
  .array(storedLabelV1Schema)
  .max(MAX_STORED_LABELS);

export const backupBundleV1Schema = z.object({
  app: z.literal('qhome'),
  v: z.literal(SCHEMA_VERSION),
  exportedAt: z.string().min(1).max(40),
  labels: storedLabelsArraySchema,
});

export const appSettingsV1Schema = z.object({
  v: z.literal(SCHEMA_VERSION),
  hardCapBytes: z
    .number()
    .int()
    .min(MIN_QR_HARD_CAP_BYTES)
    .max(MAX_QR_HARD_CAP_BYTES),
  defaultEcc: qrEccLevelSchema,
  locale: z.enum(['es', 'en']),
  customBaseUrl: z
    .string()
    .max(256)
    .optional()
    .transform((v) => (v && v.trim().length > 0 ? v.trim().replace(/\/+$/, '') : undefined)),
});
