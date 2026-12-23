/**
 * Recorte de uma imagem da biblioteca. O recorte é feito no servidor a partir da maior versão
 * guardada e dá uma imagem nova (a original fica na biblioteca, para poder voltar atrás).
 */
import { useState } from 'react';
import Cropper from 'react-easy-crop';
import { Box, Button, Group, Modal, SegmentedControl, Slider, Stack, Text } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { IconArrowBackUp } from '@tabler/icons-react';
import { mediaPick, mediaUrl } from '@sm/shared/content.js';
import { api } from '../api.js';
import { reportError } from '../ContentContext.jsx';

export const ASPECTS = {
  1: { label: '1:1', value: 1 },
  '4/5': { label: '4:5 (retrato)', value: 4 / 5 },
  '4/3': { label: '4:3', value: 4 / 3 },
  '16/9': { label: '16:9', value: 16 / 9 },
};

/**
 * @param {{ item: any, opened: boolean, onClose: () => void, onCropped: (item: any) => void,
 *           onRestore?: () => void, aspect?: keyof typeof ASPECTS }} props `onRestore`: só num recorte.
 */
export function CropModal({ item, opened, onClose, onCropped, onRestore, aspect: initial = '1' }) {
  const [aspect, setAspect] = useState(initial);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState(null);
  const [saving, setSaving] = useState(false);
  // No telemóvel: ecrã inteiro e área de recorte mais alta (arrastar e beliscar para o zoom).
  const mobile = useMediaQuery('(max-width: 48em)');

  async function save() {
    if (!area) return;
    setSaving(true);
    try {
      // Percentagens do react-easy-crop → frações (0–1), limitadas à imagem.
      const f = (v) => Math.min(1, Math.max(0, v / 100));
      const out = await api.post(`/media/${item.id}/crop`, {
        x: f(area.x),
        y: f(area.y),
        width: f(area.width),
        height: f(area.height),
      });
      onCropped(out);
      onClose();
    } catch (err) {
      reportError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title="Recortar imagem"
      size="lg"
      centered
      fullScreen={mobile}
    >
      <Stack>
        <SegmentedControl
          value={aspect}
          onChange={setAspect}
          aria-label="Proporção"
          fullWidth
          data={Object.entries(ASPECTS).map(([value, a]) => ({
            value,
            label: mobile ? a.label.replace(' (retrato)', '') : a.label,
          }))}
        />
        <Box
          pos="relative"
          h={mobile ? '55vh' : 360}
          bg="dark.7"
          style={{ borderRadius: 8, overflow: 'hidden' }}
        >
          <Cropper
            image={mediaUrl(item.id, mediaPick(item, 1024))}
            crop={crop}
            zoom={zoom}
            minZoom={1}
            maxZoom={4}
            aspect={ASPECTS[aspect].value}
            objectFit="contain"
            showGrid
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(pct) => setArea(pct)}
          />
        </Box>
        <Stack gap={4}>
          <Text size="sm" id="crop-zoom">
            Zoom
          </Text>
          <Slider
            aria-labelledby="crop-zoom"
            min={1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={setZoom}
            label={(v) => `${v.toFixed(1)}×`}
          />
        </Stack>
        <Text size="xs" c="dimmed">
          Arrasta para escolher a zona; usa a roda do rato, dois dedos ou o zoom para aproximar. É
          criada uma imagem nova: a original continua em Imagens.
        </Text>
        <Group justify="space-between" gap="xs">
          {onRestore && (
            <Button
              variant="subtle"
              px="xs"
              leftSection={<IconArrowBackUp size={16} />}
              disabled={saving}
              onClick={() => {
                onRestore();
                onClose();
              }}
            >
              Repor original
            </Button>
          )}
          <Group ml="auto" gap="xs" wrap="nowrap">
            <Button variant="default" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={save} loading={saving} disabled={!area}>
              Recortar
            </Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  );
}
