// Gerçekçi ara durum: 11 ezber (8 çiçekli, 1 onay bekleyen büyük, 1 genç, 1 fidan), biri susamış
eval(DUZEN);
ZEMIN();
const plan = ['cicek', 'cicek', 'cicek', 'cicek', 'cicek', 'cicek', 'cicek', 'cicek', 'buyuk', 'genc', 'fidan'];
plan.forEach((a, i) => K.ekle(a, YER[i][0], YER[i][1], { ad: AD[i], tohum: i + 3, ton: (i * 0.37) % 1, susadi: i === 2 }));
K.focus('all');
