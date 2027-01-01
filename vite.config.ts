import { defineConfig } from 'vite';

// Une URL explicite reste prioritaire dans le client.
export default defineConfig({
  server: {
    proxy: { '^/(health|optimize|compare)$': 'http://127.0.0.1:8000' },
  },
});
