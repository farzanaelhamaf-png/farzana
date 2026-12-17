
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getAdminTranslations } from "@/lib/admin-translations";
import { adminPath, useAdminLocaleState } from "@/lib/admin-locale";
import { getLocale, localePath } from "@/lib/locales";

export default function AdminDashboard() {
  const { locale, ready: localeReady } = useAdminLocaleState();
  const copy = getAdminTranslations(locale);
  const localeInfo = getLocale(locale);
  const [status, setStatus] = useState(supabase ? "loading" : "error");
  const [errorMessage, setErrorMessage] = useState("");
  const pages = [
    { key: "home", icon: "⌂", href: "/admin/forside" },
    { key: "about", icon: "◉", href: "/admin/om-meg" },
    { key: "work", icon: "▤", href: "/admin/arbeid" },
    { key: "messages", icon: "✉", href: "/admin/meldinger" },
    { key: "projects", icon: "◇", href: null },
  ];

  useEffect(() => {
    if (!localeReady || !supabase) return;

    async function checkAccess() {
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (!user) {
          setStatus("unauthorized");
          return;
        }

        const { data, error: roleError } = await supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (roleError) throw roleError;
        setStatus(data ? "ready" : "unauthorized");
      } catch (error) {
        setErrorMessage(`${copy.common.errorLoading}: ${error.message}`);
        setStatus("error");
      }
    }

    checkAccess();
  }, [copy.common.errorLoading, localeReady]);

  if (status === "loading") {
    return <main className="dashboard-message" lang={localeInfo?.lang} dir={localeInfo?.dir}>{copy.common.checking}</main>;
  }

  if (status !== "ready") {
    return (
      <main className="dashboard-message" lang={localeInfo?.lang} dir={localeInfo?.dir}>
        <h1>{status === "error" ? (supabase ? copy.common.errorLoading : copy.common.notConfigured) : copy.dashboard.accessDenied}</h1>
        <p>{status === "error" ? (errorMessage || copy.common.notConfigured) : copy.dashboard.accessDescription}</p>
        {status !== "error" && <Link href={adminPath("/admin", locale)}>{copy.common.login}</Link>}
      </main>
    );
  }

  return (
    <main className="dashboard" lang={localeInfo?.lang} dir={localeInfo?.dir}>
      <header className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">FARZANA.NO</p>
          <h1>{copy.dashboard.title}</h1>
          <p>{copy.dashboard.welcome}</p>
        </div>
        <Link href={localePath(locale, "home")} className="dashboard-view">
          {copy.common.website} ↗
        </Link>
      </header>

      <section className="dashboard-intro">
        <h2>{copy.dashboard.content}</h2>
        <p>{copy.dashboard.choose}</p>
      </section>

      <section className="dashboard-grid">
        {pages.map((page) => {
          const [title, description] = copy.dashboard.pages[page.key];
          const inner = (
            <>
              <div className="dashboard-card-top">
                <span className="dashboard-icon">{page.icon}</span>
                <span className="dashboard-status">{page.href ? copy.dashboard.ready : copy.dashboard.comingStatus}</span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="dashboard-action">
                {page.href ? copy.dashboard.edit : copy.dashboard.coming}
              </span>
            </>
          );

          return page.href ? (
            <Link className="dashboard-card" href={adminPath(page.href, locale)} key={page.key}>
              {inner}
            </Link>
          ) : (
            <div className="dashboard-card dashboard-disabled" key={page.key}>
              {inner}
            </div>
          );
        })}
      </section>
    </main>
  );
}
