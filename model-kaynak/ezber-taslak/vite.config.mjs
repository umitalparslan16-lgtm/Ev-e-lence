const R = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
export default ({
  root: new URL('.', import.meta.url).pathname,
  base: './',
  resolve: { alias: { '@app': new URL('./src', import.meta.url).pathname, three: R + '/node_modules/three' } },
  build: { outDir: 'dist', emptyOutDir: true },
  logLevel: 'warn',
});
