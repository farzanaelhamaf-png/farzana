import { describe, expect, it } from 'vitest';
import {
  getLocale,
  getPublicLocale,
  localePath,
  pageFromPath,
  pageMetadata,
  perspectiveArticlePath,
  publicLocales,
} from '../src/lib/locales.js';
import { getTranslations, withCurrentEnglishAboutDefaults } from '../src/lib/site-translations.js';
import { aboutDefaults, withCurrentAboutDefaults } from '../src/lib/about-content.js';

describe('locale configuration', () => {
  it('keeps Dari available to admin while exposing only active public languages', () => {
    expect(getLocale('en')).toMatchObject({ lang: 'en', dir: 'ltr' });
    expect(getLocale('no')).toMatchObject({ lang: 'nb-NO', dir: 'ltr' });
    expect(getLocale('fa-af')).toMatchObject({ lang: 'fa-AF', dir: 'rtl' });
    expect(getLocale('ps')).toMatchObject({ lang: 'ps-AF', dir: 'rtl' });
    expect(getPublicLocale('fa-af')).toBeUndefined();
    expect(publicLocales.map(locale => locale.code)).toEqual(['en', 'no', 'ps']);
  });

  it('maps pages to active public URLs and sends retired Dari links to English', () => {
    expect(localePath('en', 'home')).toBe('/');
    expect(localePath('no', 'home')).toBe('/no/');
    expect(localePath('fa-af', 'about')).toBe('/about');
    expect(localePath('ps', 'contact')).toBe('/ps/contact');
    expect(perspectiveArticlePath('en', 'article-1')).toBe('/perspectives/article-1');
    expect(perspectiveArticlePath('ps', 'article-1')).toBe('/ps/perspectives/article-1');
    expect(pageFromPath('/no/arbeid')).toBe('work');
  });

  it('generates canonical URLs and hreflang alternatives only for active public languages', () => {
    const metadata = pageMetadata('ps', 'about');
    expect(metadata.alternates.canonical).toBe('/ps/about');
    expect(metadata.alternates.languages).toEqual({
      en: '/about',
      'nb-NO': '/no/about',
      'ps-AF': '/ps/about',
      'x-default': '/about',
    });
  });

  it('falls back to English metadata and copy for the retired public locale', () => {
    expect(pageMetadata('fa-af', 'about')).toMatchObject({
      title: 'About | Farzana Elham Kochai',
      alternates: { canonical: '/about' },
    });
    expect(getTranslations('fa-af')).toBe(getTranslations('en'));
  });

  it('uses accurate Pashto terms for dialogue facilitation and institutions', () => {
    const pashto = getTranslations('ps');

    expect(pashto.home.sections[3].title).toContain('د خبرو اترو اسانتیا');
    expect(pashto.about.areas[2].description).toContain('د خبرو اترو د بهیر د اسانه کولو');
    expect(pashto.work.engagements[1].title).toContain('د خبرو اترو اسانتیا');
    expect(pashto.work.experiences[2].organization).toBe('د کوچیانو خپلواکه عمومي ریاست');
    expect(JSON.stringify(pashto)).not.toContain('اسانتیاوې');
  });

  it('provides translated content and contact topics for every locale', () => {
    for (const locale of ['en', 'no', 'ps']) {
      const translations = getTranslations(locale);
      expect(translations.home.headline).toBeTruthy();
      expect(translations.about.title).toBeTruthy();
      expect(translations.work.publications.length).toBeGreaterThan(0);
      expect(translations.contact.topics).toHaveLength(5);
    }
  });

  it('removes the old trailing phrase from English and translated About closing copy', () => {
    const previousEnglishParagraph = 'I welcome opportunities to exchange ideas, share perspectives and co-create through research, dialogue and collaboration.';
    const currentEnglish = withCurrentEnglishAboutDefaults({
      en_closing_paragraph_2: previousEnglishParagraph,
    });

    expect(currentEnglish.en_closing_paragraph_2).toBe(
      'I welcome opportunities to exchange ideas, share perspectives and co-create.',
    );
    expect(getTranslations('en').about.closing_paragraphs[1]).toBe(currentEnglish.en_closing_paragraph_2);
    expect(getTranslations('no').about.closing_paragraphs[1]).toBe(
      'Jeg ønsker muligheter til å utveksle ideer, dele perspektiver og skape noe sammen.',
    );
    expect(getTranslations('ps').about.closing_paragraphs[1]).not.toContain('څېړنې، خبرو اترو او همکارۍ');
  });

  it('updates the old Norwegian About default without overwriting custom copy', () => {
    const previousNorwegianParagraph = 'Jeg ønsker muligheter til å utveksle ideer, dele perspektiver og skape noe sammen gjennom forskning, dialog og samarbeid.';
    const updated = withCurrentAboutDefaults({
      closing_title: aboutDefaults.closing_title,
      closing_text: `${aboutDefaults.closing_paragraphs[0]} ${previousNorwegianParagraph}`,
    });
    const custom = withCurrentAboutDefaults({
      closing_title: 'En egen overskrift',
      closing_text: 'En egendefinert avslutning.',
    });

    expect(updated.closing_text).toBe(aboutDefaults.closing_text);
    expect(custom.closing_title).toBe('En egen overskrift');
    expect(custom.closing_text).toBe('En egendefinert avslutning.');
  });
});
