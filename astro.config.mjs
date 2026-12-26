// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Evita que la primera carga espere una hoja de estilos aparte.
  build: { inlineStylesheets: 'always' },
});
