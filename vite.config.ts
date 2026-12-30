import { defineConfig } from 'vite';

// B7 local uniquement. Une URL explicite reste prioritaire dans le client.
export default defineConfig({
  server: {
    proxy: { '^/compare$': 'http://127.0.0.1:8000' },
  },
});
