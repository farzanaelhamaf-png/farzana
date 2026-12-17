"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getPublicLocale, localePath } from "@/lib/locales";
import {
  getPerspectiveArticles,
  loadPerspectiveArticles,
} from "@/lib/localized-content";
import { getTranslations } from "@/lib/site-translations";
import MarkdownArticle from "@/components/markdown-article";
import { getArticleSummary } from "@/lib/markdown";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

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

export default function PerspectiveArticlePage({ locale, articleId }) {
  const [article, setArticle] = useState(null);
  const [status, setStatus] = useState("loading");
  const localeInfo = getPublicLocale(locale);
  const work = getTranslations(locale).work;

  useEffect(() => {
    let active = true;

    async function loadArticle() {
      if (!supabase) {
        setStatus("error");
        return;
      }

      try {
        const { data, error } = await loadPerspectiveArticles(supabase);
        if (error) throw error;

        const storedArticle = getPerspectiveArticles(data).find(
          item => item.id === articleId,
        );
        const translation = storedArticle?.translations?.[locale];

        const fullArticleText = getLegacyFullArticleText(translation);
        if (!translation?.title || !fullArticleText) {
          setStatus("unavailable");
          return;
        }

        if (active) {
          setArticle({
            ...translation,
            body: fullArticleText,
            description: typeof translation.description === "string"
              && translation.description !== fullArticleText
              ? translation.description
              : getArticleSummary({ description: fullArticleText }, 220),
          });
          setStatus("ready");
        }
      } catch (error) {
        console.error(error);
        if (active) setStatus("error");
      }
    }

    loadArticle();
    return () => {
      active = false;
    };
  }, [articleId, locale]);

  const loadingMessage = work.articleLoading;
  const pageMessage = status === "loading"
    ? loadingMessage
    : status === "error"
      ? work.articleError
      : work.articleUnavailable;

  return (
    <main className="opinion-article-page" lang={localeInfo?.lang} dir={localeInfo?.dir}>
      <SiteHeader locale={locale} currentPage="work" />
      {status === "ready" ? (
        <article className="opinion-article">
          <header className="opinion-article-header">
            <p className="work-eyebrow">{article.category || work.sections.perspectivesEyebrow}</p>
            <h1>{article.title}</h1>
            {article.description && <p className="opinion-article-summary">{article.description}</p>}
            <div className="work-meta">
              <span>{localeInfo?.label}</span>
              {article.year && <span>{article.year}</span>}
            </div>
          </header>
          {article.featured_image && (
            <figure className="opinion-article-feature">
              <img src={article.featured_image} alt="" />
            </figure>
          )}
          <MarkdownArticle
            markdown={article.body}
            lang={localeInfo?.lang}
            dir={localeInfo?.dir}
          />
          {article.link && (
            <a className="work-text-link opinion-article-source" href={article.link} target="_blank" rel="noopener noreferrer">
              {work.links.evidence}
            </a>
          )}
          <Link className="work-text-link opinion-article-back" href={localePath(locale, "work")}>
            {work.backToWork}
          </Link>
        </article>
      ) : (
        <section className="opinion-article-status" role={status === "loading" ? "status" : "alert"}>
          <p>{pageMessage}</p>
          <Link className="work-text-link" href={localePath(locale, "work")}>
            {work.backToWork}
          </Link>
        </section>
      )}
      <SiteFooter locale={locale} currentPage="work" />
    </main>
  );
}
