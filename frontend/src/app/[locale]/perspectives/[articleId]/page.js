import { notFound } from "next/navigation";
import PerspectiveArticlePage from "@/components/pages/perspective-article-page";
import { getPublicLocale } from "@/lib/locales";

const pageTitles = {
  en: "Perspectives & updates | Farzana Elham Kochai",
  no: "Perspektiver | Farzana Elham Kochai",
  ps: "لیدلوري | فرزانه الهام کوچی",
};

export async function generateMetadata({ params }) {
  const { locale } = await params;
  if (!getPublicLocale(locale)) return {};
  return { title: pageTitles[locale] || pageTitles.en };
}

export default async function LocalizedPerspectiveArticle({ params }) {
  const { locale, articleId } = await params;
  if (!getPublicLocale(locale)) notFound();
  return <PerspectiveArticlePage locale={locale} articleId={articleId} />;
}
