import {
  DEFAULT_QR_HARD_CAP_BYTES,
  MAX_IMPORT_JSON_BYTES,
  MAX_STORED_LABELS,
  SCHEMA_VERSION,
} from '@/codec/limits';
import {
  appSettingsV1Schema,
  backupBundleV1Schema,
  storedLabelsArraySchema,
} from '@/schemas/storageSchema';
import type {
  AppSettingsV1,
  BackupBundleV1,
  Result,
  StoredLabelV1,
} from '@/types';

export const LABELS_STORAGE_KEY = 'qhome:labels:v1';
export const SETTINGS_STORAGE_KEY = 'qhome:settings:v1';

export type StorageErrorCode =
  | 'STORAGE_UNAVAILABLE'
  | 'QUOTA_EXCEEDED'
  | 'CORRUPTED_STORAGE'
  | 'FILE_TOO_LARGE'
  | 'INVALID_JSON'
  | 'VALIDATION_ERROR';

export interface StorageError {
  code: StorageErrorCode;
  message: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryFallback = new Map<string, string>();
const textEncoder = new TextEncoder();

export const DEFAULT_APP_SETTINGS: AppSettingsV1 = {
  v: SCHEMA_VERSION,
  hardCapBytes: DEFAULT_QR_HARD_CAP_BYTES,
  defaultEcc: 'Q',
  locale: 'es',
};

function isQuotaError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.message.toLowerCase().includes('quota')
  );
}

function resolveStorage(custom?: StorageLike | null): StorageLike | null {
  if (custom !== undefined) {
    return custom;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeReadKey(
  key: string,
  storageOverride?: StorageLike | null,
): Result<string | null, StorageError> {
  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return { ok: true, value: memoryFallback.get(key) ?? null };
  }
  try {
    return { ok: true, value: storage.getItem(key) };
  } catch {
    return {
      ok: false,
      error: {
        code: 'STORAGE_UNAVAILABLE',
        message: 'Local storage is blocked (private browsing or browser restriction).',
      },
    };
  }
}

function safeWriteKey(
  key: string,
  value: string,
  storageOverride?: StorageLike | null,
): Result<void, StorageError> {
  // Always keep in-memory copy updated as graceful session fallback
  memoryFallback.set(key, value);

  const storage = resolveStorage(storageOverride);
  if (!storage) {
    return {
      ok: false,
      error: {
        code: 'STORAGE_UNAVAILABLE',
        message: 'Local storage is unavailable; kept in session memory only.',
      },
    };
  }

  try {
    storage.setItem(key, value);
    return { ok: true, value: undefined };
  } catch (err) {
    if (isQuotaError(err)) {
      return {
        ok: false,
        error: {
          code: 'QUOTA_EXCEEDED',
          message: 'Browser localStorage quota exceeded. Export a JSON backup and remove unused labels.',
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'STORAGE_UNAVAILABLE',
        message: 'Unable to persist to localStorage (private mode or disabled storage).',
      },
    };
  }
}

export function loadStoredLabels(
  storageOverride?: StorageLike | null,
): Result<StoredLabelV1[], StorageError> {
  const rawRes = safeReadKey(LABELS_STORAGE_KEY, storageOverride);
  if (!rawRes.ok) {
    return rawRes;
  }
  if (!rawRes.value) {
    return { ok: true, value: [] };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawRes.value);
  } catch {
    return {
      ok: false,
      error: {
        code: 'CORRUPTED_STORAGE',
        message: 'Saved labels data in localStorage is not valid JSON.',
      },
    };
  }

  const parsed = storedLabelsArraySchema.safeParse(parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'CORRUPTED_STORAGE',
        message: 'Saved labels failed v1 schema validation.',
      },
    };
  }

  return { ok: true, value: parsed.data };
}

export function saveStoredLabels(
  labels: StoredLabelV1[],
  storageOverride?: StorageLike | null,
): Result<void, StorageError> {
  const validated = storedLabelsArraySchema.safeParse(labels.slice(0, MAX_STORED_LABELS));
  if (!validated.success) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: validated.error.issues[0]?.message ?? 'Invalid label data.',
      },
    };
  }

  return safeWriteKey(
    LABELS_STORAGE_KEY,
    JSON.stringify(validated.data),
    storageOverride,
  );
}

export function loadAppSettings(
  storageOverride?: StorageLike | null,
): AppSettingsV1 {
  const rawRes = safeReadKey(SETTINGS_STORAGE_KEY, storageOverride);
  if (!rawRes.ok || !rawRes.value) {
    return DEFAULT_APP_SETTINGS;
  }
  try {
    const parsed = appSettingsV1Schema.safeParse(JSON.parse(rawRes.value));
    return parsed.success ? parsed.data : DEFAULT_APP_SETTINGS;
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(
  settings: AppSettingsV1,
  storageOverride?: StorageLike | null,
): Result<void, StorageError> {
  const parsed = appSettingsV1Schema.safeParse(settings);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid settings configuration.',
      },
    };
  }
  return safeWriteKey(
    SETTINGS_STORAGE_KEY,
    JSON.stringify(parsed.data),
    storageOverride,
  );
}

/**
 * Serializes stored labels into a versioned v1 JSON backup bundle.
 */
export function exportLabelsJson(labels: StoredLabelV1[]): string {
  const bundle: BackupBundleV1 = {
    app: 'qhome',
    v: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    labels,
  };
  return JSON.stringify(bundle, null, 2);
}

/**
 * Strictly validates an uploaded/pasted QHome v1 JSON backup file using Zod.
 * Rejects oversized files, invalid schemas, and dangerous URLs inside imported labels.
 */
export function importLabelsJson(
  rawJsonText: string,
): Result<StoredLabelV1[], StorageError> {
  const bytes = textEncoder.encode(rawJsonText).byteLength;
  if (bytes > MAX_IMPORT_JSON_BYTES) {
    return {
      ok: false,
      error: {
        code: 'FILE_TOO_LARGE',
        message: `Backup file exceeds maximum allowed size (${MAX_IMPORT_JSON_BYTES} bytes).`,
      },
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJsonText);
  } catch {
    return {
      ok: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Imported file is not valid JSON.',
      },
    };
  }

  const parsed = backupBundleV1Schema.safeParse(parsedJson);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message:
          parsed.error.issues
            .slice(0, 2)
            .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
            .join('; ') || 'Imported backup failed v1 schema validation.',
      },
    };
  }

  return { ok: true, value: parsed.data.labels };
}

/**
 * Merges imported labels with existing local labels by id without exceeding MAX_STORED_LABELS.
 */
export function mergeStoredLabels(
  existing: StoredLabelV1[],
  incoming: StoredLabelV1[],
): StoredLabelV1[] {
  const byId = new Map<string, StoredLabelV1>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_STORED_LABELS);
}
