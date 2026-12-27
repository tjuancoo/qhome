import { describe, expect, it } from 'vitest';
import { MAX_IMPORT_JSON_BYTES } from '@/codec/limits';
import { migratePayload } from '@/codec/migrate';
import {
  exportLabelsJson,
  importLabelsJson,
  loadStoredLabels,
  saveStoredLabels,
  type StorageLike,
} from '@/storage/localStorageAdapter';
import { createDefaultPayload } from '@/templates';
import type { StoredLabelV1 } from '@/types';

describe('Versioned Schema Migration & LocalStorage Adapter', () => {
  it('tolerates and strips unknown forward-compatible fields on v: 1 payloads', () => {
    const base = createDefaultPayload('appliance', 'es');
    const withUnknownFields = {
      ...base,
      futureColorTheme: 'neon-blue',
      unknownNested: { hello: 'world' },
      data: {
        ...base.data,
        futureWarrantyYears: 5,
      },
    };

    const res = migratePayload(withUnknownFields);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual(base);
      expect('futureColorTheme' in res.value).toBe(false);
    }
  });

  it('rejects unsupported major schema versions cleanly', () => {
    const res = migratePayload({
      ...createDefaultPayload('custom', 'es'),
      v: 99,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('UNSUPPORTED_VERSION');
    }
  });

  it('rejects payloads containing malicious javascript: URLs during schema validation', () => {
    const bad = {
      ...createDefaultPayload('appliance', 'es'),
      url: 'javascript:alert(1)',
    };
    const res = migratePayload(bad);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('SCHEMA_VALIDATION_FAILED');
    }
  });

  it('handles QuotaExceededError and SecurityError gracefully in localStorage adapter', () => {
    const sampleLabel: StoredLabelV1 = {
      id: 'lbl-1',
      createdAt: '2026-12-27T00:00:00.000Z',
      updatedAt: '2026-12-27T00:00:00.000Z',
      mode: 'url',
      ecc: 'Q',
      payload: createDefaultPayload('emergency_home', 'es'),
    };

    const quotaStorage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('Storage quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };

    const quotaRes = saveStoredLabels([sampleLabel], quotaStorage);
    expect(quotaRes.ok).toBe(false);
    if (!quotaRes.ok) {
      expect(quotaRes.error.code).toBe('QUOTA_EXCEEDED');
    }

    const privateModeStorage: StorageLike = {
      getItem: () => {
        const err = new Error('Access denied');
        err.name = 'SecurityError';
        throw err;
      },
      setItem: () => {
        const err = new Error('Access denied');
        err.name = 'SecurityError';
        throw err;
      },
      removeItem: () => {},
    };

    const readRes = loadStoredLabels(privateModeStorage);
    expect(readRes.ok).toBe(false);
    if (!readRes.ok) {
      expect(readRes.error.code).toBe('STORAGE_UNAVAILABLE');
    }
  });

  it('exports and imports versioned v1 JSON backups and rejects tampered/oversized backups', () => {
    const sampleLabel: StoredLabelV1 = {
      id: 'lbl-2',
      createdAt: '2026-12-27T00:00:00.000Z',
      updatedAt: '2026-12-27T00:00:00.000Z',
      mode: 'wifi',
      ecc: 'M',
      payload: createDefaultPayload('wifi', 'es'),
    };

    const exported = exportLabelsJson([sampleLabel]);
    const imported = importLabelsJson(exported);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.value).toEqual([sampleLabel]);
    }

    // Reject oversized import
    const oversized = ' '.repeat(MAX_IMPORT_JSON_BYTES + 10);
    const oversizedRes = importLabelsJson(oversized);
    expect(oversizedRes.ok).toBe(false);
    if (!oversizedRes.ok) {
      expect(oversizedRes.error.code).toBe('FILE_TOO_LARGE');
    }

    // Reject backup containing unsafe javascript: URL
    const poisoned = exported.replace(
      '"rev":',
      '"url":"javascript:alert(1)","rev":',
    );
    const poisonedRes = importLabelsJson(poisoned);
    expect(poisonedRes.ok).toBe(false);
    if (!poisonedRes.ok) {
      expect(poisonedRes.error.code).toBe('VALIDATION_ERROR');
    }
  });
});
