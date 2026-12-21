import {
  Anchor,
  Box,
  Group,
  Image,
  Input,
  Paper,
  Radio,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { Link } from 'react-router-dom';
import { mediaPick, mediaUrl } from '@sm/shared/content.js';
import { ageOn, currentDay } from '@sm/shared/format.js';
import { useDraft } from '../useDraft.js';
import { useContent } from '../ContentContext.jsx';
import { EditorBar } from '../components/EditorBar.jsx';
import { LocalizedInput, LocalizedMarkdown, MediaField } from '../components/Fields.jsx';

/** Forma da foto em cada design, quando fica "Do design". */
const DESIGN_SHAPE = {
  classic: 'circle',
  professional: 'circle',
  tech: 'rounded',
  bento: 'fill',
  editorial: 'portrait',
};

const SHAPES = {
  auto: 'Do design',
  circle: 'Redonda',
  rounded: 'Cantos arredondados',
  square: 'Quadrada',
  portrait: 'Retrato (4:5)',
};

/** Raio e proporção de cada forma (só para as miniaturas do painel). */
const SHAPE_STYLE = {
  circle: { borderRadius: '50%', aspectRatio: '1' },
  rounded: { borderRadius: '14%', aspectRatio: '1' },
  square: { borderRadius: 0, aspectRatio: '1' },
  portrait: { borderRadius: 6, aspectRatio: '4 / 5' },
  fill: { borderRadius: 6, aspectRatio: '1' },
};

function PhotoShapePicker({ value, onChange, photo, layout }) {
  const designShape = DESIGN_SHAPE[layout] ?? 'circle';
  return (
    <Radio.Group value={value} onChange={onChange} label="Forma da fotografia">
      <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="xs" mt={6}>
        {Object.entries(SHAPES).map(([id, label]) => {
          const shape = id === 'auto' ? designShape : id;
          return (
            <Radio.Card key={id} value={id} p="xs" radius="md" data-testid={`shape-${id}`}>
              <Stack gap={6} align="center">
                <Box w={64} style={{ ...SHAPE_STYLE[shape], overflow: 'hidden' }}>
                  {photo ? (
                    <Image
                      src={mediaUrl(photo.id, mediaPick(photo, 320))}
                      alt=""
                      w="100%"
                      h="100%"
                      fit="cover"
                    />
                  ) : (
                    <Box w="100%" h="100%" bg="var(--mantine-color-default-hover)" />
                  )}
                </Box>
                <Group gap={6} wrap="nowrap">
                  <Radio.Indicator size="xs" />
                  <Text size="sm" fw={500}>
                    {label}
                  </Text>
                </Group>
                {id === 'auto' && (
                  <Text size="xs" c="dimmed" ta="center">
                    {designShape === 'fill' ? 'enche o bloco' : SHAPES[designShape].toLowerCase()}
                  </Text>
                )}
              </Stack>
            </Radio.Card>
          );
        })}
      </SimpleGrid>
    </Radio.Group>
  );
}

export function ProfilePage() {
  const draft = useDraft('profile');
  const { state, setMedia } = useContent();
  const p = draft.value;
  const set = (patch) => draft.setValue({ ...p, ...patch });
  const e = draft.errors;
  const layout = state.draft.settings.design?.layout ?? 'classic';
  const shape = p.photoShape ?? 'auto';
  const photoItem = p.photo ? state.media.find((m) => m.id === p.photo) : null;
  // Proporção proposta ao recortar: a da forma que se vê no site.
  const cropAspect =
    shape === 'portrait' || (shape === 'auto' && DESIGN_SHAPE[layout] === 'portrait') ? '4/5' : '1';
  return (
    <Stack>
      <Title order={2}>Perfil</Title>
      <Paper withBorder p="md">
        <Stack>
          <Title order={3} size="h4">
            Topo da página
          </Title>
          <TextInput
            label="Nome"
            required
            value={p.name}
            error={e.name}
            onChange={(ev) => set({ name: ev.currentTarget.value })}
          />
          <LocalizedInput
            label="Título profissional"
            value={p.headline}
            path="headline"
            errors={e}
            onChange={(headline) => set({ headline })}
            maxLength={120}
          />
          <LocalizedInput
            label="Frase curta"
            description="Enter ou Shift+Enter muda de linha (a mudança aparece no site e no PDF)."
            value={p.tagline}
            path="tagline"
            errors={e}
            onChange={(tagline) => set({ tagline })}
            multiline
            maxLength={240}
          />
          <LocalizedInput
            label="Localização"
            value={p.location}
            path="location"
            errors={e}
            onChange={(location) => set({ location })}
            maxLength={80}
          />
          <MediaField
            label="Fotografia"
            description="Usa Recortar para escolher a zona da foto. O texto alternativo edita-se em Imagens."
            value={p.photo}
            media={state.media}
            cropAspect={cropAspect}
            onUploaded={(m) => setMedia((list) => [m, ...list])}
            error={e.photo}
            onChange={(photo) => set({ photo })}
          />
          <PhotoShapePicker
            value={shape}
            onChange={(photoShape) => set({ photoShape })}
            photo={photoItem}
            layout={layout}
          />
        </Stack>
      </Paper>
      <PersonalCard
        value={p.personal}
        errors={e}
        onChange={(personal) => set({ personal: { ...p.personal, ...personal } })}
      />
      <Paper withBorder p="md">
        <Stack>
          <Title order={3} size="h4">
            Sobre mim
          </Title>
          <LocalizedMarkdown
            label="Texto"
            value={p.about}
            path="about"
            errors={e}
            onChange={(about) => set({ about })}
          />
          <Input.Wrapper label="Alinhamento do texto" description="No site e no CV em PDF.">
            <SegmentedControl
              mt={4}
              value={p.aboutAlign ?? 'justify'}
              onChange={(aboutAlign) => set({ aboutAlign })}
              data={[
                { value: 'justify', label: 'Justificado' },
                { value: 'left', label: 'Alinhado à esquerda' },
              ]}
            />
          </Input.Wrapper>
        </Stack>
      </Paper>
      <EditorBar draft={draft} />
    </Stack>
  );
}

/** Dados pessoais, todos opcionais (só aparece no site e no PDF o que estiver preenchido). */
function PersonalCard({ value, errors: e, onChange }) {
  const v = value ?? {
    birthDate: '',
    birthDisplay: 'hidden',
    nationality: { pt: '' },
    drivingLicence: { pt: '' },
  };
  const age =
    v.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(v.birthDate)
      ? ageOn(v.birthDate, currentDay())
      : null;
  return (
    <Paper withBorder p="md">
      <Stack>
        <div>
          <Title order={3} size="h4">
            Dados pessoais
          </Title>
          <Text size="sm" c="dimmed">
            Opcionais: só aparece no site e no CV em PDF o que preencheres. Email, telefone,
            LinkedIn, GitHub e outro site estão em{' '}
            <Anchor component={Link} to="/configuracoes">
              Configurações → Links e contacto
            </Anchor>
            .
          </Text>
        </div>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            type="date"
            label="Data de nascimento"
            value={v.birthDate}
            max={currentDay()}
            error={e['personal.birthDate']}
            description={age != null && age >= 0 ? `Idade hoje: ${age} anos` : undefined}
            onChange={(ev) => onChange({ birthDate: ev.currentTarget.value })}
          />
          <Input.Wrapper
            label="Mostrar no site e no PDF"
            description="Com “Só a idade”, a data nunca é publicada."
          >
            <SegmentedControl
              mt={4}
              fullWidth
              value={v.birthDisplay}
              onChange={(birthDisplay) => onChange({ birthDisplay })}
              data={[
                { value: 'hidden', label: 'Não mostrar' },
                { value: 'age', label: 'Só a idade' },
                { value: 'date', label: 'A data' },
              ]}
            />
          </Input.Wrapper>
        </SimpleGrid>
        <LocalizedInput
          label="Nacionalidade"
          value={v.nationality}
          path="personal.nationality"
          errors={e}
          maxLength={60}
          onChange={(nationality) => onChange({ nationality })}
        />
        <LocalizedInput
          label="Carta de condução"
          description="Ex.: Categoria B"
          value={v.drivingLicence}
          path="personal.drivingLicence"
          errors={e}
          maxLength={60}
          onChange={(drivingLicence) => onChange({ drivingLicence })}
        />
      </Stack>
    </Paper>
  );
}
