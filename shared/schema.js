/**
 * Schemas zod partilhados pelo painel de administração (validação no browser) e pela API (validação em todas as escritas).
 * Os textos visíveis no site têm uma versão por língua: { pt, en?, es?, fr?, de?, it? }. O PT é a língua
 * principal (sempre ativa); as outras ligam-se nas configurações (settings.languages).
 */
import { z } from 'zod';

/** Línguas suportadas (com os textos fixos traduzidos em shared/i18n.js). A primeira é a principal. */
export const LANGS = /** @type {const} */ (['pt', 'en', 'es', 'fr', 'de', 'it']);
/** Línguas que se podem ativar além do PT. */
export const EXTRA_LANGS = LANGS.slice(1);
/** Línguas ativas por omissão (ficheiros anteriores a esta opção: PT e EN, como antes). */
export const DEFAULT_EXTRA_LANGS = ['en'];

/** Línguas do site (PT primeiro, depois as ativas pela ordem escolhida). */
export const siteLangs = (settings) => ['pt', ...(settings?.languages ?? DEFAULT_EXTRA_LANGS)];

/** Secções do site público que podem ser ordenadas e ocultadas (o hero fica sempre no topo). */
export const SECTION_IDS = /** @type {const} */ ([
  'about',
  'experience',
  'education',
  'certifications',
  'skills',
  'projects',
  'languages',
  'contact',
]);

/** Ficheiros de conteúdo com rascunho e versão publicada (um por domínio). */
export const CONTENT_DOMAINS = /** @type {const} */ ([
  'profile',
  'experience',
  'education',
  'certifications',
  'skills',
  'projects',
  'languages',
  'settings',
]);

/**
 * Designs do site público (escolhidos no painel de administração). 'classic' é o original e o valor por omissão:
 * os ficheiros de dados anteriores a esta opção continuam válidos (os campos novos têm default).
 */
export const DESIGNS = /** @type {const} */ ([
  'classic',
  'professional',
  'tech',
  'bento',
  'editorial',
]);

/** Forma da foto do topo: 'auto' segue o design; as outras sobrepõem-se a ele. */
export const PHOTO_SHAPES = /** @type {const} */ ([
  'auto',
  'circle',
  'rounded',
  'square',
  'portrait',
]);
/** Como mostrar a data de nascimento (no site e no PDF). */
export const BIRTH_DISPLAY = /** @type {const} */ (['hidden', 'age', 'date']);
export const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Alinhamento do texto "Sobre mim". */
export const TEXT_ALIGNS = /** @type {const} */ (['justify', 'left']);

export const ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
export const MEDIA_ID_RE = /^[a-f0-9]{16}$/;
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const id = z.string().regex(ID_RE, 'Identificador inválido');
const mediaId = z.string().regex(MEDIA_ID_RE, 'Imagem inválida').nullable();
/** Logótipo opcional (campo acrescentado depois: em falta = sem logótipo). */
const logo = mediaId.default(null);
const month = z.string().regex(MONTH_RE, 'Data inválida (AAAA-MM)');

/** Texto curto numa só língua. */
const text = (max = 200) => z.string().trim().max(max);

/** Texto por língua: o PT é obrigatório (pode estar vazio); as outras só existem quando preenchidas. */
export const localized = (max = 200) =>
  z
    .object(
      Object.fromEntries(LANGS.map((l) => [l, l === 'pt' ? text(max) : text(max).optional()])),
    )
    .strict();

/** Só http(s) — usado em todos os links mostrados no site. */
export const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Endereço inválido (http/https)');

const optionalUrl = z.union([httpUrl, z.literal('')]);
const technologies = z.array(text(40).min(1)).max(30);

/** As datas de fim não podem ser anteriores às de início. */
const checkPeriod = (item, ctx) => {
  if (item.end && item.start && item.end < item.start) {
    ctx.addIssue({ code: 'custom', path: ['end'], message: 'O fim é anterior ao início' });
  }
};

// ---------------------------------------------------------------------------- Conteúdo

/** Data AAAA-MM-DD que exista no calendário (não aceita 2023-02-30) e não esteja no futuro. */
const birthDate = z.union([
  z.literal(''),
  z
    .string()
    .regex(DATE_RE, 'Data inválida (AAAA-MM-DD)')
    .refine((v) => {
      const d = new Date(`${v}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return false;
      return d.toISOString().slice(0, 10) === v && d <= new Date() && v >= '1900-01-01';
    }, 'Data inválida'),
]);

/** Campo livre dos dados pessoais: um atributo e o seu valor (ex.: Carta de condução → Categoria B). */
export const PersonalFieldSchema = z
  .object({ id, label: localized(40), value: localized(120) })
  .strict()
  .superRefine((f, ctx) => {
    for (const key of ['label', 'value']) {
      if (!f[key].pt) ctx.addIssue({ code: 'custom', path: [key, 'pt'], message: 'Obrigatório' });
    }
  });

/**
 * Até 2026-12-23 a nacionalidade e a carta de condução eram campos fixos. Nos dados, backups e versões do histórico
 * que ainda os têm, passam a campos livres (os primeiros) se estiverem preenchidos em português; senão saem.
 */
const OLD_PERSONAL_FIELDS = {
  nationality: {
    id: 'nacionalidade',
    label: {
      pt: 'Nacionalidade',
      en: 'Nationality',
      es: 'Nacionalidad',
      fr: 'Nationalité',
      de: 'Staatsangehörigkeit',
      it: 'Nazionalità',
    },
  },
  drivingLicence: {
    id: 'carta-de-conducao',
    label: {
      pt: 'Carta de condução',
      en: 'Driving licence',
      es: 'Permiso de conducir',
      fr: 'Permis de conduire',
      de: 'Führerschein',
      it: 'Patente di guida',
    },
  },
};
function migratePersonal(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const { nationality, drivingLicence, ...rest } = raw;
  const old = Object.entries({ nationality, drivingLicence })
    .filter(([, value]) => value?.pt)
    .map(([key, value]) => {
      const { id: fieldId, label } = OLD_PERSONAL_FIELDS[key];
      const filled = LANGS.filter((l) => value[l]);
      return { id: fieldId, label: Object.fromEntries(filled.map((l) => [l, label[l]])), value };
    });
  if (!old.length) return rest;
  return { ...rest, fields: [...old, ...(Array.isArray(rest.fields) ? rest.fields : [])] };
}

/** Dados pessoais opcionais (campo acrescentado depois: em falta = nada preenchido). */
export const PersonalSchema = z.preprocess(
  migratePersonal,
  z
    .object({
      birthDate: birthDate.default(''),
      /** 'hidden': não aparece; 'age': só a idade (a data nunca sai do servidor); 'date': a data. */
      birthDisplay: z.enum(BIRTH_DISPLAY).default('hidden'),
      /** Campos livres, pela ordem em que aparecem. */
      fields: z.array(PersonalFieldSchema).max(20).default([]),
    })
    .strict(),
);

export const ProfileSchema = z
  .object({
    name: text(80).min(1, 'Obrigatório'),
    headline: localized(120),
    tagline: localized(240),
    location: localized(80),
    photo: mediaId,
    /** Campos acrescentados depois (em falta = forma do design e texto justificado). */
    photoShape: z.enum(PHOTO_SHAPES).default('auto'),
    about: localized(8000),
    aboutAlign: z.enum(TEXT_ALIGNS).default('justify'),
    personal: PersonalSchema.default({
      birthDate: '',
      birthDisplay: 'hidden',
      fields: [],
    }),
  })
  .strict()
  .superRefine((p, ctx) => {
    if (p.personal.birthDisplay !== 'hidden' && !p.personal.birthDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['personal', 'birthDate'],
        message: 'Falta a data de nascimento',
      });
    }
  });

export const ExperienceItemSchema = z
  .object({
    id,
    visible: z.boolean(),
    organization: text(120).min(1, 'Obrigatório'),
    url: optionalUrl,
    logo,
    role: localized(120),
    location: localized(80),
    start: month,
    end: month.nullable(),
    description: localized(4000),
    technologies,
  })
  .strict()
  .superRefine(checkPeriod);

export const EducationItemSchema = z
  .object({
    id,
    visible: z.boolean(),
    institution: text(160).min(1, 'Obrigatório'),
    logo,
    degree: localized(160),
    start: month,
    end: month.nullable(),
    description: localized(2000),
  })
  .strict()
  .superRefine(checkPeriod);

export const CertificationItemSchema = z
  .object({
    id,
    visible: z.boolean(),
    name: text(160).min(1, 'Obrigatório'),
    issuer: text(120),
    logo,
    issued: month,
    expires: month.nullable(),
    credentialId: text(120),
    url: optionalUrl,
  })
  .strict()
  .superRefine((item, ctx) => {
    if (item.expires && item.expires < item.issued) {
      ctx.addIssue({ code: 'custom', path: ['expires'], message: 'A validade é anterior à data' });
    }
  });

export const SkillSchema = z
  .object({
    id,
    visible: z.boolean(),
    name: text(60).min(1, 'Obrigatório'),
    level: z.number().int().min(1).max(5).nullable(),
  })
  .strict();

export const SkillCategorySchema = z
  .object({
    id,
    visible: z.boolean(),
    name: localized(60),
    items: z.array(SkillSchema).max(60),
  })
  .strict();

export const ProjectLinkSchema = z.object({ label: localized(40), url: httpUrl }).strict();

export const ProjectItemSchema = z
  .object({
    id,
    visible: z.boolean(),
    title: localized(120),
    description: localized(4000),
    image: mediaId,
    technologies,
    links: z.array(ProjectLinkSchema).max(5),
  })
  .strict();

export const CEFR_LEVELS = /** @type {const} */ (['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'native']);

export const LanguageItemSchema = z
  .object({
    id,
    visible: z.boolean(),
    name: localized(40),
    level: localized(80),
    cefr: z.enum(CEFR_LEVELS).nullable(),
  })
  .strict();

const uniqueIds = (items, ctx) => {
  const seen = new Set();
  items.forEach((item, i) => {
    if (seen.has(item.id))
      ctx.addIssue({ code: 'custom', path: [i, 'id'], message: 'Identificador repetido' });
    seen.add(item.id);
  });
};

const list = (schema, max) => z.array(schema).max(max).superRefine(uniqueIds);

export const ExperienceSchema = z.object({ items: list(ExperienceItemSchema, 60) }).strict();
export const EducationSchema = z.object({ items: list(EducationItemSchema, 30) }).strict();
export const CertificationsSchema = z.object({ items: list(CertificationItemSchema, 80) }).strict();
export const SkillsSchema = z.object({ categories: list(SkillCategorySchema, 20) }).strict();
export const ProjectsSchema = z.object({ items: list(ProjectItemSchema, 40) }).strict();
export const LanguagesSchema = z.object({ items: list(LanguageItemSchema, 20) }).strict();

export const SectionSettingSchema = z
  .object({ id: z.enum(SECTION_IDS), visible: z.boolean() })
  .strict();

export const CvSettingSchema = z
  .object({
    /** 'generated': PDF gerado dos dados; 'uploaded': PDF enviado no painel de administração;
     *  'hidden': sem CV (nem botão no site nem ficheiro em /cv/). */
    mode: z.enum(['generated', 'uploaded', 'hidden']),
    file: z
      .string()
      .regex(new RegExp(`^cv-(${LANGS.join('|')})-[a-f0-9]{16}\\.pdf$`))
      .nullable(),
  })
  .strict();

export const SettingsSchema = z
  .object({
    sections: z
      .array(SectionSettingSchema)
      .length(SECTION_IDS.length)
      .refine(
        (s) => new Set(s.map((x) => x.id)).size === SECTION_IDS.length,
        'Cada secção tem de aparecer uma vez',
      ),
    seo: z
      .object({
        title: localized(70),
        description: localized(170),
        ogImage: mediaId,
        indexable: z.boolean(),
      })
      .strict(),
    social: z
      .object({
        email: z.union([z.email('Email inválido').max(200), z.literal('')]),
        /** Campo acrescentado depois (em falta = sem telefone). */
        phone: z
          .string()
          .trim()
          .max(30)
          .regex(/^(\+?[0-9][0-9 ().-]{5,28})?$/, 'Telefone inválido')
          .default(''),
        linkedin: optionalUrl,
        github: optionalUrl,
        website: optionalUrl,
      })
      .strict(),
    accent: z
      .object({
        light: z.string().regex(HEX_COLOR_RE, 'Cor inválida (#rrggbb)'),
        dark: z.string().regex(HEX_COLOR_RE, 'Cor inválida (#rrggbb)'),
      })
      .strict(),
    /** CV por língua (as línguas acrescentadas depois têm default: PDF gerado). */
    cv: z
      .object(
        Object.fromEntries(
          LANGS.map((l) => [
            l,
            l === 'pt'
              ? CvSettingSchema
              : CvSettingSchema.default({ mode: 'generated', file: null }),
          ]),
        ),
      )
      .strict(),
    /** Línguas ativas além do PT, pela ordem do seletor (campo acrescentado depois: em falta = EN). */
    languages: z
      .array(z.enum(EXTRA_LANGS))
      .max(EXTRA_LANGS.length)
      .refine((l) => new Set(l).size === l.length, 'Língua repetida')
      .default(DEFAULT_EXTRA_LANGS),
    /** Aspeto do site público (campo acrescentado depois: em falta = design original). */
    design: z
      .object({ layout: z.enum(DESIGNS), animations: z.boolean() })
      .strict()
      .default({ layout: 'classic', animations: true }),
  })
  .strict()
  .superRefine((s, ctx) => {
    // Só as línguas ativas: uma desligada pode ficar com uma escolha antiga incompleta.
    for (const lang of siteLangs(s)) {
      if (s.cv[lang].mode === 'uploaded' && !s.cv[lang].file) {
        ctx.addIssue({
          code: 'custom',
          path: ['cv', lang, 'file'],
          message: 'Falta enviar o PDF',
        });
      }
    }
  });

/** Schema do conteúdo (rascunho ou publicado) de cada domínio. */
export const CONTENT_SCHEMAS = {
  profile: ProfileSchema,
  experience: ExperienceSchema,
  education: EducationSchema,
  certifications: CertificationsSchema,
  skills: SkillsSchema,
  projects: ProjectsSchema,
  languages: LanguagesSchema,
  settings: SettingsSchema,
};

/** Ficheiro de um domínio em data/. */
export const contentFileSchema = (domain) =>
  z
    .object({
      schemaVersion: z.literal(1),
      version: z.number().int().min(1),
      updatedAt: z.string(),
      publishedAt: z.string().nullable(),
      draft: CONTENT_SCHEMAS[domain],
      published: CONTENT_SCHEMAS[domain],
    })
    .strict();

export const ContentUpdateSchema = z
  .object({ version: z.number().int().min(1), draft: z.unknown() })
  .strict();

// ---------------------------------------------------------------------------- Media e mensagens

export const MediaItemSchema = z
  .object({
    id: z.string().regex(MEDIA_ID_RE),
    createdAt: z.string(),
    originalName: text(200),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    /** Larguras geradas: ficheiros media/<id>-<w>.webp */
    widths: z.array(z.number().int().positive()).min(1).max(8),
    alt: localized(200),
    /** Num recorte: a imagem original (campo acrescentado depois). */
    source: mediaId.default(null),
  })
  .strict();

const CROP_SUFFIX = / - recorte$/;

/**
 * Recortes feitos antes de se guardar a origem: liga-os à original pelo nome («Foto - recorte» → «Foto.png»),
 * só quando há uma única imagem anterior com esse nome.
 */
function migrateCrops(raw) {
  if (!Array.isArray(raw?.items)) return raw;
  const base = (m) => String(m?.originalName).replace(/\.[a-z0-9]+$/i, '');
  const items = raw.items.map((m) => {
    if (!m || 'source' in m || !CROP_SUFFIX.test(m.originalName)) return m;
    const name = m.originalName.replace(/( - recorte)+$/, '');
    const from = raw.items.filter((o) => base(o) === name && o.createdAt < m.createdAt);
    return from.length === 1 ? { ...m, source: from[0].id } : m;
  });
  return { ...raw, items };
}

export const MediaFileSchema = z.preprocess(
  migrateCrops,
  z
    .object({
      schemaVersion: z.literal(1),
      version: z.number().int().min(1),
      items: z.array(MediaItemSchema).max(500),
    })
    .strict(),
);

export const MediaUpdateSchema = z.object({ alt: localized(200) }).strict();

/** Recorte de uma imagem, em frações da largura/altura (0–1): cria uma imagem nova. */
const fraction = z.number().min(0).max(1);
export const MediaCropSchema = z
  .object({ x: fraction, y: fraction, width: fraction.positive(), height: fraction.positive() })
  .strict()
  .refine((c) => c.x + c.width <= 1.001 && c.y + c.height <= 1.001, 'Recorte fora da imagem');

/**
 * Disponibilidade do site público (data/site-status.json). Fica fora do conteúdo (sem rascunho/publicar,
 * efeito imediato) e fora do backup: é um estado de operação, não conteúdo. Sem ficheiro = site ligado.
 */
export const SiteStatusSchema = z
  .object({
    schemaVersion: z.literal(1),
    version: z.number().int().min(0),
    online: z.boolean(),
    changedAt: z.string().datetime().nullable(),
  })
  .strict();

export const SiteStatusUpdateSchema = z
  .object({ version: z.number().int().min(0), online: z.boolean() })
  .strict();

export const ContactInputSchema = z
  .object({
    name: text(100).min(2, 'Indica o teu nome'),
    email: z.email('Email inválido').max(200),
    message: text(5000).min(10, 'A mensagem é demasiado curta'),
    lang: z.enum(LANGS),
    /** Honeypot: tem de vir vazio. */
    website: z.string().max(200).optional(),
    /** Momento em que o formulário foi mostrado (ms). */
    t: z.number().int().positive(),
  })
  .strict();

export const MessageSchema = z
  .object({
    id: z.string().regex(/^[a-f0-9]{16}$/),
    createdAt: z.string(),
    name: text(100),
    email: z.string().max(200),
    message: text(5000),
    lang: z.enum(LANGS),
    read: z.boolean(),
  })
  .strict();

export const MessagesFileSchema = z
  .object({
    schemaVersion: z.literal(1),
    version: z.number().int().min(1),
    items: z.array(MessageSchema),
  })
  .strict();

export const MessageUpdateSchema = z.object({ read: z.boolean() }).strict();

/**
 * Valida e devolve { success, data } ou { success:false, errors:[{path, message}] }.
 * @param {z.ZodType} schema
 * @param {unknown} value
 */
export function validate(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return { success: true, data: result.data };
  return {
    success: false,
    errors: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
  };
}

/** Ids de imagens referidas por um conteúdo (para não apagar imagens em uso). */
export function mediaRefs(domain, content) {
  if (domain === 'profile') return content.photo ? [content.photo] : [];
  if (domain === 'projects') return content.items.map((p) => p.image).filter(Boolean);
  if (domain === 'settings') return content.seo.ogImage ? [content.seo.ogImage] : [];
  if (domain === 'experience' || domain === 'education' || domain === 'certifications') {
    return content.items.map((x) => x.logo).filter(Boolean);
  }
  return [];
}

/**
 * Textos por traduzir numa língua: campos com texto em PT e vazios nessa língua (todos os domínios do
 * conteúdo, exceto os textos alternativos das imagens, que têm um valor por omissão).
 * @param {Record<string, any>} content rascunho ou publicado, por domínio
 * @param {string} lang
 * @returns {number}
 */
export function missingTranslations(content, lang) {
  let n = 0;
  const isLocalized = (o) =>
    typeof o.pt === 'string' && Object.keys(o).every((k) => LANGS.includes(k));
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    if (isLocalized(v)) {
      if (v.pt.trim() && !v[lang]?.trim()) n++;
      return;
    }
    // Itens ocultos não aparecem no site: não contam.
    if (v.visible === false) return;
    Object.values(v).forEach(walk);
  };
  for (const domain of CONTENT_DOMAINS) walk(content[domain]);
  return n;
}
