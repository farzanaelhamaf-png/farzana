import ReactMarkdown from "react-markdown";
import { normalizeMarkdown } from '../lib/markdown.js';

export default function MarkdownArticle({ markdown, lang, dir }) {
  return (
    <div className="markdown-article" lang={lang} dir={dir}>
      <ReactMarkdown skipHtml>{normalizeMarkdown(markdown)}</ReactMarkdown>
    </div>
  );
}
