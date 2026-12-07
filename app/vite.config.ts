import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O site é publicado em https://lina10037.github.io/TVerso/
export default defineConfig({
  base: '/TVerso/',
  plugins: [react()],
});
