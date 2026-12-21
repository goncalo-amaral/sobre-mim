import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dois builds: o do browser (site público + painel de administração, em dist/client) e o SSR do site público
// (dist/server/entry-server.js), usado pela API para gerar o HTML a cada publicação.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  build: {
    outDir: isSsrBuild ? 'dist/server' : 'dist/client',
    emptyOutDir: true,
    // Sem mapas de código em produção (evita pedidos 404 e não expõe o código-fonte).
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    // Browsers com light-dark() nativo: impede o minificador de reescrever os tokens.
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5', 'ios17.5'],
    rollupOptions: isSsrBuild
      ? {}
      : {
          input: {
            site: new URL('./index.html', import.meta.url).pathname,
            admin: new URL('./admin.html', import.meta.url).pathname,
          },
        },
  },
}));
