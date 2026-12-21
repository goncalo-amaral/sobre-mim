/**
 * Interatividade do site público, sem React no browser (o HTML vem todo do servidor):
 * tema, menu no telemóvel, scroll spy, animações ao scroll e formulário de contacto.
 * Sem JS, o site lê-se na mesma (nada fica escondido à espera do script).
 */
import { toggleTheme } from '../common/theme.js';

function initTheme() {
  for (const btn of document.querySelectorAll('.theme-btn')) {
    btn.addEventListener('click', () => toggleTheme());
  }
}

function initNav() {
  const header = document.querySelector('.nav');
  const toggle = header?.querySelector('.nav__toggle');
  if (!header || !toggle) return;
  const setOpen = (open) => {
    header.dataset.open = open ? 'true' : 'false';
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? toggle.dataset.labelClose : toggle.dataset.labelOpen);
  };
  toggle.addEventListener('click', () => setOpen(header.dataset.open !== 'true'));
  header
    .querySelectorAll('.nav__link')
    .forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.dataset.open === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });

  // Scroll spy: a secção mais acima que esteja visível.
  const links = [...header.querySelectorAll('.nav__link')];
  const targets = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
  if (!targets.length || !('IntersectionObserver' in window)) return;
  const visible = new Map();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) visible.set(e.target.id, e.isIntersecting);
      const first = targets.find((el) => visible.get(el.id));
      if (!first) return;
      for (const a of links) {
        if (a.hash === `#${first.id}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    },
    { rootMargin: '-20% 0px -55% 0px' },
  );
  targets.forEach((el) => io.observe(el));
}

function initContact() {
  const form = document.querySelector('form.contact__form');
  if (!form) return;
  const shownAt = Date.now();
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.form-status');
  const msg = form.dataset;

  const setStatus = (kind, text) => {
    status.replaceChildren();
    if (!text) return;
    const span = document.createElement('span');
    span.className = kind;
    span.textContent = text;
    status.append(span);
  };
  const clearErrors = () => {
    form.querySelectorAll('.field__error').forEach((p) => p.remove());
    form.querySelectorAll('[aria-invalid]').forEach((el) => {
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  };
  const showError = (name, text) => {
    const input = form.elements.namedItem(name);
    if (!input || !input.id) return;
    const p = document.createElement('p');
    p.className = 'field__error';
    p.id = `${input.id}-err`;
    p.textContent = text;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', p.id);
    input.after(p);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    clearErrors();
    setStatus('', '');
    button.disabled = true;
    button.textContent = msg.sending;
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          lang: document.documentElement.lang.startsWith('en') ? 'en' : 'pt',
          t: shownAt,
        }),
      });
      if (res.ok) {
        form.reset();
        setStatus('ok', msg.sent);
      } else if (res.status === 429) {
        setStatus('bad', msg.tooMany);
      } else {
        const body = await res.json().catch(() => ({}));
        if (res.status === 400 && Array.isArray(body.details)) {
          for (const d of body.details) showError(d.path, d.message);
        }
        setStatus('bad', msg.error);
      }
    } catch {
      setStatus('bad', msg.error);
    } finally {
      button.disabled = false;
      button.textContent = msg.send;
    }
  });
}

/** Blocos que entram com animação ao aparecerem no ecrã. */
const REVEAL = [
  '.section__title',
  '.prose--lead',
  '.timeline__item',
  '.cards > .card',
  '.skills__group',
  '.langs__item',
  '.contact__intro',
  '.contact__form',
].join(',');

/**
 * Animações ao scroll: só se o design as tiver ligadas e a pessoa não pedir menos movimento.
 * O que já está no ecrã ao abrir não é animado (sem "piscar" nem atraso no LCP).
 */
function initReveal() {
  const root = document.querySelector('.site[data-anim="on"]');
  if (!root || !('IntersectionObserver' in window)) return;
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const fold = window.innerHeight;
  const els = [...root.querySelectorAll(REVEAL)].filter(
    (el) => el.getBoundingClientRect().top > fold,
  );
  if (!els.length) return;
  // Itens lado a lado (grelhas) entram uns a seguir aos outros.
  for (const el of els) {
    const i = [...el.parentElement.children].indexOf(el);
    if (i > 0 && !el.matches('.section__title, .timeline__item')) {
      el.style.setProperty('--reveal-delay', `${Math.min(i, 5) * 70}ms`);
    }
    el.classList.add('reveal');
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        e.target.classList.add('reveal--in');
        // Depois da entrada, volta às transições normais (ex.: hover dos cartões).
        setTimeout(() => e.target.classList.remove('reveal', 'reveal--in'), 1100);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  els.forEach((el) => io.observe(el));
}

initTheme();
initNav();
initReveal();
initContact();
