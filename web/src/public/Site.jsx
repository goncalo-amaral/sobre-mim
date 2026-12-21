/**
 * Site público. O mesmo componente é renderizado no servidor (ao publicar; sem hidratação no
 * browser) e usado na pré-visualização do painel de administração (com o rascunho). O design escolhido no painel de administração
 * (data-design) muda o CSS e, no topo, a estrutura do hero.
 * Sem atributos style: a CSP do site não permite estilos inline.
 */
import { useEffect, useState } from 'react';
import { UI, SECTION_ANCHORS, LANG_PATH, LANG_NATIVE } from '@sm/shared/i18n.js';
import { sectionHasContent } from '@sm/shared/content.js';
import { Nav } from './Nav.jsx';
import { Hero } from './Hero.jsx';
import {
  About,
  Experience,
  Education,
  Certifications,
  Skills,
  Projects,
  Languages,
} from './Sections.jsx';
import { Contact } from './Contact.jsx';
import {
  IconAward,
  IconBriefcase,
  IconCode,
  IconLanguage,
  IconSchool,
  IconSend,
  IconStack,
  IconUser,
} from '../common/icons.jsx';

const SECTIONS = {
  about: About,
  experience: Experience,
  education: Education,
  certifications: Certifications,
  skills: Skills,
  projects: Projects,
  languages: Languages,
  contact: Contact,
};

/** Ícones das secções (decorativos; só alguns designs os mostram). */
const SECTION_ICONS = {
  about: IconUser,
  experience: IconBriefcase,
  education: IconSchool,
  certifications: IconAward,
  skills: IconStack,
  projects: IconCode,
  languages: IconLanguage,
  contact: IconSend,
};

/** Designs com a navegação no topo (os outros têm barra lateral no computador). */
const TOP_NAV = new Set(['tech', 'bento', 'editorial']);

/**
 * @param {{ model: any, lang: string, preview?: boolean }} props
 */
export function Site({ model, lang, preview = false }) {
  const t = UI[lang];
  const others = (model.langs ?? ['pt', 'en']).filter((l) => l !== lang);
  const sections = model.sections.filter((id) => sectionHasContent(model, id));
  const design = model.design ?? { layout: 'classic', animations: true };
  // Mês "de hoje": o da geração no servidor, atualizado depois de hidratar.
  const [month, setMonth] = useState(model.asOf);
  useEffect(() => {
    const d = new Date();
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }, []);

  return (
    <div
      className="site"
      data-design={design.layout}
      data-nav={TOP_NAV.has(design.layout) ? 'top' : 'side'}
      data-anim={design.animations ? 'on' : 'off'}
      data-photo={model.profile.photoShape ?? 'auto'}
    >
      <a className="skip-link" href="#conteudo">
        {t.skip}
      </a>
      <Nav model={model} lang={lang} sections={sections} preview={preview} />
      <main id="conteudo" className="main" tabIndex={-1}>
        <Hero model={model} lang={lang} design={design.layout} />
        {sections.map((id) => {
          const Section = SECTIONS[id];
          const Icon = SECTION_ICONS[id];
          return (
            <section
              key={id}
              id={SECTION_ANCHORS[id]}
              className={`section section--${id}`}
              aria-labelledby={`${SECTION_ANCHORS[id]}-title`}
            >
              <h2 id={`${SECTION_ANCHORS[id]}-title`} className="section__title">
                <span className="section__icon">
                  <Icon size={20} />
                </span>
                <span className="section__label">{t.sections[id]}</span>
              </h2>
              <Section model={model} lang={lang} month={month} preview={preview} />
            </section>
          );
        })}
        <footer className="footer">
          <p>
            © {month.slice(0, 4)} {model.profile.name}. {t.footer}
          </p>
          {others.length > 0 && (
            <nav className="footer__langs" aria-label={t.otherLanguages}>
              {others.map((l) => (
                <a key={l} href={LANG_PATH[l]} hrefLang={UI[l].htmlLang} lang={UI[l].htmlLang}>
                  {LANG_NATIVE[l]}
                </a>
              ))}
            </nav>
          )}
        </footer>
      </main>
    </div>
  );
}
