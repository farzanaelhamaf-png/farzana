import './globals.css';
import '@fontsource/noto-naskh-arabic/arabic-400.css';
import '@fontsource/noto-naskh-arabic/arabic-700.css';
import { headers } from 'next/headers';
import { getPublicLocale, pageMetadata } from '@/lib/locales';
import LanguageSwitcher from '@/components/language-switcher';

export const metadata = {
  metadataBase: new URL('https://farzana.no'),
  ...pageMetadata('en', 'home'),
};

export default async function RootLayout({ children }) {
  const requestHeaders = await headers();
  const locale = getPublicLocale(requestHeaders.get('x-site-locale')) || getPublicLocale('en');

  return <html lang={locale.lang} dir={locale.dir} data-scroll-behavior="smooth"><body><LanguageSwitcher adminOnly />{children}</body></html>;
}
