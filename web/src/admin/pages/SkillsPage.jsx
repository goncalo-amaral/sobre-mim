import { useState } from 'react';
import {
  ActionIcon,
  Button,
  Group,
  NumberInput,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconPlus, IconTrash, IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import { useDraft } from '../useDraft.js';
import { useConfirm } from '../components/Confirm.jsx';
import { EditorBar } from '../components/EditorBar.jsx';
import { SortableList } from '../components/SortableList.jsx';
import { LocalizedInput } from '../components/Fields.jsx';
import { newId } from '../components/ItemForms.jsx';

export function SkillsPage() {
  const draft = useDraft('skills');
  const ask = useConfirm();
  const cats = draft.value.categories;
  const [open, setOpen] = useState(() => new Set());
  const setCats = (categories) => draft.setValue({ categories });
  const setCat = (i, patch) => setCats(cats.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const e = draft.errors;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Competências</Title>
        <Button
          leftSection={<IconPlus size={18} />}
          onClick={() => {
            const c = { id: newId('sk'), visible: true, name: { pt: '', en: '' }, items: [] };
            setCats([...cats, c]);
            setOpen((s) => new Set(s).add(c.id));
          }}
        >
          Acrescentar categoria
        </Button>
      </Group>
      <Text c="dimmed" size="sm">
        Categorias e competências podem ser reordenadas e escondidas. O nível (1–5) é opcional.
      </Text>
      <SortableList
        items={cats}
        getLabel={(c) => c.name.pt || 'categoria'}
        onChange={setCats}
        renderItem={(c, i) => {
          const expanded = open.has(c.id);
          return (
            <Stack gap="xs">
              <Group justify="space-between" wrap="wrap" gap="xs">
                <Button
                  variant="subtle"
                  color="gray"
                  px={4}
                  maw="100%"
                  className="cat-toggle"
                  leftSection={
                    expanded ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />
                  }
                  aria-expanded={expanded}
                  onClick={() =>
                    setOpen((s) => {
                      const n = new Set(s);
                      if (n.has(c.id)) n.delete(c.id);
                      else n.add(c.id);
                      return n;
                    })
                  }
                >
                  <Text fw={600} truncate>
                    {c.name.pt || '(sem nome)'}{' '}
                    <Text span c="dimmed" size="sm">
                      ({c.items.length})
                    </Text>
                  </Text>
                </Button>
                <Group gap={4} wrap="nowrap" ml="auto">
                  <Switch
                    checked={c.visible}
                    aria-label={`Mostrar categoria ${c.name.pt}`}
                    onChange={(ev) => setCat(i, { visible: ev.currentTarget.checked })}
                  />
                  <ActionIcon
                    color="red"
                    variant="subtle"
                    size="lg"
                    aria-label={`Apagar categoria ${c.name.pt}`}
                    onClick={async () => {
                      const ok = await ask({
                        title: 'Apagar categoria?',
                        message: `«${c.name.pt || 'Sem nome'}» e as suas competências saem da lista. Só fica definitivo quando guardares o rascunho.`,
                        confirmLabel: 'Apagar',
                        danger: true,
                      });
                      if (ok) setCats(cats.filter((_, j) => j !== i));
                    }}
                  >
                    <IconTrash size={18} />
                  </ActionIcon>
                </Group>
              </Group>
              {expanded && (
                <Stack gap="xs" pl="sm">
                  <LocalizedInput
                    label="Nome da categoria"
                    value={c.name}
                    path={`categories.${i}.name`}
                    errors={e}
                    onChange={(name) => setCat(i, { name })}
                  />
                  <SortableList
                    items={c.items}
                    getLabel={(s) => s.name || 'competência'}
                    onChange={(items) => setCat(i, { items })}
                    renderItem={(s, k) => {
                      const setSkill = (patch) =>
                        setCat(i, {
                          items: c.items.map((x, j) => (j === k ? { ...x, ...patch } : x)),
                        });
                      return (
                        <Group gap="xs" wrap="wrap">
                          <TextInput
                            aria-label="Competência"
                            placeholder="Competência"
                            value={s.name}
                            error={e[`categories.${i}.items.${k}.name`]}
                            onChange={(ev) => setSkill({ name: ev.currentTarget.value })}
                            style={{ flex: '1 1 160px' }}
                          />
                          <NumberInput
                            aria-label="Nível (1 a 5)"
                            placeholder="Nível"
                            min={1}
                            max={5}
                            w={90}
                            value={s.level ?? ''}
                            onChange={(v) => setSkill({ level: v === '' ? null : Number(v) })}
                          />
                          <Switch
                            checked={s.visible}
                            aria-label={`Mostrar ${s.name}`}
                            onChange={(ev) => setSkill({ visible: ev.currentTarget.checked })}
                          />
                          <ActionIcon
                            color="red"
                            variant="subtle"
                            size="lg"
                            aria-label={`Apagar ${s.name}`}
                            onClick={() => setCat(i, { items: c.items.filter((_, j) => j !== k) })}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      );
                    }}
                  />
                  <Button
                    variant="default"
                    size="xs"
                    leftSection={<IconPlus size={14} />}
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() =>
                      setCat(i, {
                        items: [
                          ...c.items,
                          { id: newId('s'), visible: true, name: '', level: null },
                        ],
                      })
                    }
                  >
                    Acrescentar competência
                  </Button>
                </Stack>
              )}
            </Stack>
          );
        }}
      />
      <EditorBar draft={draft} />
    </Stack>
  );
}
