/**
 * Navegação: barra lateral fixa no computador (com scroll spy), barra no topo com menu no telemóvel.
 */
import { useEffect, useRef, useState } from 'react';
import { UI, SECTION_ANCHORS, LANG_PATH, LANG_NATIVE } from '@sm/shared/i18n.js';
import { IconMenu, IconMoon, IconSun, IconX } from '../common/icons.jsx';
import { toggleTheme } from '../common/theme.js';

/** Iniciais do nome (primeira e última palavra), para o monograma da barra. */
export function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

export function Nav({ model, lang, sections, preview }) {
  const t = UI[lang];
  const langs = model.langs ?? ['pt', 'en'];
  const others = langs.filter((l) => l !== lang);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(null);
  const menuButton = useRef(null);

  // Scroll spy: a secção mais acima que esteja visível.
  useEffect(() => {
    const els = sections.map((id) => document.getElementById(SECTION_ANCHORS[id])).filter(Boolean);
    if (!els.length || !('IntersectionObserver' in window)) return undefined;
    const visible = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting);
        const first = els.find((el) => visible.get(el.id));
        if (first) setActive(first.id);
      },
      { rootMargin: '-20% 0px -55% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const links = (
    <ul className="nav__list">
      {sections.map((id) => {
        const anchor = SECTION_ANCHORS[id];
        return (
          <li key={id}>
            <a
              href={`#${anchor}`}
              className={id === 'contact' ? 'nav__link nav__link--cta' : 'nav__link'}
              aria-current={active === anchor ? 'location' : undefined}
              onClick={() => setOpen(false)}
            >
              {t.sections[id]}
            </a>
          </li>
        );
      })}
    </ul>
  );

  const tools = (
    <div className="nav__tools">
      <button
        type="button"
        className="icon-btn theme-btn"
        onClick={toggleTheme}
        aria-label={t.themeToggle}
        title={t.themeToggle}
      >
        <IconMoon className="theme-btn__moon" />
        <IconSun className="theme-btn__sun" />
      </button>
      <LangSwitch lang={lang} others={others} t={t} preview={preview} />
    </div>
  );

  return (
    <header className="nav" data-open={open ? 'true' : 'false'}>
      <div className="nav__bar">
        <a className="nav__brand" href="#top">
          <span className="nav__mono" aria-hidden="true">
            {initials(model.profile.name)}
          </span>
          <span className="nav__name">{model.profile.name}</span>
        </a>
        {tools}
        <button
          ref={menuButton}
          type="button"
          className="icon-btn nav__toggle"
          aria-expanded={open}
          aria-controls="nav-menu"
          aria-label={open ? t.close : t.menu}
          data-label-open={t.menu}
          data-label-close={t.close}
          onClick={() => setOpen((o) => !o)}
        >
          <IconMenu className="nav__icon-menu" />
          <IconX className="nav__icon-close" />
        </button>
      </div>
      <nav id="nav-menu" className="nav__menu" aria-label={t.nav}>
        {links}
      </nav>
      {/* Progresso da leitura (só CSS: animation-timeline; sem suporte, não aparece). */}
      <span className="nav__progress" aria-hidden="true" />
    </header>
  );
}

/** Link para outra língua (no nome dela e com o lang dela, para os leitores de ecrã). */
function LangLink({ to, preview, children, ...rest }) {
  const props = { ...rest, lang: UI[to].htmlLang };
  // Na pré-visualização não há páginas por língua: só o aspeto.
  if (preview) return <span {...props}>{children}</span>;
  return (
    <a {...props} href={LANG_PATH[to]} hrefLang={UI[to].htmlLang}>
      {children}
    </a>
  );
}

/**
 * Seletor de idioma: nada com uma só língua, um botão com duas, um menu (<details>, sem JS) com mais.
 */
function LangSwitch({ lang, others, t, preview }) {
  if (!others.length) return null;
  if (others.length === 1) {
    const [to] = others;
    return (
      <LangLink to={to} className="icon-btn lang-btn" title={LANG_NATIVE[to]} preview={preview}>
        <span aria-hidden="true">{to.toUpperCase()}</span>
        <span className="sr-only">{LANG_NATIVE[to]}</span>
      </LangLink>
    );
  }
  return (
    <details className="lang-menu">
      <summary className="icon-btn lang-btn" title={t.language}>
        <span aria-hidden="true">{lang.toUpperCase()}</span>
        <span className="sr-only">
          {t.language}: {LANG_NATIVE[lang]}
        </span>
      </summary>
      <ul className="lang-menu__list">
        {others.map((l) => (
          <li key={l}>
            <LangLink to={l} className="lang-menu__link" preview={preview}>
              <span className="lang-menu__code" aria-hidden="true">
                {l.toUpperCase()}
              </span>
              {LANG_NATIVE[l]}
            </LangLink>
          </li>
        ))}
      </ul>
    </details>
  );
}
