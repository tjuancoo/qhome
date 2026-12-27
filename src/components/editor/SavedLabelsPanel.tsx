'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FolderOpen,
  Grid2X2Check,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { exportLabelsJson, importLabelsJson } from '@/storage/localStorageAdapter';
import { LabelIcon } from '@/components/qr/LabelIcon';
import type { StoredLabelV1 } from '@/types';

interface SavedLabelsPanelProps {
  labels: StoredLabelV1[];
  selectedForSheetIds: string[];
  storageWarning: string | null;
  onLoadLabel: (label: StoredLabelV1) => void;
  onDeleteLabel: (id: string) => void;
  onToggleSheetSelection: (id: string) => void;
  onImportLabels: (incoming: StoredLabelV1[]) => void;
}

export function SavedLabelsPanel({
  labels,
  selectedForSheetIds,
  storageWarning,
  onLoadLabel,
  onDeleteLabel,
  onToggleSheetSelection,
  onImportLabels,
}: SavedLabelsPanelProps) {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'err';
    message: string;
  } | null>(null);

  function handleExport() {
    const json = exportLabelsJson(labels);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qhome-backup-v1-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const text = await file.text();
      const res = importLabelsJson(text);
      if (!res.ok) {
        setImportFeedback({ kind: 'err', message: res.error.message });
        return;
      }
      onImportLabels(res.value);
      setImportFeedback({
        kind: 'ok',
        message: `${t.saved.importSuccess} (${res.value.length})`,
      });
    } catch {
      setImportFeedback({ kind: 'err', message: 'Failed to read selected JSON file.' });
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.saved.title} ({labels.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={labels.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.saved.exportJson}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t.saved.importJson}</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {storageWarning && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>{t.saved.storageWarningPrefix}</strong> {storageWarning}
          </span>
        </div>
      )}

      {importFeedback && (
        <div
          role={importFeedback.kind === 'err' ? 'alert' : 'status'}
          className={`mb-3 flex items-start gap-2 rounded-lg border p-2.5 text-xs font-semibold ${
            importFeedback.kind === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
              : 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200'
          }`}
        >
          {importFeedback.kind === 'ok' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{importFeedback.message}</span>
        </div>
      )}

      {labels.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
          {t.saved.empty}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {labels.map((item) => {
            const onSheet = selectedForSheetIds.includes(item.id);
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    <LabelIcon name={item.payload.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {item.payload.title}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {t.categories[item.payload.cat]} · {item.mode.toUpperCase()} · ECC {item.ecc} · {item.payload.rev}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleSheetSelection(item.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition ${
                      onSheet
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    <Grid2X2Check className="h-3.5 w-3.5" />
                    <span>{onSheet ? t.saved.removeFromSheet : t.saved.addToSheet}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadLabel(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t.saved.load}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLabel(item.id)}
                    aria-label={t.saved.delete}
                    className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-red-950"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
