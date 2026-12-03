import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, chamadas para /api são encaminhadas para a API na porta 3001.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } }
});
