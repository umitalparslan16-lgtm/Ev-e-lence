// Dua yolu: arka çitteki kapıdan geriye uzanan yol, iki yanında 2'şer sütun ağaç (4 × 7 = 28 yer).
// Sıra: kapıya en yakın sıradan başlar, önce yolun iki yanı, sonra dıştakiler.
window.YER = (() => {
  const xs = [0.1, 4.5, -2.4, 7.0];
  const o = [];
  for (let k = 0; k < 7; k++) for (const x of xs) o.push([x + (k % 2 ? 0.25 : -0.25) * (x < 2 ? 1 : -1), -15.2 - k * 2.9]);
  return o;
})();
window.AD = ['Eûzü-Besmele', 'Tevhid', 'Şehadet', 'Sübhâneke', 'Ettehiyyâtü', 'Salli', 'Bârik', 'Rabbenâ', 'Rabbenağfirlî', 'Kunut 1', 'Kunut 2', 'Fâtiha', 'Fîl', 'Kureyş', 'Mâûn', 'Kevser', 'Kâfirûn', 'Nasr', 'Tebbet', 'İhlâs', 'Felak', 'Nâs', 'Asr', 'Âyete\'l-kürsî', 'Âmenerrasûlü', 'Yemek duası', 'Uyku duası'];
window.ZEMIN = () => {
  K.kemer(2.3, -13.05, 0.9);
  K.yol(1.55, -34, 3.05, -13.0);
};
