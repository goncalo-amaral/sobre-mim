import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider, createTheme } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@fontsource-variable/inter/wght.css';
import '@sm/shared/tokens.css';
import './admin.css';
import { hasRequiredRole, initAuth } from './auth.js';
import { App } from './App.jsx';
import { NoAccess } from './NoAccess.jsx';
import { setTheme } from '../common/theme.js';

/** O Mantine segue o mesmo cookie de tema do site (claro, escuro ou sistema). */
const colorSchemeManager = {
  get: (defaultValue) => {
    const m = /(?:^|;\s*)theme=(light|dark)/.exec(document.cookie);
    return m ? m[1] : defaultValue;
  },
  set: (value) => setTheme(value === 'auto' ? null : value),
  subscribe: () => {},
  unsubscribe: () => {},
  clear: () => setTheme(null),
};

const theme = createTheme({
  primaryColor: 'teal',
  fontFamily: "'Inter Variable', Inter, system-ui, sans-serif",
  headings: { fontFamily: "'Inter Variable', Inter, system-ui, sans-serif" },
  defaultRadius: 'md',
});

const root = createRoot(document.getElementById('root'));

// PWA: o painel pode ser instalado como aplicação (ver public/admin/sw.js e manifest.webmanifest).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' }).catch((err) => {
      console.warn('Service worker não registado:', err);
    });
  });
}

initAuth()
  .then(() =>
    root.render(
      <StrictMode>
        <MantineProvider
          theme={theme}
          defaultColorScheme="auto"
          colorSchemeManager={colorSchemeManager}
        >
          <Notifications position="top-right" />
          {hasRequiredRole() ? <App /> : <NoAccess />}
        </MantineProvider>
      </StrictMode>,
    ),
  )
  .catch((err) => {
    console.error(err);
    const p = document.createElement('p');
    p.textContent = 'Não foi possível iniciar a sessão. Recarrega a página.';
    document.getElementById('root').replaceChildren(p);
  });
