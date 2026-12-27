'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Moon,
  PhoneCall,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { encodePlainTextQr } from '@/codec/plainText';
import { decodeUrlHashPayload } from '@/codec/urlCodec';
import { useI18n } from '@/i18n';
import { isExternalWebUrl, sanitizeAndValidateUrl } from '@/schemas/safeUrl';
import { LabelIcon } from '@/components/qr/LabelIcon';
import { PinUnlockCard } from '@/components/viewer/PinUnlockCard';
import type { QrPlainPayloadV1 } from '@/types';

interface EmergencyViewerProps {
  rawHash: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onExitViewer: () => void;
}

interface ViewerField {
  id: string;
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}

function extractViewerFields(
  payload: QrPlainPayloadV1,
  t: ReturnType<typeof useI18n>['t'],
): ViewerField[] {
  const fields: ViewerField[] = [];

  switch (payload.cat) {
    case 'emergency_home':
      fields.push({
        id: 'shutoff',
        label: t.editor.fields.shutoffInstruction,
        value: payload.data.shutoffInstruction,
        highlight: true,
      });
      fields.push({
        id: 'location',
        label: t.editor.fields.location,
        value: payload.data.location,
      });
      if (payload.data.breakerOrValveId) {
        fields.push({
          id: 'id',
          label: t.editor.fields.breakerOrValveId,
          value: payload.data.breakerOrValveId,
          mono: true,
        });
      }
      if (payload.data.notes) {
        fields.push({
          id: 'notes',
          label: t.editor.fields.notes,
          value: payload.data.notes,
        });
      }
      break;

    case 'wifi':
      fields.push({
        id: 'ssid',
        label: t.editor.fields.ssid,
        value: payload.data.ssid,
        mono: true,
        highlight: true,
      });
      if (payload.data.security !== 'nopass' && payload.data.password) {
        fields.push({
          id: 'pass',
          label: t.editor.fields.wifiPassword,
          value: payload.data.password,
          mono: true,
          highlight: true,
        });
      }
      fields.push({
        id: 'sec',
        label: t.editor.fields.wifiSecurity,
        value: payload.data.security,
      });
      if (payload.data.routerLocation) {
        fields.push({
          id: 'router',
          label: t.editor.fields.routerLocation,
          value: payload.data.routerLocation,
        });
      }
      break;

    case 'vehicle':
      fields.push({
        id: 'vehicle',
        label: t.editor.fields.vehicleName,
        value: payload.data.vehicleName,
        highlight: true,
      });
      fields.push({
        id: 'oil',
        label: t.editor.fields.oilSpec,
        value: payload.data.oilSpec,
        mono: true,
      });
      fields.push({
        id: 'tires',
        label: t.editor.fields.tirePressurePsi,
        value: payload.data.tirePressurePsi,
        mono: true,
      });
      if (payload.data.filters) {
        fields.push({
          id: 'filters',
          label: t.editor.fields.filters,
          value: payload.data.filters,
          mono: true,
        });
      }
      if (payload.data.lastServiceDate || payload.data.lastServiceKm) {
        fields.push({
          id: 'service',
          label: t.editor.fields.lastServiceDate,
          value: [payload.data.lastServiceDate, payload.data.lastServiceKm]
            .filter(Boolean)
            .join(' · '),
        });
      }
      if (payload.data.notes) {
        fields.push({
          id: 'notes',
          label: t.editor.fields.notes,
          value: payload.data.notes,
        });
      }
      break;

    case 'appliance':
      fields.push({
        id: 'model',
        label: t.editor.fields.brandModel,
        value: payload.data.brandModel,
        highlight: true,
      });
      if (payload.data.serialOrLocation) {
        fields.push({
          id: 'serial',
          label: t.editor.fields.serialOrLocation,
          value: payload.data.serialOrLocation,
          mono: true,
        });
      }
      if (payload.data.spareParts) {
        fields.push({
          id: 'parts',
          label: t.editor.fields.spareParts,
          value: payload.data.spareParts,
          mono: true,
        });
      }
      fields.push({
        id: 'steps',
        label: t.editor.fields.quickSteps,
        value: payload.data.quickSteps,
      });
      if (payload.data.notes) {
        fields.push({
          id: 'notes',
          label: t.editor.fields.notes,
          value: payload.data.notes,
        });
      }
      break;

    case 'custom':
      payload.data.fields.forEach((pair, idx) => {
        fields.push({
          id: `custom-${idx}`,
          label: pair.key,
          value: pair.value,
          highlight: idx === 0,
        });
      });
      if (payload.data.notes) {
        fields.push({
          id: 'notes',
          label: t.editor.fields.notes,
          value: payload.data.notes,
        });
      }
      break;
  }

  return fields;
}

export function EmergencyViewer({
  rawHash,
  darkMode,
  onToggleDarkMode,
  onExitViewer,
}: EmergencyViewerProps) {
  const { locale, setLocale, t } = useI18n();
  const decoded = useMemo(() => decodeUrlHashPayload(rawHash), [rawHash]);
  const [unlockedForHash, setUnlockedForHash] = useState<{
    hash: string;
    payload: QrPlainPayloadV1;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeDecrypted =
    unlockedForHash && unlockedForHash.hash === rawHash
      ? unlockedForHash.payload
      : null;

  async function copyValue(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Fallback ignored gracefully in restricted clipboard contexts
    }
  }

  const resolvedPlain: QrPlainPayloadV1 | null =
    decoded.ok && !decoded.value.enc
      ? decoded.value
      : activeDecrypted;

  const validatedTel = useMemo(() => {
    if (!resolvedPlain?.tel) return null;
    const res = sanitizeAndValidateUrl(resolvedPlain.tel);
    return res.ok && res.value.startsWith('tel:') ? res.value : null;
  }, [resolvedPlain]);

  const validatedUrl = useMemo(() => {
    if (!resolvedPlain?.url) return null;
    const res = sanitizeAndValidateUrl(resolvedPlain.url);
    return res.ok ? res.value : null;
  }, [resolvedPlain]);

  const severityBannerClass =
    resolvedPlain?.sev === 'critical'
      ? 'bg-red-700 text-white'
      : resolvedPlain?.sev === 'warning'
        ? 'bg-amber-500 text-slate-950'
        : 'bg-slate-900 text-white dark:bg-sky-400 dark:text-slate-950';

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-5 text-slate-950 dark:bg-black dark:text-white">
      <div className="mx-auto max-w-xl">
        {/* Compact Viewer Top Bar */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3 py-1 text-xs font-extrabold tracking-wide text-white dark:bg-white dark:text-slate-950">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {t.viewer.emergencyBadge}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {locale.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              aria-label={darkMode ? t.app.lightMode : t.app.darkMode}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Error Screen */}
        {!decoded.ok && (
          <div
            role="alert"
            className="rounded-2xl border-2 border-red-600 bg-white p-6 shadow-xl dark:bg-slate-950"
          >
            <div className="mb-3 flex items-center gap-3 text-red-700 dark:text-red-400">
              <AlertTriangle className="h-8 w-8 shrink-0" aria-hidden="true" />
              <h1 className="text-xl font-black">{t.viewer.errorTitle}</h1>
            </div>
            <p className="mb-3 rounded-xl bg-red-50 p-3.5 text-sm font-bold text-red-900 dark:bg-red-950/60 dark:text-red-200">
              {t.viewer.errorCodes[decoded.error.code]}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t.viewer.errorHint}
            </p>
            <p className="mt-2 font-mono text-xs text-slate-500">
              CODE: {decoded.error.code}
            </p>
          </div>
        )}

        {/* Encrypted PIN Unlock Screen */}
        {decoded.ok && decoded.value.enc && !activeDecrypted && (
          <PinUnlockCard
            envelope={decoded.value}
            onDecrypted={(plain) =>
              setUnlockedForHash({ hash: rawHash, payload: plain })
            }
          />
        )}

        {/* Decoded High-Contrast Emergency Card */}
        {resolvedPlain && (
          <article className="overflow-hidden rounded-2xl border-2 border-slate-950 bg-white shadow-2xl dark:border-slate-200 dark:bg-slate-950">
            <header className={`px-5 py-5 ${severityBannerClass}`}>
              <div className="mb-2 flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider opacity-90">
                <span>{t.categories[resolvedPlain.cat]}</span>
                <span>{t.severity[resolvedPlain.sev]}</span>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-xl bg-white/20 p-2.5">
                  <LabelIcon name={resolvedPlain.icon} className="h-7 w-7" strokeWidth={2.4} />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="break-words text-2xl font-black leading-tight">
                    {resolvedPlain.title}
                  </h1>
                  {resolvedPlain.sub && (
                    <p className="mt-1 text-base font-bold opacity-95">
                      {resolvedPlain.sub}
                    </p>
                  )}
                </div>
              </div>
            </header>

            {/* Primary Emergency Actions */}
            {(validatedTel || validatedUrl) && (
              <div className="grid grid-cols-1 gap-2.5 border-b border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
                {validatedTel && (
                  <a
                    href={validatedTel}
                    className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-xl bg-emerald-700 px-4 py-3 text-base font-black text-white shadow transition hover:bg-emerald-800"
                  >
                    <PhoneCall className="h-5 w-5" aria-hidden="true" />
                    <span>
                      {t.viewer.callNow}: {validatedTel.replace(/^tel:/i, '')}
                    </span>
                  </a>
                )}

                {validatedUrl && (
                  <a
                    href={validatedUrl}
                    target={isExternalWebUrl(validatedUrl) ? '_blank' : undefined}
                    rel={
                      isExternalWebUrl(validatedUrl)
                        ? 'noopener noreferrer'
                        : undefined
                    }
                    className="flex min-h-[54px] items-center justify-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-3 text-base font-bold text-slate-950 transition hover:bg-slate-100 dark:border-slate-300 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="h-5 w-5" aria-hidden="true" />
                    <span>{t.viewer.openLink}</span>
                  </a>
                )}
              </div>
            )}

            {/* Structured Fields with One-Tap Copy */}
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {extractViewerFields(resolvedPlain, t).map((field) => (
                <div
                  key={field.id}
                  className={`flex items-start justify-between gap-3 px-5 py-4 ${
                    field.highlight
                      ? 'bg-amber-50/70 dark:bg-amber-950/25'
                      : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      {field.label}
                    </div>
                    <div
                      className={`mt-1 whitespace-pre-wrap break-words text-lg leading-snug text-slate-950 dark:text-white ${
                        field.mono ? 'font-mono font-bold' : 'font-semibold'
                      }`}
                    >
                      {field.value}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue(field.id, field.value)}
                    className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
                  >
                    {copiedId === field.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>{t.viewer.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{t.viewer.copy}</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>

            {/* Footer */}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              <span>
                {t.viewer.reviewedOn}: <strong className="font-mono">{resolvedPlain.rev}</strong> · v{resolvedPlain.v}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyValue('all', encodePlainTextQr(resolvedPlain, locale))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {copiedId === 'all' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{t.viewer.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t.viewer.copyAll}</span>
                  </>
                )}
              </button>
            </footer>
          </article>
        )}

        {/* Subtle return link to Generator */}
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={onExitViewer}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t.app.openGenerator}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
