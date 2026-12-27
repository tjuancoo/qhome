import { describe, expect, it } from 'vitest';
import { encodeWifiQr, escapeWifiValue } from '@/codec/wifiEscape';

describe('Native Wi-Fi QR Escaping & Encoding', () => {
  it('escapes backslash, semicolon, comma, colon, and double quote in correct order', () => {
    expect(escapeWifiValue('plain123')).toBe('plain123');
    expect(escapeWifiValue('a\\b')).toBe('a\\\\b');
    expect(escapeWifiValue('pass;with;semi')).toBe('pass\\;with\\;semi');
    expect(escapeWifiValue('a,b:c"d\\e;f')).toBe('a\\,b\\:c\\"d\\\\e\\;f');
  });

  it('encodes WPA network with special characters and visible SSID', () => {
    const qr = encodeWifiQr({
      ssid: 'Casa:Visitas;5G',
      security: 'WPA',
      password: 'P@ss\\word,"2026";',
      hidden: false,
    });

    expect(qr).toBe('WIFI:T:WPA;S:Casa\\:Visitas\\;5G;P:P@ss\\\\word\\,\\"2026\\"\\;;H:false;;');
  });

  it('encodes WEP hidden network correctly', () => {
    const qr = encodeWifiQr({
      ssid: 'Garage_Net',
      security: 'WEP',
      password: '12345',
      hidden: true,
    });

    expect(qr).toBe('WIFI:T:WEP;S:Garage_Net;P:12345;H:true;;');
  });

  it('omits password field for open (nopass) networks', () => {
    const qr = encodeWifiQr({
      ssid: 'GuestOpen',
      security: 'nopass',
      password: 'ignored',
      hidden: false,
    });

    expect(qr).toBe('WIFI:T:nopass;S:GuestOpen;H:false;;');
  });
});
