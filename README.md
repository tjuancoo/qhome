# QHome — Zero-Backend Local-First Emergency & Reference QR PWA

**QHome** es una PWA open source, gratuita y sin servidor diseñada para crear, gestionar, cifrar opcionalmente por PIN e imprimir etiquetas QR físicas de emergencia y referencia para casa y vehículo (llaves de paso de agua/gas, tableros de breakers, Wi-Fi de visitas, mantenimiento automotriz, electrodomésticos y notas libres).

## Características principales

- **Zero-Backend y 3 modos de codificación QR:**
  1. **Modo URL (`{BASE_URL}/#v=1&d=<payload>`)**: Datos comprimidos con `fflate` (deflate nivel 9) + Base64URL dentro del *hash fragment* (`#`). Los datos nunca llegan a ningún servidor.
  2. **Modo Wi-Fi nativo (`WIFI:T:...;S:...;P:...;H:...;;`)**: Escape estricto de `\`, `;`, `,`, `:` y `"` para conexión directa desde cámaras iOS/Android.
  3. **Modo Texto plano offline**: Resiliencia extrema sin internet ni dependencia de dominio.
- **PWA Offline real**: Service Worker (`public/sw.js`) + `public/manifest.json` que cachean el visor `/` y los assets estáticos para escanear etiquetas en sótanos o cocheras sin cobertura.
- **Seguridad defensiva**:
  - Cero `dangerouslySetInnerHTML` (QR renderizado como `<svg><path /></svg>` JSX puro).
  - Validación estricta con `zod` y lista blanca de esquemas (`https:`, `http:`, `tel:`, `mailto:`).
  - Protección anti-*Zip-Bomb* en streaming (`fflate.Inflate` en bloques de 64 B abortando al superar 8192 B).
  - Cifrado client-side opcional por PIN con **Web Crypto API** (`PBKDF2-SHA256` + `AES-256-GCM` + AAD).
- **Motor de impresión física real (`mm`/`cm`)**:
  - Presets `50×50 mm`, `70×70 mm`, etiqueta térmica horizontal `50×30 mm` y cuadrículas Carta / A4 con líneas de corte.
  - Descarga directa de `.svg` vectorial en milímetros reales con *quiet zone* mínima de 4 módulos (`#000000` sobre `#FFFFFF`).

## Threat Model Resumido

1. **Zero-Backend**: En Modo URL los datos viven en `#v=1&d=...` (jamás enviados al servidor HTTP) y `Referrer-Policy: no-referrer` evita fugas.
2. **Anti-XSS**: Prohibido `dangerouslySetInnerHTML`; validación estricta `zod` y bloqueo de esquemas `javascript:`, `data:` y `vbscript:`.
3. **Anti-DoS (*Zip Bombs* y CPU)**: Límites duros de 4096 chars en `#hash`, 2560 B comprimidos, aborto en streaming a 8192 B descomprimidos y rango PBKDF2 `100k..600k`.
4. **Cifrado opcional PIN**: Web Crypto API (`PBKDF2-SHA256` + `AES-256-GCM` + AAD) con `salt` (16 B) e `iv` (12 B) aleatorios; el PIN nunca se guarda en disco.
5. **Exposición física**: Un QR sin PIN es legible por cualquiera con cámara; la UI advierte explícitamente antes de imprimir.

## Desarrollo Local

```bash
npm install
cp .env.example .env.local
npm run dev
```

### Verificación de calidad

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

## Despliegue Estático y Self-Hosting

QHome se exporta como sitio estático puro (`output: 'export'` -> carpeta `out/`):

```bash
NEXT_PUBLIC_APP_URL=https://qr.midominio.com npm run build
```

Sube el contenido de `out/` a **Cloudflare Pages**, **Netlify**, **Vercel**, **GitHub Pages** o tu propio servidor **Nginx/Caddy**. Incluye configuraciones de cabeceras de seguridad listas para usar en [`public/_headers`](public/_headers) y [`vercel.json`](vercel.json).

## Calibración de Impresión

- Selecciona **Escala 100% / Tamaño real** en el cuadro de impresión del navegador y desactiva encabezados/pies de página.
- Para impresoras térmicas (`50×30 mm`), Brother/Zebra/Niimbot o corte láser, usa el botón **Descargar etiqueta SVG** para obtener un archivo vectorial exacto en milímetros independiente del navegador.

## Licencia

[MIT](LICENSE)
