import { useEffect, useState } from 'react';
import { Button, Group, Paper, Select, Stack, Table, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMediaQuery } from '@mantine/hooks';
import { CONTENT_DOMAINS } from '@sm/shared/schema.js';
import { api } from '../api.js';
import { useContent, reportError } from '../ContentContext.jsx';
import { DOMAIN_LABELS } from '../Layout.jsx';
import { useConfirm } from '../components/Confirm.jsx';

const stampToDate = (id) =>
  new Date(
    id.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\d{3})Z$/, '$1-$2-$3T$4:$5:$6.$7Z'),
  );
const fmt = (d) => d.toLocaleString('pt-PT', { dateStyle: 'medium', timeStyle: 'medium' });

const ACTIONS = {
  'content.save': 'Guardou o rascunho',
  'content.discard': 'Descartou o rascunho',
  publish: 'Publicou',
  'history.restore': 'Repôs do histórico',
  'media.upload': 'Enviou imagem',
  'media.update': 'Alterou imagem',
  'media.delete': 'Apagou imagem',
  'media.crop': 'Recortou imagem',
  'site.online': 'Ligou o site',
  'site.offline': 'Desligou o site',
  'cv.upload': 'Enviou CV',
  'message.update': 'Alterou mensagem',
  'message.delete': 'Apagou mensagem',
  'backup.export': 'Exportou backup',
  'backup.import': 'Importou backup',
};

export function HistoryPage() {
  const { state, reload } = useContent();
  const ask = useConfirm();
  const [domain, setDomain] = useState('profile');
  const [versions, setVersions] = useState([]);
  const [audit, setAudit] = useState([]);
  // No telemóvel o registo é uma lista (a tabela de 4 colunas não cabe).
  const narrow = useMediaQuery('(max-width: 36em)');
  const detail = (a) =>
    [
      a.domain ? DOMAIN_LABELS[a.domain] : '',
      a.domains ? a.domains.map((d) => DOMAIN_LABELS[d]).join(', ') : '',
      a.name ?? '',
    ]
      .filter(Boolean)
      .join(' ');

  useEffect(() => {
    api.get(`/history/${domain}`).then(setVersions).catch(reportError);
  }, [domain, state]);
  useEffect(() => {
    api.get('/audit').then(setAudit).catch(reportError);
  }, [state]);

  async function restore(id) {
    const ok = await ask({
      title: 'Repor esta versão?',
      message: `O rascunho de «${DOMAIN_LABELS[domain]}» passa a ser a versão de ${fmt(stampToDate(id))}. O site só muda quando publicares.`,
      confirmLabel: 'Repor',
    });
    if (!ok) return;
    try {
      await api.post(`/history/${domain}/${id}/restore`, { version: state.versions[domain] });
      await reload();
      notifications.show({ color: 'teal', message: 'Versão reposta no rascunho.' });
    } catch (err) {
      reportError(err, reload);
    }
  }

  return (
    <Stack>
      <Title order={2}>Histórico</Title>
      <Paper withBorder p="md">
        <Group justify="space-between" mb="sm">
          <Title order={3} size="h4">
            Versões anteriores
          </Title>
          <Select
            aria-label="Secção"
            data={CONTENT_DOMAINS.map((d) => ({ value: d, label: DOMAIN_LABELS[d] }))}
            value={domain}
            onChange={(v) => v && setDomain(v)}
            allowDeselect={false}
          />
        </Group>
        <Text size="sm" c="dimmed" mb="sm">
          Antes de cada alteração é guardada a versão anterior (as últimas 30 de cada secção). Repor
          traz o rascunho dessa versão.
        </Text>
        {versions.length === 0 ? (
          <Text>Sem versões anteriores.</Text>
        ) : (
          <Table striped>
            <Table.Tbody>
              {versions.map((v) => (
                <Table.Tr key={v.id}>
                  <Table.Td>{fmt(stampToDate(v.id))}</Table.Td>
                  <Table.Td ta="right">
                    <Button size="xs" variant="default" onClick={() => restore(v.id)}>
                      Repor no rascunho
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>
      <Paper withBorder p="md">
        <Title order={3} size="h4" mb="sm">
          Registo de alterações
        </Title>
        {narrow ? (
          <Stack gap={0}>
            {audit.map((a, i) => (
              <div key={i} className="audit-row">
                <Group justify="space-between" gap="xs" wrap="nowrap">
                  <Text fw={600} size="sm">
                    {ACTIONS[a.action] ?? a.action}
                  </Text>
                  <Text size="xs" c="dimmed" ta="right">
                    {fmt(new Date(a.ts))}
                  </Text>
                </Group>
                {detail(a) && <Text size="sm">{detail(a)}</Text>}
                <Text size="xs" c="dimmed">
                  {a.ip}
                </Text>
              </div>
            ))}
          </Stack>
        ) : (
          <Table.ScrollContainer minWidth={500}>
            <Table striped>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Quando</Table.Th>
                  <Table.Th>O quê</Table.Th>
                  <Table.Th>Detalhe</Table.Th>
                  <Table.Th>IP</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {audit.map((a, i) => (
                  <Table.Tr key={i}>
                    <Table.Td>{fmt(new Date(a.ts))}</Table.Td>
                    <Table.Td>{ACTIONS[a.action] ?? a.action}</Table.Td>
                    <Table.Td>
                      <Text size="xs">{detail(a)}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" c="dimmed">
                        {a.ip}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Paper>
    </Stack>
  );
}
