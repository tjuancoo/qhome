'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { LabelIcon } from '@/components/qr/LabelIcon';
import { QrSvg } from '@/components/qr/QrSvg';
import type { LabelIconName, QrEccLevel, SheetCellPreset } from '@/types';

export interface StickerRenderModel {
  title: string;
  subtitle?: string;
  icon: LabelIconName;
  rev: string;
  qrValue: string;
  ecc: QrEccLevel;
  encrypted?: boolean;
}

interface StickerCardProps {
  model: StickerRenderModel;
  size: SheetCellPreset;
  revPrefix: string;
  encryptedTag: string;
  cutGuides?: boolean;
}

/**
 * Physical high-contrast sticker preview and printable unit.
 * Uses pure #000000 on #FFFFFF vector QR with 4-module quiet zone.
 * Print CSS classes map directly to exact millimeter dimensions in globals.css.
 */
export function StickerCard({
  model,
  size,
  revPrefix,
  encryptedTag,
  cutGuides = false,
}: StickerCardProps) {
  const cutClass = cutGuides ? 'qhome-cut-guide' : '';

  if (size === '50x30') {
    return (
      <div className={`qhome-sticker qhome-sticker-50x30 ${cutClass}`}>
        <div className="qhome-thermal-qr">
          <QrSvg
            value={model.qrValue}
            ecc={model.ecc}
            ariaLabel={model.title}
            className="h-full w-full"
          />
        </div>
        <div className="qhome-thermal-meta">
          <div className="qhome-thermal-header">
            <LabelIcon name={model.icon} className="qhome-sticker-icon" strokeWidth={2.5} />
            <span className="qhome-thermal-title">{model.title}</span>
          </div>
          {model.subtitle && (
            <p className="qhome-thermal-sub">{model.subtitle}</p>
          )}
          <div className="qhome-thermal-footer">
            <span>
              {revPrefix} {model.rev}
            </span>
            {model.encrypted && (
              <span className="inline-flex items-center gap-0.5 font-extrabold">
                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                {encryptedTag}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`qhome-sticker ${
        size === '70x70' ? 'qhome-sticker-70x70' : 'qhome-sticker-50x50'
      } ${cutClass}`}
    >
      <div className="qhome-square-header">
        <div className="qhome-square-title-row">
          <LabelIcon name={model.icon} className="qhome-sticker-icon" strokeWidth={2.5} />
          <span className="qhome-square-title">{model.title}</span>
        </div>
        {model.subtitle && <p className="qhome-square-sub">{model.subtitle}</p>}
      </div>

      <div className="qhome-square-qr">
        <QrSvg
          value={model.qrValue}
          ecc={model.ecc}
          ariaLabel={model.title}
          className="h-full w-full"
        />
      </div>

      <div className="qhome-square-footer">
        <span>
          {revPrefix} {model.rev}
        </span>
        {model.encrypted ? (
          <span className="inline-flex items-center gap-0.5 font-extrabold">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            {encryptedTag}
          </span>
        ) : (
          <span>QHome</span>
        )}
      </div>
    </div>
  );
}
