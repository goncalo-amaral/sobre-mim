/** Secções do site público (o título h2 é posto pelo Site). */
import { UI } from '@sm/shared/i18n.js';
import { formatMonth, formatPeriod } from '@sm/shared/format.js';
import { mediaPick, mediaSrcSet, mediaUrl } from '@sm/shared/content.js';
import { IconExternal } from '../common/icons.jsx';

/** HTML já gerado do markdown no servidor (markdown-it com html: false e links filtrados). */
function Markdown({ source, className = 'prose' }) {
  if (!source) return null;
  return <div className={className} dangerouslySetInnerHTML={{ __html: source }} />;
}

function Tags({ items, label }) {
  if (!items?.length) return null;
  return (
    <ul className="tags" aria-label={label}>
      {items.map((x) => (
        <li key={x} className="tag">
          {x}
        </li>
      ))}
    </ul>
  );
}

const external = { target: '_blank', rel: 'noopener noreferrer' };

/** Logótipo da entidade (decorativo: o nome está ao lado). */
function Logo({ image }) {
  if (!image) return null;
  return (
    <img
      className="logo"
      src={mediaUrl(image.id, mediaPick(image, 160))}
      width={image.width}
      height={image.height}
      alt=""
      loading="lazy"
      decoding="async"
    />
  );
}

/** Cabeçalho de um cartão: logótipo (opcional), título e linha de detalhe. */
function CardHead({ logo, children }) {
  return (
    <div className={logo ? 'card__head card__head--logo' : 'card__head'}>
      <Logo image={logo} />
      <div className="card__heading">{children}</div>
    </div>
  );
}

export function About({ model, lang }) {
  const align = model.profile.aboutAlign === 'left' ? '' : ' prose--justify';
  return <Markdown source={model.profile.about[lang]} className={`prose prose--lead${align}`} />;
}

export function Experience({ model, lang }) {
  const t = UI[lang];
  return (
    <ol className="timeline">
      {model.experience.map((e) => (
        <li key={e.id} className="timeline__item">
          <p className="timeline__when">
            <span className="nowrap">
              <time dateTime={e.start}>{formatMonth(e.start, lang)}</time> –
            </span>{' '}
            <span className="nowrap">
              {e.end ? <time dateTime={e.end}>{formatMonth(e.end, lang)}</time> : t.present}
            </span>
          </p>
          <div className="timeline__body card">
            <CardHead logo={e.logo}>
              <h3 className="card__title">{e.role[lang]}</h3>
              <p className="card__meta">
                {e.url ? (
                  <a href={e.url} {...external}>
                    {e.organization}
                  </a>
                ) : (
                  e.organization
                )}
                {e.location[lang] && <span> · {e.location[lang]}</span>}
              </p>
            </CardHead>
            <Markdown source={e.description[lang]} />
            <Tags items={e.technologies} label={UI[lang].technologies} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Education({ model, lang }) {
  const t = UI[lang];
  return (
    <ul className="cards cards--2">
      {model.education.map((e) => (
        <li key={e.id} className="card">
          <CardHead logo={e.logo}>
            <h3 className="card__title">{e.degree[lang]}</h3>
            <p className="card__meta">{e.institution}</p>
            <p className="card__date">{formatPeriod(e.start, e.end, lang, t.present)}</p>
          </CardHead>
          <Markdown source={e.description[lang]} />
        </li>
      ))}
    </ul>
  );
}

export function Certifications({ model, lang, month }) {
  const t = UI[lang];
  return (
    <ul className="cards cards--2">
      {model.certifications.map((c) => {
        const expired = c.expires && c.expires < month;
        return (
          <li key={c.id} className="card cert">
            <CardHead logo={c.logo}>
              <h3 className="card__title">{c.name}</h3>
              {c.issuer && <p className="card__meta">{c.issuer}</p>}
            </CardHead>
            <p className="card__date">
              {t.issued} <time dateTime={c.issued}>{formatMonth(c.issued, lang)}</time>
              {c.expires ? (
                <>
                  {' · '}
                  {expired ? (
                    <span className="badge badge--muted">{t.expired}</span>
                  ) : (
                    <>
                      {t.expires} <time dateTime={c.expires}>{formatMonth(c.expires, lang)}</time>
                    </>
                  )}
                </>
              ) : null}
            </p>
            {c.credentialId && (
              <p className="card__small">
                {t.credential}: <span className="mono">{c.credentialId}</span>
              </p>
            )}
            {c.url && (
              <a className="link-arrow" href={c.url} {...external}>
                {t.verify} <span className="sr-only">— {c.name}</span>
                <IconExternal size={16} />
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Level({ value, lang }) {
  const t = UI[lang];
  if (!value) return null;
  return (
    <span className="level" role="img" aria-label={`${t.level} ${value} ${t.of5}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= value ? 'level__dot level__dot--on' : 'level__dot'} />
      ))}
    </span>
  );
}

export function Skills({ model, lang }) {
  return (
    <div className="skills">
      {model.skills.map((c) => (
        <div key={c.id} className="card skills__group">
          <h3 className="card__title">{c.name[lang]}</h3>
          <ul className="skills__list">
            {c.items.map((s) => (
              <li key={s.id} className="skills__item">
                <span>{s.name}</span>
                <Level value={s.level} lang={lang} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Projects({ model, lang }) {
  return (
    <ul className="cards cards--2 projects">
      {model.projects.map((p) => (
        <li key={p.id} className="card project">
          {p.image && (
            <img
              className="project__img"
              src={mediaUrl(p.image.id, mediaPick(p.image, 640))}
              srcSet={mediaSrcSet(p.image)}
              sizes="(min-width: 1100px) 400px, (min-width: 700px) 45vw, 92vw"
              width={p.image.width}
              height={p.image.height}
              alt={p.image.alt[lang] || ''}
              loading="lazy"
              decoding="async"
            />
          )}
          <div className="project__body">
            <h3 className="card__title">{p.title[lang]}</h3>
            <Markdown source={p.description[lang]} />
            <Tags items={p.technologies} label={UI[lang].technologies} />
            {p.links.length > 0 && (
              <ul className="project__links">
                {p.links.map((l) => (
                  <li key={l.url}>
                    <a className="link-arrow" href={l.url} {...external}>
                      {l.label[lang] || l.url}
                      <span className="sr-only"> — {p.title[lang]}</span>
                      <IconExternal size={16} />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Languages({ model, lang }) {
  const t = UI[lang];
  return (
    <ul className="langs">
      {model.languages.map((l) => (
        <li key={l.id} className="card langs__item">
          <span className="langs__name">{l.name[lang]}</span>
          <span className="langs__level">
            {l.level[lang] || (l.cefr === 'native' ? t.native : '')}
            {l.cefr && l.cefr !== 'native' && <span className="badge">{l.cefr}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
