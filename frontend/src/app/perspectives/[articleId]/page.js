import PerspectiveArticlePage from "@/components/pages/perspective-article-page";

export const metadata = {
  title: "Perspectives & updates | Farzana Elham Kochai",
};

export default async function EnglishPerspectiveArticle({ params }) {
  const { articleId } = await params;
  return <PerspectiveArticlePage locale="en" articleId={articleId} />;
}
