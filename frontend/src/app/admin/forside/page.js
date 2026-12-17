'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { getTranslations } from '@/lib/site-translations';
import { getAdminTranslations } from '@/lib/admin-translations';
import { adminPath, useAdminLocaleState } from '@/lib/admin-locale';
import { getLocalizedContent, saveLocalizedContent } from '@/lib/localized-content';
import { getLocale, localePath } from '@/lib/locales';
import { isHeicImage, prepareImageFile } from '@/lib/heic-upload';

async function createThumbnail(file, errorMessage) {
  const image = new window.Image();
  const objectUrl = URL.createObjectURL(file);

  try {
    image.src = objectUrl;
    await image.decode();

    const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);

    const context = canvas.getContext('2d');
    if (!context) throw new Error(errorMessage);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!blob) throw new Error(errorMessage);

    const name = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${name}-thumbnail.webp`, { type: 'image/webp' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function Admin() {
  const { locale, ready: localeReady } = useAdminLocaleState();
  const copy = getAdminTranslations(locale);
  const ui = copy.home;
  const defaults = getTranslations(locale).home;
  const [session, setSession] = useState(null);
  const [allowed, setAllowed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [content, setContent] = useState(getTranslations('no').home);
  const [storedContent, setStoredContent] = useState({});
  const [loadedLocale, setLoadedLocale] = useState(null);
  const [rowExists, setRowExists] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!localeReady) return;
    if (!supabase) return;
    let mounted = true;
    async function sync(nextSession) {
      if (!mounted) return;
      setSession(nextSession);
      setAllowed(false);
      setRowExists(false);
      setStatus('');
      if (!nextSession) {
        setLoadedLocale(locale);
        return;
      }
      try {
        const { data: role, error: roleError } = await supabase.from('admin_users').select('user_id').eq('user_id', nextSession.user.id).maybeSingle();
        if (!mounted) return;
        if (roleError) {
          setStatus(`${copy.common.errorLoading}: ${roleError.message}`);
          setLoadedLocale(locale);
          return;
        }
        if (!role) {
          setStatus(copy.common.unauthorized);
          setLoadedLocale(locale);
          return;
        }
        setAllowed(true);
        const { data, error: contentError } = await supabase.from('site_content').select('content').eq('id', 1).single();
        if (!mounted) return;
        if (contentError) {
          setStatus(`${copy.common.errorLoading}: ${contentError.message}`);
        } else if (data?.content) {
          setRowExists(true);
          setStoredContent(data.content);
          setContent(getLocalizedContent(data.content, locale, defaults, ['hero_image', 'quote_image', 'contact_email']));
        } else {
          setStatus(copy.common.missingRow);
        }
        setLoadedLocale(locale);
      } catch (error) {
        if (!mounted) return;
        setStatus(`${copy.common.errorLoading}: ${error.message}`);
        setLoadedLocale(locale);
      }
    }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        if (mounted) {
          setStatus(`${copy.common.errorLoading}: ${error.message}`);
          setLoadedLocale(locale);
        }
        return;
      }
      return sync(data.session);
    }).catch(error => {
      if (mounted) {
        setStatus(`${copy.common.errorLoading}: ${error.message}`);
        setLoadedLocale(locale);
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => { setTimeout(() => sync(next), 0); });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, [copy.common.errorLoading, copy.common.missingRow, copy.common.unauthorized, defaults, locale, localeReady]);

  async function signIn(e) {
    e.preventDefault(); setStatus(copy.login.checking);
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setStatus(error.message);
    } catch (error) {
      setStatus(`${copy.common.errorLoading}: ${error.message}`);
    }
  }
  async function save() {
    if (!supabase || !allowed || !rowExists || loadedLocale !== locale) return;
    setBusy(true); setStatus(copy.common.saving);
    try {
      const updatedContent = saveLocalizedContent(storedContent, locale, content);
      const { data, error } = await supabase.from('site_content').update({ content: updatedContent, updated_at: new Date().toISOString() }).eq('id', 1).select('id');
      setStatus(error ? `${copy.common.errorSaving}: ${error.message}` : !data?.length ? copy.common.missingRow : ui.saveSuccess);
      if (!error && data?.length) setStoredContent(updatedContent);
    } catch (error) {
      setStatus(`${copy.common.errorSaving}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }
  async function upload(file, callback, makeThumbnail = false) {
    if (!file) return;
    if (!file.type.startsWith('image/') && !isHeicImage(file)) { setStatus(ui.uploadImage); return; }
    if (file.size > 8 * 1024 * 1024) { setStatus(ui.imageTooLarge); return; }
    setBusy(true); setStatus(copy.common.working);
    try {
      const preparedFile = await prepareImageFile(file);
      if (preparedFile.size > 8 * 1024 * 1024) throw new Error(ui.convertedTooLarge);
      const uploadFile = makeThumbnail ? await createThumbnail(preparedFile, ui.imageProcessFailed) : preparedFile;
      const extension = uploadFile.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from('site-images').upload(path, uploadFile, { upsert: false, contentType: uploadFile.type });
      if (error) setStatus(`${ui.uploadFailed}: ${error.message}`);
      else {
        const { data } = supabase.storage.from('site-images').getPublicUrl(path);
        callback(data.publicUrl);
        setStatus(makeThumbnail
          ? ui.thumbnailUploaded
          : ui.imageUploaded);
      }
    } catch (error) {
      setStatus(`${ui.imageProcessFailed}: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }
  function update(key, value) { setContent(prev => ({ ...prev, [key]: value })); }
  function updateSection(index, key, value) {
    setContent(prev => ({ ...prev, sections: prev.sections.map((s, i) => i === index ? { ...s, [key]: value } : s) }));
  }
  function field(label, key, multiline = false) {
    return <div><label htmlFor={key}>{label}</label>{multiline ? <textarea dir="auto" id={key} value={content[key] || ''} onChange={e => update(key, e.target.value)} /> : <input dir={key === 'contact_email' ? 'ltr' : 'auto'} id={key} value={content[key] || ''} onChange={e => update(key, e.target.value)} />}</div>;
  }
  function imageField(label, src, onUpload, makeThumbnail = false) {
    return <div><label>{label}</label>{src && <div className="preview"><Image src={src} fill sizes="220px" unoptimized alt={ui.fields.image} /></div>}<input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/heic,image/heif,.heic,.heif" disabled={busy} onChange={e => { upload(e.target.files?.[0], onUpload, makeThumbnail); e.target.value = ''; }} /></div>;
  }
  return <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
    <Link href={localePath(locale, 'home')}>← {copy.common.website}</Link><h1>{ui.title}</h1>
    {!supabase ? <p className="status">{copy.common.notConfigured}</p> : !localeReady ? <p>{copy.common.checking}</p> : !session ?
      <form className="admin-card" onSubmit={signIn}><h2>{copy.login.submit}</h2><label htmlFor="email">{copy.login.email}</label><input dir="ltr" id="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /><label htmlFor="password">{copy.login.password}</label><input dir="ltr" id="password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><button type="submit">{copy.login.submit}</button></form>
    : loadedLocale !== locale ? <p>{copy.common.checking}</p>
    : !allowed ? <div className="admin-card"><p>{status || copy.common.unauthorized}</p><button onClick={() => supabase.auth.signOut()}>{copy.common.logout}</button></div>
    : <>
      <nav className="mb-6 flex flex-wrap gap-5"><Link href={adminPath('/admin/dashboard', locale)}>{copy.common.dashboard}</Link></nav>
      <div className="admin-card"><h2>{ui.home}</h2>{field(ui.fields.siteName, 'site_name')}{field(ui.fields.eyebrow, 'eyebrow')}{field(ui.fields.headline, 'headline', true)}{field(ui.fields.introduction, 'introduction', true)}{imageField(ui.fields.heroImage, content.hero_image, url => update('hero_image', url))}</div>
      <h2>{ui.areas}</h2><div className="admin-grid">{content.sections.map((item, i) => <div className="admin-card" key={i}><h3>{ui.area} {i + 1}</h3><label htmlFor={`title-${i}`}>{ui.fields.title}</label><input dir="auto" id={`title-${i}`} value={item.title} onChange={e => updateSection(i, 'title', e.target.value)} /><label htmlFor={`desc-${i}`}>{ui.fields.description}</label><textarea dir="auto" id={`desc-${i}`} value={item.description} onChange={e => updateSection(i, 'description', e.target.value)} /><label htmlFor={`href-${i}`}>{ui.fields.link}</label><input dir="auto" id={`href-${i}`} value={item.href || ''} onChange={e => updateSection(i, 'href', e.target.value)} />{imageField(ui.fields.image, item.image, url => updateSection(i, 'image', url), true)}</div>)}</div>
      <div className="admin-card"><h2>{ui.quote}</h2>{field(ui.fields.quote, 'quote', true)}{imageField(ui.fields.quoteImage, content.quote_image, url => update('quote_image', url))}{field(ui.fields.email, 'contact_email')}</div>
      <button disabled={busy || !rowExists || loadedLocale !== locale} onClick={save}>{busy ? copy.common.saving : copy.common.save}</button><button className="danger" onClick={() => supabase.auth.signOut()}>{copy.common.logout}</button>
    </>}
    {status && <p className="status" role="status">{status}</p>}
  </main>;
}
