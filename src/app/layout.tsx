import type { Metadata, Viewport } from 'next';
import '@/app/globals.css';

export const metadata: Metadata = {
  title: 'QHome — Etiquetas QR de Emergencia y Referencia (Zero-Backend PWA)',
  description:
    'PWA open source, gratuita y sin backend para crear, cifrar opcionalmente con PIN e imprimir etiquetas QR de emergencia y referencia para casa y vehículo.',
  manifest: '/manifest.json',
  applicationName: 'QHome',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'QHome',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-192.svg', type: 'image/svg+xml' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0f172a' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="antialiased selection:bg-amber-300 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
