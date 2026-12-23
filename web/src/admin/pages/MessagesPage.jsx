import { useEffect, useState } from 'react';
import {
  Accordion,
  ActionIcon,
  Anchor,
  Badge,
  Group,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconMail, IconMailOpened, IconTrash } from '@tabler/icons-react';
import { api } from '../api.js';
import { reportError } from '../ContentContext.jsx';
import { useConfirm } from '../components/Confirm.jsx';

const fmt = (iso) =>
  new Date(iso).toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' });

export function MessagesPage() {
  const [items, setItems] = useState(null);
  const ask = useConfirm();
  useEffect(() => {
    api.get('/messages').then(setItems).catch(reportError);
  }, []);

  async function setRead(m, read) {
    try {
      const next = await api.patch(`/messages/${m.id}`, { read });
      setItems((l) => l.map((x) => (x.id === m.id ? next : x)));
    } catch (err) {
      reportError(err);
    }
  }

  async function remove(m) {
    const ok = await ask({
      title: 'Apagar mensagem?',
      message: `A mensagem de ${m.name} é apagada de vez.`,
      confirmLabel: 'Apagar',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/messages/${m.id}`);
      setItems((l) => l.filter((x) => x.id !== m.id));
    } catch (err) {
      reportError(err);
    }
  }

  return (
    <Stack>
      <Title order={2}>Mensagens</Title>
      {items && items.length === 0 && <Text>Ainda não há mensagens.</Text>}
      <Accordion
        variant="separated"
        onChange={(id) => {
          const m = items?.find((x) => x.id === id);
          if (m && !m.read) setRead(m, true);
        }}
      >
        {(items ?? []).map((m) => (
          <Accordion.Item key={m.id} value={m.id} data-testid="message">
            <Accordion.Control>
              <Group justify="space-between" wrap="nowrap">
                <div style={{ minWidth: 0 }}>
                  <Text fw={m.read ? 400 : 700} truncate>
                    {m.name}{' '}
                    {!m.read && (
                      <Badge size="xs" color="orange">
                        nova
                      </Badge>
                    )}
                  </Text>
                  <Text size="xs" c="dimmed" truncate>
                    {fmt(m.createdAt)} · {m.email} · {m.lang.toUpperCase()}
                  </Text>
                </div>
              </Group>
            </Accordion.Control>
            <Accordion.Panel>
              <Text style={{ whiteSpace: 'pre-wrap' }}>{m.message}</Text>
              <Group mt="md" justify="space-between">
                <Anchor
                  href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: contacto pelo site')}`}
                >
                  Responder por email
                </Anchor>
                <Group gap={4}>
                  <Tooltip label={m.read ? 'Marcar como não lida' : 'Marcar como lida'}>
                    <ActionIcon
                      variant="subtle"
                      size="lg"
                      aria-label={m.read ? 'Marcar como não lida' : 'Marcar como lida'}
                      onClick={() => setRead(m, !m.read)}
                    >
                      {m.read ? <IconMail size={18} /> : <IconMailOpened size={18} />}
                    </ActionIcon>
                  </Tooltip>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    size="lg"
                    aria-label="Apagar mensagem"
                    onClick={() => remove(m)}
                  >
                    <IconTrash size={18} />
                  </ActionIcon>
                </Group>
              </Group>
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion>
    </Stack>
  );
}
