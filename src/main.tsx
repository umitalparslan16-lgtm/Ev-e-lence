import { render } from 'preact';
import { App } from './App';
import { syncAyahStars } from './lib/store';
import { protectStorage } from './lib/backup';
import './styles.css';

render(<App />, document.getElementById('app')!);
// Yeni kurala geçiş: daha önce okunup kaydedilmiş ayetlere yıldızlarını bir kez ver
syncAyahStars().catch(() => {});
// Tarayıcı yer açarken ilerlemeyi ve kayıtları kendiliğinden silmesin
protectStorage();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // Yeni sürüm yüklenince sayfayı bir kez yenile (eski sürümde takılı kalmasın)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) {
      reloaded = true;
      location.reload();
    }
  });
  window.addEventListener('load', () =>
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((r) => {
        r.update();
        // Telefonda uygulama arka planda açık kalır: her öne gelişte yeni sürüm var mı bak
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') r.update().catch(() => {});
        });
      })
      .catch(() => {})
  );
}
