# Security Policy — QHome

## Threat Model (Resumen)

1. **Sin exposición en servidor (Zero-Backend)**: En Modo URL los datos viajan únicamente en el *hash fragment* (`#v=1&d=...`), que el navegador nunca envía al servidor HTTP; `Referrer-Policy: no-referrer` bloquea fugas a enlaces externos.
2. **Defensa XSS e inyección de esquemas**: Cero `dangerouslySetInnerHTML`, escape nativo de React y validación estricta con `zod` permitiendo solo `https:`, `http:`, `tel:` y `mailto:` (bloqueando `javascript:`, `data:` y `vbscript:`).
3. **Mitigación de DoS en cliente (*Zip Bombs* y CPU)**: Tope previo de 4096 caracteres en `#hash`, 2560 bytes comprimidos, inflado en streaming por bloques de 64 bytes con aborto inmediato a 8192 bytes y límites de iteraciones PBKDF2 (`100k..600k`).
4. **Confidencialidad opcional ante acceso físico**: Cifrado client-side con **Web Crypto API** (`PBKDF2-HMAC-SHA256` 210 000 iteraciones + `AES-256-GCM` con `salt` de 16 B, `iv` de 12 B y AAD vinculando metadatos visibles).
5. **Integridad local y advertencia física**: Los QR sin cifrar son legibles por cualquier persona con cámara; el PIN jamás se almacena en `localStorage` y las importaciones JSON se validan con `zod` (tope 2 MiB).

## Cryptographic Specification

- **KDF**: `PBKDF2` (`SHA-256`), default `210,000` iterations (strictly bounded `[100,000, 600,000]` on decode to prevent PBKDF2 CPU DoS).
- **Salt**: 16 random bytes per encryption via `crypto.getRandomValues`.
- **Cipher**: `AES-256-GCM` with 12 random bytes IV and 128-bit authentication tag.
- **AAD**: `qhome:v1|{cat}|{rev}|{title}` authenticated alongside ciphertext so altering visible envelope fields invalidates decryption.
- **No homegrown crypto**: Exclusively browser-native `crypto.subtle` (Web Crypto API).

## Recommended HTTP Security Headers

See [`public/_headers`](public/_headers) (Cloudflare Pages / Netlify) and [`vercel.json`](vercel.json). For Nginx self-hosting:

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'; upgrade-insecure-requests" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "no-referrer" always;
add_header X-Frame-Options "DENY" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
```

> **Note on CSP `'unsafe-inline'`**: Next.js static exports (`output: 'export'`) emit small inline hydration bootstrap scripts. For maximum strictness behind a reverse proxy or edge worker, replace `'unsafe-inline'` with SHA-256 hashes of the generated build scripts.

## Reporting a Vulnerability

Please report security issues privately by opening a GitHub Security Advisory (or emailing the maintainer) with reproduction steps and proof-of-concept payloads. Do not open public issues for unpatched vulnerabilities.
