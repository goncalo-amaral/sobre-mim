import { useState } from 'react';
import { NavLink as RouterLink, Outlet, useLocation } from 'react-router-dom';
import {
  ActionIcon,
  AppShell,
  Badge,
  Burger,
  Button,
  Center,
  Group,
  Loader,
  Menu,
  Modal,
  NavLink,
  ScrollArea,
  Stack,
  Text,
  Title,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import {
  IconArchive,
  IconBriefcase,
  IconCertificate,
  IconEye,
  IconHistory,
  IconHome,
  IconLanguage,
  IconLogout,
  IconMail,
  IconMoon,
  IconPhoto,
  IconRocket,
  IconSchool,
  IconSettings,
  IconSun,
  IconTools,
  IconUser,
  IconUserCircle,
  IconWorld,
  IconCode,
} from '@tabler/icons-react';
import { useContent, useLangs, reportError } from './ContentContext.jsx';
import { LANG_NATIVE } from '@sm/shared/i18n.js';
import { api } from './api.js';
import { accountUrl, logout, userInfo } from './auth.js';
import { NoAccess } from './NoAccess.jsx';
import { OfflineBanner } from './components/SiteStatus.jsx';

export const DOMAIN_LABELS = {
  profile: 'Perfil e sobre mim',
  experience: 'Experiência',
  education: 'Formação',
  certifications: 'Certificações',
  skills: 'Competências',
  projects: 'Projetos',
  languages: 'Idiomas',
  settings: 'Configurações',
};

const LINKS = [
  { to: '/', label: 'Início', icon: IconHome, end: true },
  { to: '/perfil', label: 'Perfil', icon: IconUser, domain: 'profile' },
  { to: '/experiencia', label: 'Experiência', icon: IconBriefcase, domain: 'experience' },
  { to: '/formacao', label: 'Formação', icon: IconSchool, domain: 'education' },
  { to: '/certificacoes', label: 'Certificações', icon: IconCertificate, domain: 'certifications' },
  { to: '/competencias', label: 'Competências', icon: IconTools, domain: 'skills' },
  { to: '/projetos', label: 'Projetos', icon: IconCode, domain: 'projects' },
  { to: '/idiomas', label: 'Idiomas', icon: IconLanguage, domain: 'languages' },
  { to: '/configuracoes', label: 'Configurações', icon: IconSettings, domain: 'settings' },
  { to: '/media', label: 'Imagens', icon: IconPhoto },
  { to: '/mensagens', label: 'Mensagens', icon: IconMail },
  { to: '/historico', label: 'Histórico', icon: IconHistory },
  { to: '/backup', label: 'Backup', icon: IconArchive },
];

function ThemeButton() {
  const { setColorScheme } = useMantineColorScheme();
  const computed = useComputedColorScheme('light');
  const next = computed === 'dark' ? 'light' : 'dark';
  return (
    <Tooltip label={next === 'dark' ? 'Tema escuro' : 'Tema claro'}>
      <ActionIcon
        variant="default"
        size="lg"
        aria-label={next === 'dark' ? 'Mudar para o tema escuro' : 'Mudar para o tema claro'}
        onClick={() => setColorScheme(next)}
      >
        {computed === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
      </ActionIcon>
    </Tooltip>
  );
}

function PublishButton() {
  const { state, reload } = useContent();
  const [opened, { open, close }] = useDisclosure(false);
  const [busy, setBusy] = useState(false);
  const dirty = state?.dirty ?? [];

  async function publish() {
    setBusy(true);
    try {
      await api.post('/publish');
      await reload();
      notifications.show({
        color: 'teal',
        title: 'Publicado',
        message: 'O site público foi atualizado.',
      });
      close();
    } catch (err) {
      reportError(err, reload);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        leftSection={<IconRocket size={18} />}
        onClick={open}
        disabled={!dirty.length}
        rightSection={
          dirty.length ? (
            <Badge size="sm" color="orange" variant="filled" circle>
              {dirty.length}
            </Badge>
          ) : null
        }
      >
        Publicar
      </Button>
      <Modal opened={opened} onClose={close} title="Publicar alterações" centered>
        <Stack>
          <Text>O rascunho destas secções passa a ser o que se vê no site público:</Text>
          <ul>
            {dirty.map((d) => (
              <li key={d}>{DOMAIN_LABELS[d]}</li>
            ))}
          </ul>
          <Text size="sm" c="dimmed">
            O HTML das páginas, o CV em PDF e a imagem de partilha são gerados outra vez.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
              Cancelar
            </Button>
            <Button onClick={publish} loading={busy}>
              Publicar agora
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

export function Layout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { state, error } = useContent();
  const langs = useLangs();
  const location = useLocation();
  const user = userInfo();

  // O servidor recusou (ex.: ALLOWED_SUB): o mesmo ecrã de quem não tem o papel.
  if (error?.status === 403) return <NoAccess />;

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 240, breakpoint: 'md', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" aria-label="Menu" />
            <Title order={1} size="h4" visibleFrom="xs">
              Painel de administração
            </Title>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <Menu position="bottom-end">
              <Menu.Target>
                <Button variant="default" leftSection={<IconEye size={18} />} visibleFrom="sm">
                  Pré-visualizar
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Rascunho</Menu.Label>
                {langs.map((l) => (
                  <Menu.Item key={l} component="a" href={`/admin/preview/${l}`} target="_blank">
                    {LANG_NATIVE[l]}
                  </Menu.Item>
                ))}
                <Menu.Label>Publicado</Menu.Label>
                <Menu.Item
                  component="a"
                  href="/"
                  target="_blank"
                  leftSection={<IconWorld size={16} />}
                >
                  Ver o site
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <PublishButton />
            <ThemeButton />
            <Menu position="bottom-end">
              <Menu.Target>
                <ActionIcon variant="default" size="lg" aria-label="Conta">
                  <IconUserCircle size={20} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user.name || user.username}</Menu.Label>
                <Menu.Item
                  component="a"
                  href="/admin/preview/pt"
                  target="_blank"
                  hiddenFrom="sm"
                  leftSection={<IconEye size={16} />}
                >
                  Pré-visualizar
                </Menu.Item>
                <Menu.Item
                  component="a"
                  href={accountUrl()}
                  leftSection={<IconUserCircle size={16} />}
                >
                  Gerir conta
                </Menu.Item>
                <Menu.Item color="red" leftSection={<IconLogout size={16} />} onClick={logout}>
                  Terminar sessão
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <AppShell.Section grow component={ScrollArea}>
          <nav aria-label="Painel de administração">
            {LINKS.map(({ to, label, icon: Icon, end, domain }) => (
              <NavLink
                key={to}
                component={RouterLink}
                to={to}
                end={end}
                label={label}
                leftSection={<Icon size={18} />}
                active={
                  end
                    ? location.pathname === '/admin' || location.pathname === '/admin/'
                    : location.pathname.startsWith(`/admin${to}`)
                }
                rightSection={
                  domain && state?.dirty.includes(domain) ? (
                    <Badge size="xs" color="orange" variant="light">
                      rascunho
                    </Badge>
                  ) : null
                }
                onClick={close}
              />
            ))}
          </nav>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        {error ? (
          <Text c="red">Não foi possível carregar os dados: {error.message}</Text>
        ) : !state ? (
          <Center h={200}>
            <Loader />
          </Center>
        ) : (
          <div data-testid="admin-ready">
            <OfflineBanner />
            <Outlet />
          </div>
        )}
      </AppShell.Main>
    </AppShell>
  );
}
