import { useState } from 'react';
import {
  FileButton,
  Button,
  Group,
  Image,
  Modal,
  SimpleGrid,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { IconUpload } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { mediaPick, mediaUrl } from '@sm/shared/content.js';
import { api } from '../api.js';
import { reportError } from '../ContentContext.jsx';

export const ACCEPT = 'image/jpeg,image/png,image/webp';

/** Envia uma imagem; devolve o item de media criado ou null. */
export async function uploadImage(file) {
  if (!file) return null;
  if (file.size > 10 * 1024 * 1024) {
    notifications.show({ color: 'red', message: 'A imagem tem mais de 10 MB.' });
    return null;
  }
  try {
    const item = await api.upload('/media', file);
    notifications.show({ color: 'teal', message: 'Imagem enviada' });
    return item;
  } catch (err) {
    reportError(err);
    return null;
  }
}

export function MediaPickerModal({ opened, onClose, media, onPick, onUploaded }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal opened={opened} onClose={onClose} title="Escolher imagem" size="lg">
      <Group mb="md">
        <FileButton
          accept={ACCEPT}
          onChange={async (file) => {
            setBusy(true);
            const item = await uploadImage(file);
            setBusy(false);
            if (item) {
              onUploaded?.(item);
              onPick(item.id);
            }
          }}
        >
          {(props) => (
            <Button {...props} loading={busy} leftSection={<IconUpload size={16} />}>
              Enviar nova imagem
            </Button>
          )}
        </FileButton>
        <Text size="xs" c="dimmed">
          JPEG, PNG ou WebP até 10 MB. Os metadados (EXIF) são removidos.
        </Text>
      </Group>
      {media.length === 0 ? (
        <Text c="dimmed">Ainda não há imagens.</Text>
      ) : (
        <SimpleGrid cols={{ base: 2, sm: 4 }}>
          {media.map((m) => (
            <UnstyledButton
              key={m.id}
              onClick={() => onPick(m.id)}
              aria-label={`Escolher ${m.alt.pt || m.originalName}`}
              style={{ borderRadius: 8, overflow: 'hidden' }}
            >
              <Image src={mediaUrl(m.id, mediaPick(m, 320))} alt="" h={110} fit="cover" />
              <Text size="xs" truncate p={4}>
                {m.alt.pt || m.originalName}
              </Text>
            </UnstyledButton>
          ))}
        </SimpleGrid>
      )}
    </Modal>
  );
}
