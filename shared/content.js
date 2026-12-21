/**
 * Modelo do site público a partir do conteúdo (publicado ou rascunho): só o que está visível,
 * secções pela ordem escolhida e imagens resolvidas. É isto que vai no HTML (hidratação) e no PDF.
 */
import { currentMonth } from './format.js';
import { siteLangs } from './schema.js';

/**
 * @param {Record<string, any>} content conteúdo por domínio (profile, experience, …, settings)
 * @param {Array<any>} mediaItems itens de media.json
 */
export function buildSiteModel(content, mediaItems) {
  const media = new Map(mediaItems.map((m) => [m.id, m]));
  const image = (id) => {
    const m = id && media.get(id);
    return m ? { id: m.id, width: m.width, height: m.height, widths: m.widths, alt: m.alt } : null;
  };
  const visible = (items) => items.filter((i) => i.visible);
  const withLogo = (x) => ({ ...x, logo: image(x.logo) });
  const { settings } = content;

  const sections = settings.sections.filter((s) => s.visible).map((s) => s.id);

  return {
    profile: { ...content.profile, photo: image(content.profile.photo) },
    sections,
    experience: visible(content.experience.items).map(withLogo),
    education: visible(content.education.items).map(withLogo),
    certifications: visible(content.certifications.items).map(withLogo),
    skills: visible(content.skills.categories)
      .map((c) => ({ ...c, items: visible(c.items) }))
      .filter((c) => c.items.length),
    projects: visible(content.projects.items).map((p) => ({ ...p, image: image(p.image) })),
    languages: visible(content.languages.items),
    social: settings.social,
    seo: settings.seo,
    accent: settings.accent,
    design: settings.design ?? { layout: 'classic', animations: true },
    /** Línguas ativas (PT primeiro): páginas geradas, seletor de idioma e hreflang. */
    langs: siteLangs(settings),
    /** Mês da geração (AAAA-MM): certificações expiradas e ano do rodapé. */
    asOf: currentMonth(),
  };
}

/** Secção sem nada para mostrar fica de fora (ex.: lista vazia). */
export function sectionHasContent(model, id) {
  if (id === 'about') return Object.values(model.profile.about).some(Boolean);
  if (id === 'contact') return true;
  return model[id]?.length > 0;
}

/** URL de uma variante de imagem. */
export const mediaUrl = (id, w) => `/media/${id}-${w}.webp`;

/** srcset com todas as larguras geradas. */
export const mediaSrcSet = (img) =>
  img.widths.map((w) => `${mediaUrl(img.id, w)} ${w}w`).join(', ');

/** Largura mais pequena ≥ ao pedido (ou a maior). */
export function mediaPick(img, want) {
  const sorted = [...img.widths].sort((a, b) => a - b);
  return sorted.find((w) => w >= want) ?? sorted[sorted.length - 1];
}

/** sizes da foto do hero (igual no <img> e no preload do <head>, para não descarregar duas vezes). */
export const heroPhotoSizes = (layout) =>
  layout === 'bento'
    ? '(min-width: 1200px) 290px, (min-width: 700px) 24vw, 46vw'
    : '(min-width: 1024px) 220px, 160px';
