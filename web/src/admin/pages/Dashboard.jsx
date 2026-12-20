import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Anchor, Badge, Card, Group, List, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { api } from '../api.js';
import { useContent } from '../ContentContext.jsx';
import { DOMAIN_LABELS } from '../Layout.jsx';

const fmt = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function Dashboard() {
  const { state } = useContent();
  const [dash, setDash] = useState(null);
  useEffect(() => {
    api
      .get('/dashboard')
      .then(setDash)
      .catch(() => {});
  }, [state]);

  return (
    <Stack>
      <Title order={2}>Início</Title>
      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Card withBorder>
          <Text size="sm" c="dimmed">
            Última publicação
          </Text>
          <Text fw={700} size="lg" data-testid="last-published">
            {fmt(dash?.publishedAt)}
          </Text>
          <Text size="xs" c="dimmed">
            Último rascunho: {fmt(dash?.updatedAt)}
          </Text>
        </Card>
        <Card withBorder component={Link} to="/mensagens" style={{ textDecoration: 'none' }}>
          <Text size="sm" c="dimmed">
            Mensagens por ler
          </Text>
          <Group gap="xs">
            <Text fw={700} size="lg" data-testid="unread-count">
              {dash?.messages.unread ?? '—'}
            </Text>
            {dash?.messages.unread > 0 && <Badge color="orange">novas</Badge>}
          </Group>
          <Text size="xs" c="dimmed">
            {dash?.messages.total ?? 0} no total
          </Text>
        </Card>
        <Card withBorder>
          <Text size="sm" c="dimmed">
            Por publicar
          </Text>
          <Text fw={700} size="lg">
            {state.dirty.length
              ? `${state.dirty.length} secç${state.dirty.length === 1 ? 'ão' : 'ões'}`
              : 'Nada'}
          </Text>
          {state.dirty.length > 0 && (
            <List size="xs">
              {state.dirty.map((d) => (
                <List.Item key={d}>{DOMAIN_LABELS[d]}</List.Item>
              ))}
            </List>
          )}
        </Card>
      </SimpleGrid>
      <Text size="sm" c="dimmed">
        As alterações ficam em rascunho até carregares em <b>Publicar</b>. Usa{' '}
        <Anchor href="/admin/preview/pt" target="_blank">
          Pré-visualizar
        </Anchor>{' '}
        para veres o rascunho como vai ficar.
      </Text>
    </Stack>
  );
}
