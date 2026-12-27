import type { Locale, QrPlainPayloadV1 } from '@/types';

/**
 * Encodes a label payload as compact, human-readable offline plain text.
 * Designed for extreme emergencies where no internet, browser cache, or domain is available.
 */
export function encodePlainTextQr(
  payload: QrPlainPayloadV1,
  locale: Locale = 'es',
): string {
  const isEs = locale === 'es';
  const lines: string[] = [];

  lines.push(`[QHOME] ${payload.title.toUpperCase()}`);
  if (payload.sub) {
    lines.push(`${isEs ? 'Acción' : 'Action'}: ${payload.sub}`);
  }

  switch (payload.cat) {
    case 'emergency_home': {
      lines.push(`${isEs ? 'Corte' : 'Shutoff'}: ${payload.data.shutoffInstruction}`);
      lines.push(`${isEs ? 'Ubicación' : 'Location'}: ${payload.data.location}`);
      if (payload.data.breakerOrValveId) {
        lines.push(`ID: ${payload.data.breakerOrValveId}`);
      }
      if (payload.data.notes) {
        lines.push(`${isEs ? 'Notas' : 'Notes'}: ${payload.data.notes}`);
      }
      break;
    }
    case 'wifi': {
      lines.push(`SSID: ${payload.data.ssid}`);
      lines.push(`${isEs ? 'Seguridad' : 'Security'}: ${payload.data.security}`);
      if (payload.data.security !== 'nopass' && payload.data.password) {
        lines.push(`${isEs ? 'Clave' : 'Pass'}: ${payload.data.password}`);
      }
      if (payload.data.routerLocation) {
        lines.push(`Router: ${payload.data.routerLocation}`);
      }
      break;
    }
    case 'vehicle': {
      lines.push(`${isEs ? 'Vehículo' : 'Vehicle'}: ${payload.data.vehicleName}`);
      lines.push(`${isEs ? 'Aceite' : 'Oil'}: ${payload.data.oilSpec}`);
      lines.push(`${isEs ? 'Llantas' : 'Tires'}: ${payload.data.tirePressurePsi}`);
      if (payload.data.filters) {
        lines.push(`${isEs ? 'Filtros' : 'Filters'}: ${payload.data.filters}`);
      }
      if (payload.data.lastServiceDate || payload.data.lastServiceKm) {
        const svc = [payload.data.lastServiceDate, payload.data.lastServiceKm]
          .filter(Boolean)
          .join(' / ');
        lines.push(`${isEs ? 'Últ. servicio' : 'Last service'}: ${svc}`);
      }
      if (payload.data.notes) {
        lines.push(`${isEs ? 'Notas' : 'Notes'}: ${payload.data.notes}`);
      }
      break;
    }
    case 'appliance': {
      lines.push(`${isEs ? 'Modelo' : 'Model'}: ${payload.data.brandModel}`);
      if (payload.data.serialOrLocation) {
        lines.push(`${isEs ? 'Serie/Ubic.' : 'Serial/Loc.'}: ${payload.data.serialOrLocation}`);
      }
      if (payload.data.spareParts) {
        lines.push(`${isEs ? 'Refacciones' : 'Parts'}: ${payload.data.spareParts}`);
      }
      lines.push(`${isEs ? 'Pasos' : 'Steps'}: ${payload.data.quickSteps}`);
      if (payload.data.notes) {
        lines.push(`${isEs ? 'Notas' : 'Notes'}: ${payload.data.notes}`);
      }
      break;
    }
    case 'custom': {
      for (const pair of payload.data.fields) {
        lines.push(`${pair.key}: ${pair.value}`);
      }
      if (payload.data.notes) {
        lines.push(`${isEs ? 'Notas' : 'Notes'}: ${payload.data.notes}`);
      }
      break;
    }
  }

  if (payload.tel) {
    lines.push(`Tel: ${payload.tel.replace(/^tel:/i, '')}`);
  }
  if (payload.url) {
    lines.push(`URL: ${payload.url}`);
  }
  lines.push(`Rev: ${payload.rev}`);

  return lines.join('\n');
}
