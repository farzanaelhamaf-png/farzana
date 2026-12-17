
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { getTranslations } from "@/lib/site-translations";
import { getAdminTranslations } from "@/lib/admin-translations";
import { adminPath, useAdminLocaleState } from "@/lib/admin-locale";
import { getLocale, localePath } from "@/lib/locales";
import MarkdownArticle from "@/components/markdown-article";
import { isHeicImage, prepareImageFile } from "@/lib/heic-upload";
import {
  getLocalizedContent,
  getPerspectiveArticles,
  saveLocalizedContent,
} from "@/lib/localized-content";

const sections = [
  {
    key: "publications",
    title: "publications",
    fields: [
      ["category", "category"],
      ["year", "year"],
      ["title", "title"],
      ["organization", "organization"],
      ["description", "description"],
      ["link", "link"],
    ],
  },
  {
    key: "experiences",
    title: "experiences",
    fields: [
      ["years", "years"],
      ["role", "role"],
      ["organization", "organization"],
      ["description", "description"],
    ],
  },
  {
    key: "engagements",
    title: "engagements",
    fields: [
      ["year", "year"],
      ["title", "title"],
      ["description", "description"],
      ["link", "link"],
    ],
  },
  {
    key: "media",
    title: "media",
    fields: [
      ["year", "year"],
      ["name", "name"],
      ["subject", "subject"],
      ["link", "link"],
    ],
  },
];

const inputClass =
  "mt-2 w-full rounded border border-stone-300 bg-white p-3 text-base";

export default function WorkAdmin() {
  const { locale, ready: localeReady } = useAdminLocaleState();
  const copy = getAdminTranslations(locale);
  const ui = copy.work;
  const defaults = getTranslations(locale).work;
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [rowExists, setRowExists] = useState(false);
  const [content, setContent] = useState(getTranslations("no").work);
  const [storedContent, setStoredContent] = useState({});
  const [loadedLocale, setLoadedLocale] = useState(null);
  const [articles, setArticles] = useState([]);
  const [previewArticleId, setPreviewArticleId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      if (!localeReady) return;
      setLoading(true);
      setSignedIn(false);
      setAllowed(false);
      setRowExists(false);
      setLoadedLocale(null);
      setStatus("");
      if (!supabase) {
        setLoading(false);
        setLoadedLocale(locale);
        return;
      }

      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();
        if (!active) return;
        if (authError) throw authError;

        const user = authData?.user;

        if (!user) {
          setLoading(false);
          return;
        }

        setSignedIn(true);

        const { data: role, error: roleError } = await supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (!active) return;
        if (roleError) throw roleError;

        if (!role) {
          setLoading(false);
          return;
        }

        setAllowed(true);

        const { data, error } = await supabase
          .from("site_content")
          .select("content")
          .eq("id", 3)
          .maybeSingle();
        if (!active) return;
        if (error) throw error;

        if (!data) {
          setStatus(copy.common.missingRow);
        } else {
          setRowExists(true);
          setStoredContent(data.content);
          const localized = getLocalizedContent(data.content, locale, defaults);
          setContent({
            ...localized,
            publications: Array.isArray(localized.publications)
              ? localized.publications
              : defaults.publications,
            experiences: Array.isArray(localized.experiences)
              ? localized.experiences
              : defaults.experiences,
            engagements: Array.isArray(localized.engagements)
              ? localized.engagements
              : defaults.engagements,
            media: Array.isArray(localized.media)
              ? localized.media
              : defaults.media,
          });
          setArticles(getPerspectiveArticles(data.content));
        }
      } catch (error) {
        if (!active) return;
        setStatus(`${copy.common.errorLoading}: ${error.message}`);
      } finally {
        if (active) {
          setLoadedLocale(locale);
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [copy.common.errorLoading, copy.common.missingRow, defaults, locale, localeReady]);

  function updateField(key, value) {
    setContent((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function updateItem(section, index, field, value) {
    setContent((previous) => ({
      ...previous,
      [section]: previous[section].map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function addItem(section, fields) {
    const item = Object.fromEntries(
      fields.map(([key]) => [key, ""])
    );

    setContent((previous) => ({
      ...previous,
      [section]: [...previous[section], item],
    }));
  }

  function removeItem(section, index) {
    if (!window.confirm(`${copy.common.remove}?`)) return;

    setContent((previous) => ({
      ...previous,
      [section]: previous[section].filter((_, i) => i !== index),
    }));
  }

  function moveItem(section, index, direction) {
    setContent((previous) => {
      const items = [...previous[section]];
      const target = index + direction;

      if (target < 0 || target >= items.length) return previous;

      [items[index], items[target]] = [items[target], items[index]];

      return { ...previous, [section]: items };
    });
  }

  function addArticle() {
    setArticles(previous => [
      ...previous,
      {
        id: crypto.randomUUID(),
        translations: {
          [locale]: { category: "", year: "", title: "", description: "", body: "", link: "", featured_image: "" },
        },
      },
    ]);
  }

  function addArticleTranslation(articleId) {
    setArticles(previous => previous.map(article => article.id === articleId
      ? {
        ...article,
        translations: {
          ...article.translations,
          [locale]: { category: "", year: "", title: "", description: "", body: "", link: "", featured_image: "" },
        },
      }
      : article));
  }

  function updateArticle(articleId, field, value) {
    setArticles(previous => previous.map(article => article.id === articleId
      ? {
        ...article,
        translations: {
          ...article.translations,
          [locale]: { ...article.translations[locale], [field]: value },
        },
      }

      async function uploadArticleImage(articleId, file) {
        if (!file || !supabase) return;
        if (!file.type.startsWith("image/") && !isHeicImage(file)) {
          setStatus(ui.uploadTypes || "Choose an image file.");
          return;
        }
        if (file.size > 8 * 1024 * 1024) {
          setStatus(ui.imageTooLarge || "Image must be smaller than 8 MB.");
          return;
        }

        setBusy(true);
        setStatus(ui.uploading || "Uploading image …");
        try {
          const prepared = await prepareImageFile(file);
          if (prepared.size > 8 * 1024 * 1024) throw new Error(ui.convertedTooLarge || "Converted image is too large.");
          const extension = prepared.type === "image/png"
            ? "png"
            : prepared.type === "image/webp"
              ? "webp"
              : "jpg";
          const path = `articles/${articleId}-${Date.now()}.${extension}`;
          const { error } = await supabase.storage
            .from("site-images")
            .upload(path, prepared, { upsert: false, contentType: prepared.type });
          if (error) throw error;
          const { data } = supabase.storage.from("site-images").getPublicUrl(path);
          if (data?.publicUrl) {
            updateArticle(articleId, "featured_image", data.publicUrl);
            setStatus(ui.imageUploaded || "Image uploaded.");
          }
        } catch (error) {
          setStatus(`${ui.uploadFailed || "Image upload failed"}: ${error.message}`);
        } finally {
          setBusy(false);
        }
      }
      : article));
  }

  function removeArticleTranslation(articleId) {
    if (!window.confirm(`${copy.common.remove}?`)) return;

    setArticles(previous => previous.flatMap(article => {
      if (article.id !== articleId) return [article];
      const translations = { ...article.translations };
      delete translations[locale];
      return Object.keys(translations).length ? [{ ...article, translations }] : [];
    }));
  }

  function moveArticle(index, direction) {
    setArticles(previous => {
      const target = index + direction;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function save() {
    if (!supabase || !allowed || !rowExists || loadedLocale !== locale) return;

    setBusy(true);
    setStatus(copy.common.saving);

    try {
      const updatedContent = {
        ...saveLocalizedContent(storedContent, locale, content),
        perspectiveArticles: articles,
      };
      const { data, error } = await supabase
        .from("site_content")
        .update({
          content: updatedContent,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 3)
        .select("id");

      if (error) {
        setStatus(`${copy.common.errorSaving}: ${error.message}`);
      } else if (!data?.length) {
        setStatus(copy.common.missingRow);
      } else {
        setStoredContent(updatedContent);
        setStatus(ui.saved);
      }
    } catch (error) {
      setStatus(`${copy.common.errorSaving}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  if (!supabase) {
    return (
      <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
        {copy.common.notConfigured}
      </main>
    );
  }

  if (loading || loadedLocale !== locale) {
    return (
      <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
        {copy.common.checking}
      </main>
    );
  }

  if (!signedIn) {
    return (
      <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
        {copy.common.loginRequired} <Link href={adminPath("/admin", locale)}>{copy.common.login}</Link>.
      </main>
    );
  }

  if (!allowed) {
    return (
      <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
        {copy.common.unauthorized}
      </main>
    );
  }

  return (
    <main
      className="min-h-screen bg-[#faf8f3] px-5 py-10 text-[#24352e]"
      lang={getLocale(locale)?.lang}
      dir={getLocale(locale)?.dir}
    >
      <div className="mx-auto max-w-4xl">
        <nav className="mb-8 flex flex-wrap gap-6 text-sm">
          <Link href={adminPath("/admin/dashboard", locale)} className="underline">
            ← {copy.common.dashboard}
          </Link>
          <Link href={localePath(locale, "work")} className="underline">
            {copy.common.view} {ui.previewLink}
          </Link>
        </nav>

        <p className="text-xs font-bold tracking-[3px] text-[#9b7b4b]">
          FARZANA.NO / {copy.common.admin}
        </p>

        <h1 className="mb-4 mt-3 font-serif text-4xl">
          {ui.title}
        </h1>

        <p className="mb-10 text-stone-600">
          {ui.description}
        </p>

        <section className="admin-card">
          <h2 className="mb-6 font-serif text-2xl">
            {ui.intro}
          </h2>

          {Object.entries(ui.introFields).map(([key, label]) => (
            <label key={key} className="mb-5 block text-sm font-medium">
              {label}
              <textarea
                dir="auto"
                className={inputClass}
                rows={key === "perspective" ? 5 : 2}
                value={content[key] ?? ""}
                onChange={(e) => updateField(key, e.target.value)}
              />
            </label>
          ))}
        </section>

        {sections.map((section) => (
          <section className="admin-card" key={section.key}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl">
                {ui.sections[section.title]}
              </h2>
              <span className="text-sm text-stone-500">
                {ui.entries.replace("{count}", String(content[section.key]?.length ?? 0))}
              </span>
            </div>

            {(content[section.key] || []).map((item, index) => (
              <div
                key={`${section.key}-${index}`}
                className="mb-6 rounded-lg border border-stone-200 bg-stone-50 p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <strong>{ui.entry.replace("{number}", String(index + 1))}</strong>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || index === 0}
                      onClick={() => moveItem(section.key, index, -1)}
                      aria-label={copy.common.moveUp}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={
                        busy ||
                        index === content[section.key].length - 1
                      }
                      onClick={() => moveItem(section.key, index, 1)}
                      aria-label={copy.common.moveDown}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="danger"
                      disabled={busy}
                      onClick={() => removeItem(section.key, index)}
                    >
                      {copy.common.remove}
                    </button>
                  </div>
                </div>

                {section.fields.map(([field, labelKey]) => (
                  <label
                    key={field}
                    className="mb-4 block text-sm font-medium"
                  >
                    {ui.fields[labelKey]}

                    {field === "description" ? (
                      <textarea
                        dir="auto"
                        className={inputClass}
                        rows={4}
                        value={item[field] ?? ""}
                        onChange={(e) =>
                          updateItem(
                            section.key,
                            index,
                            field,
                            e.target.value
                          )
                        }
                      />
                    ) : (
                      <input
                        dir={field === "link" ? "ltr" : "auto"}
                        className={inputClass}
                        type={field === "link" ? "url" : "text"}
                        value={item[field] ?? ""}
                        onChange={(e) =>
                          updateItem(
                            section.key,
                            index,
                            field,
                            e.target.value
                          )
                        }
                      />
                    )}
                  </label>
                ))}
              </div>
            ))}

            <button
              type="button"
              disabled={busy}
              onClick={() => addItem(section.key, section.fields)}
            >
              + {ui.addEntry}
            </button>
          </section>
        ))}

        <section className="admin-card">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl">{ui.articleTitle}</h2>
              <p className="mt-2 text-stone-600">{ui.articleDescription}</p>
            </div>
            <button type="button" disabled={busy} onClick={addArticle}>
              + {ui.addArticle.replace("{language}", getLocale(locale)?.label || locale)}
            </button>
          </div>
          {articles.map((article, index) => {
            const translation = article.translations?.[locale];
            const title = translation?.title
              || Object.values(article.translations || {}).find(item => item.title)?.title
              || ui.untitled;
            const availableLanguages = Object.keys(article.translations || {})
              .map(code => getLocale(code)?.label || code)
              .join(", ");

            return (
              <article key={article.id} className="mb-6 rounded-lg border border-stone-200 bg-stone-50 p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <strong>{ui.article} {index + 1}: {title}</strong>
                    <p className="mt-1 text-sm text-stone-600">
                      {ui.languages}: {availableLanguages || "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy || index === 0} onClick={() => moveArticle(index, -1)} aria-label={copy.common.moveUp}>↑</button>
                    <button type="button" disabled={busy || index === articles.length - 1} onClick={() => moveArticle(index, 1)} aria-label={copy.common.moveDown}>↓</button>
                    {translation && (
                      <button type="button" className="danger" disabled={busy} onClick={() => removeArticleTranslation(article.id)}>
                        {ui.removeLanguage}
                      </button>
                    )}
                  </div>
                </div>
                {!translation ? (
                  <div>
                    <p>{ui.noTranslation.replace("{language}", getLocale(locale)?.label || locale)}</p>
                    <button type="button" disabled={busy} onClick={() => addArticleTranslation(article.id)}>
                      + {ui.addTranslation.replace("{language}", getLocale(locale)?.label || locale)}
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="mb-4 text-sm text-stone-600">{ui.translationSaved}</p>
                    <div className="mb-6">
                      <label className="mb-2 block text-sm font-medium">
                        {ui.featuredImage || "Featured image"}
                      </label>
                      {translation.featured_image && (
                        <img
                          src={translation.featured_image}
                          alt=""
                          className="mb-3 max-h-64 w-full rounded object-cover"
                        />
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                        disabled={busy}
                        onChange={event => {
                          uploadArticleImage(article.id, event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </div>
                    {["category", "year", "title", "description", "body", "link"].map(field => {
                      const label = field === "description"
                        ? ui.shortDescription
                        : field === "body"
                          ? ui.markdownBody
                          : ui.fields[field];

                      if (field === "body") {
                        const bodyId = `article-${article.id}-body`;
                        return (
                          <div key={field} className="mb-4">
                            <label htmlFor={bodyId} className="block text-sm font-medium">
                              {label}
                            </label>
                            <textarea
                              id={bodyId}
                              dir="auto"
                              className={inputClass}
                              rows={18}
                              value={translation.body ?? ""}
                              onChange={event => updateArticle(article.id, field, event.target.value)}
                            />
                            <span className="mt-2 block text-xs text-stone-600">
                              {ui.markdownHelp}
                            </span>
                            <button
                              type="button"
                              className="mt-3"
                              disabled={busy}
                              aria-expanded={previewArticleId === article.id}
                              onClick={() => setPreviewArticleId(
                                previewArticleId === article.id ? null : article.id,
                              )}
                            >
                              {previewArticleId === article.id ? ui.hidePreview : ui.previewMarkdown}
                            </button>
                            {previewArticleId === article.id && (
                              <div className="mt-4 rounded-lg border border-stone-200 bg-white p-5">
                                <MarkdownArticle
                                  markdown={translation.body}
                                  lang={getLocale(locale)?.lang}
                                  dir={getLocale(locale)?.dir}
                                />
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <label key={field} className="mb-4 block text-sm font-medium">
                          {label}
                          {field === "description" ? (
                            <textarea dir="auto" className={inputClass} rows={4} value={translation[field] ?? ""} onChange={event => updateArticle(article.id, field, event.target.value)} />
                          ) : (
                            <input dir={field === "link" ? "ltr" : "auto"} className={inputClass} type={field === "link" ? "url" : "text"} value={translation[field] ?? ""} onChange={event => updateArticle(article.id, field, event.target.value)} />
                          )}
                        </label>
                      );
                    })}
                  </>
                )}
              </article>
            );
          })}
        </section>

        <div className="sticky bottom-4 z-10 rounded-lg border border-stone-200 bg-white/95 p-4 shadow-lg">
          <button
            type="button"
            disabled={busy || !rowExists}
            onClick={save}
            className="rounded bg-[#173a34] px-7 py-3 text-white disabled:opacity-50"
          >
            {busy ? copy.common.saving : copy.common.save}
          </button>

          {status && (
            <p role="status" className="mt-3 text-sm">
              {status}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
