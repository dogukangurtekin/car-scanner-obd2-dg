// Genel (SAE/ISO) arıza kodlarının Türkçe açıklamaları. Benzer kodlar aile halinde üretilir.
// Üreticiye özel kodlar (P1xxx, C1xxx, B1xxx, U1xxx...) markaya göre anlam değiştirdiği için burada tahmin edilmez.
const D = {};
// Standart kod numaraları onluk ilerler (P0139 → P0140)
const dec = (n) => 'P' + String(n).padStart(4, '0');
const fam = (code, name, parts) => parts.forEach((p, i) => { D[dec(+code.slice(1) + i)] = `${name}: ${p}`; });
const put = (o) => Object.assign(D, o);
const CIRC = ['devre hatası', 'aralık/performans hatası', 'sinyal düşük', 'sinyal yüksek', 'kesintili sinyal'];
const CTRL = ['kontrol devresi hatası / açık devre', 'kontrol devresi düşük', 'kontrol devresi yüksek'];
const L12 = [...'ABCDEFGHIJKL'];

// --- lambda sondaları ---
const O2 = ['devre hatası', 'voltaj düşük', 'voltaj yüksek', 'yavaş tepki', 'sinyal yok', 'ısıtıcı devresi hatası'];
for (const [c, s] of [['P0130', 'B1S1'], ['P0136', 'B1S2'], ['P0142', 'B1S3'], ['P0150', 'B2S1'], ['P0156', 'B2S2'], ['P0162', 'B2S3']]) fam(c, `Lambda sondası ${s}`, O2);
for (const [c, s] of [['P0030', 'B1S1'], ['P0036', 'B1S2'], ['P0042', 'B1S3'], ['P0050', 'B2S1'], ['P0056', 'B2S2'], ['P0062', 'B2S3']]) fam(c, `Lambda sondası ısıtıcısı ${s}`, CTRL);
for (const [c, s] of [['P2195', 'B1S1'], ['P2197', 'B2S1'], ['P2270', 'B1S2'], ['P2272', 'B2S2']]) fam(c, `Lambda sondası ${s}`, ['sinyal fakirde takılı', 'sinyal zenginde takılı']);
put({ P2237: 'Lambda sondası B1S1: pozitif akım devresi açık', P2243: 'Lambda sondası B1S1: referans voltaj devresi açık', P2251: 'Lambda sondası B1S1: negatif akım devresi açık' });

// --- eksantrik zamanlama ---
for (const [c, b] of [['P0010', 1], ['P0020', 2]]) fam(c, `Değişken supap zamanlaması (Bank ${b})`, ['emme eksantrik aktüatör devresi', 'emme eksantrik fazla avansta', 'emme eksantrik fazla rötarda', 'egzoz eksantrik aktüatör devresi', 'egzoz eksantrik fazla avansta', 'egzoz eksantrik fazla rötarda']);
fam('P0016', 'Krank–eksantrik konum uyumsuzluğu (zincir/kayış zamanlaması)', ['Bank 1 sensör A', 'Bank 1 sensör B', 'Bank 2 sensör A', 'Bank 2 sensör B']);

// --- sensör aileleri ---
for (const [c, n] of [
  ['P0100', 'Hava kütle sensörü (MAF)'], ['P0105', 'Manifold basınç sensörü (MAP)'], ['P0110', 'Emme havası sıcaklık sensörü'], ['P0115', 'Soğutma suyu sıcaklık sensörü'],
  ['P0120', 'Gaz kelebeği/pedal konum sensörü A'], ['P0180', 'Yakıt sıcaklık sensörü A'], ['P0190', 'Yakıt rayı basınç sensörü'], ['P0195', 'Motor yağı sıcaklık sensörü'],
  ['P0220', 'Gaz kelebeği/pedal konum sensörü B'], ['P0225', 'Gaz kelebeği/pedal konum sensörü C'], ['P0325', 'Vuruntu sensörü 1'], ['P0330', 'Vuruntu sensörü 2'],
  ['P0335', 'Krank mili konum sensörü A'], ['P0340', 'Eksantrik mili konum sensörü A (Bank 1)'], ['P0345', 'Eksantrik mili konum sensörü A (Bank 2)'], ['P0365', 'Eksantrik mili konum sensörü B (Bank 1)'],
  ['P0385', 'Krank mili konum sensörü B'], ['P0390', 'Eksantrik mili konum sensörü B (Bank 2)'], ['P0450', 'EVAP basınç sensörü'], ['P0460', 'Yakıt seviye sensörü'], ['P0470', 'Egzoz basınç sensörü'],
  ['P0530', 'Klima gaz basınç sensörü'], ['P0550', 'Hidrolik direksiyon basınç sensörü'], ['P0705', 'Vites konum sensörü'], ['P0710', 'Şanzıman yağı sıcaklık sensörü'],
  ['P0840', 'Şanzıman yağ basınç sensörü A'], ['P2120', 'Gaz pedalı konum sensörü D'], ['P2125', 'Gaz pedalı konum sensörü E'], ['P2452', 'DPF basınç farkı sensörü'],
]) fam(c, n, CIRC);
fam('P0095', 'Emme havası sıcaklık sensörü 2', CIRC.slice(0, 4));
fam('P2226', 'Barometrik basınç sensörü', CIRC.slice(0, 4));
fam('P2200', 'NOx sensörü (Bank 1)', CIRC.slice(0, 4));
fam('P0235', 'Turbo basınç sensörü A', CIRC.slice(0, 4));
fam('P2014', 'Emme manifoldu kanal konum sensörü (Bank 1)', CIRC.slice(0, 4));
fam('P2562', 'Turbo kanatçık (VGT) konum sensörü', CIRC.slice(0, 4));
fam('P0544', 'Egzoz gazı sıcaklık sensörü B1S1', ['devre hatası', 'sinyal düşük', 'sinyal yüksek']);
fam('P2031', 'Egzoz gazı sıcaklık sensörü B1S2', ['devre hatası', 'sinyal düşük', 'sinyal yüksek']);
fam('P0520', 'Motor yağı basınç sensörü', CIRC.slice(0, 4));
fam('P0243', 'Wastegate solenoidi A', CIRC.slice(0, 4));
fam('P0247', 'Wastegate solenoidi B', CIRC.slice(0, 4));

// --- silindir / bobin / enjektör ---
for (let i = 0; i < 12; i++) {
  D[dec(201 + i)] = `Enjektör devresi hatası: silindir ${i + 1}`;
  D[dec(301 + i)] = `Silindir ${i + 1} ateşleme kaçırma (buji, bobin, enjektör, kompresyon)`;
  D[dec(351 + i)] = `Ateşleme bobini ${L12[i]}: birincil/ikincil devre hatası`;
  ['enjektör devresi düşük', 'enjektör devresi yüksek', 'güç katkısı/denge hatası'].forEach((t, j) => { D[dec(261 + i * 3 + j)] = `Silindir ${i + 1}: ${t}`; });
  ['birincil devre düşük', 'birincil devre yüksek', 'ikincil devre hatası'].forEach((t, j) => { D[dec(2300 + i * 3 + j)] = `Ateşleme bobini ${L12[i]}: ${t}`; });
}

// --- yakıt, hava, turbo ---
put({
  P0068: 'MAP/MAF ile gaz kelebeği konumu uyumsuz (hava kaçağı?)', P0087: 'Yakıt rayı basıncı çok düşük', P0088: 'Yakıt rayı basıncı çok yüksek', P0089: 'Yakıt basınç regülatörü performans hatası',
  P0090: 'Yakıt basınç regülatörü kontrol devresi', P0091: 'Yakıt basınç regülatörü devresi düşük', P0092: 'Yakıt basınç regülatörü devresi yüksek', P0093: 'Yakıt sisteminde büyük kaçak', P0094: 'Yakıt sisteminde küçük kaçak',
  P0125: 'Kapalı çevrim için soğutma suyu sıcaklığı yetersiz (termostat?)', P0126: 'Kararlı çalışma için soğutma suyu sıcaklığı yetersiz', P0127: 'Emme havası sıcaklığı çok yüksek', P0128: 'Termostat: soğutma suyu sıcaklığı beklenenin altında', P0129: 'Barometrik basınç çok düşük',
  P0168: 'Yakıt sıcaklığı çok yüksek', P0169: 'Yanlış yakıt karışımı', P0170: 'Yakıt düzeltme hatası (Bank 1)', P0171: 'Karışım çok fakir (Bank 1): emme kaçağı, MAF, yakıt basıncı kontrol edin', P0172: 'Karışım çok zengin (Bank 1)',
  P0173: 'Yakıt düzeltme hatası (Bank 2)', P0174: 'Karışım çok fakir (Bank 2)', P0175: 'Karışım çok zengin (Bank 2)', P0200: 'Enjektör devresi hatası', P0213: 'Soğuk çalıştırma enjektörü 1 hatası', P0215: 'Motor durdurma solenoidi hatası', P0216: 'Püskürtme zamanlaması kontrol hatası',
  P0217: 'Motor aşırı ısındı', P0218: 'Şanzıman aşırı ısındı', P0219: 'Motor devir sınırı aşıldı', P0230: 'Yakıt pompası birincil devre hatası', P0231: 'Yakıt pompası ikincil devre düşük', P0232: 'Yakıt pompası ikincil devre yüksek',
  P0234: 'Turbo/kompresör aşırı basınç', P0298: 'Motor yağı aşırı ısındı', P0299: 'Turbo/kompresör düşük basınç', P0300: 'Rastgele/çoklu silindir ateşleme kaçırma', P0313: 'Düşük yakıt seviyesinde ateşleme kaçırma', P0314: 'Tek silindir ateşleme kaçırma (silindir belirsiz)',
  P0315: 'Krank konum değişimi öğrenilmemiş', P0316: 'İlk çalıştırmada ateşleme kaçırma', P0320: 'Ateşleme/dağıtıcı devir girişi hatası', P0350: 'Ateşleme bobini birincil/ikincil devre hatası', P0380: 'Kızdırma bujisi/ısıtıcı devresi A', P0381: 'Kızdırma göstergesi devresi', P0382: 'Kızdırma bujisi/ısıtıcı devresi B',
  P2096: 'Katalizör sonrası yakıt düzeltme çok fakir (Bank 1)', P2097: 'Katalizör sonrası yakıt düzeltme çok zengin (Bank 1)', P2098: 'Katalizör sonrası yakıt düzeltme çok fakir (Bank 2)', P2099: 'Katalizör sonrası yakıt düzeltme çok zengin (Bank 2)',
  P2146: 'Enjektör grubu A besleme devresi açık', P2149: 'Enjektör grubu B besleme devresi açık', P2177: 'Rölanti dışında karışım çok fakir (Bank 1)', P2178: 'Rölanti dışında karışım çok zengin (Bank 1)', P2179: 'Rölanti dışında karışım çok fakir (Bank 2)', P2180: 'Rölanti dışında karışım çok zengin (Bank 2)',
  P2181: 'Soğutma sistemi performans hatası', P2187: 'Rölantide karışım çok fakir (Bank 1)', P2188: 'Rölantide karışım çok zengin (Bank 1)', P2189: 'Rölantide karışım çok fakir (Bank 2)', P2190: 'Rölantide karışım çok zengin (Bank 2)',
  P2261: 'Turbo bypass valfi mekanik hatası', P2262: 'Turbo basıncı algılanmadı (mekanik)', P2263: 'Turbo basınç performans hatası', P2279: 'Emme sisteminde hava kaçağı', P2293: 'Yakıt basınç regülatörü 2 performans hatası',
  P2004: 'Emme manifoldu kanal kontrolü açık takılı (Bank 1)', P2005: 'Emme manifoldu kanal kontrolü açık takılı (Bank 2)', P2006: 'Emme manifoldu kanal kontrolü kapalı takılı (Bank 1)', P2007: 'Emme manifoldu kanal kontrolü kapalı takılı (Bank 2)', P2008: 'Emme manifoldu kanal kontrol devresi (Bank 1)',
});
// --- elektronik gaz kelebeği ---
put({
  P2100: 'Gaz kelebeği motoru devresi açık', P2101: 'Gaz kelebeği motoru aralık/performans hatası', P2102: 'Gaz kelebeği motoru devresi düşük', P2103: 'Gaz kelebeği motoru devresi yüksek', P2104: 'Gaz kelebeği sistemi: zorunlu rölanti', P2105: 'Gaz kelebeği sistemi: motor zorla durduruldu',
  P2106: 'Gaz kelebeği sistemi: güç sınırlandı', P2107: 'Gaz kelebeği kontrol işlemcisi hatası', P2108: 'Gaz kelebeği kontrol modülü performansı', P2110: 'Gaz kelebeği sistemi: devir sınırlandı', P2111: 'Gaz kelebeği açık takılı', P2112: 'Gaz kelebeği kapalı takılı',
  P2118: 'Gaz kelebeği motoru akımı aralık dışı', P2119: 'Gaz kelebeği gövdesi aralık/performans hatası', P2135: 'Gaz kelebeği sensörleri A/B uyumsuz', P2138: 'Gaz pedalı sensörleri D/E uyumsuz', P2299: 'Fren ve gaz pedalı konumu uyumsuz', P0638: 'Gaz kelebeği aktüatörü aralık/performans hatası (Bank 1)',
});
// --- emisyon ---
put({
  P0400: 'EGR akış hatası', P0401: 'EGR akışı yetersiz', P0402: 'EGR akışı fazla', P0403: 'EGR kontrol devresi', P0404: 'EGR kontrolü aralık/performans hatası', P0405: 'EGR konum sensörü A düşük', P0406: 'EGR konum sensörü A yüksek', P0407: 'EGR konum sensörü B düşük', P0408: 'EGR konum sensörü B yüksek', P0409: 'EGR sensörü A devresi',
  P0410: 'İkincil hava sistemi hatası', P0411: 'İkincil hava akışı yanlış', P0412: 'İkincil hava valfi A devresi', P0413: 'İkincil hava valfi A devresi açık', P0414: 'İkincil hava valfi A devresi kısa devre', P0415: 'İkincil hava valfi B devresi', P0418: 'İkincil hava pompası rölesi A devresi', P0419: 'İkincil hava pompası rölesi B devresi',
  P0420: 'Katalitik konvertör verimi eşik altında (Bank 1)', P0421: 'Ön katalizör verimi eşik altında (Bank 1)', P0422: 'Ana katalizör verimi eşik altında (Bank 1)', P0430: 'Katalitik konvertör verimi eşik altında (Bank 2)', P0431: 'Ön katalizör verimi eşik altında (Bank 2)', P0432: 'Ana katalizör verimi eşik altında (Bank 2)',
  P0440: 'EVAP (yakıt buharı) sistemi hatası', P0441: 'EVAP: hatalı purge akışı', P0442: 'EVAP: küçük kaçak', P0443: 'EVAP purge valfi devresi', P0444: 'EVAP purge valfi devresi açık', P0445: 'EVAP purge valfi kısa devre', P0446: 'EVAP havalandırma kontrol devresi', P0447: 'EVAP havalandırma devresi açık', P0448: 'EVAP havalandırma kısa devre', P0449: 'EVAP havalandırma valfi devresi',
  P0455: 'EVAP: büyük kaçak (yakıt kapağı?)', P0456: 'EVAP: çok küçük kaçak', P0457: 'EVAP kaçağı: yakıt kapağı gevşek/yok', P0458: 'EVAP purge valfi devresi düşük', P0459: 'EVAP purge valfi devresi yüksek', P0475: 'Egzoz basınç kontrol valfi hatası', P0487: 'EGR gaz kelebeği kontrol devresi', P0488: 'EGR gaz kelebeği aralık/performans hatası',
  P0489: 'EGR kontrol devresi düşük', P0490: 'EGR kontrol devresi yüksek', P0491: 'İkincil hava akışı yetersiz (Bank 1)', P0492: 'İkincil hava akışı yetersiz (Bank 2)', P0496: 'EVAP: purge akışı fazla', P0497: 'EVAP: purge akışı düşük', P2413: 'EGR sistemi performans hatası',
  P2002: 'Dizel partikül filtresi (DPF) verimi eşik altında (Bank 1)', P2003: 'Dizel partikül filtresi (DPF) verimi eşik altında (Bank 2)', P2458: 'DPF rejenerasyon süresi hatası', P2459: 'DPF rejenerasyon sıklığı hatası', P2463: 'DPF kurum birikimi fazla',
  P20EE: 'SCR (AdBlue) NOx verimi eşik altında (Bank 1)', P203B: 'AdBlue seviye sensörü aralık/performans hatası', P204F: 'AdBlue sistemi performans hatası (Bank 1)', P207F: 'AdBlue kalitesi hatalı', P20E8: 'AdBlue basıncı çok düşük',
});
// --- hız, rölanti, elektrik, ECU ---
put({
  P0480: 'Soğutma fanı 1 kontrol devresi', P0481: 'Soğutma fanı 2 kontrol devresi', P0482: 'Soğutma fanı 3 kontrol devresi', P0483: 'Soğutma fanı performans hatası', P0500: 'Araç hız sensörü A hatası', P0501: 'Araç hız sensörü A aralık/performans hatası', P0502: 'Araç hız sensörü A sinyali düşük', P0503: 'Araç hız sensörü A kesintili/yüksek', P0504: 'Fren anahtarı A/B uyumsuz',
  P0505: 'Rölanti kontrol sistemi hatası', P0506: 'Rölanti devri beklenenden düşük', P0507: 'Rölanti devri beklenenden yüksek', P0508: 'Rölanti kontrol devresi düşük', P0509: 'Rölanti kontrol devresi yüksek', P0510: 'Kapalı gaz kelebeği anahtarı hatası', P0511: 'Rölanti kontrol devresi', P0513: 'Yanlış immobilizer anahtarı',
  P0524: 'Motor yağ basıncı çok düşük', P0534: 'Klima gazı kaybı', P0560: 'Sistem voltajı hatası', P0561: 'Sistem voltajı kararsız', P0562: 'Sistem voltajı düşük (akü/şarj)', P0563: 'Sistem voltajı yüksek', P0571: 'Fren anahtarı A devresi',
  P0600: 'Seri iletişim hattı hatası', P0601: 'ECU bellek (checksum) hatası', P0602: 'ECU programlama hatası', P0603: 'ECU kalıcı bellek (KAM) hatası', P0604: 'ECU RAM hatası', P0605: 'ECU ROM hatası', P0606: 'ECU işlemci hatası', P0607: 'ECU performans hatası', P0610: 'ECU araç seçenekleri hatası', P0611: 'Enjektör kontrol modülü performansı', P0613: 'Şanzıman kontrol ünitesi işlemci hatası',
  P0615: 'Marş rölesi devresi', P0616: 'Marş rölesi devresi düşük', P0617: 'Marş rölesi devresi yüksek', P0620: 'Alternatör kontrol devresi', P0621: 'Alternatör lambası devresi', P0622: 'Alternatör uyartım devresi', P0627: 'Yakıt pompası A kontrol devresi açık', P0628: 'Yakıt pompası A kontrol devresi düşük', P0629: 'Yakıt pompası A kontrol devresi yüksek', P0630: 'ECU\'ya VIN yazılmamış/uyumsuz',
  P0641: 'Sensör besleme voltajı A devresi açık', P0642: 'Sensör besleme voltajı A düşük', P0643: 'Sensör besleme voltajı A yüksek', P0645: 'Klima kompresör rölesi devresi', P0650: 'Arıza lambası (MIL) devresi', P0651: 'Sensör besleme voltajı B devresi açık', P0652: 'Sensör besleme voltajı B düşük', P0653: 'Sensör besleme voltajı B yüksek',
  P0685: 'ECU ana rölesi kontrol devresi açık', P0686: 'ECU ana rölesi kontrol devresi düşük', P0687: 'ECU ana rölesi kontrol devresi yüksek', P0688: 'ECU ana rölesi algılama devresi', P0691: 'Soğutma fanı 1 devresi düşük', P0692: 'Soğutma fanı 1 devresi yüksek', P0693: 'Soğutma fanı 2 devresi düşük', P0694: 'Soğutma fanı 2 devresi yüksek',
  P0697: 'Sensör besleme voltajı C devresi açık', P0698: 'Sensör besleme voltajı C düşük', P0699: 'Sensör besleme voltajı C yüksek', P2610: 'ECU motor kapalı zamanlayıcısı hatası',
});
// --- şanzıman ---
put({
  P0700: 'Şanzıman kontrol sistemi arızası (şanzıman ünitesinde kod var)', P0701: 'Şanzıman kontrol sistemi aralık/performans hatası', P0702: 'Şanzıman kontrol sistemi elektrik hatası', P0703: 'Fren anahtarı B devresi', P0704: 'Debriyaj anahtarı devresi',
  P0715: 'Giriş/türbin devir sensörü A devresi', P0716: 'Giriş/türbin devir sensörü A aralık/performans hatası', P0717: 'Giriş/türbin devir sensörü A sinyal yok', P0718: 'Giriş/türbin devir sensörü A kesintili', P0720: 'Çıkış devir sensörü devresi', P0721: 'Çıkış devir sensörü aralık/performans hatası', P0722: 'Çıkış devir sensörü sinyal yok', P0723: 'Çıkış devir sensörü kesintili',
  P0725: 'Motor devri giriş devresi', P0730: 'Hatalı vites oranı', P0731: '1. vites oranı hatalı', P0732: '2. vites oranı hatalı', P0733: '3. vites oranı hatalı', P0734: '4. vites oranı hatalı', P0735: '5. vites oranı hatalı', P0736: 'Geri vites oranı hatalı',
  P0740: 'Tork konvertörü kilit devresi', P0741: 'Tork konvertörü kilidi performans/açık takılı', P0742: 'Tork konvertörü kilidi kapalı takılı', P0743: 'Tork konvertörü kilidi elektrik hatası', P0744: 'Tork konvertörü kilidi kesintili',
  P0780: 'Vites geçiş hatası', P0811: 'Debriyaj aşırı kaçırıyor', P0850: 'Park/boş vites anahtarı devresi', P0863: 'Şanzıman kontrol ünitesi iletişim devresi', P0868: 'Şanzıman yağ basıncı düşük', P0882: 'Şanzıman kontrol ünitesi beslemesi düşük',
});
const SOL = ['devre hatası', 'performans/kapalı takılı', 'açık takılı', 'elektrik hatası', 'kesintili'];
for (const [c, n] of [['P0745', 'Basınç kontrol solenoidi A'], ['P0750', 'Vites solenoidi A'], ['P0755', 'Vites solenoidi B'], ['P0760', 'Vites solenoidi C'], ['P0765', 'Vites solenoidi D'], ['P0770', 'Vites solenoidi E'], ['P0775', 'Basınç kontrol solenoidi B'], ['P0795', 'Basınç kontrol solenoidi C']]) fam(c, n, SOL);
// --- hibrit / elektrikli ---
put({
  P0A09: 'DC/DC dönüştürücü durum devresi düşük', P0A10: 'DC/DC dönüştürücü durum devresi yüksek', P0A0D: 'Yüksek voltaj kilit (interlock) devresi yüksek', P0A0F: 'Motor çalıştırılamadı (hibrit)', P0A1B: 'Elektrik motoru A kontrol ünitesi hatası', P0A1F: 'Batarya enerji kontrol ünitesi hatası',
  P0A2F: 'Elektrik motoru A aşırı ısındı', P0A3F: 'Elektrik motoru A konum sensörü devresi', P0A78: 'Elektrik motoru A invertör performansı', P0A7E: 'Hibrit/EV batarya paketi aşırı ısındı', P0A7F: 'Hibrit/EV batarya paketi yıpranmış', P0A80: 'Hibrit/EV batarya paketi değişmeli',
  P0A93: 'İnvertör soğutma sistemi performansı', P0A94: 'DC/DC dönüştürücü performansı', P0A9C: 'Batarya sıcaklık sensörü A aralık/performans hatası', P0AA6: 'Yüksek voltaj sistemi yalıtım (izolasyon) hatası',
});
// --- şasi ve ağ ---
put({ C0035: 'Sol ön tekerlek hız sensörü devresi', C0040: 'Sağ ön tekerlek hız sensörü devresi', C0045: 'Sol arka tekerlek hız sensörü devresi', C0050: 'Sağ arka tekerlek hız sensörü devresi', C0110: 'ABS pompa motoru devresi',
  B0001: 'Sürücü ön hava yastığı 1. kademe ateşleme devresi', B0002: 'Sürücü ön hava yastığı 2. kademe ateşleme devresi', B0010: 'Yolcu ön hava yastığı 1. kademe ateşleme devresi',
  U0001: 'Yüksek hızlı CAN veri yolu hatası', U0073: 'Kontrol ünitesi veri yolu kapalı (bus off)' });
const NET = { '00': 'Motor (ECM A)', '01': 'Şanzıman (TCM)', '02': 'Transfer kutusu', '03': 'Vites seçici', '04': 'Hız sabitleyici', '05': 'Enjektör', '06': 'Kızdırma bujisi', '07': 'Gaz kelebeği aktüatör', '09': 'Yakıt pompası', '10': 'Elektrik motoru', '11': 'Batarya enerji A', '12': 'Batarya enerji B', '14': 'Dört çeker debriyajı',
  '21': 'ABS', '22': 'Araç denge (ESP)', '26': 'Direksiyon açı sensörü', '27': 'Lastik basınç', '28': 'Park freni', '29': 'Fren sistemi', '31': 'Direksiyon destek', '32': 'Sürüş yüksekliği', '40': 'Gövde (BCM)', '46': 'Ağ geçidi (gateway) A', '51': 'Hava yastığı', '55': 'Gösterge paneli', '59': 'Park yardımı', '64': 'Klima', '67': 'İmmobilizer', '84': 'Radyo', '98': 'Telematik', '99': 'Kapı A' };
for (const [k, n] of Object.entries(NET)) D['U01' + k] = `${n} ünitesi ile iletişim kaybı`;
for (const [c, n] of [['U0401', 'Motor'], ['U0402', 'Şanzıman'], ['U0415', 'ABS'], ['U0422', 'Gövde (BCM)'], ['U0428', 'Direksiyon açı sensörü'], ['U0452', 'Hava yastığı']]) D[c] = `${n} ünitesinden geçersiz veri alındı`;

export const DTC_DB = D;

// UDS kodlarının üçüncü baytı (ISO 15031-6 / SAE J2012 arıza tipi): "-11" gibi
export const FAILURE_TYPE = {
  '11': 'şaseye kısa devre', '12': 'aküye (+) kısa devre', '13': 'açık devre', '14': 'şaseye kısa devre veya açık devre', '15': 'aküye kısa devre veya açık devre', '16': 'voltaj eşik altında', '17': 'voltaj eşik üstünde', '18': 'akım eşik altında', '19': 'akım eşik üstünde',
  '1A': 'direnç eşik altında', '1B': 'direnç eşik üstünde', '1C': 'voltaj aralık dışında', '1D': 'akım aralık dışında', '1E': 'direnç aralık dışında', '1F': 'kesintili bağlantı', '21': 'sinyal genliği düşük', '22': 'sinyal genliği yüksek', '23': 'sinyal düşükte takılı', '24': 'sinyal yüksekte takılı',
  '29': 'sinyal geçersiz', '31': 'sinyal yok', '41': 'checksum hatası', '42': 'bellek hatası', '45': 'program belleği hatası', '46': 'kalibrasyon belleği hatası', '47': 'işlemci/watchdog hatası', '49': 'dahili elektronik arıza', '4A': 'yanlış parça takılı', '4B': 'aşırı sıcaklık',
  '51': 'programlanmamış', '54': 'kalibrasyon eksik', '55': 'yapılandırılmamış', '62': 'sinyal karşılaştırması tutmadı', '64': 'sinyal inandırıcı değil', '71': 'aktüatör takılı', '72': 'aktüatör açık takılı', '73': 'aktüatör kapalı takılı', '77': 'hedef konuma ulaşılamadı',
  '81': 'geçersiz veri alındı', '82': 'mesaj sayacı hatalı', '83': 'mesaj doğrulaması hatalı', '86': 'geçersiz sinyal', '87': 'mesaj gelmiyor', '88': 'veri yolu kapalı', '92': 'performans/yanlış çalışma', '96': 'parça iç arızası', '97': 'çalışma engellendi', '98': 'aşırı sıcaklık',
};
