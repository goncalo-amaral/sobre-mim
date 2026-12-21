/** Formulários de um item de cada lista (o item é editado numa janela e aplicado à lista). */
import {
  Group,
  Select,
  Stack,
  TagsInput,
  TextInput,
  Button,
  Paper,
  SimpleGrid,
} from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { CEFR_LEVELS } from '@sm/shared/schema.js';
import {
  LocalizedInput,
  LocalizedMarkdown,
  MediaField,
  MonthInput,
  RemoveButton,
} from './Fields.jsx';

const L = () => ({ pt: '', en: '' });

export function ExperienceForm({ item, set, errors, media, onUploaded }) {
  return (
    <Stack>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput
          label="Entidade"
          required
          value={item.organization}
          error={errors.organization}
          onChange={(e) => set({ organization: e.currentTarget.value })}
        />
        <TextInput
          label="Site da entidade"
          placeholder="https://"
          value={item.url}
          error={errors.url}
          onChange={(e) => set({ url: e.currentTarget.value })}
        />
      </SimpleGrid>
      <MediaField
        label="Logótipo"
        description="Opcional. Fica ao lado do nome, num quadrado com fundo branco."
        value={item.logo ?? null}
        media={media}
        onUploaded={onUploaded}
        error={errors.logo}
        onChange={(logo) => set({ logo })}
      />
      <LocalizedInput
        label="Cargo"
        value={item.role}
        path="role"
        errors={errors}
        onChange={(role) => set({ role })}
      />
      <LocalizedInput
        label="Local"
        value={item.location}
        path="location"
        errors={errors}
        onChange={(location) => set({ location })}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <MonthInput
          label="Início"
          required
          value={item.start}
          error={errors.start}
          onChange={(start) => set({ start })}
        />
        <MonthInput
          label="Fim"
          nullable
          value={item.end}
          error={errors.end}
          onChange={(end) => set({ end })}
        />
      </SimpleGrid>
      <LocalizedMarkdown
        label="Descrição"
        value={item.description}
        path="description"
        errors={errors}
        onChange={(description) => set({ description })}
      />
      <TagsInput
        label="Tecnologias"
        description="Enter para acrescentar"
        value={item.technologies}
        onChange={(technologies) => set({ technologies })}
        maxTags={30}
        clearable
      />
    </Stack>
  );
}

export function EducationForm({ item, set, errors, media, onUploaded }) {
  return (
    <Stack>
      <TextInput
        label="Instituição"
        required
        value={item.institution}
        error={errors.institution}
        onChange={(e) => set({ institution: e.currentTarget.value })}
      />
      <MediaField
        label="Logótipo"
        description="Opcional. Fica ao lado do nome, num quadrado com fundo branco."
        value={item.logo ?? null}
        media={media}
        onUploaded={onUploaded}
        error={errors.logo}
        onChange={(logo) => set({ logo })}
      />
      <LocalizedInput
        label="Curso / grau"
        value={item.degree}
        path="degree"
        errors={errors}
        onChange={(degree) => set({ degree })}
      />
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <MonthInput
          label="Início"
          required
          value={item.start}
          error={errors.start}
          onChange={(start) => set({ start })}
        />
        <MonthInput
          label="Fim"
          nullable
          value={item.end}
          error={errors.end}
          onChange={(end) => set({ end })}
          nullLabel="A decorrer"
        />
      </SimpleGrid>
      <LocalizedMarkdown
        label="Descrição"
        value={item.description}
        path="description"
        errors={errors}
        onChange={(description) => set({ description })}
        maxLength={2000}
      />
    </Stack>
  );
}

export function CertificationForm({ item, set, errors, media, onUploaded }) {
  return (
    <Stack>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <TextInput
          label="Nome"
          required
          value={item.name}
          error={errors.name}
          onChange={(e) => set({ name: e.currentTarget.value })}
        />
        <TextInput
          label="Entidade"
          value={item.issuer}
          error={errors.issuer}
          onChange={(e) => set({ issuer: e.currentTarget.value })}
        />
        <MonthInput
          label="Data"
          required
          value={item.issued}
          error={errors.issued}
          onChange={(issued) => set({ issued })}
        />
        <MonthInput
          label="Validade"
          nullable
          nullLabel="Sem validade"
          value={item.expires}
          error={errors.expires}
          onChange={(expires) => set({ expires })}
        />
        <TextInput
          label="ID da credencial"
          value={item.credentialId}
          error={errors.credentialId}
          onChange={(e) => set({ credentialId: e.currentTarget.value })}
        />
        <TextInput
          label="Link de verificação"
          placeholder="https://"
          value={item.url}
          error={errors.url}
          onChange={(e) => set({ url: e.currentTarget.value })}
        />
      </SimpleGrid>
      <MediaField
        label="Logótipo"
        description="Opcional. Fica ao lado do nome, num quadrado com fundo branco."
        value={item.logo ?? null}
        media={media}
        onUploaded={onUploaded}
        error={errors.logo}
        onChange={(logo) => set({ logo })}
      />
    </Stack>
  );
}

export function ProjectForm({ item, set, errors, media, onUploaded }) {
  const links = item.links;
  return (
    <Stack>
      <LocalizedInput
        label="Título"
        value={item.title}
        path="title"
        errors={errors}
        onChange={(title) => set({ title })}
      />
      <LocalizedMarkdown
        label="Descrição"
        value={item.description}
        path="description"
        errors={errors}
        onChange={(description) => set({ description })}
        maxLength={4000}
      />
      <MediaField
        cropAspect="16/9"
        label="Imagem"
        value={item.image}
        media={media}
        onUploaded={onUploaded}
        error={errors.image}
        onChange={(image) => set({ image })}
      />
      <TagsInput
        label="Tecnologias"
        value={item.technologies}
        onChange={(technologies) => set({ technologies })}
        maxTags={30}
        clearable
      />
      <Stack gap="xs">
        {links.map((l, i) => (
          <Paper key={i} withBorder p="xs">
            <Group align="flex-start" wrap="nowrap">
              <Stack gap="xs" style={{ flex: 1 }}>
                <TextInput
                  label="Endereço"
                  placeholder="https://"
                  value={l.url}
                  error={errors[`links.${i}.url`]}
                  onChange={(e) =>
                    set({
                      links: links.map((x, j) =>
                        j === i ? { ...x, url: e.currentTarget.value } : x,
                      ),
                    })
                  }
                />
                <LocalizedInput
                  label="Texto do link"
                  value={l.label}
                  path={`links.${i}.label`}
                  errors={errors}
                  onChange={(label) =>
                    set({ links: links.map((x, j) => (j === i ? { ...x, label } : x)) })
                  }
                />
              </Stack>
              <RemoveButton
                label="Remover link"
                onClick={() => set({ links: links.filter((_, j) => j !== i) })}
              />
            </Group>
          </Paper>
        ))}
        {links.length < 5 && (
          <Button
            variant="default"
            size="xs"
            leftSection={<IconPlus size={14} />}
            onClick={() => set({ links: [...links, { label: L(), url: '' }] })}
            style={{ alignSelf: 'flex-start' }}
          >
            Acrescentar link
          </Button>
        )}
      </Stack>
    </Stack>
  );
}

export function LanguageForm({ item, set, errors }) {
  return (
    <Stack>
      <LocalizedInput
        label="Idioma"
        value={item.name}
        path="name"
        errors={errors}
        onChange={(name) => set({ name })}
      />
      <LocalizedInput
        label="Nível (texto)"
        description="Ex.: Avançado / Advanced"
        value={item.level}
        path="level"
        errors={errors}
        onChange={(level) => set({ level })}
      />
      <Select
        label="Nível QECR (opcional)"
        clearable
        data={CEFR_LEVELS.map((c) => ({ value: c, label: c === 'native' ? 'Nativo' : c }))}
        value={item.cefr}
        onChange={(cefr) => set({ cefr })}
      />
    </Stack>
  );
}

const month = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** Configuração de cada lista: item novo, título e subtítulo na lista, formulário. */
export const LIST_DOMAINS = {
  experience: {
    title: 'Experiência profissional',
    singular: 'experiência',
    key: 'items',
    create: () => ({
      id: newId('exp'),
      visible: true,
      organization: '',
      url: '',
      logo: null,
      role: L(),
      location: L(),
      start: month(),
      end: null,
      description: L(),
      technologies: [],
    }),
    label: (x) => `${x.role.pt || '(sem cargo)'} — ${x.organization || '?'}`,
    sub: (x) => `${x.start} – ${x.end ?? 'atual'}`,
    Form: ExperienceForm,
  },
  education: {
    title: 'Formação académica',
    singular: 'formação',
    key: 'items',
    create: () => ({
      id: newId('edu'),
      visible: true,
      institution: '',
      logo: null,
      degree: L(),
      start: month(),
      end: null,
      description: L(),
    }),
    label: (x) => `${x.degree.pt || '(sem curso)'} — ${x.institution || '?'}`,
    sub: (x) => `${x.start} – ${x.end ?? 'a decorrer'}`,
    Form: EducationForm,
  },
  certifications: {
    title: 'Certificações',
    singular: 'certificação',
    key: 'items',
    create: () => ({
      id: newId('cert'),
      visible: true,
      name: '',
      issuer: '',
      logo: null,
      issued: month(),
      expires: null,
      credentialId: '',
      url: '',
    }),
    label: (x) => x.name || '(sem nome)',
    sub: (x) => `${x.issuer} · ${x.issued}${x.expires ? ` → ${x.expires}` : ''}`,
    Form: CertificationForm,
  },
  projects: {
    title: 'Projetos',
    singular: 'projeto',
    key: 'items',
    create: () => ({
      id: newId('proj'),
      visible: true,
      title: L(),
      description: L(),
      image: null,
      technologies: [],
      links: [],
    }),
    label: (x) => x.title.pt || '(sem título)',
    sub: (x) => x.technologies.join(', '),
    Form: ProjectForm,
  },
  languages: {
    title: 'Idiomas',
    singular: 'idioma',
    key: 'items',
    create: () => ({ id: newId('lang'), visible: true, name: L(), level: L(), cefr: null }),
    label: (x) => x.name.pt || '(sem nome)',
    sub: (x) => [x.level.pt, x.cefr].filter(Boolean).join(' · '),
    Form: LanguageForm,
  },
};
