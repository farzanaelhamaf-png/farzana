"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { workDefaults } from "@/lib/work-content";
import { getTranslations } from "@/lib/site-translations";
import {
  getPublicLocale,
  localePath,
  perspectiveArticlePath,
  publicLocales,
} from "@/lib/locales";
import {
  getLocalizedContent,
  getPerspectiveVariants,
  loadLocalizedRecord,
} from "@/lib/localized-content";
import { getArticleSummary } from "@/lib/markdown";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

function mergeMedia(defaultMedia, savedMedia) {
  const combined = [
    ...(Array.isArray(defaultMedia) ? defaultMedia : []),
    ...(Array.isArray(savedMedia) ? savedMedia : []),
  ];

  return combined.filter((item, index) => {
    const key = item?.link || item?.name;
    if (!key) return true;
    return combined.findIndex(candidate =>
      (candidate?.link || candidate?.name) === key
    ) === index;
  });
}

function getLegacyFullArticleText(article) {
  if (typeof article?.body === "string" && article.body.trim()) {
    return article.body.trim();
  }

  const description = typeof article?.description === "string"
    ? article.description.trim()
    : "";
  if (description.length >= 500 && description.includes("\n")) {
    return description;
  }

  return "";
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="work-section-heading">
      <span className="work-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

export default function ArbeidPage({ locale = "no" }) {
  const translated = getTranslations(locale);
  const [content, setContent] = useState(locale === "no" ? workDefaults : translated.work);
  const [articleFilter, setArticleFilter] = useState("all");
  const [articleVariants, setArticleVariants] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadContent() {
      if (!supabase) {
        return;
      }

      const { data, error: fetchError } = await loadLocalizedRecord(
        supabase,
        3,
        locale,
        {
          legacyFields: [
            "eyebrow", "headline", "introduction", "perspective",
            "publications", "engagements", "media", "perspectives",
          ],
          articleFields: ["perspectiveArticles"],
        },
      );

      if (!active) return;

      if (fetchError) {
        console.error(fetchError);
      } else if (data?.content) {
        const defaults = locale === "no" ? workDefaults : translated.work;
        const localizedContent = getLocalizedContent(data.content, locale, defaults);
        setContent({
          ...localizedContent,
          media: mergeMedia(defaults.media, localizedContent.media),
        });
        setArticleVariants(
          getPerspectiveVariants(data.content).filter(article => getPublicLocale(article.locale))
        );
      }

    }

    loadContent();

    return () => {
      active = false;
    };
  }, [locale, translated.work]);

  const ui = translated.work;
  const articleFilterLabel = ui.articleFilterLabel || getTranslations("en").work.articleFilterLabel;
  const allArticleLanguages = ui.allArticleLanguages || getTranslations("en").work.allArticleLanguages;
  const path = page => localePath(locale, page);

  const publications = Array.isArray(content.publications)
    ? content.publications
    : [];

  const engagements = Array.isArray(content.engagements)
    ? content.engagements
    : [];

  const media = Array.isArray(content.media)
    ? content.media
    : [];

  const perspectiveFallback = media.map((item, index) => ({
    id: `media-${index}`,
    locale,
    title: item.subject || item.name,
    description: item.name,
    year: item.year,
    link: item.link,
  }));

  const sourcePerspectives = articleVariants.length
    ? articleVariants
    : perspectiveFallback;
  const perspectives = articleFilter === "all"
    ? sourcePerspectives
    : sourcePerspectives.filter(article => article.locale === articleFilter);
  const articleLanguages = publicLocales.filter(({ code }) =>
    articleVariants.some(article => article.locale === code)
  );

  return (
    <main className="work-page">
      <SiteHeader locale={locale} currentPage="work" />

      <section className="work-hero">
        <div className="work-hero-content">
          <span className="work-eyebrow">
            {content.eyebrow}
          </span>

          <h1>{content.headline}</h1>

          <p>{content.introduction}</p>
          <nav className="work-hero-links" aria-label={ui.nav.work}>
            <a href="#publikasjoner">{ui.sections.publications}</a>
            <a href="#erfaring">{ui.sections.experience}</a>
            <a href="#engagement">{ui.sections.engagementTitle}</a>
            <a href="#media">{ui.sections.media}</a>
            <a href="#perspectives">{ui.sections.perspectives}</a>
          </nav>
        </div>
        <div className="work-hero-decoration" aria-hidden="true">
          <span>01 / 05</span>
          <div />
          <span>{ui.sections.decoration}</span>
        </div>
      </section>

      <section className="work-intro">
        <span className="work-eyebrow">{ui.sections.perspective}</span>
        <p>{content.perspective}</p>
      </section>

      <section className="work-section" id="publikasjoner">
        <SectionHeading
          eyebrow={ui.sections.knowledge}
          title={ui.sections.publications}
          description={ui.sections.publicationsDescription}
        />
        <div className="work-publication-list">
          {publications.map((item, index) => (
            <article className="work-publication" key={item.title}>
              <div className="work-publication-number">
                {String(index + 1).padStart(2, "0")}
              </div>
              <div className="work-publication-content">
                <div className="work-meta">
                  <span>{item.category}</span>
                  <span>{item.year}</span>
                </div>
                <h3>{item.title}</h3>
                <p className="work-organization">{item.organization}</p>
                <p>{item.description}</p>
                {item.link && (
                  <a
                    className="work-text-link"
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {item.linkText || ui.links.read} ↗
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="work-quote">
        <span className="work-eyebrow">{ui.sections.motivation}</span>
        <blockquote>
          «{ui.sections.quote}»
        </blockquote>
        <span className="work-quote-signature">
          FARZANA ELHAM KOCHAI
        </span>
      </section>

      <section className="work-section" id="erfaring">
        <SectionHeading
          eyebrow={ui.sections.practice}
          title={ui.sections.experience}
        />
        <div className="work-experience-story">
          <h3>{ui.sections.experienceStoryTitle}</h3>
          {ui.experienceStory.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </div>
      </section>

      <section className="work-section work-engagement-section" id="engagement">
        <SectionHeading
          eyebrow={ui.sections.engagement}
          title={ui.sections.engagementTitle}
          description={ui.sections.engagementDescription}
        />
        <div className="work-engagement-grid">
          {engagements.map((item) => (
            <article className="work-engagement-card" key={item.title}>
              <span className="work-eyebrow">{item.year}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              {item.link && (
                <a
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="work-text-link"
                >
                  {ui.links.evidence}
                </a>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="work-section" id="media">
        <SectionHeading
          eyebrow={ui.sections.public}
          title={ui.sections.media}
          description={ui.sections.mediaDescription}
        />
        <div className="work-media-list">
          {media.map((item) => (
            <a
              className="work-media-item"
              key={item.name + item.subject}
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="work-media-year">{item.year}</span>
              <div>
                <h3>{item.name}</h3>
                <p>{item.subject}</p>
              </div>
              <span className="work-media-arrow">↗</span>
            </a>
          ))}
        </div>
      </section>

      <section className="work-section" id="perspectives">
        <SectionHeading
          eyebrow={ui.sections.perspectivesEyebrow}
          title={ui.sections.perspectives}
          description={ui.sections.perspectivesDescription}
        />
        {articleLanguages.length > 1 && (
          <div className="mb-6 flex flex-wrap items-center gap-3">
            <label htmlFor="perspective-language-filter" className="text-sm font-medium">
              {articleFilterLabel}
            </label>
            <select
              id="perspective-language-filter"
              className="rounded border border-stone-300 bg-white px-3 py-2 text-sm"
              value={articleFilter}
              onChange={event => setArticleFilter(event.target.value)}
            >
              <option value="all">{allArticleLanguages}</option>
              {articleLanguages.map(language => (
                <option key={language.code} value={language.code}>{language.label}</option>
              ))}
            </select>
          </div>
        )}
        {perspectives.length ? (
          <div className="work-perspectives-grid">
            {perspectives.map(item => {
              const articlePath = perspectiveArticlePath(item.locale, item.id);
              const hasFullArticle = Boolean(getLegacyFullArticleText(item));
              const summary = getArticleSummary(item);

              return (
                <article
                  className="work-perspectives-card"
                  key={`${item.id}-${item.locale}`}
                  lang={getPublicLocale(item.locale)?.lang}
                  dir={getPublicLocale(item.locale)?.dir}
                >
                  <div className="work-meta">
                    <span>{getPublicLocale(item.locale)?.label}</span>
                  </div>
                  <h3>
                    {hasFullArticle
                      ? <Link href={articlePath}>{item.title}</Link>
                      : item.link
                        ? (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {item.title}
                          </a>
                        )
                      : item.title}
                  </h3>
                  {summary && <p>{summary}</p>}
                  {!hasFullArticle && item.link && (
                    <a
                      className="work-text-link"
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {ui.links.readPerspective} ↗
                    </a>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="work-perspectives-empty">{ui.sections.perspectivesEmpty}</p>
        )}
      </section>

      <section className="work-contact">
        <span className="work-eyebrow">{ui.sections.collaboration}</span>
        <h2>{ui.sections.contactTitle}</h2>
        <p>
          {ui.sections.contactText}
        </p>
        <Link href={path("contact")} className="site-action-button work-contact-button">
          {ui.links.contact}
        </Link>
      </section>

      <SiteFooter locale={locale} currentPage="work" />
    </main>
  );
}
