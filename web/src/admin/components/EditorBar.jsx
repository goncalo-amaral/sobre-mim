import { Alert, Button, Group, Modal, Paper, Text } from '@mantine/core';
import { IconDeviceFloppy } from '@tabler/icons-react';

/** Barra fixa em baixo com Guardar / Anular e o aviso ao sair com alterações por guardar. */
export function EditorBar({ draft }) {
  const { changed, saving, save, reset, isDirty, discardDraft, errors, blocker } = draft;
  const errorCount = Object.keys(errors).length;
  return (
    <>
      {errorCount > 0 && (
        <Alert color="red" mt="md" title="Há campos por corrigir">
          {Object.entries(errors)
            .slice(0, 5)
            .map(([path, msg]) => (
              <div key={path}>
                <code>{path || 'geral'}</code>: {msg}
              </div>
            ))}
        </Alert>
      )}
      <Paper withBorder shadow="md" p="sm" mt="xl" pos="sticky" bottom={8} style={{ zIndex: 10 }}>
        <Group justify="space-between" gap="xs" wrap="nowrap">
          <Text size="xs" c="dimmed" visibleFrom="xs">
            {changed
              ? 'Alterações por guardar'
              : isDirty
                ? 'Rascunho guardado, por publicar'
                : 'Igual ao publicado'}
          </Text>
          <Group gap="xs" wrap="nowrap" ml="auto">
            {!changed && isDirty && (
              <Button variant="subtle" color="gray" size="sm" onClick={discardDraft}>
                Descartar
              </Button>
            )}
            {changed && (
              <Button variant="default" size="sm" onClick={reset}>
                Anular
              </Button>
            )}
            <Button
              leftSection={<IconDeviceFloppy size={18} />}
              size="sm"
              onClick={save}
              loading={saving}
              disabled={!changed}
            >
              Guardar rascunho
            </Button>
          </Group>
        </Group>
      </Paper>
      <Modal
        opened={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Alterações por guardar"
        centered
      >
        <Text mb="md">Se saíres agora, perdes as alterações que não guardaste.</Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => blocker.reset?.()}>
            Ficar
          </Button>
          <Button color="red" onClick={() => blocker.proceed?.()}>
            Sair sem guardar
          </Button>
        </Group>
      </Modal>
    </>
  );
}
