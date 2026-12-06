import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  plugins: [preact()],
  // Ebeveyn köşesinde görünen sürüm (yayın zamanı, Türkiye saati)
  define: {
    __BUILD__: JSON.stringify(
      new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    ),
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    // deneme.html: yeni görünüşlerin telefonda denendiği ayrı sayfa (çocuğun oyununa dokunmaz)
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        deneme: fileURLToPath(new URL('./deneme.html', import.meta.url)),
      },
    },
  },
});
