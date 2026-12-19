import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

// Relative base: the site works under any GitHub Pages repository name.
export default defineConfig({ base: './', plugins: [solid()] });
