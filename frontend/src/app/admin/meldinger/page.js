"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { adminPath, useAdminLocaleState } from "@/lib/admin-locale";
import { getAdminTranslations } from "@/lib/admin-translations";
import { getLocale } from "@/lib/locales";

export default function MeldingerAdmin() {
  const { locale, ready: localeReady } = useAdminLocaleState();
  const copy = getAdminTranslations(locale);
  const ui = copy.messages;
  const errorLoading = copy.common.errorLoading;
  const errorSaving = copy.common.errorSaving;
  const notConfigured = copy.common.notConfigured;
  const localeInfo = getLocale(locale);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!localeReady) return undefined;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");

      if (!supabase) {
        setError(notConfigured);
        setLoading(false);
        return;
      }

      try {
        const { data: sessionData, error: sessionError } =
          await supabase.auth.getSession();
        if (!active) return;
        if (sessionError) throw sessionError;

        const user = sessionData.session?.user;
        if (!user) {
          setAuthorized(false);
          return;
        }

        const { data: admin, error: adminError } = await supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (!active) return;
        if (adminError) throw adminError;

        if (!admin) {
          setAuthorized(false);
          return;
        }

        setAuthorized(true);
        const { data, error: readError } = await supabase
          .from("contact_messages")
          .select("id,created_at,name,email,topic,message,status")
          .order("created_at", { ascending: false })
          .limit(100);
        if (!active) return;
        if (readError) throw readError;

        setItems(data || []);
      } catch (loadError) {
        if (active) setError(`${errorLoading}: ${loadError.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [errorLoading, locale, localeReady, notConfigured, refreshKey]);

  async function updateStatus(id, status) {
    if (!supabase) {
      setError(notConfigured);
      return;
    }

    const { error: updateError } = await supabase
      .from("contact_messages")
      .update({ status })
      .eq("id", id);

    if (updateError) {
      setError(`${errorSaving}: ${updateError.message}`);
    } else {
      setItems(previous =>
        previous.map(item => item.id === id ? { ...item, status } : item)
      );
    }
  }

  return (
    <main
      className="min-h-screen bg-stone-50 px-5 py-10 text-stone-900"
      lang={localeInfo?.lang}
      dir={localeInfo?.dir}
    >
      <div className="mx-auto max-w-5xl">
        <Link href={adminPath("/admin/dashboard", locale)} className="text-sm text-stone-600">
          ← {copy.common.dashboard}
        </Link>
        <h1 className="mb-3 mt-8 text-4xl font-semibold">{ui.title}</h1>
        <p className="mb-8 text-stone-600">{ui.description}</p>
        {error && <p role="alert" className="mb-5 text-red-700">{error}</p>}

        {loading ? (
          <p>{ui.loading}</p>
        ) : !authorized ? (
          <p>
            {ui.loginRequired}{" "}
            <Link href={adminPath("/admin", locale)} className="underline">{ui.login}</Link>
          </p>
        ) : (
          <>
            <div className="mb-5 flex items-center justify-between gap-4">
              <p>{ui.count.replace("{count}", String(items.length))}</p>
              <button onClick={() => setRefreshKey(value => value + 1)} className="rounded-lg border px-4 py-2">
                {ui.refresh}
              </button>
            </div>
            {items.length === 0 && <p>{ui.empty}</p>}
            <div className="space-y-5">
              {items.map(item => (
                <article key={item.id} className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-semibold" dir="auto">{item.name}</h2>
                      <p className="text-sm text-stone-500">
                        {new Date(item.created_at).toLocaleString(localeInfo?.lang || "en")} · {item.topic}
                      </p>
                    </div>
                    <select
                      aria-label={ui.statusFor.replace("{name}", item.name)}
                      className="rounded-lg border px-3 py-2"
                      value={item.status}
                      onChange={event => updateStatus(item.id, event.target.value)}
                    >
                      <option value="new">{ui.new}</option>
                      <option value="read">{ui.read}</option>
                      <option value="replied">{ui.replied}</option>
                    </select>
                  </div>
                  <a className="mt-3 inline-block text-sm underline" dir="ltr" href={`mailto:${item.email}`}>
                    {item.email}
                  </a>
                  <p className="mt-5 whitespace-pre-wrap break-words leading-7" dir="auto">
                    {item.message}
                  </p>
                  <a
                    className="mt-5 inline-block rounded-lg bg-stone-900 px-4 py-2 text-sm text-white"
                    dir="ltr"
                    href={`mailto:${item.email}?subject=${encodeURIComponent(ui.replySubject.replace("{topic}", item.topic))}`}
                  >
                    {ui.reply}
                  </a>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
