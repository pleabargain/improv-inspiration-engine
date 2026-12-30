import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The preview runs behind a signed-in proxy hostname. Pass that hostname in
// SOKKYO_ALLOWED_HOSTS for this process only; never allow every host.
const allowedHosts = (process.env.SOKKYO_ALLOWED_HOSTS || '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

export default defineConfig({
  // SOKKYO_BASE is set to /<repo>/ for GitHub Pages. The default keeps the
  // site at the domain root.
  base: process.env.SOKKYO_BASE || '/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,
  },
});
