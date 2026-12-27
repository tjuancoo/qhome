'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Globe,
  Lock,
  Moon,
  PlusCircle,
  QrCode,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { MIN_PIN_LENGTH } from '@/codec/limits';
import { encodePlainTextQr } from '@/codec/plainText';
import { analyzeQrDensity } from '@/codec/qrDensity';
import { encodeUrlHashPayload, getConfiguredBaseUrl } from '@/codec/urlCodec';
import { encodeWifiQr } from '@/codec/wifiEscape';
import { encryptPayloadWithPin } from '@/crypto/pinCrypto';
import { useI18n } from '@/i18n';
import { normalizePhoneToTel, sanitizeAndValidateUrl } from '@/schemas/safeUrl';
import {
  loadAppSettings,
  loadStoredLabels,
  mergeStoredLabels,
  saveAppSettings,
  saveStoredLabels,
} from '@/storage/localStorageAdapter';
import {
  ALL_LABEL_ICONS,
  createDefaultPayload,
  getPresetExamples,
} from '@/templates';
import { DensityMeter } from '@/components/editor/DensityMeter';
import { SavedLabelsPanel } from '@/components/editor/SavedLabelsPanel';
import { TemplateFields } from '@/components/editor/TemplateFields';
import { PrintPreview } from '@/components/print-sheet/PrintPreview';
import { LabelIcon } from '@/components/qr/LabelIcon';
import type {
  LabelCategory,
  LabelIconName,
  LabelSeverity,
  QrEccLevel,
  QrEncodingMode,
  QrEncryptedPayloadV1,
  QrPlainPayloadV1,
  StoredLabelV1,
} from '@/types';

interface LabelEditorProps {
  darkMode: boolean;
  isOnline: boolean;
  swReady: boolean;
  onToggleDarkMode: () => void;
  onPreviewInViewer: (hash: string) => void;
}

function generateId(): string {
  if (typeof globalThis.crypto !== 'undefined' && 'randomUUID' in globalThis.crypto) {
    return globalThis.crypto.randomUUID();
  }
  return `qh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function LabelEditor({
  darkMode,
  isOnline,
  swReady,
  onToggleDarkMode,
  onPreviewInViewer,
}: LabelEditorProps) {
  const { locale, setLocale, t } = useI18n();

  const [initialSettings] = useState(() => loadAppSettings());
  const [hardCapBytes, setHardCapBytes] = useState<number>(initialSettings.hardCapBytes);
  const [ecc, setEcc] = useState<QrEccLevel>(initialSettings.defaultEcc);
  const [baseUrlOverride, setBaseUrlOverride] = useState<string>(
    initialSettings.customBaseUrl ?? '',
  );

  const [savedLabels, setSavedLabels] = useState<StoredLabelV1[]>(() => {
    const res = loadStoredLabels();
    return res.ok ? res.value : [];
  });
  const [storageWarning, setStorageWarning] = useState<string | null>(() => {
    const res = loadStoredLabels();
    return res.ok ? null : res.error.message;
  });
  const [selectedForSheetIds, setSelectedForSheetIds] = useState<string[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [payload, setPayload] = useState<QrPlainPayloadV1>(() =>
    createDefaultPayload('emergency_home', 'es'),
  );
  const [mode, setMode] = useState<QrEncodingMode>('url');
  const [phoneInput, setPhoneInput] = useState<string>(payload.tel?.replace(/^tel:/i, '') ?? '');
  const [urlInput, setUrlInput] = useState<string>(payload.url ?? '');

  // Ephemeral PIN encryption state (NEVER persisted to localStorage)
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinValue, setPinValue] = useState('');
  const [encryptedResult, setEncryptedResult] = useState<{
    key: string;
    envelope: QrEncryptedPayloadV1;
  } | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const presets = useMemo(() => getPresetExamples(locale), [locale]);
  const activeBaseUrl = useMemo(
    () => getConfiguredBaseUrl(baseUrlOverride || undefined),
    [baseUrlOverride],
  );

  // Enforce safe schemes for phone & url inputs before encoding
  const phoneValidation = useMemo(() => {
    if (!phoneInput.trim()) return { valid: true as const, value: undefined };
    const res = normalizePhoneToTel(phoneInput);
    return res.ok
      ? { valid: true as const, value: res.value }
      : { valid: false as const, value: undefined };
  }, [phoneInput]);

  const urlValidation = useMemo(() => {
    if (!urlInput.trim()) return { valid: true as const, value: undefined };
    const res = sanitizeAndValidateUrl(urlInput);
    return res.ok
      ? { valid: true as const, value: res.value }
      : { valid: false as const, value: undefined };
  }, [urlInput]);

  const sanitizedPayload = useMemo<QrPlainPayloadV1>(() => {
    return {
      ...payload,
      tel: phoneValidation.value,
      url: urlValidation.value,
    };
  }, [payload, phoneValidation.value, urlValidation.value]);

  // PIN encryption requires URL mode so the client PWA can decrypt locally
  const effectiveMode: QrEncodingMode = pinEnabled
    ? 'url'
    : mode === 'wifi' && sanitizedPayload.cat !== 'wifi'
      ? 'url'
      : mode;

  const encryptionInputKey = useMemo(() => {
    if (!pinEnabled || pinValue.trim().length < MIN_PIN_LENGTH) return '';
    return `${pinValue.trim()}::${JSON.stringify(sanitizedPayload)}`;
  }, [pinEnabled, pinValue, sanitizedPayload]);

  // Async Web Crypto encryption whenever PIN & payload stabilize
  useEffect(() => {
    if (!encryptionInputKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      encryptPayloadWithPin(sanitizedPayload, pinValue).then((res) => {
        if (!cancelled && res.ok) {
          setEncryptedResult({ key: encryptionInputKey, envelope: res.value });
        }
      });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [encryptionInputKey, pinValue, sanitizedPayload]);

  const currentEncryptedEnvelope =
    pinEnabled &&
    encryptionInputKey !== '' &&
    encryptedResult?.key === encryptionInputKey
      ? encryptedResult.envelope
      : null;

  const isEncrypting =
    pinEnabled &&
    pinValue.trim().length >= MIN_PIN_LENGTH &&
    currentEncryptedEnvelope === null;

  // Build final QR string according to active encoding mode
  const qrBuild = useMemo(() => {
    if (pinEnabled) {
      if (!currentEncryptedEnvelope) {
        return { qrValue: '', hash: null as string | null };
      }
      const encoded = encodeUrlHashPayload(currentEncryptedEnvelope, activeBaseUrl);
      return { qrValue: encoded.fullUrl, hash: encoded.hash };
    }

    if (effectiveMode === 'wifi' && sanitizedPayload.cat === 'wifi') {
      return { qrValue: encodeWifiQr(sanitizedPayload.data), hash: null as string | null };
    }

    if (effectiveMode === 'text') {
      return {
        qrValue: encodePlainTextQr(sanitizedPayload, locale),
        hash: null as string | null,
      };
    }

    const encoded = encodeUrlHashPayload(sanitizedPayload, activeBaseUrl);
    return { qrValue: encoded.fullUrl, hash: encoded.hash };
  }, [
    activeBaseUrl,
    currentEncryptedEnvelope,
    effectiveMode,
    locale,
    pinEnabled,
    sanitizedPayload,
  ]);

  const density = useMemo(
    () => analyzeQrDensity(qrBuild.qrValue, ecc, hardCapBytes),
    [ecc, hardCapBytes, qrBuild.qrValue],
  );

  const printBlocked =
    !qrBuild.qrValue ||
    density.exceedsHardCap ||
    density.status === 'overflow' ||
    !phoneValidation.valid ||
    !urlValidation.valid ||
    isEncrypting;

  function persistSettings(next: {
    hardCapBytes?: number;
    defaultEcc?: QrEccLevel;
    locale?: 'es' | 'en';
    customBaseUrl?: string;
  }) {
    saveAppSettings({
      v: 1,
      hardCapBytes: next.hardCapBytes ?? hardCapBytes,
      defaultEcc: next.defaultEcc ?? ecc,
      locale: next.locale ?? locale,
      customBaseUrl:
        (next.customBaseUrl !== undefined ? next.customBaseUrl : baseUrlOverride) ||
        undefined,
    });
  }

  function switchCategory(cat: LabelCategory) {
    const fresh = createDefaultPayload(cat, locale);
    setEditingId(null);
    setPayload(fresh);
    setPhoneInput(fresh.tel?.replace(/^tel:/i, '') ?? '');
    setUrlInput(fresh.url ?? '');
    if (cat === 'wifi' && !pinEnabled) {
      setMode('wifi');
    } else if (mode === 'wifi') {
      setMode('url');
    }
  }

  function applyPreset(presetId: string) {
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    setEditingId(null);
    setPayload(found.payload);
    setPhoneInput(found.payload.tel?.replace(/^tel:/i, '') ?? '');
    setUrlInput(found.payload.url ?? '');
    if (!pinEnabled) {
      setMode(found.recommendedMode);
    }
  }

  function handleSaveCurrentLabel() {
    if (!phoneValidation.valid || !urlValidation.valid) return;

    const now = new Date().toISOString();
    const id = editingId ?? generateId();
    const existing = savedLabels.find((l) => l.id === id);

    const record: StoredLabelV1 = {
      id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      mode: effectiveMode,
      ecc,
      payload: sanitizedPayload,
    };

    const next = mergeStoredLabels(savedLabels, [record]);
    setSavedLabels(next);
    setEditingId(id);

    const writeRes = saveStoredLabels(next);
    setStorageWarning(writeRes.ok ? null : writeRes.error.message);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
  }

  function handleLoadLabel(label: StoredLabelV1) {
    setEditingId(label.id);
    setPayload(label.payload);
    setMode(label.mode);
    setEcc(label.ecc);
    setPhoneInput(label.payload.tel?.replace(/^tel:/i, '') ?? '');
    setUrlInput(label.payload.url ?? '');
    setPinEnabled(false);
    setPinValue('');
  }

  function handleDeleteLabel(id: string) {
    const next = savedLabels.filter((l) => l.id !== id);
    setSavedLabels(next);
    setSelectedForSheetIds((prev) => prev.filter((item) => item !== id));
    if (editingId === id) setEditingId(null);
    const writeRes = saveStoredLabels(next);
    setStorageWarning(writeRes.ok ? null : writeRes.error.message);
  }

  function handleImportLabels(incoming: StoredLabelV1[]) {
    const merged = mergeStoredLabels(savedLabels, incoming);
    setSavedLabels(merged);
    const writeRes = saveStoredLabels(merged);
    setStorageWarning(writeRes.ok ? null : writeRes.error.message);
  }

  function handleToggleSheetSelection(id: string) {
    setSelectedForSheetIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const savedForSheet = useMemo(
    () => savedLabels.filter((l) => selectedForSheetIds.includes(l.id)),
    [savedLabels, selectedForSheetIds],
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-100">
      {/* Header (Hidden when printing) */}
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white dark:bg-amber-400 dark:text-slate-950">
              <QrCode className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black tracking-tight text-slate-950 dark:text-white">
                  {t.app.name}
                </h1>
                <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 sm:inline-flex">
                  {t.app.zeroBackendBadge}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t.app.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Offline / PWA indicator */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
                isOnline
                  ? 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  : 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-600" />
              )}
              <span>
                {!isOnline
                  ? t.app.offlineStatus
                  : swReady
                    ? t.app.offlineReady
                    : t.app.onlineStatus}
              </span>
            </span>

            {/* Language Switcher */}
            <button
              type="button"
              onClick={() => {
                const next = locale === 'es' ? 'en' : 'es';
                setLocale(next);
                persistSettings({ locale: next });
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{locale.toUpperCase()}</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              aria-label={darkMode ? t.app.lightMode : t.app.darkMode}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Column Studio */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12 print:block print:max-w-none print:p-0">
        {/* LEFT COLUMN: Editor, Security & Saved Labels (Hidden on print) */}
        <div className="no-print space-y-5 lg:col-span-7">
          {/* Quick Presets Bar */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t.editor.presetsTitle}
            </p>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 transition hover:border-slate-900 hover:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-amber-400"
                >
                  <LabelIcon name={preset.payload.icon} className="h-3.5 w-3.5" />
                  <span>{locale === 'es' ? preset.labelEs : preset.labelEn}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Main Label Form */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'emergency_home',
                    'wifi',
                    'vehicle',
                    'appliance',
                    'custom',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => switchCategory(cat)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      payload.cat === cat
                        ? 'bg-slate-950 text-white dark:bg-amber-400 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t.categories[cat]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => switchCategory(payload.cat)}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>{t.editor.newLabel}</span>
              </button>
            </div>

            {/* Common Header Metadata */}
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.titleLabel}
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={payload.title}
                  onChange={(e) => setPayload({ ...payload, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-950 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.subtitleLabel}
                </label>
                <input
                  type="text"
                  maxLength={90}
                  value={payload.sub ?? ''}
                  onChange={(e) => setPayload({ ...payload, sub: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.iconLabel}
                </label>
                <select
                  value={payload.icon}
                  onChange={(e) =>
                    setPayload({ ...payload, icon: e.target.value as LabelIconName })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {ALL_LABEL_ICONS.map((iconName) => (
                    <option key={iconName} value={iconName}>
                      {iconName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.severityLabel}
                </label>
                <select
                  value={payload.sev}
                  onChange={(e) =>
                    setPayload({ ...payload, sev: e.target.value as LabelSeverity })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="critical">{t.severity.critical}</option>
                  <option value="warning">{t.severity.warning}</option>
                  <option value="info">{t.severity.info}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.reviewDateLabel}
                </label>
                <input
                  type="date"
                  value={payload.rev}
                  onChange={(e) => setPayload({ ...payload, rev: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            {/* Category-Specific Structured Fields */}
            <div className="mb-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <TemplateFields payload={payload} onChange={setPayload} />
            </div>

            {/* Validated Action Phone & Safe URL */}
            <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.phoneLabel}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  placeholder={t.editor.phonePlaceholder}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none dark:bg-slate-950 dark:text-white ${
                    phoneValidation.valid
                      ? 'border-slate-300 bg-white text-slate-950 dark:border-slate-700'
                      : 'border-red-500 bg-red-50 text-red-950 dark:border-red-500'
                  }`}
                />
                {!phoneValidation.valid && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-red-600">
                    {t.editor.invalidPhone}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.urlLabel}
                </label>
                <input
                  type="text"
                  maxLength={512}
                  placeholder={t.editor.urlPlaceholder}
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className={`w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none dark:bg-slate-950 dark:text-white ${
                    urlValidation.valid
                      ? 'border-slate-300 bg-white text-slate-950 dark:border-slate-700'
                      : 'border-red-500 bg-red-50 text-red-950 dark:border-red-500'
                  }`}
                />
                {!urlValidation.valid ? (
                  <p role="alert" className="mt-1 text-xs font-semibold text-red-600">
                    {t.editor.invalidUrl}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {t.editor.urlHint}
                  </p>
                )}
              </div>
            </div>

            {/* Save & Preview Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={handleSaveCurrentLabel}
                disabled={!phoneValidation.valid || !urlValidation.valid}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-40 dark:bg-white dark:text-slate-950"
              >
                {savedToast ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span>{t.editor.savedSuccess}</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>{t.editor.saveLabel}</span>
                  </>
                )}
              </button>

              {qrBuild.hash && (
                <button
                  type="button"
                  disabled={printBlocked}
                  onClick={() => onPreviewInViewer(qrBuild.hash!)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>{t.editor.testViewer}</span>
                </button>
              )}
            </div>
          </section>

          {/* QR Encoding Mode + Physical Security & PIN Encryption */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="mb-2.5 text-sm font-bold text-slate-900 dark:text-white">
                {t.modes.title}
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(
                  [
                    { id: 'url', title: t.modes.url, desc: t.modes.urlDesc, disabled: false },
                    {
                      id: 'wifi',
                      title: t.modes.wifi,
                      desc: t.modes.wifiDesc,
                      disabled: payload.cat !== 'wifi' || pinEnabled,
                    },
                    {
                      id: 'text',
                      title: t.modes.text,
                      desc: t.modes.textDesc,
                      disabled: pinEnabled,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    onClick={() => setMode(item.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      effectiveMode === item.id
                        ? 'border-slate-950 bg-slate-950 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                        : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{item.title}</div>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        effectiveMode === item.id
                          ? 'opacity-90'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.desc}
                    </p>
                  </button>
                ))}
              </div>
              {pinEnabled && (
                <p className="mt-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                  {t.modes.pinLocksUrlMode}
                </p>
              )}
            </div>

            {/* Physical Security Warning Banner */}
            {!pinEnabled && (
              <div
                role="note"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-100"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide">
                    {t.security.physicalWarningTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed opacity-90">
                    {t.security.physicalWarningBody}
                  </p>
                </div>
              </div>
            )}

            {/* Optional Client-Side PIN Encryption */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
                  <input
                    type="checkbox"
                    checked={pinEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setPinEnabled(next);
                      if (next) setMode('url');
                    }}
                    className="h-4 w-4 rounded accent-slate-900"
                  />
                  <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>{t.security.pinToggle}</span>
                </label>

                {pinEnabled && currentEncryptedEnvelope && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {t.security.pinActiveBadge}
                  </span>
                )}
              </div>

              {pinEnabled && (
                <div className="mt-3 space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {t.security.pinLabel}
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    maxLength={64}
                    value={pinValue}
                    onChange={(e) => setPinValue(e.target.value)}
                    placeholder={t.security.pinPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-950 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  {pinValue.trim().length < MIN_PIN_LENGTH ? (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-red-600">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {t.security.pinRequiredError}
                    </p>
                  ) : isEncrypting ? (
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {t.security.encrypting}
                    </p>
                  ) : null}
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {t.security.pinHint}
                  </p>
                </div>
              )}
            </div>

            {/* Configurable Base URL for Self-Hosting */}
            {effectiveMode === 'url' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {t.editor.baseUrlLabel}
                </label>
                <input
                  type="url"
                  value={baseUrlOverride}
                  onChange={(e) => {
                    setBaseUrlOverride(e.target.value);
                    persistSettings({ customBaseUrl: e.target.value });
                  }}
                  placeholder={activeBaseUrl}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                />
              </div>
            )}
          </section>

          {/* Saved Local Labels & JSON Import/Export */}
          <SavedLabelsPanel
            labels={savedLabels}
            selectedForSheetIds={selectedForSheetIds}
            storageWarning={storageWarning}
            onLoadLabel={handleLoadLabel}
            onDeleteLabel={handleDeleteLabel}
            onToggleSheetSelection={handleToggleSheetSelection}
            onImportLabels={handleImportLabels}
          />
        </div>

        {/* RIGHT COLUMN: Live Density Meter & Precision Print Preview */}
        <div className="space-y-5 lg:col-span-5 print:col-span-12 print:space-y-0">
          <div className="no-print">
            <DensityMeter
              report={density}
              ecc={ecc}
              hardCapBytes={hardCapBytes}
              onEccChange={(nextEcc) => {
                setEcc(nextEcc);
                persistSettings({ defaultEcc: nextEcc });
              }}
              onHardCapChange={(nextCap) => {
                setHardCapBytes(nextCap);
                persistSettings({ hardCapBytes: nextCap });
              }}
            />
          </div>

          <PrintPreview
            currentModel={{
              title: sanitizedPayload.title || 'QHOME',
              subtitle: sanitizedPayload.sub,
              icon: sanitizedPayload.icon,
              rev: sanitizedPayload.rev,
              qrValue: qrBuild.qrValue,
              ecc,
              encrypted: pinEnabled,
            }}
            savedForSheet={savedForSheet}
            baseUrl={activeBaseUrl}
            disabled={printBlocked}
          />

          {/* Raw QR Payload Inspector (useful for verifying zero-backend & offline modes) */}
          <details className="no-print rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <summary className="cursor-pointer font-bold text-slate-700 dark:text-slate-300">
              Payload QR ({effectiveMode.toUpperCase()} · {density.byteLength} bytes)
            </summary>
            <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-100 p-3 font-mono text-[11px] text-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {qrBuild.qrValue || '—'}
            </pre>
          </details>
        </div>
      </main>
    </div>
  );
}
