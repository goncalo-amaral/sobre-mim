/**
 * Navegação: barra lateral fixa no computador (com scroll spy), barra no topo com menu no telemóvel.
 */
import { useEffect, useRef, useState } from 'react';
import { UI, SECTION_ANCHORS, LANG_PATH } from '@sm/shared/i18n.js';
import { IconMenu, IconMoon, IconSun, IconX } from '../common/icons.jsx';
import { toggleTheme } from '../common/theme.js';

export function Nav({ model, lang, sections, preview }) {
  const t = UI[lang];
  const other = lang === 'pt' ? 'en' : 'pt';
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
              className="nav__link"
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
      {preview ? (
        <span className="icon-btn lang-btn" aria-hidden="true">
          {other.toUpperCase()}
        </span>
      ) : (
        <a
          className="icon-btn lang-btn"
          href={LANG_PATH[other]}
          hrefLang={other === 'pt' ? 'pt-PT' : 'en'}
          lang={other === 'pt' ? 'pt-PT' : 'en'}
          aria-label={t.langSwitchLabel}
          title={t.langSwitchLabel}
        >
          {other.toUpperCase()}
        </a>
      )}
    </div>
  );

  return (
    <header className="nav" data-open={open ? 'true' : 'false'}>
      <div className="nav__bar">
        <a className="nav__brand" href="#top">
          {model.profile.name}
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
    </header>
  );
}
