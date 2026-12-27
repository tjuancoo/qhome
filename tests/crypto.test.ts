import { describe, expect, it } from 'vitest';
import { decodeUrlHashPayload, encodeUrlHashPayload } from '@/codec/urlCodec';
import { decryptPayloadWithPin, encryptPayloadWithPin } from '@/crypto/pinCrypto';
import { createDefaultPayload } from '@/templates';

describe('Client-Side PIN Encryption (Web Crypto PBKDF2 + AES-256-GCM)', () => {
  it('encrypts and decrypts a payload round-trip through #v=1&d=... with random salt and IV', async () => {
    const plain = createDefaultPayload('custom', 'es');
    const pin = '849201';

    const encA = await encryptPayloadWithPin(plain, pin);
    const encB = await encryptPayloadWithPin(plain, pin);

    expect(encA.ok).toBe(true);
    expect(encB.ok).toBe(true);
    if (!encA.ok || !encB.ok) return;

    // Distinct random salt, IV, and ciphertext on every encryption
    expect(encA.value.salt).not.toBe(encB.value.salt);
    expect(encA.value.iv).not.toBe(encB.value.iv);
    expect(encA.value.ct).not.toBe(encB.value.ct);

    // Full URL hash round-trip
    const { hash } = encodeUrlHashPayload(encA.value, 'https://qhome.test');
    const decodedWire = decodeUrlHashPayload(hash);
    expect(decodedWire.ok).toBe(true);
    if (!decodedWire.ok || !decodedWire.value.enc) return;

    const decrypted = await decryptPayloadWithPin(decodedWire.value, pin);
    expect(decrypted.ok).toBe(true);
    if (decrypted.ok) {
      expect(decrypted.value).toEqual(plain);
    }
  });

  it('rejects wrong PIN with DECRYPTION_FAILED', async () => {
    const plain = createDefaultPayload('emergency_home', 'es');
    const enc = await encryptPayloadWithPin(plain, 'correct-pin');
    expect(enc.ok).toBe(true);
    if (!enc.ok) return;

    const res = await decryptPayloadWithPin(enc.value, 'wrong-pin');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('DECRYPTION_FAILED');
    }
  });

  it('detects tampering with authenticated envelope metadata (AAD)', async () => {
    const plain = createDefaultPayload('emergency_home', 'es');
    const enc = await encryptPayloadWithPin(plain, '123456');
    expect(enc.ok).toBe(true);
    if (!enc.ok) return;

    const tamperedTitleEnvelope = {
      ...enc.value,
      title: 'TAMPERED TITLE',
    };

    const res = await decryptPayloadWithPin(tamperedTitleEnvelope, '123456');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('DECRYPTION_FAILED');
    }
  });

  it('rejects out-of-bounds PBKDF2 iterations (prevents CPU DoS and downgrade attacks)', async () => {
    const plain = createDefaultPayload('wifi', 'es');
    const enc = await encryptPayloadWithPin(plain, '998877');
    expect(enc.ok).toBe(true);
    if (!enc.ok) return;

    const cpuDosEnvelope = { ...enc.value, iter: 50_000_000 };
    const dosRes = await decryptPayloadWithPin(cpuDosEnvelope, '998877');
    expect(dosRes.ok).toBe(false);
    if (!dosRes.ok) {
      expect(dosRes.error.code).toBe('INVALID_PARAMETERS');
    }

    const weakEnvelope = { ...enc.value, iter: 500 };
    const weakRes = await decryptPayloadWithPin(weakEnvelope, '998877');
    expect(weakRes.ok).toBe(false);
    if (!weakRes.ok) {
      expect(weakRes.error.code).toBe('INVALID_PARAMETERS');
    }
  });
});
