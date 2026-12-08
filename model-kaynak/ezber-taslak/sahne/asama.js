// Büyüme aşamaları yan yana (bahçenin önündeki boş çimende)
const a = ['tohum', 'fidan', 'genc', 'buyuk', 'cicek'];
const xs = [-7.4, -5.4, -2.9, 0.6, 4.6];
a.forEach((s, i) => K.ekle(s, xs[i], 4.6, { ad: 'Sübhâneke', tohum: 7, ton: 0.45, susadi: i === 3 }));
K.bak(-1.4, 1.6, 4.6, 0, 1.3, 11.5);
