/** Escolha do design do site público (com um esquema de cada um) e das animações ao scroll. */
import { Anchor, Group, Paper, Radio, SimpleGrid, Stack, Switch, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { DESIGNS } from '@sm/shared/schema.js';

export const DESIGN_INFO = {
  classic: {
    label: 'Clássico',
    description: 'O design original: barra lateral, topo simples e cartões discretos.',
  },
  professional: {
    label: 'Profissional',
    description:
      'Barra lateral, topo destacado com fundo de cor, ícones nas secções e cronologia com linha.',
  },
  tech: {
    label: 'Tech',
    description:
      'Navegação no topo, fundo em grelha, letra monoespaçada e o topo numa janela de terminal.',
  },
  bento: {
    label: 'Bento',
    description:
      'Topo em mosaico (cargo atual, localização, principais competências) e secções em blocos.',
  },
  editorial: {
    label: 'Editorial',
    description: 'Nome em letra muito grande, secções numeradas e linhas finas, com pouca cor.',
  },
};

const A = 'var(--mantine-primary-color-filled)';
const M = 'var(--mantine-color-dimmed)';
const B = 'var(--mantine-color-default-border)';

/** Esquema (wireframe) de cada design, só para orientar a escolha. */
function Sketch({ design }) {
  const line = (x, y, w, c = M, h = 3) => (
    <rect key={`l${x}-${y}`} x={x} y={y} width={w} height={h} rx={1.5} fill={c} />
  );
  const box = (x, y, w, h, r = 4, fill = 'none', stroke = B) => (
    <rect key={`b${x}-${y}`} x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} />
  );
  const parts = {
    classic: (
      <>
        <rect x="0" y="0" width="30" height="100" fill={B} opacity="0.5" />
        {[12, 20, 28, 36].map((y) => line(6, y, 16))}
        {line(40, 14, 60, 'currentColor', 7)}
        {line(40, 26, 40, A)}
        <circle cx="138" cy="22" r="12" fill={A} opacity="0.7" />
        {box(40, 48, 54, 22)}
        {box(98, 48, 54, 22)}
        {box(40, 74, 54, 22)}
        {box(98, 74, 54, 22)}
      </>
    ),
    professional: (
      <>
        <rect x="0" y="0" width="30" height="100" fill={B} opacity="0.5" />
        {[12, 20, 28, 36].map((y) => line(6, y, 16))}
        {box(36, 6, 118, 38, 8, 'color-mix(in srgb, currentColor 6%, transparent)')}
        <rect x="36" y="6" width="60" height="38" rx="8" fill={A} opacity="0.18" />
        {line(44, 16, 50, 'currentColor', 6)}
        {line(44, 27, 32, A, 5)}
        <circle cx="136" cy="25" r="11" fill={A} opacity="0.7" stroke={A} />
        <rect x="38" y="52" width="8" height="8" rx="2" fill={A} opacity="0.5" />
        {line(50, 55, 30, 'currentColor')}
        <rect x="41" y="66" width="2" height="30" fill={A} />
        <circle cx="42" cy="70" r="3" fill="none" stroke={A} strokeWidth="2" />
        <circle cx="42" cy="88" r="3" fill="none" stroke={A} strokeWidth="2" />
        {box(52, 64, 102, 14)}
        {box(52, 82, 102, 14)}
      </>
    ),
    tech: (
      <>
        <defs>
          <pattern id="sk-grid" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M8 0H0V8" fill="none" stroke={B} strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="160" height="100" fill="url(#sk-grid)" />
        {line(6, 5, 24, 'currentColor')}
        {[60, 76, 92, 108].map((x) => line(x, 5, 12))}
        {box(8, 16, 104, 50, 4, 'var(--mantine-color-body)')}
        <rect x="8" y="16" width="104" height="8" rx="4" fill={B} />
        <circle cx="14" cy="20" r="1.6" fill="#ff5f57" />
        <circle cx="19" cy="20" r="1.6" fill="#febc2e" />
        <circle cx="24" cy="20" r="1.6" fill="#28c840" />
        {line(14, 30, 16, A)}
        {line(14, 38, 60, 'currentColor', 6)}
        {line(14, 49, 44, A)}
        {line(14, 57, 6, A, 5)}
        <rect x="122" y="22" width="28" height="28" rx="4" fill={A} opacity="0.6" />
        {line(8, 76, 6, A)}
        {line(17, 76, 30, 'currentColor')}
        <rect x="50" y="77" width="102" height="1" fill={B} />
        {box(8, 84, 70, 12, 2, 'none', A)}
        {box(82, 84, 70, 12, 2)}
      </>
    ),
    bento: (
      <>
        {line(6, 5, 24, 'currentColor')}
        {[60, 76, 92, 108].map((x) => line(x, 5, 12))}
        {box(6, 14, 108, 44, 7, 'color-mix(in srgb, currentColor 5%, transparent)')}
        {line(14, 24, 56, 'currentColor', 7)}
        {line(14, 36, 36, A)}
        {line(14, 46, 22, A, 6)}
        <rect x="118" y="14" width="36" height="44" rx="7" fill={A} opacity="0.55" />
        <rect x="6" y="62" width="34" height="18" rx="6" fill={A} />
        {box(44, 62, 34, 18, 6)}
        {box(82, 62, 72, 18, 6)}
        {[88, 104, 120, 136].map((x) => (
          <rect key={x} x={x} y="68" width="12" height="5" rx="2.5" fill={A} opacity="0.35" />
        ))}
        {box(6, 84, 148, 14, 6)}
      </>
    ),
    editorial: (
      <>
        {line(6, 5, 20, 'currentColor')}
        {[64, 78, 92, 106].map((x) => line(x, 5, 10))}
        <rect x="0" y="11" width="160" height="0.8" fill="currentColor" />
        {line(6, 20, 110, 'currentColor', 14)}
        {line(6, 38, 70, 'currentColor', 14)}
        <rect x="130" y="22" width="24" height="30" rx="1" fill={M} opacity="0.6" />
        {line(6, 58, 60, M, 4)}
        <rect x="0" y="66" width="160" height="1.5" fill="currentColor" />
        {line(6, 74, 8, A)}
        {line(6, 81, 34, 'currentColor', 6)}
        <rect x="56" y="76" width="98" height="0.8" fill={B} />
        {line(56, 81, 60)}
        <rect x="56" y="88" width="98" height="0.8" fill={B} />
        {line(56, 93, 44)}
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 160 100"
      width="100%"
      aria-hidden="true"
      style={{
        display: 'block',
        borderRadius: 6,
        background: 'var(--mantine-color-default-hover)',
      }}
    >
      {parts[design]}
    </svg>
  );
}

export function DesignPicker({ value, onChange }) {
  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="xs">
        Aspeto do site
      </Title>
      <Text size="sm" c="dimmed" mb="sm">
        Escolhe o design do site público. Guarda e abre a{' '}
        <Anchor component={Link} to="/preview/pt">
          pré-visualização
        </Anchor>{' '}
        para o ver com o teu conteúdo; só muda no site depois de publicar.
      </Text>
      <Radio.Group
        value={value.layout}
        onChange={(layout) => onChange({ ...value, layout })}
        aria-label="Design do site"
      >
        <SimpleGrid cols={{ base: 1, xs: 2, md: 3, xl: 5 }} spacing="sm">
          {DESIGNS.map((d) => (
            <Radio.Card
              key={d}
              value={d}
              radius="md"
              p="sm"
              aria-label={DESIGN_INFO[d].label}
              data-testid={`design-${d}`}
              style={{
                borderColor: value.layout === d ? 'var(--mantine-primary-color-filled)' : undefined,
                borderWidth: value.layout === d ? 2 : undefined,
              }}
            >
              <Stack gap={8}>
                <Sketch design={d} />
                <Group gap="xs" wrap="nowrap">
                  <Radio.Indicator size="sm" />
                  <Text fw={600}>{DESIGN_INFO[d].label}</Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {DESIGN_INFO[d].description}
                </Text>
              </Stack>
            </Radio.Card>
          ))}
        </SimpleGrid>
      </Radio.Group>
      <Switch
        mt="md"
        checked={value.animations}
        label="Animações ao fazer scroll (as secções aparecem suavemente)"
        description="Quem pede menos movimento no sistema nunca as vê."
        onChange={(ev) => onChange({ ...value, animations: ev.currentTarget.checked })}
      />
    </Paper>
  );
}
