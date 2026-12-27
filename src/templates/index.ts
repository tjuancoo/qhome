import { SCHEMA_VERSION } from '@/codec/limits';
import type {
  LabelCategory,
  LabelIconName,
  Locale,
  QrEncodingMode,
  QrPlainPayloadV1,
} from '@/types';

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export const ALL_LABEL_ICONS: readonly LabelIconName[] = [
  'droplets',
  'flame',
  'zap',
  'wifi',
  'car',
  'wrench',
  'refrigerator',
  'shield-alert',
  'key-round',
  'file-text',
  'phone',
] as const;

export interface PresetExample {
  id: string;
  labelEs: string;
  labelEn: string;
  recommendedMode: QrEncodingMode;
  payload: QrPlainPayloadV1;
}

export function createDefaultPayload(
  category: LabelCategory,
  locale: Locale = 'es',
): QrPlainPayloadV1 {
  const rev = todayIsoDate();
  const isEs = locale === 'es';

  switch (category) {
    case 'emergency_home':
      return {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'emergency_home',
        title: isEs ? 'LLAVE DE PASO AGUA' : 'MAIN WATER SHUTOFF',
        sub: isEs ? 'Girar 90° sentido horario para cerrar' : 'Turn 90° clockwise to shut off',
        icon: 'droplets',
        sev: 'critical',
        rev,
        tel: 'tel:+525555550101',
        data: {
          subtype: 'water',
          shutoffInstruction: isEs
            ? 'Girar palanca azul 90° en sentido horario hasta quedar perpendicular al tubo.'
            : 'Turn blue lever 90° clockwise until perpendicular to the pipe.',
          location: isEs
            ? 'Gabinete bajo tarja de cocina / registro frontal'
            : 'Cabinet under kitchen sink / front utility box',
          breakerOrValveId: isEs ? 'Válvula Principal #1' : 'Main Valve #1',
          notes: isEs
            ? 'Tras cerrar, abrir el grifo más bajo para liberar presión.'
            : 'After closing, open the lowest faucet to relieve pressure.',
        },
      };

    case 'wifi':
      return {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'wifi',
        title: isEs ? 'WI-FI VISITAS' : 'GUEST WI-FI',
        sub: isEs ? 'Escanea para conectar' : 'Scan to connect',
        icon: 'wifi',
        sev: 'info',
        rev,
        data: {
          ssid: 'Casa_Visitas_5G',
          security: 'WPA',
          password: 'Bienvenido-2026!',
          hidden: false,
          routerLocation: isEs ? 'Sala, mueble junto a TV' : 'Living room, TV console',
        },
      };

    case 'vehicle':
      return {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'vehicle',
        title: isEs ? 'SEDÁN FAMILIAR' : 'FAMILY SEDAN',
        sub: isEs ? 'Aceite 5W-30 · Llantas 32 PSI' : 'Oil 5W-30 · Tires 32 PSI',
        icon: 'car',
        sev: 'warning',
        rev,
        tel: 'tel:+525555550911',
        data: {
          vehicleName: 'Toyota Corolla 2022',
          oilSpec: '0W-20 / 5W-30 Full Synthetic (4.2 L)',
          filters: isEs
            ? 'Aceite: OEM 90915-YZZN1 | Aire: CA11426 | Cabina: CF12157'
            : 'Oil: OEM 90915-YZZN1 | Air: CA11426 | Cabin: CF12157',
          tirePressurePsi: isEs
            ? 'Delanteras 32 PSI / Traseras 32 PSI / Refacción 60 PSI'
            : 'Front 32 PSI / Rear 32 PSI / Spare 60 PSI',
          lastServiceDate: rev,
          lastServiceKm: '45,200 km',
          notes: isEs
            ? 'Póliza seguro en guantera. Grúa 24/7 en botón Llamar.'
            : 'Insurance card in glovebox. 24/7 towing via Call button.',
        },
      };

    case 'appliance':
      return {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'appliance',
        title: isEs ? 'CALENTADOR / BOILER' : 'WATER HEATER',
        sub: isEs ? 'Filtro entrada + Reinicio rápido' : 'Inlet filter + Quick reset',
        icon: 'wrench',
        sev: 'info',
        rev,
        tel: 'tel:+525555550202',
        url: 'https://example.com/manuals/heater-series-x',
        data: {
          brandModel: 'Bosch Therm 4000 S',
          serialOrLocation: isEs ? 'Patio de servicio (muro norte)' : 'Utility patio (north wall)',
          spareParts: isEs
            ? '2 baterías tipo D alcalinas · Empaque 1/2" · Cedazo entrada agua fría'
            : '2x D alkaline batteries · 1/2" gasket · Cold water inlet mesh',
          quickSteps: isEs
            ? '1. Verificar llave de gas abierta. 2. Cambiar baterías si no hay chispa. 3. Limpiar cedazo de agua fría cada 6 meses.'
            : '1. Verify gas valve open. 2. Replace batteries if no spark. 3. Clean cold water screen every 6 months.',
          notes: isEs
            ? 'Nunca obstruir ventilación superior.'
            : 'Never block upper exhaust vent.',
        },
      };

    case 'custom':
      return {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'custom',
        title: isEs ? 'BOTIQUÍN Y CONTACTOS' : 'FIRST AID & CONTACTS',
        sub: isEs ? 'Referencia rápida hogar' : 'Quick home reference',
        icon: 'shield-alert',
        sev: 'warning',
        rev,
        tel: 'tel:911',
        data: {
          fields: isEs
            ? [
                { key: 'Dirección exacta', value: 'Calle Roble 42, Int. 3B' },
                { key: 'Extintor ABC', value: 'Pasillo cocina (revisar presión)' },
                { key: 'Hospital cercano', value: 'Cruz Roja — 2.4 km al norte' },
              ]
            : [
                { key: 'Exact address', value: '42 Oak Street, Apt 3B' },
                { key: 'ABC Extinguisher', value: 'Kitchen hallway (check gauge)' },
                { key: 'Nearest ER', value: 'General Hospital — 1.5 mi north' },
              ],
          notes: isEs
            ? 'En caso de humo o fuga de gas, evacuar primero y llamar desde afuera.'
            : 'In case of smoke or gas leak, evacuate first and call from outside.',
        },
      };
  }
}

export function getPresetExamples(locale: Locale = 'es'): PresetExample[] {
  const rev = todayIsoDate();
  const isEs = locale === 'es';

  return [
    {
      id: 'water-valve',
      labelEs: 'Llave de agua',
      labelEn: 'Water shutoff',
      recommendedMode: 'url',
      payload: createDefaultPayload('emergency_home', locale),
    },
    {
      id: 'gas-valve',
      labelEs: 'Corte de gas',
      labelEn: 'Gas shutoff',
      recommendedMode: 'url',
      payload: {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'emergency_home',
        title: isEs ? 'VÁLVULA GENERAL GAS' : 'MAIN GAS SHUTOFF',
        sub: isEs ? 'CERRAR SI HAY OLOR · NO ENCENDER LUZ' : 'SHUT OFF IF SMELL · NO SPARKS',
        icon: 'flame',
        sev: 'critical',
        rev,
        tel: 'tel:911',
        data: {
          subtype: 'gas',
          shutoffInstruction: isEs
            ? 'Girar válvula amarilla 90° hasta quedar cruzada al tubo. Ventilar puertas y ventanas.'
            : 'Turn yellow valve 90° perpendicular to pipe. Open doors and windows.',
          location: isEs ? 'Muro exterior junto a medidor de gas' : 'Exterior wall next to gas meter',
          breakerOrValveId: isEs ? 'Válvula Amarilla Principal' : 'Main Yellow Valve',
          notes: isEs
            ? 'NO accionar apagadores ni encendedores. Llamar a emergencias desde el exterior.'
            : 'Do NOT flip electrical switches. Evacuate and call emergency services from outside.',
        },
      },
    },
    {
      id: 'breaker-panel',
      labelEs: 'Breakers / Luz',
      labelEn: 'Breaker panel',
      recommendedMode: 'url',
      payload: {
        v: SCHEMA_VERSION,
        enc: false,
        cat: 'emergency_home',
        title: isEs ? 'TABLERO BREAKERS' : 'ELECTRICAL PANEL',
        sub: isEs ? 'Interruptor principal arriba a la izq.' : 'Main breaker top left',
        icon: 'zap',
        sev: 'critical',
        rev,
        tel: 'tel:+525555550303',
        data: {
          subtype: 'electric',
          shutoffInstruction: isEs
            ? 'Bajar pastilla principal 2×40A (posición OFF). Usar calzado seco.'
            : 'Flip main 2×40A breaker down to OFF. Wear dry shoes.',
          location: isEs ? 'Entrada / Cochera, caja gris superior' : 'Garage entry, upper grey box',
          breakerOrValveId: 'C1: Cocina 20A | C2: Clima 30A | C3: Iluminación 15A',
          notes: isEs
            ? 'Si vuelve a botarse, desconectar cargas antes de subir.'
            : 'If it trips again, unplug appliances before resetting.',
        },
      },
    },
    {
      id: 'guest-wifi',
      labelEs: 'Wi-Fi visitas',
      labelEn: 'Guest Wi-Fi',
      recommendedMode: 'wifi',
      payload: createDefaultPayload('wifi', locale),
    },
    {
      id: 'vehicle-maint',
      labelEs: 'Vehículo',
      labelEn: 'Vehicle',
      recommendedMode: 'url',
      payload: createDefaultPayload('vehicle', locale),
    },
    {
      id: 'appliance-ref',
      labelEs: 'Electrodoméstico',
      labelEn: 'Appliance',
      recommendedMode: 'url',
      payload: createDefaultPayload('appliance', locale),
    },
    {
      id: 'custom-note',
      labelEs: 'Nota libre',
      labelEn: 'Custom note',
      recommendedMode: 'url',
      payload: createDefaultPayload('custom', locale),
    },
  ];
}
