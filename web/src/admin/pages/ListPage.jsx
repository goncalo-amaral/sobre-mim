import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Stack,
  Switch,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import {
  CertificationItemSchema,
  EducationItemSchema,
  ExperienceItemSchema,
  LanguageItemSchema,
  ProjectItemSchema,
} from '@sm/shared/schema.js';
import { useDraft } from '../useDraft.js';
import { useContent } from '../ContentContext.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { EditorBar } from '../components/EditorBar.jsx';
import { SortableList } from '../components/SortableList.jsx';
import { ItemModal } from '../components/ItemModal.jsx';
import { LIST_DOMAINS } from '../components/ItemForms.jsx';

const ITEM_SCHEMAS = {
  experience: ExperienceItemSchema,
  education: EducationItemSchema,
  certifications: CertificationItemSchema,
  projects: ProjectItemSchema,
  languages: LanguageItemSchema,
};

/** Lista genérica (experiência, formação, certificações, projetos, idiomas). */
export function ListPage({ domain }) {
  const cfg = LIST_DOMAINS[domain];
  const draft = useDraft(domain);
  const ask = useConfirm();
  const { state, setMedia } = useContent();
  const items = draft.value.items;
  const [editing, setEditing] = useState(null); // { item, index } (index -1 = novo)

  const setItems = (next) => draft.setValue({ ...draft.value, items: next });
  const { Form } = cfg;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>{cfg.title}</Title>
        <Button
          leftSection={<IconPlus size={18} />}
          onClick={() => setEditing({ item: cfg.create(), index: -1 })}
        >
          Acrescentar {cfg.singular}
        </Button>
      </Group>
      <Text c="dimmed" size="sm">
        Arrasta (ou usa ↑/↓) para mudar a ordem no site. O interruptor mostra ou esconde cada item.
      </Text>
      {items.length === 0 ? (
        <Text>Ainda não há nada aqui.</Text>
      ) : (
        <SortableList
          items={items}
          getLabel={cfg.label}
          onChange={setItems}
          renderItem={(item, i) => (
            <Group justify="space-between" wrap="wrap" gap="xs">
              <div style={{ minWidth: 0, flex: '1 1 11rem' }}>
                <Text fw={600} truncate>
                  {cfg.label(item)}
                </Text>
                <Text size="xs" c="dimmed" truncate>
                  {cfg.sub(item)}
                </Text>
                {Object.keys(draft.errors).some((p) => p.startsWith(`items.${i}.`)) && (
                  <Badge color="red" size="xs">
                    com erros
                  </Badge>
                )}
              </div>
              <Group gap={4} wrap="nowrap" ml="auto">
                <Tooltip label={item.visible ? 'Visível no site' : 'Escondido'}>
                  <Switch
                    checked={item.visible}
                    aria-label={`Mostrar ${cfg.label(item)}`}
                    onChange={(e) =>
                      setItems(
                        items.map((x, j) =>
                          j === i ? { ...x, visible: e.currentTarget.checked } : x,
                        ),
                      )
                    }
                  />
                </Tooltip>
                <ActionIcon
                  variant="subtle"
                  size="lg"
                  aria-label={`Editar ${cfg.label(item)}`}
                  onClick={() => setEditing({ item, index: i })}
                >
                  <IconEdit size={18} />
                </ActionIcon>
                <ActionIcon
                  variant="subtle"
                  color="red"
                  size="lg"
                  aria-label={`Apagar ${cfg.label(item)}`}
                  onClick={async () => {
                    const ok = await ask({
                      title: `Apagar ${cfg.singular}?`,
                      message: `«${cfg.label(item)}» sai da lista. Só fica definitivo quando guardares o rascunho.`,
                      confirmLabel: 'Apagar',
                      danger: true,
                    });
                    if (ok) setItems(items.filter((_, j) => j !== i));
                  }}
                >
                  <IconTrash size={18} />
                </ActionIcon>
              </Group>
            </Group>
          )}
        />
      )}

      <ItemModal
        opened={Boolean(editing)}
        title={editing?.index === -1 ? `Nova ${cfg.singular}` : `Editar ${cfg.singular}`}
        item={editing?.item ?? null}
        schema={ITEM_SCHEMAS[domain]}
        onClose={() => setEditing(null)}
        onApply={(item) => {
          setItems(
            editing.index === -1
              ? [...items, item]
              : items.map((x, j) => (j === editing.index ? item : x)),
          );
          setEditing(null);
        }}
      >
        {(p) => (
          <Form {...p} media={state.media} onUploaded={(m) => setMedia((list) => [m, ...list])} />
        )}
      </ItemModal>

      <EditorBar draft={draft} />
    </Stack>
  );
}
