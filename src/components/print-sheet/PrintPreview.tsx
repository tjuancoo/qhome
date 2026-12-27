'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileCode2, Printer, Scissors } from 'lucide-react';
import { encodePlainTextQr } from '@/codec/plainText';
import { encodeUrlHashPayload } from '@/codec/urlCodec';
import { encodeWifiQr } from '@/codec/wifiEscape';
import { useI18n } from '@/i18n';
import {
  buildPhysicalStickerSvg,
  buildStandaloneQrSvg,
  downloadSvgFile,
} from '@/components/qr/svgExport';
import {
  StickerCard,
  type StickerRenderModel,
} from '@/components/print-sheet/StickerCard';
import type {
  PrintPreset,
  SheetCellPreset,
  StoredLabelV1,
} from '@/types';

const PAGE_CSS_BY_PRESET: Record<PrintPreset, string> = {
  '50x50': '@media print { @page { size: 50mm 50mm; margin: 0mm; } }',
  '70x70': '@media print { @page { size: 70mm 70mm; margin: 0mm; } }',
  '50x30': '@media print { @page { size: 50mm 30mm; margin: 0mm; } }',
  sheet_letter: '@media print { @page { size: 215.9mm 279.4mm; margin: 8mm; } }',
  sheet_a4: '@media print { @page { size: 210mm 297mm; margin: 8mm; } }',
};

const REPEAT_COUNT_BY_CELL: Record<SheetCellPreset, number> = {
  '50x50': 12,
  '70x70': 6,
  '50x30': 18,
};

interface PrintPreviewProps {
  currentModel: StickerRenderModel;
  savedForSheet: StoredLabelV1[];
  baseUrl: string;
  disabled: boolean;
}

export function PrintPreview({
  currentModel,
  savedForSheet,
  baseUrl,
  disabled,
}: PrintPreviewProps) {
  const { locale, t } = useI18n();
  const [preset, setPreset] = useState<PrintPreset>('50x50');
  const [sheetCellSize, setSheetCellSize] = useState<SheetCellPreset>('50x50');
  const [sheetSource, setSheetSource] = useState<'repeat' | 'saved'>('repeat');

  const isSheet = preset === 'sheet_letter' || preset === 'sheet_a4';
  const activeStickerSize: SheetCellPreset = isSheet ? sheetCellSize : preset;

  const sheetItems = useMemo<StickerRenderModel[]>(() => {
    if (!isSheet) {
      return [currentModel];
    }

    if (sheetSource === 'saved' && savedForSheet.length > 0) {
      return savedForSheet.map((item) => {
        let qrValue: string;
        if (item.mode === 'wifi' && item.payload.cat === 'wifi') {
          qrValue = encodeWifiQr(item.payload.data);
        } else if (item.mode === 'text') {
          qrValue = encodePlainTextQr(item.payload, locale);
        } else {
          qrValue = encodeUrlHashPayload(item.payload, baseUrl).fullUrl;
        }
        return {
          title: item.payload.title,
          subtitle: item.payload.sub,
          icon: item.payload.icon,
          rev: item.payload.rev,
          qrValue,
          ecc: item.ecc,
          encrypted: false,
        };
      });
    }

    const count = REPEAT_COUNT_BY_CELL[sheetCellSize];
    return Array.from({ length: count }, () => currentModel);
  }, [baseUrl, currentModel, isSheet, locale, savedForSheet, sheetCellSize, sheetSource]);

  function handleDownloadStickerSvg() {
    if (disabled) return;
    const svg = buildPhysicalStickerSvg({
      value: currentModel.qrValue,
      ecc: currentModel.ecc,
      title: currentModel.title,
      subtitle: currentModel.subtitle,
      rev: currentModel.rev,
      encrypted: currentModel.encrypted,
      preset: activeStickerSize,
      revPrefix: t.print.revPrefix,
    });
    if (svg) {
      downloadSvgFile(svg, `qhome-${currentModel.title}-${activeStickerSize}.svg`);
    }
  }

  function handleDownloadQrOnlySvg() {
    if (disabled) return;
    const sizeMm = activeStickerSize === '70x70' ? 70 : 50;
    const svg = buildStandaloneQrSvg(currentModel.qrValue, currentModel.ecc, sizeMm);
    if (svg) {
      downloadSvgFile(svg, `qhome-qr-${currentModel.title}.svg`);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Controlled static @page rule using strictly mm units */}
      <style>{PAGE_CSS_BY_PRESET[preset]}</style>

      {/* Controls (Hidden in @media print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Printer className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
            <span>{t.print.title}</span>
          </h2>
          {isSheet && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Scissors className="h-3 w-3" />
              {t.print.cutGuideNote}
            </span>
          )}
        </div>

        {/* Preset Selector */}
        <div>
          <label
            htmlFor="qhome-print-preset"
            className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300"
          >
            {t.print.presetLabel}
          </label>
          <select
            id="qhome-print-preset"
            value={preset}
            onChange={(e) => setPreset(e.target.value as PrintPreset)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-950 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="50x50">{t.print.presets['50x50']}</option>
            <option value="70x70">{t.print.presets['70x70']}</option>
            <option value="50x30">{t.print.presets['50x30']}</option>
            <option value="sheet_letter">{t.print.presets.sheet_letter}</option>
            <option value="sheet_a4">{t.print.presets.sheet_a4}</option>
          </select>
        </div>

        {isSheet && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.print.sheetCellSize}
              </label>
              <select
                value={sheetCellSize}
                onChange={(e) => setSheetCellSize(e.target.value as SheetCellPreset)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="50x50">50×50 mm</option>
                <option value="70x70">70×70 mm</option>
                <option value="50x30">50×30 mm</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                {t.print.sheetSource}
              </label>
              <select
                value={sheetSource}
                onChange={(e) => setSheetSource(e.target.value as 'repeat' | 'saved')}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="repeat">{t.print.repeatCurrent}</option>
                <option value="saved" disabled={savedForSheet.length === 0}>
                  {t.print.selectedSaved} ({savedForSheet.length})
                </option>
              </select>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => window.print()}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
          >
            <Printer className="h-4 w-4" />
            <span>{t.print.printButton}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={handleDownloadStickerSvg}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <Download className="h-4 w-4" />
            <span>{t.print.downloadStickerSvg}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={handleDownloadQrOnlySvg}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <FileCode2 className="h-4 w-4" />
            <span>{t.print.downloadQrSvg}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-600 dark:text-slate-400">
          {t.print.scaleHint}
        </p>
      </div>

      {/* Physical Print Preview Surface (and exact @media print target) */}
      <div className="mt-4 overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-800 dark:bg-slate-950 print:m-0 print:overflow-visible print:rounded-none print:border-0 print:bg-white print:p-0">
        <div
          className={`qhome-print-stage ${
            isSheet
              ? preset === 'sheet_a4'
                ? 'qhome-sheet qhome-sheet-a4'
                : 'qhome-sheet qhome-sheet-letter'
              : 'qhome-single-stage'
          }`}
        >
          {sheetItems.map((item, idx) => (
            <StickerCard
              key={`${item.title}-${idx}`}
              model={item}
              size={activeStickerSize}
              revPrefix={t.print.revPrefix}
              encryptedTag={t.print.encryptedTag}
              cutGuides={isSheet}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
