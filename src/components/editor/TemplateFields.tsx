'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import type {
  EmergencySubtype,
  QrPlainPayloadV1,
  WifiSecurityType,
} from '@/types';

interface TemplateFieldsProps {
  payload: QrPlainPayloadV1;
  onChange: (next: QrPlainPayloadV1) => void;
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-amber-400';
const labelClass = 'mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300';

export function TemplateFields({ payload, onChange }: TemplateFieldsProps) {
  const { t } = useI18n();
  const f = t.editor.fields;

  switch (payload.cat) {
    case 'emergency_home':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{f.subtype}</label>
              <select
                value={payload.data.subtype}
                onChange={(e) => {
                  const subtype = e.target.value as EmergencySubtype;
                  const iconMap = {
                    water: 'droplets',
                    gas: 'flame',
                    electric: 'zap',
                    general: 'shield-alert',
                  } as const;
                  onChange({
                    ...payload,
                    icon: iconMap[subtype],
                    data: { ...payload.data, subtype },
                  });
                }}
                className={inputClass}
              >
                <option value="water">{t.subtypes.water}</option>
                <option value="gas">{t.subtypes.gas}</option>
                <option value="electric">{t.subtypes.electric}</option>
                <option value="general">{t.subtypes.general}</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>{f.breakerOrValveId}</label>
              <input
                type="text"
                maxLength={80}
                value={payload.data.breakerOrValveId ?? ''}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, breakerOrValveId: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>{f.shutoffInstruction}</label>
            <textarea
              rows={2}
              maxLength={240}
              value={payload.data.shutoffInstruction}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, shutoffInstruction: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>{f.location}</label>
            <input
              type="text"
              maxLength={160}
              value={payload.data.location}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, location: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>{f.notes}</label>
            <textarea
              rows={2}
              maxLength={400}
              value={payload.data.notes ?? ''}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, notes: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      );

    case 'wifi':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{f.ssid}</label>
              <input
                type="text"
                maxLength={64}
                value={payload.data.ssid}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, ssid: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>{f.wifiSecurity}</label>
              <select
                value={payload.data.security}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: {
                      ...payload.data,
                      security: e.target.value as WifiSecurityType,
                    },
                  })
                }
                className={inputClass}
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">Open (nopass)</option>
              </select>
            </div>
          </div>

          {payload.data.security !== 'nopass' && (
            <div>
              <label className={labelClass}>{f.wifiPassword}</label>
              <input
                type="text"
                maxLength={128}
                value={payload.data.password ?? ''}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, password: e.target.value },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              <input
                type="checkbox"
                checked={payload.data.hidden}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, hidden: e.target.checked },
                  })
                }
                className="h-4 w-4 rounded accent-slate-900"
              />
              <span>{f.wifiHidden}</span>
            </label>

            <div>
              <label className={labelClass}>{f.routerLocation}</label>
              <input
                type="text"
                maxLength={160}
                value={payload.data.routerLocation ?? ''}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, routerLocation: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>
        </div>
      );

    case 'vehicle':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{f.vehicleName}</label>
              <input
                type="text"
                maxLength={80}
                value={payload.data.vehicleName}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, vehicleName: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{f.oilSpec}</label>
              <input
                type="text"
                maxLength={100}
                value={payload.data.oilSpec}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, oilSpec: e.target.value },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>{f.tirePressurePsi}</label>
            <input
              type="text"
              maxLength={80}
              value={payload.data.tirePressurePsi}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, tirePressurePsi: e.target.value },
                })
              }
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <label className={labelClass}>{f.filters}</label>
            <input
              type="text"
              maxLength={180}
              value={payload.data.filters ?? ''}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, filters: e.target.value },
                })
              }
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{f.lastServiceDate}</label>
              <input
                type="date"
                value={payload.data.lastServiceDate ?? ''}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, lastServiceDate: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{f.lastServiceKm}</label>
              <input
                type="text"
                maxLength={40}
                value={payload.data.lastServiceKm ?? ''}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, lastServiceKm: e.target.value },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>{f.notes}</label>
            <textarea
              rows={2}
              maxLength={400}
              value={payload.data.notes ?? ''}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, notes: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      );

    case 'appliance':
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{f.brandModel}</label>
              <input
                type="text"
                maxLength={100}
                value={payload.data.brandModel}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, brandModel: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{f.serialOrLocation}</label>
              <input
                type="text"
                maxLength={120}
                value={payload.data.serialOrLocation ?? ''}
                onChange={(e) =>
                  onChange({
                    ...payload,
                    data: { ...payload.data, serialOrLocation: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>{f.spareParts}</label>
            <input
              type="text"
              maxLength={240}
              value={payload.data.spareParts ?? ''}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, spareParts: e.target.value },
                })
              }
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <label className={labelClass}>{f.quickSteps}</label>
            <textarea
              rows={3}
              maxLength={400}
              value={payload.data.quickSteps}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, quickSteps: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>{f.notes}</label>
            <textarea
              rows={2}
              maxLength={300}
              value={payload.data.notes ?? ''}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, notes: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      );

    case 'custom':
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className={labelClass}>{f.customPairs}</label>
            {payload.data.fields.length < 12 && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...payload,
                    data: {
                      ...payload.data,
                      fields: [...payload.data.fields, { key: '', value: '' }],
                    },
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {f.addPair}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {payload.data.fields.map((pair, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  maxLength={60}
                  placeholder={f.keyPlaceholder}
                  value={pair.key}
                  onChange={(e) => {
                    const updated = payload.data.fields.map((item, i) =>
                      i === idx ? { ...item, key: e.target.value } : item,
                    );
                    onChange({ ...payload, data: { ...payload.data, fields: updated } });
                  }}
                  className={`${inputClass} col-span-5`}
                />
                <input
                  type="text"
                  maxLength={200}
                  placeholder={f.valuePlaceholder}
                  value={pair.value}
                  onChange={(e) => {
                    const updated = payload.data.fields.map((item, i) =>
                      i === idx ? { ...item, value: e.target.value } : item,
                    );
                    onChange({ ...payload, data: { ...payload.data, fields: updated } });
                  }}
                  className={`${inputClass} col-span-6`}
                />
                <button
                  type="button"
                  disabled={payload.data.fields.length <= 1}
                  onClick={() => {
                    const updated = payload.data.fields.filter((_, i) => i !== idx);
                    onChange({ ...payload, data: { ...payload.data, fields: updated } });
                  }}
                  aria-label="Remove row"
                  className="col-span-1 flex items-center justify-center rounded-lg border border-slate-300 text-slate-600 hover:bg-red-50 hover:text-red-700 disabled:opacity-30 dark:border-slate-700 dark:text-slate-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div>
            <label className={labelClass}>{f.notes}</label>
            <textarea
              rows={2}
              maxLength={400}
              value={payload.data.notes ?? ''}
              onChange={(e) =>
                onChange({
                  ...payload,
                  data: { ...payload.data, notes: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      );
  }
}
