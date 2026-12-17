import { describe, expect, it, vi } from 'vitest';
import {
  getLocalizedContent,
  getPerspectiveArticles,
  getPerspectiveVariants,
  getPerspectivesForLocale,
  loadPerspectiveArticles,
  loadLocalizedRecord,
  saveLocalizedContent,
} from '../src/lib/localized-content.js';
import { getAdminTranslations } from '../src/lib/admin-translations.js';

describe('localized content', () => {
  it('provides admin copy for each website language and defaults to English', () => {
    for (const locale of ['en', 'no', 'fa-af', 'ps']) {
      expect(getAdminTranslations(locale).login.title).toBeTruthy();
      expect(getAdminTranslations(locale).work.articleTitle).toBeTruthy();
      expect(getAdminTranslations(locale).work.markdownBody).toBeTruthy();
      expect(getAdminTranslations(locale).work.previewMarkdown).toBeTruthy();
    }

    expect(getAdminTranslations('unsupported')).toBe(getAdminTranslations('en'));
  });

  it('saves one locale without changing legacy fields or other translations', () => {
    const record = {
      headline: 'Legacy headline',
      hero_image: '/shared.jpg',
      translations: {
        no: { headline: 'Norwegian headline' },
        ps: { headline: 'Pashto headline' },
      },
    };

    const updated = saveLocalizedContent(record, 'en', { headline: 'English headline' });

    expect(updated).toMatchObject({
      headline: 'Legacy headline',
      hero_image: '/shared.jpg',
      translations: {
        no: { headline: 'Norwegian headline' },
        en: { headline: 'English headline' },
        ps: { headline: 'Pashto headline' },
      },
    });
  });

  it('uses localized values with shared legacy fields as fallback', () => {
    const record = {
      headline: 'Legacy headline',
      hero_image: '/shared.jpg',
      translations: { en: { headline: 'English headline' } },
    };

    expect(getLocalizedContent(record, 'en', { headline: 'Default', hero_image: '' }, ['hero_image']))
      .toEqual({ headline: 'English headline', hero_image: '/shared.jpg' });
    expect(getLocalizedContent(record, 'fa-af', { headline: 'Dari default', hero_image: '' }, ['hero_image']))
      .toEqual({ headline: 'Dari default', hero_image: '/shared.jpg' });
  });

  it('keeps legacy perspective articles Norwegian and filters new articles by language', () => {
    const legacy = {
      perspectives: [{ title: 'Legacy article', description: 'Existing copy' }],
    };
    const migrated = getPerspectiveArticles(legacy);

    expect(migrated[0]).toMatchObject({
      id: 'legacy-0',
      translations: { no: { title: 'Legacy article', description: 'Existing copy' } },
    });
    expect(getPerspectivesForLocale(legacy, 'no')).toEqual(legacy.perspectives);
    expect(getPerspectivesForLocale(legacy, 'en')).toEqual([]);

    const multilingual = {
      perspectiveArticles: [
        { id: 'article-1', translations: { en: { title: 'English only' } } },
        { id: 'article-2', translations: { ps: { title: 'Pashto only' }, 'fa-af': { title: 'Dari version' } } },
      ],
    };
    expect(getPerspectivesForLocale(multilingual, 'en')).toEqual([
      { id: 'article-1', title: 'English only' },
    ]);
    expect(getPerspectivesForLocale(multilingual, 'ps')).toEqual([
      { id: 'article-2', title: 'Pashto only' },
    ]);
    expect(getPerspectiveVariants(multilingual)).toEqual([
      { id: 'article-1', locale: 'en', title: 'English only' },
      { id: 'article-2', locale: 'ps', title: 'Pashto only' },
      { id: 'article-2', locale: 'fa-af', title: 'Dari version' },
    ]);
  });

  it('fetches only the selected locale, its shared fields, and public article variants', async () => {
    let selectedColumns;
    const response = {
      data: {
        translation: { headline: 'Dari headline' },
        hero_image: '/hero.jpg',
        sectionImage0: '/section.jpg',
        perspectiveArticles: [{ id: 'article-1', translations: { en: { title: 'English' } } }],
      },
      error: null,
    };
    const query = {
      from: vi.fn(() => query),
      select: vi.fn(columns => {
        selectedColumns = columns;
        return query;
      }),
      eq: vi.fn(() => query),
      maybeSingle: vi.fn(async () => response),
    };

    const result = await loadLocalizedRecord(query, 1, 'fa-af', {
      legacyFields: ['headline', 'sections'],
      sharedFields: ['hero_image'],
      articleFields: ['perspectiveArticles'],
      sectionImageCount: 1,
    });

    expect(selectedColumns).toContain('translation:content->translations->"fa-af"');
    expect(selectedColumns).toContain('hero_image:content->hero_image');
    expect(selectedColumns).toContain('sectionImage0:content->sections->0->image');
    expect(selectedColumns).not.toContain('content,');
    expect(selectedColumns).not.toContain('translations->en');
    expect(result.data.content).toMatchObject({
      translations: { 'fa-af': { headline: 'Dari headline' } },
      hero_image: '/hero.jpg',
      sections: [{ image: '/section.jpg' }],
      perspectiveArticles: response.data.perspectiveArticles,
    });
  });

  it('fetches only perspective article data for a dedicated article page', async () => {
    let selectedColumns;
    const query = {
      from: vi.fn(() => query),
      select: vi.fn(columns => {
        selectedColumns = columns;
        return query;
      }),
      eq: vi.fn(() => query),
      maybeSingle: vi.fn(async () => ({ data: { perspectiveArticles: [] }, error: null })),
    };

    await loadPerspectiveArticles(query);

    expect(selectedColumns).toBe('perspectiveArticles:content->perspectiveArticles');
    expect(query.eq).toHaveBeenCalledWith('id', 3);
  });
});
