import { useEffect, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  FileButton,
  Group,
  Image,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconDeviceFloppy, IconTrash, IconUpload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { mediaPick, mediaUrl } from '@sm/shared/content.js';
import { api } from '../api.js';
import { useContent, useLangs, reportError } from '../ContentContext.jsx';
import { useConfirm } from '../components/Confirm.jsx';
import { ACCEPT, uploadImage } from '../components/MediaPickerModal.jsx';

function MediaCard({ item, onSaved, onDeleted }) {
  const [alt, setAlt] = useState(item.alt);
  const langs = useLangs();
  const ask = useConfirm();
  const changed = langs.some((l) => (alt[l] ?? '') !== (item.alt[l] ?? ''));
  useEffect(() => setAlt(item.alt), [item.alt]);
  return (
    <Card withBorder padding="sm">
      <Card.Section>
        <Image
          src={mediaUrl(item.id, mediaPick(item, 640))}
          alt={item.alt.pt}
          h={160}
          fit="cover"
        />
      </Card.Section>
      <Stack gap={6} mt="sm">
        <Group justify="space-between" wrap="nowrap">
          <Text size="xs" c="dimmed" truncate>
            {item.originalName} · {item.width}×{item.height}
          </Text>
          {item.usage?.length ? (
            <Badge size="xs">em uso</Badge>
          ) : (
            <Badge size="xs" color="gray">
              sem uso
            </Badge>
          )}
        </Group>
        {langs.map((l) => (
          <TextInput
            key={l}
            size="xs"
            label={`Texto alternativo (${l.toUpperCase()})`}
            value={alt[l] ?? ''}
            maxLength={200}
            onChange={(e) => setAlt({ ...alt, [l]: e.currentTarget.value })}
          />
        ))}
        <Group justify="space-between">
          <Button
            size="xs"
            leftSection={<IconDeviceFloppy size={14} />}
            disabled={!changed}
            onClick={async () => {
              try {
                onSaved(await api.patch(`/media/${item.id}`, { alt }));
                notifications.show({
                  color: 'teal',
                  message: 'Texto alternativo guardado (aparece no site na próxima publicação).',
                });
              } catch (err) {
                reportError(err);
              }
            }}
          >
            Guardar
          </Button>
          <ActionIcon
            color="red"
            variant="subtle"
            size="lg"
            aria-label={`Apagar ${item.originalName}`}
            disabled={item.usage?.length > 0}
            title={item.usage?.length ? 'Em uso: retira-a primeiro do conteúdo' : 'Apagar'}
            onClick={async () => {
              const ok = await ask({
                title: 'Apagar imagem?',
                message: `«${item.originalName}» é apagada de vez da biblioteca.`,
                confirmLabel: 'Apagar',
                danger: true,
              });
              if (!ok) return;
              try {
                await api.del(`/media/${item.id}`);
                onDeleted(item.id);
              } catch (err) {
                reportError(err);
              }
            }}
          >
            <IconTrash size={18} />
          </ActionIcon>
        </Group>
      </Stack>
    </Card>
  );
}

export function MediaPage() {
  const { setMedia } = useContent();
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => api.get('/media').then(setItems).catch(reportError);
  useEffect(() => {
    load();
  }, []);

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Imagens</Title>
        <FileButton
          accept={ACCEPT}
          onChange={async (file) => {
            setBusy(true);
            const item = await uploadImage(file);
            setBusy(false);
            if (item) {
              setItems((l) => [item, ...(l ?? [])]);
              setMedia((l) => [item, ...l]);
            }
          }}
        >
          {(props) => (
            <Button {...props} loading={busy} leftSection={<IconUpload size={18} />}>
              Enviar imagem
            </Button>
          )}
        </FileButton>
      </Group>
      <Text size="sm" c="dimmed">
        JPEG, PNG ou WebP até 10 MB. São criadas versões WebP em vários tamanhos e removidos os
        metadados (EXIF, GPS). Cada envio tem um nome novo: para trocar uma imagem, envia a nova e
        escolhe-a no conteúdo.
      </Text>
      {items && items.length === 0 && <Text>Ainda não há imagens.</Text>}
      <SimpleGrid cols={{ base: 1, xs: 2, md: 3, xl: 4 }}>
        {(items ?? []).map((m) => (
          <MediaCard
            key={m.id}
            item={m}
            onSaved={(next) => {
              setItems((l) => l.map((x) => (x.id === next.id ? next : x)));
              setMedia((l) => l.map((x) => (x.id === next.id ? { ...x, alt: next.alt } : x)));
            }}
            onDeleted={(id) => {
              setItems((l) => l.filter((x) => x.id !== id));
              setMedia((l) => l.filter((x) => x.id !== id));
            }}
          />
        ))}
      </SimpleGrid>
    </Stack>
  );
}
