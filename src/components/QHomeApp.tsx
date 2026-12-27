'use client';

import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { isQHomePayloadHash } from '@/codec/urlCodec';
import { I18nProvider } from '@/i18n';
import { loadAppSettings } from '@/storage/localStorageAdapter';
import { LabelEditor } from '@/components/editor/LabelEditor';
import { ServiceWorkerRegistrar } from '@/components/pwa/ServiceWorkerRegistrar';
import { EmergencyViewer } from '@/components/viewer/EmergencyViewer';

function subscribeHash(callback: () => void): () => void {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getHashSnapshot(): string {
  return typeof window !== 'undefined' ? window.location.hash : '';
}

function getHashServerSnapshot(): string {
  return '';
}

function subscribeOnline(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

function subscribePrefersDark(callback: () => void): () => void {
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getPrefersDarkSnapshot(): boolean {
  return typeof window !== 'undefined'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;
}

function getPrefersDarkServerSnapshot(): boolean {
  return false;
}

export function QHomeApp() {
  const currentHash = useSyncExternalStore(
    subscribeHash,
    getHashSnapshot,
    getHashServerSnapshot,
  );
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot,
  );
  const systemPrefersDark = useSyncExternalStore(
    subscribePrefersDark,
    getPrefersDarkSnapshot,
    getPrefersDarkServerSnapshot,
  );

  const [darkOverride, setDarkOverride] = useState<boolean | null>(null);
  const [swReady, setSwReady] = useState(false);
  const [initialLocale] = useState(() => loadAppSettings().locale);

  const darkMode = darkOverride ?? systemPrefersDark;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleToggleDark = useCallback(() => {
    setDarkOverride((prev) => !(prev ?? systemPrefersDark));
  }, [systemPrefersDark]);

  const handlePreviewInViewer = useCallback((hash: string) => {
    window.location.hash = hash.startsWith('#') ? hash.slice(1) : hash;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleExitViewer = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, []);

  const inViewerMode = isQHomePayloadHash(currentHash);

  return (
    <I18nProvider initialLocale={initialLocale}>
      <ServiceWorkerRegistrar onReady={() => setSwReady(true)} />
      {inViewerMode ? (
        <EmergencyViewer
          rawHash={currentHash}
          darkMode={darkMode}
          onToggleDarkMode={handleToggleDark}
          onExitViewer={handleExitViewer}
        />
      ) : (
        <LabelEditor
          darkMode={darkMode}
          isOnline={isOnline}
          swReady={swReady}
          onToggleDarkMode={handleToggleDark}
          onPreviewInViewer={handlePreviewInViewer}
        />
      )}
    </I18nProvider>
  );
}
