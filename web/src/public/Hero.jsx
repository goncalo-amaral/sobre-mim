import { UI } from '@sm/shared/i18n.js';
import { heroPhotoSizes, mediaPick, mediaSrcSet, mediaUrl } from '@sm/shared/content.js';
import { formatDate } from '@sm/shared/format.js';
import {
  IconDownload,
  IconGithub,
  IconGlobe,
  IconLinkedin,
  IconMail,
  IconPhone,
  IconPin,
} from '../common/icons.jsx';

export function SocialLinks({ social, lang = 'pt', className = 'social' }) {
  const items = [
    social.email && {
      href: `mailto:${social.email}`,
      label: 'Email',
      Icon: IconMail,
      text: social.email,
    },
    social.phone && {
      href: `tel:${social.phone.replace(/[^+0-9]/g, '')}`,
      label: `${UI[lang].phone}: ${social.phone}`,
      Icon: IconPhone,
    },
    social.linkedin && { href: social.linkedin, label: 'LinkedIn', Icon: IconLinkedin },
    social.github && { href: social.github, label: 'GitHub', Icon: IconGithub },
    social.website && { href: social.website, label: 'Website', Icon: IconGlobe },
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <ul className={className}>
      {items.map(({ href, label, Icon }) => (
        <li key={label}>
          <a
            className="social__link"
            href={href}
            aria-label={label}
            title={label}
            {...(href.startsWith('http')
              ? { rel: 'me noopener noreferrer', target: '_blank' }
              : {})}
          >
            <Icon size={22} />
          </a>
        </li>
      ))}
    </ul>
  );
}

function Photo({ photo, profile, lang, sizes = heroPhotoSizes('classic') }) {
  const t = UI[lang];
  if (!photo) return null;
  return (
    <img
      className="hero__photo"
      src={mediaUrl(photo.id, mediaPick(photo, 440))}
      srcSet={mediaSrcSet(photo)}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt[lang] || `${t.photoAlt} ${profile.name}`}
      fetchPriority="high"
      decoding="async"
    />
  );
}

function Intro({ model, lang }) {
  const { profile } = model;
  return (
    <>
      <h1 className="hero__name">{profile.name}</h1>
      {profile.headline[lang] && <p className="hero__headline">{profile.headline[lang]}</p>}
      {profile.tagline[lang] && (
        <p className="hero__tagline">
          {profile.tagline[lang].split('\n').map((line, i) => (
            <span key={i} className="hero__line">
              {line}
            </span>
          ))}
        </p>
      )}
    </>
  );
}

function Location({ model, lang }) {
  const where = model.profile.location[lang];
  if (!where) return null;
  return (
    <p className="hero__location">
      <IconPin size={18} /> {where}
    </p>
  );
}

/** Dados pessoais escolhidos para mostrar (idade ou data de nascimento, nacionalidade, carta). */
export function personalFacts(model, lang) {
  const t = UI[lang];
  const p = model.profile.personal ?? {};
  return [
    p.age != null && { key: 'age', label: t.age, value: `${p.age} ${t.years}` },
    p.birthDate && { key: 'birth', label: t.birthDate, value: formatDate(p.birthDate, lang) },
    p.nationality?.[lang] && { key: 'nat', label: t.nationality, value: p.nationality[lang] },
    p.drivingLicence?.[lang] && {
      key: 'licence',
      label: t.drivingLicence,
      value: p.drivingLicence[lang],
    },
  ].filter(Boolean);
}

function Facts({ model, lang }) {
  const facts = personalFacts(model, lang);
  if (!facts.length) return null;
  return (
    <ul className="hero__facts">
      {facts.map((f) => (
        <li key={f.key}>
          <span className="hero__fact-label">{f.label}:</span> {f.value}
        </li>
      ))}
    </ul>
  );
}

function Actions({ model, lang }) {
  const t = UI[lang];
  return (
    <div className="hero__actions">
      {model.cv && (
        <a className="btn btn--primary" href={`/cv/${model.cv}`} download>
          <IconDownload size={18} /> {t.downloadCv}
        </a>
      )}
      <SocialLinks social={model.social} lang={lang} />
    </div>
  );
}

/** Cargo atual: a experiência sem fim mais recente. */
function currentRole(model) {
  return (
    model.experience.filter((e) => !e.end).sort((a, b) => b.start.localeCompare(a.start))[0] ?? null
  );
}

/** Competências com nível mais alto (até 8). */
function topSkills(model) {
  const all = model.skills.flatMap((c) => c.items);
  return [...all]
    .sort((a, b) => (b.level ?? 0) - (a.level ?? 0))
    .slice(0, 8)
    .map((s) => s.name);
}

/** Hero em mosaico (design "bento"): vários blocos com o essencial. */
function BentoHero({ model, lang }) {
  const t = UI[lang];
  const { profile } = model;
  const role = currentRole(model);
  const skills = topSkills(model);
  return (
    <div className="hero hero--bento" id="top">
      <div className="tile tile--intro">
        <Intro model={model} lang={lang} />
        <Actions model={model} lang={lang} />
      </div>
      {profile.photo && (
        <div className="tile tile--photo">
          <Photo
            photo={profile.photo}
            profile={profile}
            lang={lang}
            sizes={heroPhotoSizes('bento')}
          />
        </div>
      )}
      {role && (
        <div className="tile tile--now">
          <p className="tile__label">{t.now}</p>
          <p className="tile__value">{role.role[lang]}</p>
          <p className="tile__sub">{role.organization}</p>
        </div>
      )}
      {(profile.location[lang] || personalFacts(model, lang).length > 0) && (
        <div className="tile tile--where">
          {profile.location[lang] && (
            <>
              <p className="tile__label">{t.basedIn}</p>
              <p className="tile__value">
                <IconPin size={20} /> {profile.location[lang]}
              </p>
            </>
          )}
          <Facts model={model} lang={lang} />
        </div>
      )}
      {skills.length > 0 && (
        <div className="tile tile--skills">
          <p className="tile__label">{t.topSkills}</p>
          <ul className="tags">
            {skills.map((s) => (
              <li key={s} className="tag">
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Hero em janela de terminal (design "tech"). As linhas de comando são decorativas. */
function TerminalHero({ model, lang }) {
  const { profile } = model;
  const user = (profile.name.split(/\s+/)[0] || 'me')
    .normalize('NFD')
    .replace(/[^\w]/g, '')
    .toLowerCase();
  return (
    <div className="hero hero--term" id="top">
      <div className="term">
        <div className="term__bar" aria-hidden="true">
          <span className="term__dot" />
          <span className="term__dot" />
          <span className="term__dot" />
          <span className="term__title">{user}@portfolio: ~</span>
        </div>
        <div className="term__body">
          <p className="term__cmd" aria-hidden="true">
            <span className="term__prompt">$</span> whoami
          </p>
          <Intro model={model} lang={lang} />
          <Location model={model} lang={lang} />
          <Facts model={model} lang={lang} />
          <p className="term__cmd term__cmd--last" aria-hidden="true">
            <span className="term__prompt">$</span> <span className="term__cursor" />
          </p>
          <Actions model={model} lang={lang} />
        </div>
      </div>
      <Photo photo={profile.photo} profile={profile} lang={lang} />
    </div>
  );
}

export function Hero({ model, lang, design = 'classic' }) {
  if (design === 'bento') return <BentoHero model={model} lang={lang} />;
  if (design === 'tech') return <TerminalHero model={model} lang={lang} />;
  const { profile } = model;
  return (
    <div className="hero" id="top">
      <div className="hero__text">
        <Intro model={model} lang={lang} />
        <Location model={model} lang={lang} />
        <Facts model={model} lang={lang} />
        <Actions model={model} lang={lang} />
      </div>
      <Photo photo={profile.photo} profile={profile} lang={lang} />
    </div>
  );
}
