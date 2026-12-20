/**
 * Site público. O mesmo componente é renderizado no servidor (ao publicar), hidratado no browser
 * e usado na pré-visualização do back-office (com o rascunho).
 * Sem atributos style: a CSP do site não permite estilos inline.
 */
import { useEffect, useState } from 'react';
import { UI, SECTION_ANCHORS, LANG_PATH } from '@sm/shared/i18n.js';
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

/**
 * @param {{ model: any, lang: 'pt'|'en', preview?: boolean }} props
 */
export function Site({ model, lang, preview = false }) {
  const t = UI[lang];
  const sections = model.sections.filter((id) => sectionHasContent(model, id));
  // Mês "de hoje": o da geração no servidor, atualizado depois de hidratar.
  const [month, setMonth] = useState(model.asOf);
  useEffect(() => {
    const d = new Date();
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }, []);

  return (
    <div className="site">
      <a className="skip-link" href="#conteudo">
        {t.skip}
      </a>
      <Nav model={model} lang={lang} sections={sections} preview={preview} />
      <main id="conteudo" className="main" tabIndex={-1}>
        <Hero model={model} lang={lang} />
        {sections.map((id) => {
          const Section = SECTIONS[id];
          return (
            <section
              key={id}
              id={SECTION_ANCHORS[id]}
              className={`section section--${id}`}
              aria-labelledby={`${SECTION_ANCHORS[id]}-title`}
            >
              <h2 id={`${SECTION_ANCHORS[id]}-title`} className="section__title">
                {t.sections[id]}
              </h2>
              <Section model={model} lang={lang} month={month} preview={preview} />
            </section>
          );
        })}
        <footer className="footer">
          <p>
            © {month.slice(0, 4)} {model.profile.name}. {t.footer}
          </p>
          <p>
            <a
              href={LANG_PATH[lang === 'pt' ? 'en' : 'pt']}
              hrefLang={lang === 'pt' ? 'en' : 'pt-PT'}
              lang={lang === 'pt' ? 'en' : 'pt-PT'}
            >
              {t.langSwitch}
            </a>
          </p>
        </footer>
      </main>
    </div>
  );
}
