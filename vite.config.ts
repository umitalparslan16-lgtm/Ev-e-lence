import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  // Ebeveyn köşesinde görünen sürüm (yayın zamanı, Türkiye saati)
  define: {
    __BUILD__: JSON.stringify(
      new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    ),
  },
  build: { target: 'es2020', assetsInlineLimit: 0 },
});
