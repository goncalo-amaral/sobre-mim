/**
 * Disponibilidade do site público: ligar/desligar com efeito imediato (sem rascunho nem Publicar).
 * Desligado, o site responde 503 "temporariamente indisponível"; o painel de administração continua a funcionar.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Anchor,
  Button,
  Group,
  List,
  Modal,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconWorldOff } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { useContent, reportError } from '../ContentContext.jsx';
import { api } from '../api.js';

const when = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : null;

/** Aviso no topo de todas as páginas do painel de administração enquanto o site estiver desligado. */
export function OfflineBanner() {
  const { state } = useContent();
  const st = state?.siteStatus;
  if (!st || st.online) return null;
  return (
    <Alert
      color="red"
      variant="light"
      icon={<IconWorldOff size={20} />}
      title="O site público está desligado"
      mb="md"
      role="status"
    >
      Quem visita vê «Site temporariamente indisponível»
      {st.changedAt ? ` (desde ${when(st.changedAt)})` : ''}.{' '}
      <Anchor component={Link} to="/configuracoes" inherit>
        Voltar a ligar em Configurações
      </Anchor>
    </Alert>
  );
}

export function SiteStatusCard() {
  const { state, setSiteStatus, reload } = useContent();
  const st = state.siteStatus;
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function change(online) {
    setBusy(true);
    try {
      const out = await api.put('/site-status', { online, version: st.version });
      setSiteStatus(out);
      notifications.show({
        color: online ? 'teal' : 'orange',
        message: online ? 'O site público está ligado.' : 'O site público foi desligado.',
      });
      setConfirm(false);
    } catch (err) {
      reportError(err, reload);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="xs">
        Disponibilidade do site
      </Title>
      {st.online ? (
        <Stack gap="sm" align="flex-start">
          <Text size="sm">
            O site público está <strong>ligado</strong>. Para manutenção ou pausas curtas, pode
            desligá-lo: o efeito é imediato e não precisa de Publicar.
          </Text>
          <Button color="red" variant="light" onClick={() => setConfirm(true)}>
            Desligar o site
          </Button>
        </Stack>
      ) : (
        <Stack gap="sm" align="flex-start">
          <Text size="sm">
            O site público está <strong>desligado</strong>
            {st.changedAt ? ` desde ${when(st.changedAt)}` : ''}.
          </Text>
          <Button color="teal.8" loading={busy} onClick={() => change(true)}>
            Ligar o site
          </Button>
        </Stack>
      )}

      <Modal opened={confirm} onClose={() => setConfirm(false)} title="Desligar o site público?">
        <Stack gap="sm">
          <Text size="sm">Enquanto estiver desligado:</Text>
          <List size="sm" spacing={4}>
            <List.Item>
              As páginas, as imagens, o CV e o sitemap respondem «Site temporariamente indisponível»
              (503) e o formulário de contacto não aceita mensagens.
            </List.Item>
            <List.Item>
              O painel de administração e a pré-visualização continuam a funcionar.
            </List.Item>
            <List.Item>
              Imagens e PDF já abertos podem ficar até 4 h na cache dos browsers e da Cloudflare.
            </List.Item>
            <List.Item>
              Se ficar desligado durante semanas, o site começa a sair dos resultados do Google.
            </List.Item>
          </List>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
            <Button color="red" loading={busy} onClick={() => change(false)}>
              Desligar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  );
}
