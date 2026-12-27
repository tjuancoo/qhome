'use client';

import React from 'react';
import { Gauge, ShieldAlert } from 'lucide-react';
import { MAX_QR_HARD_CAP_BYTES, MIN_QR_HARD_CAP_BYTES } from '@/codec/limits';
import { useI18n } from '@/i18n';
import type { QrDensityReport, QrEccLevel } from '@/types';

interface DensityMeterProps {
  report: QrDensityReport;
  ecc: QrEccLevel;
  hardCapBytes: number;
  onEccChange: (ecc: QrEccLevel) => void;
  onHardCapChange: (bytes: number) => void;
}

export function DensityMeter({
  report,
  ecc,
  hardCapBytes,
  onEccChange,
  onHardCapChange,
}: DensityMeterProps) {
  const { t } = useI18n();

  const statusMeta = {
    optimal: {
      dot: 'bg-emerald-500',
      badge:
        'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
      bar: 'bg-emerald-500',
      text: t.density.optimal,
    },
    dense: {
      dot: 'bg-amber-500',
      badge:
        'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
      bar: 'bg-amber-500',
      text: t.density.dense,
    },
    critical: {
      dot: 'bg-red-600',
      badge:
        'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200',
      bar: 'bg-red-600',
      text: t.density.critical,
    },
    overflow: {
      dot: 'bg-red-700',
      badge:
        'border-red-500 bg-red-100 text-red-950 dark:border-red-700 dark:bg-red-950 dark:text-red-100',
      bar: 'bg-red-700',
      text: t.density.overflow,
    },
  }[report.status];

  const fillPct = Math.min(100, Math.round((report.byteLength / Math.max(1, hardCapBytes)) * 100));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Gauge className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
          <span>{t.density.title}</span>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-slate-700 dark:text-slate-300">
          <span>
            {t.density.bytes}: <strong>{report.byteLength}</strong> / {hardCapBytes}
          </span>
          <span>
            {t.density.version}:{' '}
            <strong>{report.estimatedVersion ? `v${report.estimatedVersion}` : 'MAX'}</strong>
          </span>
          {report.modulesCount && (
            <span className="hidden sm:inline">
              {t.density.modules}: <strong>{report.modulesCount}×{report.modulesCount}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={`h-full transition-all ${statusMeta.bar}`}
          style={{ width: `${fillPct}%` }}
        />
      </div>

      {/* Traffic-Light Status */}
      <div
        role={report.status === 'overflow' ? 'alert' : 'status'}
        className={`mb-4 flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs font-semibold ${statusMeta.badge}`}
      >
        {report.status === 'overflow' ? (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${statusMeta.dot}`} />
        )}
        <span>{statusMeta.text}</span>
      </div>

      {/* ECC + Configurable Hard Cap Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            {t.density.eccLabel}
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {(['M', 'Q'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => onEccChange(level)}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-bold transition ${
                  ecc === level
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950'
                    : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                }`}
              >
                {level === 'M' ? t.density.eccM : t.density.eccQ}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="qhome-hard-cap"
            className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            <span>{t.density.hardCapLabel}</span>
            <span className="font-mono font-bold">{hardCapBytes} B</span>
          </label>
          <input
            id="qhome-hard-cap"
            type="range"
            min={MIN_QR_HARD_CAP_BYTES}
            max={MAX_QR_HARD_CAP_BYTES}
            step={50}
            value={hardCapBytes}
            onChange={(e) => onHardCapChange(Number(e.target.value))}
            className="w-full accent-slate-900 dark:accent-amber-400"
          />
          <div className="flex justify-between font-mono text-[10px] text-slate-500">
            <span>{MIN_QR_HARD_CAP_BYTES} B</span>
            <span>900 B</span>
            <span>{MAX_QR_HARD_CAP_BYTES} B</span>
          </div>
        </div>
      </div>
    </section>
  );
}
