import { defineConfig } from 'vite';

// BASE_PATH is set by the GitHub Action to "/<repo>/" for GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  server: { host: true },
  test: { environment: 'node' },
} as never);
