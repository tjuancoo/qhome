'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react';
import { decryptPayloadWithPin } from '@/crypto/pinCrypto';
import { useI18n } from '@/i18n';
import { LabelIcon } from '@/components/qr/LabelIcon';
import type { QrEncryptedPayloadV1, QrPlainPayloadV1 } from '@/types';

interface PinUnlockCardProps {
  envelope: QrEncryptedPayloadV1;
  onDecrypted: (plain: QrPlainPayloadV1) => void;
}

export function PinUnlockCard({ envelope, onDecrypted }: PinUnlockCardProps) {
  const { t } = useI18n();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!pin.trim() || busy) return;

    setBusy(true);
    setErrorMsg(null);
    const result = await decryptPayloadWithPin(envelope, pin);
    setBusy(false);

    if (result.ok) {
      setPin('');
      onDecrypted(result.value);
    } else {
      setErrorMsg(t.viewer.wrongPinError);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-xl dark:border-slate-200 dark:bg-slate-950">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            {t.viewer.encryptedTitle}
          </p>
          <h1 className="flex items-center gap-2 text-xl font-black text-slate-950 dark:text-white">
            <LabelIcon name={envelope.icon} className="h-5 w-5" />
            <span>{envelope.title}</span>
          </h1>
        </div>
      </div>

      <p className="mb-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {t.viewer.encryptedSubtitle}
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <input
            type={showPin ? 'text' : 'password'}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder={t.viewer.pinPlaceholder}
            autoComplete="off"
            autoFocus
            className="w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-3.5 pr-12 text-lg font-mono tracking-wider text-slate-950 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-amber-400"
          />
          <button
            type="button"
            onClick={() => setShowPin((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
          >
            {showPin ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy || pin.trim().length < 4}
          className="w-full rounded-xl bg-slate-950 px-4 py-3.5 text-base font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
        >
          {busy ? t.viewer.unlocking : t.viewer.unlockButton}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>PBKDF2-SHA256 · AES-256-GCM</span>
        <span>
          {t.print.revPrefix} {envelope.rev}
        </span>
      </div>
    </div>
  );
}
