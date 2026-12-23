import { RouterProvider, createBrowserRouter, Navigate } from 'react-router-dom';
import { ContentProvider } from './ContentContext.jsx';
import { Layout } from './Layout.jsx';
import { ConfirmProvider } from './components/Confirm.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { ListPage } from './pages/ListPage.jsx';
import { SkillsPage } from './pages/SkillsPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { MediaPage } from './pages/MediaPage.jsx';
import { MessagesPage } from './pages/MessagesPage.jsx';
import { BackupPage } from './pages/BackupPage.jsx';
import { HistoryPage } from './pages/HistoryPage.jsx';
import { PreviewPage } from './pages/PreviewPage.jsx';

const router = createBrowserRouter(
  [
    { path: 'preview/:lang', element: <PreviewPage /> },
    {
      element: <Layout />,
      children: [
        { index: true, element: <Dashboard /> },
        { path: 'perfil', element: <ProfilePage /> },
        { path: 'experiencia', element: <ListPage key="experience" domain="experience" /> },
        { path: 'formacao', element: <ListPage key="education" domain="education" /> },
        {
          path: 'certificacoes',
          element: <ListPage key="certifications" domain="certifications" />,
        },
        { path: 'competencias', element: <SkillsPage /> },
        { path: 'projetos', element: <ListPage key="projects" domain="projects" /> },
        { path: 'idiomas', element: <ListPage key="languages" domain="languages" /> },
        { path: 'configuracoes', element: <SettingsPage /> },
        { path: 'media', element: <MediaPage /> },
        { path: 'mensagens', element: <MessagesPage /> },
        { path: 'backup', element: <BackupPage /> },
        { path: 'historico', element: <HistoryPage /> },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  { basename: '/admin' },
);

export function App() {
  return (
    <ContentProvider>
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>
    </ContentProvider>
  );
}
