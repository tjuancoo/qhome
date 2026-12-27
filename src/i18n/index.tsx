'use client';

import React, { createContext, useContext, useMemo, useState } from 'react';
import { en } from '@/i18n/en';
import { es, type Dictionary } from '@/i18n/es';
import type { Locale } from '@/types';

const DICTIONARIES: Record<Locale, Dictionary> = {
  es,
  en,
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'es',
  setLocale: () => {},
  t: es,
});

export function I18nProvider({
  initialLocale = 'es',
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocale] = useState<Locale>(initialLocale);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: DICTIONARIES[locale],
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
