import { render } from 'preact';
import { App } from './App';
import { syncAyahStars, yeniDuraklar } from './lib/store';
import { protectStorage } from './lib/backup';
import { registerSW } from './lib/sw';
import './styles.css';

// Yeni sürümle gelen duraklar (önceki durak bittiyse) açılsın; ana ekran müjdeyi ilk açılışta görsün
yeniDuraklar();
render(<App />, document.getElementById('app')!);
// Yeni kurala geçiş: daha önce okunup kaydedilmiş ayetlere yıldızlarını bir kez ver
syncAyahStars().catch(() => {});
// Tarayıcı yer açarken ilerlemeyi ve kayıtları kendiliğinden silmesin
protectStorage();

// Yeni sürüm yayınlanınca sayfayı bir kez yenile (eski sürümde takılı kalmasın)
registerSW();
