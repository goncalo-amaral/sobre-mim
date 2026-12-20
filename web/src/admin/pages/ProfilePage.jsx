import { Paper, Stack, TextInput, Title } from '@mantine/core';
import { useDraft } from '../useDraft.js';
import { useContent } from '../ContentContext.jsx';
import { EditorBar } from '../components/EditorBar.jsx';
import { LocalizedInput, LocalizedMarkdown, MediaField } from '../components/Fields.jsx';

export function ProfilePage() {
  const draft = useDraft('profile');
  const { state, setMedia } = useContent();
  const p = draft.value;
  const set = (patch) => draft.setValue({ ...p, ...patch });
  const e = draft.errors;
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
            description="Quadrada de preferência (é mostrada num círculo). O texto alternativo edita-se em Imagens."
            value={p.photo}
            media={state.media}
            onUploaded={(m) => setMedia((list) => [m, ...list])}
            error={e.photo}
            onChange={(photo) => set({ photo })}
          />
        </Stack>
      </Paper>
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
        </Stack>
      </Paper>
      <EditorBar draft={draft} />
    </Stack>
  );
}
