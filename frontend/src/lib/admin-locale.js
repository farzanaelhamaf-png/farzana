'use client';

import { useEffect, useState } from 'react';
import { getLocale } from '@/lib/locales';

export function useAdminLocaleState() {
  const [locale, setLocale] = useState('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const syncFromLocation = () => {
      const selected = new URLSearchParams(window.location.search).get('locale');
      setLocale(getLocale(selected)?.code || 'en');
      setReady(true);
    };
    const syncFromEvent = event => {
      setLocale(getLocale(event.detail)?.code || 'en');
      setReady(true);
    };

    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('admin-locale-change', syncFromEvent);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('admin-locale-change', syncFromEvent);
    };
  }, []);

  return { locale, ready };
}

export function useAdminLocale() {
  return useAdminLocaleState().locale;
}

export function adminPath(path, locale) {
  return `${path}?locale=${encodeURIComponent(locale)}`;
}
