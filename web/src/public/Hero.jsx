import { UI } from '@sm/shared/i18n.js';
import { mediaPick, mediaSrcSet, mediaUrl } from '@sm/shared/content.js';
import {
  IconDownload,
  IconGithub,
  IconGlobe,
  IconLinkedin,
  IconMail,
  IconPin,
} from '../common/icons.jsx';

export function SocialLinks({ social, className = 'social' }) {
  const items = [
    social.email && {
      href: `mailto:${social.email}`,
      label: 'Email',
      Icon: IconMail,
      text: social.email,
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

export function Hero({ model, lang }) {
  const t = UI[lang];
  const { profile, social } = model;
  const photo = profile.photo;
  return (
    <div className="hero" id="top">
      <div className="hero__text">
        <h1 className="hero__name">{profile.name}</h1>
        {profile.headline[lang] && <p className="hero__headline">{profile.headline[lang]}</p>}
        {profile.tagline[lang] && <p className="hero__tagline">{profile.tagline[lang]}</p>}
        {profile.location[lang] && (
          <p className="hero__location">
            <IconPin size={18} /> {profile.location[lang]}
          </p>
        )}
        <div className="hero__actions">
          {model.cv && (
            <a className="btn btn--primary" href={`/cv/${model.cv}`} download>
              <IconDownload size={18} /> {t.downloadCv}
            </a>
          )}
          <SocialLinks social={social} />
        </div>
      </div>
      {photo && (
        <img
          className="hero__photo"
          src={mediaUrl(photo.id, mediaPick(photo, 440))}
          srcSet={mediaSrcSet(photo)}
          sizes="(min-width: 1024px) 220px, 160px"
          width={photo.width}
          height={photo.height}
          alt={photo.alt[lang] || `${t.photoAlt} ${profile.name}`}
          fetchPriority="high"
          decoding="async"
        />
      )}
    </div>
  );
}
