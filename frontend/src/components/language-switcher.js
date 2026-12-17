'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  getLocale,
  getPublicLocale,
  localePath,
  locales,
  pageFromPath,
  perspectiveArticlePath,
  publicLocales,
} from '@/lib/locales';
import { getTranslations } from '@/lib/site-translations';

export default function LanguageSwitcher({ adminOnly = false }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdminRoute = pathname.startsWith('/admin');
  const pathLocale = getPublicLocale(pathname.split('/').filter(Boolean)[0])?.code;
  const [adminLocale, setAdminLocale] = useState('en');
  const [adminLanguageLabel, setAdminLanguageLabel] = useState('Language');
  const currentLocale = isAdminRoute ? adminLocale : pathLocale || 'en';
  const label = isAdminRoute ? adminLanguageLabel : getTranslations(currentLocale).common.language;

  useEffect(() => {
    if (!isAdminRoute) return undefined;
    let active = true;
    import('@/lib/admin-translations')
      .then(({ getAdminTranslations }) => {
        if (active) setAdminLanguageLabel(getAdminTranslations(currentLocale).common.language);
      })
      .catch(error => console.error(error));
    return () => {
      active = false;
    };
  }, [currentLocale, isAdminRoute]);

  useEffect(() => {
    if (!isAdminRoute) return undefined;
    const syncFromLocation = () => {
      const selected = new URLSearchParams(window.location.search).get('locale');
      const locale = getLocale(selected)?.code || 'en';
      setAdminLocale(locale);
      window.dispatchEvent(new CustomEvent('admin-locale-change', { detail: locale }));
    };
    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [isAdminRoute, pathname]);

  useEffect(() => {
    const locale = isAdminRoute ? getLocale(currentLocale) : getPublicLocale(currentLocale);
    document.documentElement.lang = locale.lang;
    document.documentElement.dir = locale.dir;
  }, [currentLocale, isAdminRoute]);

  function changeLanguage(event) {
    const locale = event.target.value;
    if (isAdminRoute) {
      const params = new URLSearchParams(window.location.search);
      params.set('locale', locale);
      setAdminLocale(locale);
      router.push(`${pathname}?${params.toString()}`);
      window.dispatchEvent(new CustomEvent('admin-locale-change', { detail: locale }));
      return;
    }

    const pathParts = pathname.split('/').filter(Boolean);
    const localeOffset = getPublicLocale(pathParts[0]) ? 1 : 0;
    if (pathParts[localeOffset] === 'perspectives' && pathParts[localeOffset + 1]) {
      router.push(perspectiveArticlePath(locale, pathParts[localeOffset + 1]));
      return;
    }

    router.push(localePath(locale, pageFromPath(pathname)));
  }

  if (adminOnly && !isAdminRoute) return null;

  return (
    <label className={adminOnly ? 'language-switcher-standalone' : 'language-switcher'}>
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        className="cursor-pointer rounded-md border border-[var(--brand-natural-sand)] bg-[var(--brand-warm-ivory)] px-3 py-2 text-sm text-[var(--brand-soft-charcoal)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-deep-forest)]"
        value={currentLocale}
        onChange={changeLanguage}
        dir="ltr"
      >
        {(isAdminRoute ? locales : publicLocales).map(locale => (
          <option key={locale.code} value={locale.code}>{locale.label}</option>
        ))}
      </select>
    </label>
  );
}
