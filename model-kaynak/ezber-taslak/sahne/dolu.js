// En ağır durum: 27 ezberin hepsi çiçekli (bütçe ölçümü)
eval(DUZEN);
ZEMIN();
YER.forEach(([x, z], i) => K.ekle('cicek', x, z, { ad: AD[i], tohum: i + 3, ton: (i * 0.37) % 1 }));
K.focus('all');
