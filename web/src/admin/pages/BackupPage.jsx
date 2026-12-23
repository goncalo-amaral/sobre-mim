import { useRef, useState } from 'react';
import { Alert, Button, FileButton, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconDownload, IconUpload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { api } from '../api.js';
import { useContent, reportError } from '../ContentContext.jsx';
import { useConfirm } from '../components/Confirm.jsx';

const MAX = 90 * 1024 * 1024;

export function BackupPage() {
  const { reload } = useContent();
  const [busy, setBusy] = useState(null);
  const ask = useConfirm();
  const resetFile = useRef(null);

  async function download() {
    setBusy('export');
    try {
      const res = await api.download('/backup/export');
      const blob = await res.blob();
      const name =
        /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] ||
        'sobre-mim.zip';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  }

  async function restore(file) {
    if (!file) return;
    resetFile.current?.(); // para se poder escolher outra vez o mesmo ficheiro
    if (file.size > MAX) {
      notifications.show({ color: 'red', message: 'O ficheiro tem mais de 90 MB.' });
      return;
    }
    const ok = await ask({
      title: 'Importar backup?',
      message: `«${file.name}» substitui TODOS os dados atuais: conteúdo, imagens e mensagens. É guardada uma cópia antes.`,
      confirmLabel: 'Importar e substituir',
      danger: true,
    });
    if (!ok) return;
    setBusy('import');
    try {
      const out = await api.upload('/backup/import', file);
      await reload();
      notifications.show({
        color: 'teal',
        title: 'Backup importado',
        message: `Cópia do estado anterior: history/pre-import/${out.snapshot}`,
        autoClose: 10000,
      });
    } catch (err) {
      reportError(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Stack>
      <Title order={2}>Backup e restauro</Title>
      <Paper withBorder p="md">
        <Title order={3} size="h4">
          Exportar
        </Title>
        <Text size="sm" c="dimmed" my="xs">
          Descarrega um .zip com todos os dados (rascunhos, publicado, mensagens) e as imagens. O
          ficheiro não fica guardado no servidor.
        </Text>
        <Button
          leftSection={<IconDownload size={18} />}
          onClick={download}
          loading={busy === 'export'}
        >
          Exportar .zip
        </Button>
      </Paper>
      <Paper withBorder p="md">
        <Title order={3} size="h4">
          Importar
        </Title>
        <Text size="sm" c="dimmed" my="xs">
          O .zip (até 90 MB) é todo validado antes de substituir alguma coisa. O estado atual é
          guardado antes.
        </Text>
        <Alert color="orange" mb="sm">
          A importação substitui tudo, incluindo as mensagens recebidas depois da exportação.
        </Alert>
        <Group>
          <FileButton resetRef={resetFile} accept="application/zip,.zip" onChange={restore}>
            {(props) => (
              <Button
                {...props}
                color="orange"
                leftSection={<IconUpload size={18} />}
                loading={busy === 'import'}
              >
                Importar .zip
              </Button>
            )}
          </FileButton>
        </Group>
      </Paper>
    </Stack>
  );
}
