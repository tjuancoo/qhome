export type Locale = 'es' | 'en';

export type QrEncodingMode = 'url' | 'wifi' | 'text';

export type QrEccLevel = 'M' | 'Q';

export type LabelCategory =
  | 'emergency_home'
  | 'wifi'
  | 'vehicle'
  | 'appliance'
  | 'custom';

export type LabelSeverity = 'critical' | 'warning' | 'info';

export type LabelIconName =
  | 'droplets'
  | 'flame'
  | 'zap'
  | 'wifi'
  | 'car'
  | 'wrench'
  | 'refrigerator'
  | 'shield-alert'
  | 'key-round'
  | 'file-text'
  | 'phone';

export type PrintPreset = '50x50' | '70x70' | '50x30' | 'sheet_letter' | 'sheet_a4';

export type SheetCellPreset = '50x50' | '70x70' | '50x30';

export type EmergencySubtype = 'water' | 'gas' | 'electric' | 'general';

export interface EmergencyHomeData {
  subtype: EmergencySubtype;
  shutoffInstruction: string;
  location: string;
  breakerOrValveId?: string;
  notes?: string;
}

export type WifiSecurityType = 'WPA' | 'WEP' | 'nopass';

export interface WifiData {
  ssid: string;
  security: WifiSecurityType;
  password?: string;
  hidden: boolean;
  routerLocation?: string;
}

export interface VehicleData {
  vehicleName: string;
  oilSpec: string;
  filters?: string;
  tirePressurePsi: string;
  lastServiceDate?: string;
  lastServiceKm?: string;
  notes?: string;
}

export interface ApplianceData {
  brandModel: string;
  serialOrLocation?: string;
  spareParts?: string;
  quickSteps: string;
  notes?: string;
}

export interface CustomFieldPair {
  key: string;
  value: string;
}

export interface CustomData {
  fields: CustomFieldPair[];
  notes?: string;
}

export interface QrPlainPayloadBaseV1 {
  v: 1;
  enc: false;
  title: string;
  sub?: string;
  icon: LabelIconName;
  sev: LabelSeverity;
  rev: string; // YYYY-MM-DD
  tel?: string; // validated tel: URI
  url?: string; // validated https:/http:/mailto:/tel: URI
}

export interface EmergencyHomePayloadV1 extends QrPlainPayloadBaseV1 {
  cat: 'emergency_home';
  data: EmergencyHomeData;
}

export interface WifiPayloadV1 extends QrPlainPayloadBaseV1 {
  cat: 'wifi';
  data: WifiData;
}

export interface VehiclePayloadV1 extends QrPlainPayloadBaseV1 {
  cat: 'vehicle';
  data: VehicleData;
}

export interface AppliancePayloadV1 extends QrPlainPayloadBaseV1 {
  cat: 'appliance';
  data: ApplianceData;
}

export interface CustomPayloadV1 extends QrPlainPayloadBaseV1 {
  cat: 'custom';
  data: CustomData;
}

export type QrPlainPayloadV1 =
  | EmergencyHomePayloadV1
  | WifiPayloadV1
  | VehiclePayloadV1
  | AppliancePayloadV1
  | CustomPayloadV1;

export interface QrEncryptedPayloadV1 {
  v: 1;
  enc: true;
  cat: LabelCategory;
  title: string;
  icon: LabelIconName;
  rev: string; // YYYY-MM-DD
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string; // Base64URL (16 bytes)
  iv: string; // Base64URL (12 bytes)
  ct: string; // Base64URL AES-256-GCM ciphertext of deflated JSON(QrPlainPayloadV1)
}

export type QrWirePayloadV1 = QrPlainPayloadV1 | QrEncryptedPayloadV1;

export interface StoredLabelV1 {
  id: string;
  createdAt: string;
  updatedAt: string;
  mode: QrEncodingMode;
  ecc: QrEccLevel;
  payload: QrPlainPayloadV1;
}

export interface BackupBundleV1 {
  app: 'qhome';
  v: 1;
  exportedAt: string;
  labels: StoredLabelV1[];
}

export interface AppSettingsV1 {
  v: 1;
  hardCapBytes: number;
  defaultEcc: QrEccLevel;
  locale: Locale;
  customBaseUrl?: string;
}

export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type CodecErrorCode =
  | 'HASH_EMPTY'
  | 'HASH_TOO_LONG'
  | 'INVALID_HASH_FORMAT'
  | 'INVALID_BASE64URL'
  | 'COMPRESSED_SIZE_EXCEEDED'
  | 'ZIP_BOMB_DETECTED'
  | 'CORRUPTED_COMPRESSION'
  | 'INVALID_JSON'
  | 'UNSUPPORTED_VERSION'
  | 'SCHEMA_VALIDATION_FAILED';

export interface CodecError {
  code: CodecErrorCode;
  message: string;
  details?: string;
}

export type CryptoErrorCode =
  | 'WEB_CRYPTO_UNAVAILABLE'
  | 'INVALID_PIN'
  | 'INVALID_PARAMETERS'
  | 'ENCRYPTION_FAILED'
  | 'DECRYPTION_FAILED'
  | 'POST_DECRYPT_INVALID';

export interface CryptoError {
  code: CryptoErrorCode;
  message: string;
}

export type QrDensityStatus = 'optimal' | 'dense' | 'critical' | 'overflow';

export interface QrDensityReport {
  byteLength: number;
  estimatedVersion: number | null; // 1..40 or null on overflow
  modulesCount: number | null;
  ecc: QrEccLevel;
  hardCapBytes: number;
  exceedsHardCap: boolean;
  status: QrDensityStatus;
  remainingToHardCap: number;
}
