function jsonPathKey(key) {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key) ? key : `"${key}"`;
}

export function loadPerspectiveArticles(supabase, id = 3) {
  return supabase
    .from('site_content')
    .select('perspectiveArticles:content->perspectiveArticles')
    .eq('id', id)
    .maybeSingle();
}

export async function loadLocalizedRecord(
  supabase,
  id,
  locale,
  {
    legacyFields = [],
    sharedFields = [],
    alwaysFields = [],
    articleFields = [],
    sectionImageCount = 0,
  } = {},
) {
  const rootFields = [
    ...new Set([
      ...(locale === 'no' ? legacyFields : []),
      ...sharedFields,
      ...alwaysFields,
      ...articleFields,
    ]),
  ];
  const columns = [
    `translation:content->translations->${jsonPathKey(locale)}`,
    ...rootFields.map(field => `${field}:content->${field}`),
  ];

  if (locale !== 'no') {
    for (let index = 0; index < sectionImageCount; index += 1) {
      columns.push(`sectionImage${index}:content->sections->${index}->image`);
    }
  }

  const { data, error } = await supabase
    .from('site_content')
    .select(columns.join(','))
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return { data: null, error };

  const content = {
    translations: { [locale]: data.translation || {} },
  };
  for (const field of rootFields) {
    if (data[field] !== undefined) content[field] = data[field];
  }
  if (locale !== 'no' && sectionImageCount > 0) {
    content.sections = Array.from({ length: sectionImageCount }, (_, index) => ({
      image: data[`sectionImage${index}`],
    }));
  }

  return { data: { content }, error: null };
}

export function getLocalizedContent(record, locale, defaults, sharedFields = []) {
  const source = record || {};
  const translations = source.translations || {};
  const legacyContent = Object.fromEntries(
    Object.entries(source).filter(([key]) => key !== 'translations' && key !== 'perspectiveArticles'),
  );
  const sharedContent = locale === 'no'
    ? legacyContent
    : Object.fromEntries(
      sharedFields
        .filter(field => legacyContent[field] !== undefined)
        .map(field => [field, legacyContent[field]]),
    );
  const selectedContent = translations[locale] || {};
  const content = {
    ...defaults,
    ...sharedContent,
    ...selectedContent,
  };

  if (Array.isArray(defaults.sections)) {
    content.sections = defaults.sections.map((section, index) => {
      const legacySection = legacyContent.sections?.[index] || {};
      const selectedSection = selectedContent.sections?.[index] || {};

      return {
        ...section,
        ...(locale === 'no' ? legacySection : {}),
        ...selectedSection,
        image: selectedSection.image || legacySection.image || section.image,
      };
    });
  }

  return content;
}

export function saveLocalizedContent(record, locale, content) {
  const current = record || {};

  return {
    ...current,
    translations: {
      ...(current.translations || {}),
      [locale]: content,
    },
  };
}

export function getPerspectiveArticles(record) {
  if (Array.isArray(record?.perspectiveArticles)) {
    return record.perspectiveArticles;
  }

  return (Array.isArray(record?.perspectives) ? record.perspectives : [])
    .map((article, index) => ({
      id: `legacy-${index}`,
      translations: { no: article },
    }));
}

export function getPerspectivesForLocale(record, locale) {
  if (Array.isArray(record?.perspectiveArticles)) {
    return record.perspectiveArticles
      .filter(article => article.translations?.[locale])
      .map(article => ({
        ...article.translations[locale],
        id: article.id,
      }));
  }

  return locale === 'no' && Array.isArray(record?.perspectives)
    ? record.perspectives
    : [];
}

export function getPerspectiveVariants(record) {
  return getPerspectiveArticles(record).flatMap(article =>
    Object.entries(article.translations || {})
      .filter(([, translation]) =>
        typeof translation?.title === 'string' && translation.title.trim()
      )
      .map(([locale, translation]) => ({
        ...translation,
        id: article.id,
        locale,
      }))
  );
}
