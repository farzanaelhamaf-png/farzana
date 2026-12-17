'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { withCurrentAboutDefaults } from '@/lib/about-content';
import { getTranslations, withCurrentEnglishAboutDefaults } from '@/lib/site-translations';
import { isHeicImage, prepareImageFile } from '@/lib/heic-upload';
import { getAdminTranslations } from '@/lib/admin-translations';
import { adminPath, useAdminLocaleState } from '@/lib/admin-locale';
import { getLocalizedContent, saveLocalizedContent } from '@/lib/localized-content';
import { getLocale, localePath } from '@/lib/locales';

export default function AboutAdmin() {
  const { locale, ready: localeReady } = useAdminLocaleState();
  const copy = getAdminTranslations(locale);
  const ui = copy.about;
  const defaults = getTranslations(locale).about;
  const englishAboutDefaults = getTranslations('en').about;
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [content, setContent] = useState(getTranslations('no').about);
  const [storedContent, setStoredContent] = useState({});
  const [loadedLocale, setLoadedLocale] = useState(null);
  const [rowExists, setRowExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!localeReady) return;
      setLoading(true);
      setAllowed(false);
      setRowExists(false);
      setStatus('');
      if (!supabase) {
        setLoading(false);
        setLoadedLocale(locale);
        return;
      }
      try {
        const { data: { session: current }, error: sessionError } =
          await supabase.auth.getSession();
        if (!active) return;
        if (sessionError) throw sessionError;
        setSession(current);
        if (!current) {
          setLoading(false);
          setLoadedLocale(locale);
          return;
        }
        const { data: role, error: roleError } = await supabase.from('admin_users').select('user_id').eq('user_id', current.user.id).maybeSingle();
        if (!active) return;
        if (roleError) {
          setStatus(`${copy.common.errorLoading}: ${roleError.message}`);
          setLoading(false);
          setLoadedLocale(locale);
          return;
        }
        if (!role) {
          setLoading(false);
          setLoadedLocale(locale);
          return;
        }
        setAllowed(true);
        const { data, error } = await supabase.from('site_content').select('content').eq('id', 2).maybeSingle();
        if (!active) return;
        if (error) setStatus(`${copy.common.errorLoading}: ${error.message}`);
        else if (!data) setStatus(copy.common.missingRow);
        else {
          setRowExists(true);
          setStoredContent(data.content);
          const localized = getLocalizedContent(
            data.content,
            locale,
            defaults,
            ['hero_image', 'story_image', 'nature_image'],
          );
          if (locale === 'no') {
            setContent(withCurrentAboutDefaults(localized));
          } else if (locale === 'en' && !Object.keys(data.content.translations?.en || {}).length) {
            const legacyEnglish = withCurrentEnglishAboutDefaults(data.content);
            setContent({
              ...localized,
              closing_title: data.content.en_closing_title ?? englishAboutDefaults.closing_title,
              closing_paragraphs: [
                data.content.en_closing_paragraph_1 ?? englishAboutDefaults.closing_paragraphs[0],
                legacyEnglish.en_closing_paragraph_2 ?? englishAboutDefaults.closing_paragraphs[1],
              ],
            });
          } else {
            setContent(localized);
          }
        }
        setLoadedLocale(locale);
      } catch (error) {
        if (!active) return;
        setStatus(`${copy.common.errorLoading}: ${error.message}`);
        setLoadedLocale(locale);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [copy.common.errorLoading, copy.common.missingRow, defaults, englishAboutDefaults, locale, localeReady]);

  const update = (key, value) => setContent(prev => ({ ...prev, [key]: value }));
  const updateArea = (index, key, value) => setContent(prev => ({ ...prev, areas: prev.areas.map((area, i) => i === index ? { ...area, [key]: value } : area) }));
  const updateStory = value => update('story', value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean));
  const updateClosingText = value => setContent(prev => ({
    ...prev,
    closing_text: value,
    closing_paragraphs: value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean),
  }));

  async function upload(file, key) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && !isHeicImage(file)) { setStatus(ui.uploadTypes); return; }
    if (file.size > 8 * 1024 * 1024) { setStatus(ui.imageTooLarge); return; }
    setBusy(true); setStatus(copy.common.working);
    try {
      const uploadFile = await prepareImageFile(file);
      if (uploadFile.size > 8 * 1024 * 1024) throw new Error(ui.convertedTooLarge);
      const extension = uploadFile.type === 'image/png' ? 'png' : uploadFile.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from('site-images').upload(path, uploadFile, { contentType: uploadFile.type, upsert: false });
      if (error) setStatus(`${ui.uploadFailed}: ${error.message}`);
      else {
        const { data } = supabase.storage.from('site-images').getPublicUrl(path);
        update(key, data.publicUrl);
        setStatus(ui.imageUploaded);
      }
    } catch (error) {
      setStatus(`${ui.imageProcessFailed}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!supabase || !allowed || !rowExists || loadedLocale !== locale) return;
    setBusy(true); setStatus(copy.common.saving);
    try {
      const updatedContent = saveLocalizedContent(storedContent, locale, content);
      const { data, error } = await supabase.from('site_content').update({ content: updatedContent, updated_at: new Date().toISOString() }).eq('id', 2).select('id');
      setStatus(error ? `${copy.common.errorSaving}: ${error.message}` : !data?.length ? copy.common.missingRow : ui.saveSuccess);
      if (!error && data?.length) setStoredContent(updatedContent);
    } catch (error) {
      setStatus(`${copy.common.errorSaving}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  function field(label, key, multiline = false) {
    return <label className="block mb-5 text-sm font-medium">{label}{multiline ? <textarea dir="auto" className="mt-2 w-full rounded border border-stone-300 p-3 text-base min-h-28" value={content[key] ?? ''} onChange={e => update(key, e.target.value)} /> : <input dir="auto" className="mt-2 w-full rounded border border-stone-300 p-3 text-base" value={content[key] ?? ''} onChange={e => update(key, e.target.value)} />}</label>;
  }
  function imageField(label, key) {
    return <div className="mb-6"><label className="block text-sm font-medium mb-2" htmlFor={`upload-${key}`}>{label}</label>{content[key] && <img src={content[key]} alt={label} className="mb-3 max-h-52 rounded object-cover" />}<input id={`upload-${key}`} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" disabled={busy} onChange={e => { upload(e.target.files?.[0], key); e.target.value = ''; }} /></div>;
  }
  const panel = 'bg-white border border-stone-200 rounded-lg p-6 mb-6 shadow-sm';
  return (
    <main className="min-h-screen bg-[#faf8f3] px-5 py-10 text-[#24352e]" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
      <div className="mx-auto max-w-3xl">
        <nav className="mb-8 flex flex-wrap gap-5 text-sm">
          <Link href={adminPath('/admin/dashboard', locale)} className="underline">← {copy.common.dashboard}</Link>
          <Link href={localePath(locale, 'about')} className="underline">{copy.common.view} {ui.previewLink}</Link>
        </nav>
        <h1 className="mb-8 font-serif text-4xl">{ui.title}</h1>
        {!supabase ? <p>{copy.common.notConfigured}</p> : !localeReady || loading || loadedLocale !== locale ? <p>{copy.common.checking}</p> : !session
          ? <p>{copy.common.loginRequired} <Link href={adminPath('/admin', locale)} className="underline">{copy.common.login}</Link></p>
          : !allowed ? <p>{copy.common.unauthorized}</p> : <>
            <section className={panel}>
              <h2 className="mb-5 font-serif text-2xl">{ui.opening}</h2>
              {field(ui.fields.eyebrow, 'eyebrow')}
              {field(ui.fields.title, 'title', true)}
              {field(ui.fields.lead, 'lead', true)}
              {imageField(ui.fields.heroImage, 'hero_image')}
            </section>
            <section className={panel}>
              <h2 className="mb-5 font-serif text-2xl">{ui.story}</h2>
              {field(ui.fields.storyTitle, 'story_title')}
              <label className="mb-5 block text-sm font-medium">
                {ui.storyHint}
                <textarea dir="auto" className="mt-2 min-h-72 w-full rounded border border-stone-300 p-3 text-base" value={Array.isArray(content.story) ? content.story.join('\n\n') : ''} onChange={e => updateStory(e.target.value)} />
              </label>
              {imageField(ui.fields.storyImage, 'story_image')}
            </section>
            <section className={panel}>
              <h2 className="mb-5 font-serif text-2xl">{ui.areas}</h2>
              {(content.areas || []).map((area, index) => (
                <div key={index} className="mt-5 border-t border-stone-200 pt-5">
                  <label className="mb-4 block text-sm font-medium">
                    {ui.fields.areaTitle.replace('{number}', String(index + 1))}
                    <input dir="auto" className="mt-2 w-full rounded border border-stone-300 p-3 text-base" value={area.title} onChange={e => updateArea(index, 'title', e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium">
                    {ui.fields.areaDescription}
                    <textarea dir="auto" className="mt-2 min-h-24 w-full rounded border border-stone-300 p-3 text-base" value={area.description} onChange={e => updateArea(index, 'description', e.target.value)} />
                  </label>
                </div>
              ))}
            </section>
            <section className={panel}>
              <h2 className="mb-5 font-serif text-2xl">{ui.nature}</h2>
              {field(ui.fields.natureTitle, 'nature_title')}
              {field(ui.fields.natureText, 'nature_text', true)}
              {imageField(ui.fields.natureImage, 'nature_image')}
            </section>
            <section className={panel}>
              <h2 className="mb-5 font-serif text-2xl">{ui.closing}</h2>
              {field(ui.fields.closingTitle, 'closing_title')}
              <label className="mb-5 block text-sm font-medium">
                {ui.fields.closingText}
                <textarea dir="auto" className="mt-2 min-h-28 w-full rounded border border-stone-300 p-3 text-base" value={(content.closing_paragraphs || [content.closing_text]).join('\n\n')} onChange={e => updateClosingText(e.target.value)} />
              </label>
            </section>
            <button type="button" disabled={busy || !rowExists || loadedLocale !== locale} onClick={save} className="rounded bg-[#173a34] px-7 py-4 text-white disabled:opacity-50">
              {busy ? copy.common.saving : copy.common.save}
            </button>
          </>}
        {status && <p role="status" className="mt-5 rounded bg-[#eaece4] p-4">{status}</p>}
      </div>
    </main>
  );
}
