/** Formulário de contacto: honeypot + tempo mínimo + rate limit no servidor. */
import { useEffect, useId, useRef, useState } from 'react';
import { UI } from '@sm/shared/i18n.js';
import { SocialLinks } from './Hero.jsx';

export function Contact({ model, lang, preview }) {
  const t = UI[lang];
  const f = t.form;
  const id = useId();
  const shownAt = useRef(0);
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error | limited
  const [errors, setErrors] = useState({});

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    if (preview) return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus('sending');
    setErrors({});
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, lang, t: shownAt.current }),
      });
      if (res.ok) {
        setStatus('sent');
        form.reset();
        return;
      }
      if (res.status === 429) return setStatus('limited');
      const body = await res.json().catch(() => ({}));
      if (res.status === 400 && body.details) {
        setErrors(Object.fromEntries(body.details.map((d) => [d.path, d.message])));
      }
      setStatus('error');
    } catch {
      setStatus('error');
    }
  }

  const field = (name) => ({
    id: `${id}-${name}`,
    name,
    // Mensagem mostrada por baixo do campo (enhance.js); sem JS, valida o próprio browser.
    'data-invalid': f.invalid[name],
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-err` : undefined,
  });
  const err = (name) =>
    errors[name] ? (
      <p className="field__error" id={`${id}-${name}-err`}>
        {errors[name]}
      </p>
    ) : null;

  return (
    <div className="contact">
      <div className="contact__intro">
        <p>{t.contactIntro}</p>
        <SocialLinks social={model.social} lang={lang} className="social social--list" />
      </div>
      <form
        className="card contact__form"
        onSubmit={onSubmit}
        noValidate={preview}
        data-send={f.send}
        data-sending={f.sending}
        data-sent={f.sent}
        data-error={f.error}
        data-too-many={f.tooMany}
      >
        <div className="field">
          <label htmlFor={`${id}-name`}>{f.name}</label>
          <input
            {...field('name')}
            type="text"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
          />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>{f.email}</label>
          <input {...field('email')} type="email" autoComplete="email" required maxLength={200} />
          {err('email')}
        </div>
        <div className="field">
          <label htmlFor={`${id}-message`}>{f.message}</label>
          <textarea {...field('message')} rows={6} required minLength={10} maxLength={5000} />
          {err('message')}
        </div>
        {/* Honeypot: escondido de pessoas e leitores de ecrã; os bots preenchem-no. */}
        <div className="hp" aria-hidden="true">
          <label htmlFor={`${id}-website`}>{f.honeypot}</label>
          <input id={`${id}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <button className="btn btn--primary" type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? f.sending : f.send}
        </button>
        <p className="form-status" role="status" aria-live="polite">
          {status === 'sent' && <span className="ok">{f.sent}</span>}
          {status === 'error' && <span className="bad">{f.error}</span>}
          {status === 'limited' && <span className="bad">{f.tooMany}</span>}
        </p>
      </form>
    </div>
  );
}
