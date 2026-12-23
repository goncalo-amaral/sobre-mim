import {
  Alert,
  Badge,
  Button,
  Checkbox,
  ColorInput,
  FileButton,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconUpload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { UI, LANG_NAME_PT } from '@sm/shared/i18n.js';
import { EXTRA_LANGS, missingTranslations, siteLangs } from '@sm/shared/schema.js';
import { useDraft } from '../useDraft.js';
import { useContent, reportError } from '../ContentContext.jsx';
import { api } from '../api.js';
import { EditorBar } from '../components/EditorBar.jsx';
import { SortableList } from '../components/SortableList.jsx';
import { LocalizedInput, MediaField } from '../components/Fields.jsx';
import { SiteStatusCard } from '../components/SiteStatus.jsx';
import { DesignPicker } from '../components/DesignPicker.jsx';

/** Contraste WCAG entre duas cores #rrggbb. */
export function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const BG = { light: '#fbfbf9', dark: '#0f1214' };
const HEX = /^#[0-9a-fA-F]{6}$/;

export function SettingsPage() {
  const draft = useDraft('settings');
  const { state, setMedia } = useContent();
  const s = draft.value;
  const e = draft.errors;
  const set = (patch) => draft.setValue({ ...s, ...patch });
  const langs = siteLangs(s);
  const cvOf = (lang) => s.cv[lang] ?? { mode: 'generated', file: null };

  async function uploadCv(lang, file) {
    if (!file) return;
    try {
      const { file: name } = await api.upload(`/cv/${lang}`, file);
      set({ cv: { ...s.cv, [lang]: { mode: 'uploaded', file: name } } });
      notifications.show({
        color: 'teal',
        message: 'PDF enviado. Guarda e publica para ficar no site.',
      });
    } catch (err) {
      reportError(err);
    }
  }

  return (
    <Stack>
      <Title order={2}>Configurações</Title>

      <SiteStatusCard />

      <DesignPicker
        value={s.design ?? { layout: 'classic', animations: true }}
        onChange={(design) => set({ design })}
      />

      <LanguagesCard
        value={s.languages ?? ['en']}
        content={{ ...state.draft, settings: s }}
        onChange={(languages) => set({ languages })}
      />

      <Paper withBorder p="md">
        <Title order={3} size="h4" mb="xs">
          Secções do site
        </Title>
        <Text size="sm" c="dimmed" mb="sm">
          Ordem e visibilidade das secções (o topo, com o nome e a foto, fica sempre em primeiro).
        </Text>
        <SortableList
          items={s.sections}
          getLabel={(x) => UI.pt.sections[x.id]}
          onChange={(sections) => set({ sections })}
          renderItem={(x, i) => (
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text fw={500} truncate>
                {UI.pt.sections[x.id]}
              </Text>
              <Switch
                checked={x.visible}
                label={x.visible ? 'Visível' : 'Escondida'}
                onChange={(ev) =>
                  set({
                    sections: s.sections.map((y, j) =>
                      j === i ? { ...y, visible: ev.currentTarget.checked } : y,
                    ),
                  })
                }
              />
            </Group>
          )}
        />
      </Paper>

      <Paper withBorder p="md">
        <Stack>
          <Title order={3} size="h4">
            SEO e partilha
          </Title>
          <LocalizedInput
            langs={langs}
            label="Título da página"
            description="Até 70 caracteres"
            value={s.seo.title}
            path="seo.title"
            errors={e}
            maxLength={70}
            onChange={(title) => set({ seo: { ...s.seo, title } })}
          />
          <LocalizedInput
            langs={langs}
            label="Descrição"
            description="Até 170 caracteres (resultados de pesquisa e partilhas)"
            value={s.seo.description}
            path="seo.description"
            errors={e}
            multiline
            maxLength={170}
            onChange={(description) => set({ seo: { ...s.seo, description } })}
          />
          <MediaField
            cropAspect="16/9"
            label="Imagem de partilha (Open Graph)"
            description="Opcional: recortada a 1200×630. Sem imagem, é gerada uma com o nome, o título e a foto."
            value={s.seo.ogImage}
            media={state.media}
            onUploaded={(m) => setMedia((list) => [m, ...list])}
            onChange={(ogImage) => set({ seo: { ...s.seo, ogImage } })}
          />
          <Switch
            checked={s.seo.indexable}
            label="Permitir que os motores de busca indexem o site"
            onChange={(ev) => set({ seo: { ...s.seo, indexable: ev.currentTarget.checked } })}
          />
        </Stack>
      </Paper>

      <Paper withBorder p="md">
        <Title order={3} size="h4" mb="sm">
          Links e contacto
        </Title>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label="Email (público)"
            type="email"
            value={s.social.email}
            error={e['social.email']}
            onChange={(ev) => set({ social: { ...s.social, email: ev.currentTarget.value } })}
          />
          <TextInput
            label="Telefone (público)"
            type="tel"
            placeholder="+351 …"
            value={s.social.phone ?? ''}
            error={e['social.phone']}
            onChange={(ev) => set({ social: { ...s.social, phone: ev.currentTarget.value } })}
          />
          <TextInput
            label="LinkedIn"
            placeholder="https://www.linkedin.com/in/…"
            value={s.social.linkedin}
            error={e['social.linkedin']}
            onChange={(ev) => set({ social: { ...s.social, linkedin: ev.currentTarget.value } })}
          />
          <TextInput
            label="GitHub"
            placeholder="https://github.com/…"
            value={s.social.github}
            error={e['social.github']}
            onChange={(ev) => set({ social: { ...s.social, github: ev.currentTarget.value } })}
          />
          <TextInput
            label="Outro site"
            placeholder="https://"
            value={s.social.website}
            error={e['social.website']}
            onChange={(ev) => set({ social: { ...s.social, website: ev.currentTarget.value } })}
          />
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md">
        <Title order={3} size="h4" mb="sm">
          Cores de destaque
        </Title>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          {['light', 'dark'].map((mode) => {
            const value = s.accent[mode];
            const ratio = HEX.test(value) ? contrast(value, BG[mode]) : null;
            return (
              <Stack key={mode} gap={4}>
                <ColorInput
                  label={mode === 'light' ? 'Tema claro' : 'Tema escuro'}
                  format="hex"
                  value={value}
                  error={e[`accent.${mode}`]}
                  onChange={(v) => set({ accent: { ...s.accent, [mode]: v } })}
                />
                {ratio !== null && (
                  <Text size="xs" c={ratio >= 4.5 ? 'teal' : 'red'}>
                    Contraste com o fundo: {ratio.toFixed(1)}:1{' '}
                    {ratio >= 4.5 ? '(AA)' : '— abaixo de 4,5:1, difícil de ler'}
                  </Text>
                )}
              </Stack>
            );
          })}
        </SimpleGrid>
      </Paper>

      <Paper withBorder p="md">
        <Title order={3} size="h4" mb="xs">
          CV em PDF
        </Title>
        <Text size="sm" c="dimmed" mb="sm">
          Por omissão, o PDF é gerado a partir dos dados do site ao publicar. Podes enviar um PDF
          teu para cada língua, ou ocultá-lo: o botão de descarregar sai do site e o ficheiro deixa
          de estar disponível.
        </Text>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          {langs.map((lang) => (
            <Stack key={lang} gap="xs">
              <Text fw={600}>{LANG_NAME_PT[lang]}</Text>
              <SegmentedControl
                aria-label={`CV em PDF: ${LANG_NAME_PT[lang]}`}
                value={cvOf(lang).mode}
                onChange={(mode) => set({ cv: { ...s.cv, [lang]: { ...cvOf(lang), mode } } })}
                data={[
                  { value: 'generated', label: 'Gerado' },
                  { value: 'uploaded', label: 'PDF enviado' },
                  { value: 'hidden', label: 'Oculto' },
                ]}
              />
              {cvOf(lang).mode === 'hidden' && (
                <Text size="xs" c="dimmed">
                  Sem CV para descarregar nesta língua.
                </Text>
              )}
              {cvOf(lang).mode === 'uploaded' && (
                <Group gap="xs">
                  <FileButton accept="application/pdf" onChange={(f) => uploadCv(lang, f)}>
                    {(props) => (
                      <Button
                        {...props}
                        variant="default"
                        size="xs"
                        leftSection={<IconUpload size={14} />}
                      >
                        {cvOf(lang).file ? 'Trocar PDF' : 'Enviar PDF'}
                      </Button>
                    )}
                  </FileButton>
                  <Text size="xs" c={cvOf(lang).file ? 'dimmed' : 'red'}>
                    {cvOf(lang).file ?? 'Falta enviar o PDF'}
                  </Text>
                </Group>
              )}
            </Stack>
          ))}
        </SimpleGrid>
        {langs.some((l) => e[`cv.${l}.file`]) ? (
          <Alert color="red" mt="sm">
            Falta enviar o PDF de uma das línguas.
          </Alert>
        ) : null}
      </Paper>

      <EditorBar draft={draft} />
    </Stack>
  );
}

/** Línguas do site: o PT é sempre o principal (em /); as outras ligam-se e desligam-se aqui. */
function LanguagesCard({ value, content, onChange }) {
  const toggle = (lang, on) =>
    onChange(EXTRA_LANGS.filter((l) => (l === lang ? on : value.includes(l))));
  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="xs">
        Idiomas do site
      </Title>
      <Text size="sm" c="dimmed" mb="sm">
        O português é o idioma principal (em /). Cada idioma ligado tem a sua página (/en/, /es/,
        …), o seu CV em PDF e aparece no seletor de idioma. Os textos fixos (títulos, botões,
        formulário) já vêm traduzidos; os teus textos escreves-os em cada formulário. Desligar um
        idioma não apaga os textos dele.
      </Text>
      <Stack gap="xs">
        <Group gap="xs">
          <Checkbox checked disabled label="Português" aria-describedby="lang-pt-main" />
          <Badge size="sm" variant="light" id="lang-pt-main">
            principal
          </Badge>
        </Group>
        {EXTRA_LANGS.map((lang) => {
          const on = value.includes(lang);
          const missing = on ? missingTranslations(content, lang) : 0;
          return (
            <Group key={lang} gap="xs">
              <Checkbox
                checked={on}
                label={LANG_NAME_PT[lang]}
                data-testid={`lang-${lang}`}
                onChange={(ev) => toggle(lang, ev.currentTarget.checked)}
              />
              {on && (
                <Badge size="sm" variant="light" color={missing ? 'orange' : 'teal'}>
                  {missing
                    ? `${missing} ${missing === 1 ? 'texto' : 'textos'} por traduzir`
                    : 'tudo traduzido'}
                </Badge>
              )}
            </Group>
          );
        })}
      </Stack>
    </Paper>
  );
}
