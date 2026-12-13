import { defineConfig } from 'vite';

// Sets the GitHub Pages repository subpath on production builds while keeping dev at '/'
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/hyd-street-furniture-3d/' : '/',
}));
