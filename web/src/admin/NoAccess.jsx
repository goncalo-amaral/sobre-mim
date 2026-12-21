/** Ecrã para quem tem sessão no Keycloak mas não tem o papel do painel de administração. */
import { Anchor, Button, Center, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { switchAccount, userInfo } from './auth.js';

export function NoAccess() {
  const { username } = userInfo();
  return (
    <Center mih="100dvh" p="md">
      <Paper withBorder radius="lg" p="xl" maw={440} w="100%" component="main">
        <Stack align="center" gap="md" ta="center">
          <ThemeIcon size={56} radius="xl" variant="light" color="gray" aria-hidden="true">
            <IconLock size={28} />
          </ThemeIcon>
          <Title order={1} size="h2">
            Sem acesso
          </Title>
          <Text c="dimmed">
            Não tem permissão para aceder a esta aplicação. Contacte o administrador ou entre com
            outra conta.
          </Text>
          {username && (
            <Text size="sm" c="dimmed">
              Sessão iniciada como <strong>{username}</strong>
            </Text>
          )}
          <Button fullWidth color="teal.8" onClick={switchAccount}>
            Entrar com outra conta
          </Button>
          <Anchor href="/" size="sm" c="teal.8">
            Ir para o site
          </Anchor>
        </Stack>
      </Paper>
    </Center>
  );
}
