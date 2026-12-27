'use client';

import { useEffect, useState } from 'react';

/**
 * Registers public/sw.js for offline PWA caching of the reading route (/) and static assets.
 */
export function ServiceWorkerRegistrar({
  onReady,
}: {
  onReady?: () => void;
}) {
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    if (
      registered ||
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    let active = true;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => {
        if (active) {
          setRegistered(true);
          onReady?.();
        }
      })
      .catch(() => {
        // Silently ignore SW registration errors in unsupported contexts (e.g. non-HTTPS non-localhost)
      });

    return () => {
      active = false;
    };
  }, [onReady, registered]);

  return null;
}
