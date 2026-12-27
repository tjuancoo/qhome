import type { WifiData } from '@/types';

/**
 * Escapes special characters required by the ZXing Wi-Fi QR specification:
 * backslash (\), semicolon (;), comma (,), colon (:), and double quote (").
 * Backslash is escaped first to avoid double-escaping subsequent replacements.
 */
export function escapeWifiValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/:/g, '\\:')
    .replace(/"/g, '\\"');
}

/**
 * Builds a standard native Wi-Fi QR string:
 * WIFI:T:WPA|WEP|nopass;S:<escapedSSID>;P:<escapedPassword>;H:<true|false>;;
 * For open networks (nopass), omits the P: field per ZXing/iOS/Android convention.
 */
export function encodeWifiQr(data: WifiData): string {
  const escapedSsid = escapeWifiValue(data.ssid.trim());
  const hiddenFlag = data.hidden ? 'true' : 'false';

  if (data.security === 'nopass') {
    return `WIFI:T:nopass;S:${escapedSsid};H:${hiddenFlag};;`;
  }

  const escapedPass = escapeWifiValue(data.password ?? '');
  return `WIFI:T:${data.security};S:${escapedSsid};P:${escapedPass};H:${hiddenFlag};;`;
}
