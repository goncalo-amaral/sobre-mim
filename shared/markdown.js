/**
 * Markdown → HTML seguro, igual no servidor (pré-renderização) e no painel de administração (pré-visualização).
 * O HTML em bruto está desligado (`html: false`): tudo o que não for markdown é escapado.
 * Links só http(s) e mailto; os externos abrem com rel="noopener noreferrer".
 */
import MarkdownIt from 'markdown-it';

const md = new MarkdownIt({ html: false, linkify: true, typographer: true, breaks: false });

md.validateLink = (url) => /^(https?:\/\/|mailto:)/i.test(url.trim());

// Sem imagens no markdown (as imagens vêm da gestão de media).
md.disable(['image']);

const defaultLinkOpen =
  md.renderer.rules.link_open ??
  ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const href = tokens[idx].attrGet('href') || '';
  if (/^https?:/i.test(href)) {
    tokens[idx].attrSet('rel', 'noopener noreferrer');
    tokens[idx].attrSet('target', '_blank');
  }
  return defaultLinkOpen(tokens, idx, options, env, self);
};

/** @param {string} source */
export function renderMarkdown(source) {
  return md.render(source || '');
}

/** Texto simples (para meta descriptions, PDF): sem marcas de markdown. */
export function markdownToText(source) {
  const html = md.render(source || '').replace(/\n/g, ' ');
  return html
    .replace(/<li>/g, '• ')
    .replace(/<\/li>/g, '\n')
    .replace(/<\/(p|ul|ol|h\d)>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Cópia do modelo do site com os textos markdown já em HTML (seguro). O browser recebe só HTML,
 * por isso o markdown-it não entra no JavaScript do site público.
 */
export function withMarkdownHtml(model) {
  const html = (l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, renderMarkdown(v)]));
  return {
    ...model,
    profile: { ...model.profile, about: html(model.profile.about) },
    experience: model.experience.map((e) => ({ ...e, description: html(e.description) })),
    education: model.education.map((e) => ({ ...e, description: html(e.description) })),
    projects: model.projects.map((p) => ({ ...p, description: html(p.description) })),
  };
}
