/** Campos reutilizados nos formulários: as línguas ativas lado a lado, mês, markdown com pré-visualização, imagem. */
import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Image,
  Input,
  SegmentedControl,
  SimpleGrid,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { IconCrop, IconPhoto, IconTrash, IconX } from '@tabler/icons-react';
import { renderMarkdown } from '@sm/shared/markdown.js';
import { mediaPick, mediaUrl } from '@sm/shared/content.js';
import { MediaPickerModal } from './MediaPickerModal.jsx';
import { CropModal } from './CropModal.jsx';
import { useLangs } from '../ContentContext.jsx';

const LANG_LABEL = (lang) => lang.toUpperCase();
/** Colunas no computador: uma por língua, até duas (com mais, passam para a linha seguinte). */
const cols = (langs) => ({ base: 1, md: Math.min(langs.length, 2) });

/** Texto nas línguas ativas (lado a lado no computador, um por baixo do outro no telemóvel). */
export function LocalizedInput({
  label,
  value,
  onChange,
  errors = {},
  path,
  multiline,
  maxLength,
  required,
  description,
  langs: forced,
}) {
  const Field = multiline ? Textarea : TextInput;
  const active = useLangs();
  const langs = forced ?? active;
  return (
    <Input.Wrapper label={label} description={description} required={required}>
      <SimpleGrid cols={cols(langs)} spacing="xs" mt={4}>
        {langs.map((lang) => (
          <Field
            key={lang}
            aria-label={`${label} (${LANG_LABEL(lang)})`}
            leftSection={
              <Badge size="xs" variant="light">
                {LANG_LABEL(lang)}
              </Badge>
            }
            leftSectionWidth={44}
            value={value[lang] ?? ''}
            maxLength={maxLength}
            autosize={multiline || undefined}
            minRows={multiline ? 2 : undefined}
            error={errors[`${path}.${lang}`]}
            onChange={(e) => onChange({ ...value, [lang]: e.currentTarget.value })}
          />
        ))}
      </SimpleGrid>
    </Input.Wrapper>
  );
}

/** Markdown nas línguas ativas, com separador Editar / Pré-visualizar. */
export function LocalizedMarkdown({ label, value, onChange, errors = {}, path, maxLength = 8000 }) {
  const [mode, setMode] = useState('edit');
  const langs = useLangs();
  return (
    <Input.Wrapper
      label={
        <Group gap="xs" component="span">
          {label}
          <Text span size="xs" c="dimmed">
            (markdown: **negrito**, *itálico*, - listas, [link](https://…))
          </Text>
        </Group>
      }
    >
      <SegmentedControl
        mt={4}
        size="xs"
        value={mode}
        onChange={setMode}
        data={[
          { value: 'edit', label: 'Editar' },
          { value: 'preview', label: 'Pré-visualizar' },
        ]}
      />
      <SimpleGrid cols={cols(langs)} spacing="xs" mt="xs">
        {langs.map((lang) =>
          mode === 'edit' ? (
            <Textarea
              key={lang}
              aria-label={`${label} (${LANG_LABEL(lang)})`}
              label={LANG_LABEL(lang)}
              autosize
              minRows={4}
              maxRows={18}
              maxLength={maxLength}
              value={value[lang] ?? ''}
              error={errors[`${path}.${lang}`]}
              onChange={(e) => onChange({ ...value, [lang]: e.currentTarget.value })}
            />
          ) : (
            <Card key={lang} withBorder padding="sm">
              <Text size="xs" fw={700} c="dimmed" mb={4}>
                {LANG_LABEL(lang)}
              </Text>
              {/* HTML seguro: markdown-it com html desligado e links filtrados. */}
              <div
                className="md-preview"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(value[lang]) }}
              />
            </Card>
          ),
        )}
      </SimpleGrid>
    </Input.Wrapper>
  );
}

/** Mês AAAA-MM (texto, porque o input type="month" não existe no Firefox nem no Safari). */
export function MonthInput({
  label,
  value,
  onChange,
  error,
  required,
  nullable,
  nullLabel = 'Atual',
}) {
  return (
    <Group align="flex-end" gap="xs" wrap="nowrap">
      <TextInput
        label={label}
        placeholder="AAAA-MM"
        inputMode="numeric"
        maxLength={7}
        required={required}
        value={value ?? ''}
        disabled={nullable && value === null}
        error={error}
        style={{ flex: 1 }}
        onChange={(e) => {
          let v = e.currentTarget.value.replace(/[^\d-]/g, '');
          if (/^\d{5,}$/.test(v)) v = `${v.slice(0, 4)}-${v.slice(4, 6)}`;
          onChange(v);
        }}
      />
      {nullable && (
        <Button
          variant={value === null ? 'filled' : 'default'}
          onClick={() => onChange(value === null ? '' : null)}
          aria-pressed={value === null}
        >
          {nullLabel}
        </Button>
      )}
    </Group>
  );
}

/**
 * Escolha de uma imagem da biblioteca (ou envio de uma nova), com recorte. `cropAspect` é a proporção
 * proposta ao recortar ('1', '4/5', '4/3', '16/9').
 */
export function MediaField({
  label,
  value,
  onChange,
  media,
  onUploaded,
  error,
  description,
  cropAspect = '1',
  children,
}) {
  const [open, setOpen] = useState(false);
  const [cropping, setCropping] = useState(false);
  const item = value ? media.find((m) => m.id === value) : null;
  // Num recorte, a imagem original (se ainda estiver na biblioteca).
  const source = item?.source ? media.find((m) => m.id === item.source) : null;
  return (
    <Input.Wrapper label={label} description={description} error={error}>
      <Group mt={4} align="center">
        <Box
          data-testid="media-thumb"
          w={96}
          h={96}
          bg="var(--mantine-color-default-hover)"
          style={{ borderRadius: 8, overflow: 'hidden', display: 'grid', placeItems: 'center' }}
        >
          {item ? (
            <Image
              src={mediaUrl(item.id, mediaPick(item, 320))}
              alt={item.alt.pt}
              w={96}
              h={96}
              fit="cover"
            />
          ) : (
            <IconPhoto size={32} opacity={0.4} aria-hidden />
          )}
        </Box>
        {/* Numa só linha; se não couber ao lado da miniatura (telemóvel), passa inteira para baixo. */}
        <Group gap="xs" wrap="nowrap">
          <Button
            variant="default"
            size="sm"
            leftSection={<IconPhoto size={16} />}
            onClick={() => setOpen(true)}
          >
            {item ? 'Trocar' : 'Escolher imagem'}
          </Button>
          {item && (
            <Button
              variant="default"
              size="sm"
              leftSection={<IconCrop size={16} />}
              onClick={() => setCropping(true)}
            >
              Recortar
            </Button>
          )}
          {item && (
            <ActionIcon
              variant="subtle"
              color="red"
              size="lg"
              aria-label="Remover imagem"
              title="Remover imagem"
              onClick={() => onChange(null)}
            >
              <IconTrash size={18} />
            </ActionIcon>
          )}
        </Group>
      </Group>
      {children}
      {/* Montado só quando aberto: cada recorte começa do zero. */}
      {item && cropping && (
        <CropModal
          opened
          item={item}
          aspect={cropAspect}
          onClose={() => setCropping(false)}
          onRestore={source ? () => onChange(source.id) : undefined}
          onCropped={(m) => {
            onUploaded?.(m);
            onChange(m.id);
          }}
        />
      )}
      <MediaPickerModal
        opened={open}
        onClose={() => setOpen(false)}
        media={media}
        onUploaded={onUploaded}
        onPick={(id) => {
          onChange(id);
          setOpen(false);
        }}
      />
    </Input.Wrapper>
  );
}

export function RemoveButton({ onClick, label = 'Remover' }) {
  return (
    <ActionIcon variant="subtle" color="red" onClick={onClick} aria-label={label}>
      <IconX size={16} />
    </ActionIcon>
  );
}
