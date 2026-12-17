
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { adminPath, useAdminLocaleState } from "@/lib/admin-locale";
import { getAdminTranslations } from "@/lib/admin-translations";
import { getLocale } from "@/lib/locales";

export default function AdminLogin() {
  const router = useRouter();
  const { locale, ready: localeReady } = useAdminLocaleState();
  const copy = getAdminTranslations(locale);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function checkSession() {
      if (!localeReady) return;
      setLoading(true);
      if (!supabase) {
        setMessage(copy.common.notConfigured);
        setLoading(false);
        return;
      }

      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;

        if (user) {
          const { data, error: roleError } = await supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();

          if (roleError) throw roleError;
          if (data) {
            const selectedLocale = getLocale(
              new URLSearchParams(window.location.search).get("locale")
            )?.code || locale;
            router.replace(adminPath("/admin/dashboard", selectedLocale));
            return;
          }
        }
      } catch (error) {
        if (active) setMessage(`${copy.common.errorLoading}: ${error.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }

    checkSession();
    return () => { active = false; };
  }, [copy.common.errorLoading, copy.common.notConfigured, locale, localeReady, router]);

  async function handleLogin(e) {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setMessage("");

    let data;
    let error;
    try {
      ({ data, error } = await supabase.auth.signInWithPassword({ email, password }));
    } catch (requestError) {
      setMessage(`${copy.common.errorLoading}: ${requestError.message}`);
      setLoading(false);
      return;
    }

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    const { data: admin, error: roleError } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (roleError) {
      setMessage(`${copy.common.errorLoading}: ${roleError.message}`);
      setLoading(false);
      return;
    }

    if (!admin) {
      await supabase.auth.signOut();
      setMessage(copy.login.noAccess);
      setLoading(false);
      return;
    }

    router.replace(adminPath("/admin/dashboard", locale));
  }

  if (loading) {
    return <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>{copy.login.checking}</main>;
  }

  return (
    <main className="admin-page" lang={getLocale(locale)?.lang} dir={getLocale(locale)?.dir}>
      <h1>{copy.login.title}</h1>
      <p>{copy.login.description}</p>

      <form className="admin-card" onSubmit={handleLogin}>
        <label htmlFor="email">{copy.login.email}</label>
        <input
          id="email"
          type="email"
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label htmlFor="password">{copy.login.password}</label>
        <input
          id="password"
          type="password"
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button type="submit" disabled={loading}>{copy.login.submit}</button>
        {message && <p role="alert">{message}</p>}
      </form>
    </main>
  );
}
