// Service worker kaydı: uygulama internetsiz çalışsın diye bütün dosyalar telefonda saklanır (scripts/gen-sw.mjs).
// Yeni sürüm yayınlanınca sayfa bir kez kendiliğinden yenilenir, eski sürümde takılı kalmaz.
// Her sayfa (index.html, deneme.html) bunu çağırmalı; çağırmayan sayfa telefonda eski hâliyle kalabilir.
export function registerSW() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) {
      reloaded = true;
      location.reload();
    }
  });
  const go = () =>
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((r) => {
        r.update().catch(() => {});
        // Telefonda sayfa arka planda açık kalır: her öne gelişte yeni sürüm var mı bak
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') r.update().catch(() => {});
        });
      })
      .catch(() => {});
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go);
}
