// Mode 01 PID tanımları. f(a,b,c,d) ham baytlardan değeri üretir.
// fast: her turda sorgulanır, değilse sırayla tek tek araya girer.
// key: panodaki benzersiz ad (varsayılan id). Aynı PID'den birden fazla değer türetilebilir.
// lbl: sayısal değeri metne çevirir. dec: ondalık basamak.
const FUEL_STATUS = { 1: 'Açık çevrim (motor soğuk)', 2: 'Kapalı çevrim (lambda)', 4: 'Açık çevrim (yük/yavaşlama)', 8: 'Açık çevrim (arıza)', 16: 'Kapalı çevrim (sensör arızası)', 0: '—' };
const OBD_STD = { 1: 'OBD-II (CARB)', 2: 'OBD (EPA)', 3: 'OBD ve OBD-II', 4: 'OBD-I', 5: 'OBD değil', 6: 'EOBD (Avrupa)', 7: 'EOBD ve OBD-II', 8: 'EOBD ve OBD', 9: 'EOBD, OBD ve OBD-II', 10: 'JOBD (Japonya)', 11: 'JOBD ve OBD-II', 12: 'JOBD ve EOBD', 13: 'JOBD, EOBD ve OBD-II' };
const SEC_AIR = { 0: 'Yok', 1: 'Yukarı akış', 2: 'Katalizör öncesi', 4: 'Dış hava / kapalı', 8: 'Tanı için pompa' };
const FUEL_TYPE = { 0: '—', 1: 'Benzin', 2: 'Metanol', 3: 'Etanol', 4: 'Dizel', 5: 'LPG', 6: 'CNG', 7: 'Propan', 8: 'Elektrik', 9: 'Benzin (çift yakıt)', 10: 'Metanol (çift yakıt)', 11: 'Etanol (çift yakıt)', 12: 'LPG (çift yakıt)', 13: 'CNG (çift yakıt)', 14: 'Propan (çift yakıt)', 15: 'Elektrik (çift yakıt)', 16: 'Elektrik + yanmalı motor', 17: 'Hibrit benzin', 18: 'Hibrit etanol', 19: 'Hibrit dizel', 20: 'Hibrit elektrik', 21: 'Hibrit elektrik + yanmalı', 22: 'Hibrit rejeneratif', 23: 'Dizel (çift yakıt)' };
const pct = (a) => a * 100 / 255;
const s16 = (a, b) => ((a * 256 + b) << 16) >> 16;
const u32 = (a, b, c, d) => a * 16777216 + b * 65536 + c * 256 + d;

export const PIDS = [
  { id: '03', name: 'Yakıt Sistemi Durumu', unit: '', min: 0, max: 16, f: (a) => a, lbl: (v) => FUEL_STATUS[v] ?? 'Bilinmiyor (' + v + ')', grp: 'Yakıt' },
  { id: '04', name: 'Motor Yükü', unit: '%', min: 0, max: 100, fast: true, f: (a) => a * 100 / 255, grp: 'Motor' },
  { id: '05', mid: true, name: 'Soğutma Suyu', unit: '°C', min: -40, max: 130, warn: 105, f: (a) => a - 40, grp: 'Sıcaklık' },
  { id: '06', mid: true, name: 'Kısa Dönem Yakıt Düz.', unit: '%', min: -25, max: 25, f: (a) => a / 1.28 - 100, grp: 'Yakıt' },
  { id: '07', mid: true, name: 'Uzun Dönem Yakıt Düz.', unit: '%', min: -25, max: 25, f: (a) => a / 1.28 - 100, grp: 'Yakıt' },
  { id: '0A', name: 'Yakıt Basıncı (gösterge)', unit: 'kPa', min: 0, max: 765, dec: 0, f: (a) => a * 3, grp: 'Yakıt' },
  { id: '0B', mid: true, name: 'Emme Manifold Basıncı', unit: 'kPa', min: 0, max: 255, dec: 0, f: (a) => a, grp: 'Hava' },
  { id: '0C', name: 'Motor Devri', unit: 'rpm', min: 0, max: 7000, warn: 6500, fast: true, f: (a, b) => (a * 256 + b) / 4, grp: 'Motor' },
  { id: '0D', name: 'Araç Hızı', unit: 'km/h', min: 0, max: 240, fast: true, f: (a) => a, grp: 'Motor' },
  { id: '0E', name: 'Ateşleme Avansı', unit: '°', min: -64, max: 64, f: (a) => a / 2 - 64, grp: 'Motor' },
  { id: '0F', mid: true, name: 'Emme Havası Sıc.', unit: '°C', min: -40, max: 100, f: (a) => a - 40, grp: 'Sıcaklık' },
  { id: '10', name: 'Hava Kütle Akışı (MAF)', unit: 'g/s', min: 0, max: 200, fast: true, f: (a, b) => (a * 256 + b) / 100, grp: 'Hava' },
  { id: '11', name: 'Gaz Kelebeği', unit: '%', min: 0, max: 100, fast: true, f: (a) => a * 100 / 255, grp: 'Hava' },
  { id: '12', name: 'İkincil Hava Durumu', unit: '', min: 0, max: 8, f: (a) => a, lbl: (v) => SEC_AIR[v] ?? String(v), grp: 'Emisyon' },
  { id: '14', name: 'Lambda B1S1 Voltajı', unit: 'V', min: 0, max: 1.3, dec: 3, f: (a) => a / 200, grp: 'Lambda' },
  { id: '15', name: 'Lambda B1S2 Voltajı', unit: 'V', min: 0, max: 1.3, dec: 3, f: (a) => a / 200, grp: 'Lambda' },
  { id: '1C', name: 'OBD Standardı', unit: '', min: 0, max: 20, f: (a) => a, lbl: (v) => OBD_STD[v] ?? 'Kod ' + v, grp: 'Araç' },
  { id: '1F', name: 'Motor Çalışma Süresi', unit: 's', min: 0, max: 3600, f: (a, b) => a * 256 + b, grp: 'Araç' },
  { id: '21', name: 'MIL Sonrası Mesafe', unit: 'km', min: 0, max: 1000, f: (a, b) => a * 256 + b, grp: 'Araç' },
  { id: '22', name: 'Yakıt Rayı Basıncı (vakuma göre)', unit: 'kPa', min: 0, max: 5000, dec: 0, f: (a, b) => (a * 256 + b) * 0.079, grp: 'Yakıt' },
  { id: '23', name: 'Yakıt Rayı Basıncı (direkt enj.)', unit: 'kPa', min: 0, max: 15000, dec: 0, f: (a, b) => (a * 256 + b) * 10, grp: 'Yakıt' },
  { id: '24', key: '24', mid: true, name: 'Lambda (Geniş Bant B1S1)', unit: 'λ', min: 0.6, max: 1.6, f: (a, b) => (a * 256 + b) * 2 / 65536, grp: 'Lambda' },
  { id: '24', key: '24v', name: 'Lambda Sensör Voltajı B1S1', unit: 'V', min: 0, max: 8, dec: 2, f: (a, b, c, d) => (c * 256 + d) * 8 / 65536, grp: 'Lambda' },
  { id: '2C', name: 'Komut EGR', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Emisyon' },
  { id: '2D', name: 'EGR Hatası', unit: '%', min: -100, max: 100, f: (a) => a * 100 / 128 - 100, grp: 'Emisyon' },
  { id: '2E', name: 'Komut EVAP Purge', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Emisyon' },
  { id: '2F', name: 'Yakıt Seviyesi', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Yakıt' },
  { id: '30', name: 'Silmeden Sonra Isınma Sayısı', unit: '', min: 0, max: 255, dec: 0, f: (a) => a, grp: 'Araç' },
  { id: '31', name: 'Silme Sonrası Mesafe', unit: 'km', min: 0, max: 5000, f: (a, b) => a * 256 + b, grp: 'Araç' },
  { id: '32', name: 'EVAP Sistem Buhar Basıncı', unit: 'Pa', min: -8000, max: 8000, dec: 0, f: (a, b) => (((a * 256 + b) << 16) >> 16) / 4, grp: 'Emisyon' },
  { id: '33', name: 'Barometrik Basınç', unit: 'kPa', min: 60, max: 110, dec: 0, f: (a) => a, grp: 'Hava' },
  { id: '33', key: '33h', name: 'Tahmini Rakım (barometrik)', unit: 'm', min: 0, max: 3000, dec: 0, f: (a) => 44330 * (1 - Math.pow(a / 101.325, 0.1903)), grp: 'Hava' },
  { id: '34', key: '34', name: 'Lambda B1S1 (akım tipi)', unit: 'λ', min: 0.6, max: 1.6, f: (a, b) => (a * 256 + b) * 2 / 65536, grp: 'Lambda' },
  { id: '34', key: '34i', name: 'Lambda B1S1 Akımı', unit: 'mA', min: -128, max: 128, dec: 2, f: (a, b, c, d) => (c * 256 + d) / 256 - 128, grp: 'Lambda' },
  { id: '3C', name: 'Katalizör Sıcaklığı B1S1', unit: '°C', min: -40, max: 900, dec: 0, f: (a, b) => (a * 256 + b) / 10 - 40, grp: 'Sıcaklık' },
  { id: '3E', name: 'Katalizör Sıcaklığı B1S2', unit: '°C', min: -40, max: 900, dec: 0, f: (a, b) => (a * 256 + b) / 10 - 40, grp: 'Sıcaklık' },
  { id: '42', name: 'Kontrol Modülü Voltajı', unit: 'V', min: 8, max: 16, f: (a, b) => (a * 256 + b) / 1000, grp: 'Araç' },
  { id: '43', name: 'Mutlak Motor Yükü', unit: '%', min: 0, max: 200, f: (a, b) => (a * 256 + b) * 100 / 255, grp: 'Motor' },
  { id: '44', name: 'Komut Lambda', unit: 'λ', min: 0.6, max: 1.6, f: (a, b) => (a * 256 + b) * 2 / 65536, grp: 'Lambda' },
  { id: '45', name: 'Bağıl Gaz Kelebeği', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Hava' },
  { id: '46', name: 'Dış Hava Sıcaklığı', unit: '°C', min: -40, max: 60, f: (a) => a - 40, grp: 'Sıcaklık' },
  { id: '47', name: 'Mutlak Gaz Kelebeği B', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Hava' },
  { id: '49', name: 'Gaz Pedalı D', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Motor' },
  { id: '4A', name: 'Gaz Pedalı E', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Motor' },
  { id: '4C', name: 'Komut Gaz Kelebeği', unit: '%', min: 0, max: 100, f: (a) => a * 100 / 255, grp: 'Hava' },
  { id: '4D', name: 'MIL Açıkken Geçen Süre', unit: 'dk', min: 0, max: 600, dec: 0, f: (a, b) => a * 256 + b, grp: 'Araç' },
  { id: '4E', name: 'Silmeden Beri Geçen Süre', unit: 'dk', min: 0, max: 600, dec: 0, f: (a, b) => a * 256 + b, grp: 'Araç' },
  { id: '5C', name: 'Yağ Sıcaklığı', unit: '°C', min: -40, max: 160, warn: 130, f: (a) => a - 40, grp: 'Sıcaklık' },
  { id: '5D', name: 'Enjeksiyon Zamanlaması', unit: '°', min: -210, max: 302, f: (a, b) => (a * 256 + b) / 128 - 210, grp: 'Yakıt' },
  { id: '5E', name: 'Yakıt Debisi', unit: 'L/h', min: 0, max: 40, f: (a, b) => (a * 256 + b) / 20, grp: 'Yakıt' },
  // --- diğer lambda sondaları (yerleşim 13/1D PID'ine göre değişir) ---
  ...[['16', 'B1S3 / B2S1'], ['17', 'B1S4 / B2S2'], ['18', 'B2S1 / B3S1'], ['19', 'B2S2 / B3S2'], ['1A', 'B2S3 / B4S1'], ['1B', 'B2S4 / B4S2']].map(([id, s]) => ({ id, name: `Lambda ${s} Voltajı`, unit: 'V', min: 0, max: 1.3, dec: 3, f: (a) => a / 200, grp: 'Lambda' })),
  ...['25', '26', '27', '28', '29', '2A', '2B'].flatMap((id, i) => [
    { id, name: `Lambda Sondası ${i + 2} (geniş bant)`, unit: 'λ', min: 0.6, max: 1.6, f: (a, b) => (a * 256 + b) * 2 / 65536, grp: 'Lambda' },
    { id, key: id + 'v', name: `Lambda Sondası ${i + 2} Voltajı`, unit: 'V', min: 0, max: 8, dec: 2, f: (a, b, c, d) => (c * 256 + d) * 8 / 65536, grp: 'Lambda' }]),
  ...['35', '36', '37', '38', '39', '3A', '3B'].flatMap((id, i) => [
    { id, name: `Lambda Sondası ${i + 2} (akım tipi)`, unit: 'λ', min: 0.6, max: 1.6, f: (a, b) => (a * 256 + b) * 2 / 65536, grp: 'Lambda' },
    { id, key: id + 'i', name: `Lambda Sondası ${i + 2} Akımı`, unit: 'mA', min: -128, max: 128, dec: 2, f: (a, b, c, d) => (c * 256 + d) / 256 - 128, grp: 'Lambda' }]),
  { id: '08', name: 'Kısa Dönem Yakıt Düz. (Bank 2)', unit: '%', min: -25, max: 25, f: (a) => a / 1.28 - 100, grp: 'Yakıt' },
  { id: '09', name: 'Uzun Dönem Yakıt Düz. (Bank 2)', unit: '%', min: -25, max: 25, f: (a) => a / 1.28 - 100, grp: 'Yakıt' },
  { id: '3D', name: 'Katalizör Sıcaklığı B2S1', unit: '°C', min: -40, max: 900, dec: 0, f: (a, b) => (a * 256 + b) / 10 - 40, grp: 'Sıcaklık' },
  { id: '3F', name: 'Katalizör Sıcaklığı B2S2', unit: '°C', min: -40, max: 900, dec: 0, f: (a, b) => (a * 256 + b) / 10 - 40, grp: 'Sıcaklık' },
  { id: '48', name: 'Mutlak Gaz Kelebeği C', unit: '%', min: 0, max: 100, f: pct, grp: 'Hava' },
  { id: '4B', name: 'Gaz Pedalı F', unit: '%', min: 0, max: 100, f: pct, grp: 'Motor' },
  { id: '51', name: 'Yakıt Tipi', unit: '', min: 0, max: 23, f: (a) => a, lbl: (v) => FUEL_TYPE[v] ?? 'Kod ' + v, grp: 'Araç' },
  { id: '52', name: 'Etanol Oranı', unit: '%', min: 0, max: 100, f: pct, grp: 'Yakıt' },
  { id: '53', name: 'EVAP Mutlak Buhar Basıncı', unit: 'kPa', min: 0, max: 330, f: (a, b) => (a * 256 + b) / 200, grp: 'Emisyon' },
  { id: '54', name: 'EVAP Buhar Basıncı (geniş)', unit: 'Pa', min: -32768, max: 32767, dec: 0, f: (a, b) => s16(a, b), grp: 'Emisyon' },
  ...[['55', 'Kısa Dönem İkincil Lambda Düz. (Bank 1)'], ['56', 'Uzun Dönem İkincil Lambda Düz. (Bank 1)'], ['57', 'Kısa Dönem İkincil Lambda Düz. (Bank 2)'], ['58', 'Uzun Dönem İkincil Lambda Düz. (Bank 2)']].map(([id, name]) => ({ id, name, unit: '%', min: -25, max: 25, f: (a) => a / 1.28 - 100, grp: 'Yakıt' })),
  { id: '59', name: 'Yakıt Rayı Mutlak Basıncı', unit: 'kPa', min: 0, max: 200000, dec: 0, f: (a, b) => (a * 256 + b) * 10, grp: 'Yakıt' },
  { id: '5A', name: 'Bağıl Gaz Pedalı', unit: '%', min: 0, max: 100, f: pct, grp: 'Motor' },
  { id: '5B', name: 'Hibrit/EV Batarya (kalan)', unit: '%', min: 0, max: 100, f: pct, grp: 'Batarya' },
  { id: '61', name: 'İstenen Motor Torku', unit: '%', min: -125, max: 130, dec: 0, f: (a) => a - 125, grp: 'Motor' },
  { id: '62', name: 'Gerçek Motor Torku', unit: '%', min: -125, max: 130, dec: 0, f: (a) => a - 125, grp: 'Motor' },
  { id: '63', name: 'Referans Motor Torku', unit: 'Nm', min: 0, max: 1000, dec: 0, f: (a, b) => a * 256 + b, grp: 'Motor' },
  // --- 1. baytı "hangi sensör var" bilgisini taşıyan PID'ler: bit = destek biti, n = gereken bayt sayısı.
  // alias: araç eski PID'i vermiyorsa değer onun yerine de kullanılır (gösterge ve tüketim hesabı için).
  { id: '66', alias: '10', bit: 0, n: 3, name: 'Hava Kütle Akışı A', unit: 'g/s', min: 0, max: 400, fast: true, f: (a, b, c) => (b * 256 + c) / 32, grp: 'Hava' },
  { id: '66', key: '66b', bit: 1, n: 5, name: 'Hava Kütle Akışı B', unit: 'g/s', min: 0, max: 400, f: (a, b, c, d, e) => (d * 256 + e) / 32, grp: 'Hava' },
  { id: '67', alias: '05', bit: 0, n: 2, mid: true, name: 'Soğutma Suyu 1', unit: '°C', min: -40, max: 130, warn: 105, f: (a, b) => b - 40, grp: 'Sıcaklık' },
  { id: '67', key: '67b', bit: 1, n: 3, name: 'Soğutma Suyu 2', unit: '°C', min: -40, max: 130, f: (a, b, c) => c - 40, grp: 'Sıcaklık' },
  { id: '68', alias: '0F', bit: 0, n: 2, name: 'Emme Havası Sıc. 1', unit: '°C', min: -40, max: 100, f: (a, b) => b - 40, grp: 'Sıcaklık' },
  { id: '68', key: '68b', bit: 1, n: 3, name: 'Emme Havası Sıc. 2', unit: '°C', min: -40, max: 100, f: (a, b, c) => c - 40, grp: 'Sıcaklık' },
  { id: '69', bit: 0, n: 2, long: true, name: 'Komut EGR A', unit: '%', min: 0, max: 100, f: (a, b) => pct(b), grp: 'Emisyon' },
  { id: '69', key: '69b', bit: 1, n: 3, long: true, name: 'Gerçek EGR A', unit: '%', min: 0, max: 100, f: (a, b, c) => pct(c), grp: 'Emisyon' },
  { id: '6A', bit: 0, n: 2, name: 'Dizel Emme Kelebeği (komut)', unit: '%', min: 0, max: 100, f: (a, b) => pct(b), grp: 'Hava' },
  { id: '6A', key: '6Ab', bit: 1, n: 3, name: 'Dizel Emme Kelebeği (konum)', unit: '%', min: 0, max: 100, f: (a, b, c) => pct(c), grp: 'Hava' },
  { id: '6B', bit: 0, n: 2, name: 'EGR Sıcaklığı', unit: '°C', min: -40, max: 215, dec: 0, f: (a, b) => b - 40, grp: 'Sıcaklık' },
  { id: '6C', bit: 0, n: 2, name: 'Gaz Kelebeği A (komut)', unit: '%', min: 0, max: 100, f: (a, b) => pct(b), grp: 'Hava' },
  { id: '6C', key: '6Cb', bit: 1, n: 3, name: 'Gaz Kelebeği A (konum)', unit: '%', min: 0, max: 100, f: (a, b, c) => pct(c), grp: 'Hava' },
  { id: '6D', bit: 0, n: 3, long: true, name: 'Yakıt Rayı Basıncı A (hedef)', unit: 'kPa', min: 0, max: 200000, dec: 0, f: (a, b, c) => (b * 256 + c) * 10, grp: 'Yakıt' },
  { id: '6D', key: '6Db', bit: 1, n: 5, long: true, name: 'Yakıt Rayı Basıncı A', unit: 'kPa', min: 0, max: 200000, dec: 0, f: (a, b, c, d, e) => (d * 256 + e) * 10, grp: 'Yakıt' },
  { id: '6F', bit: 0, n: 2, name: 'Turbo Giriş Basıncı', unit: 'kPa', min: 0, max: 255, dec: 0, f: (a, b) => b, grp: 'Turbo' },
  { id: '70', bit: 0, n: 3, long: true, name: 'Turbo Basıncı A (hedef)', unit: 'kPa', min: 0, max: 400, f: (a, b, c) => (b * 256 + c) / 32, grp: 'Turbo' },
  { id: '70', key: '70b', bit: 1, n: 5, long: true, name: 'Turbo Basıncı A', unit: 'kPa', min: 0, max: 400, f: (a, b, c, d, e) => (d * 256 + e) / 32, grp: 'Turbo' },
  { id: '71', bit: 0, n: 2, long: true, name: 'Turbo Kanatçık VGT (hedef)', unit: '%', min: 0, max: 100, f: (a, b) => pct(b), grp: 'Turbo' },
  { id: '71', key: '71b', bit: 1, n: 3, long: true, name: 'Turbo Kanatçık VGT (konum)', unit: '%', min: 0, max: 100, f: (a, b, c) => pct(c), grp: 'Turbo' },
  { id: '72', bit: 0, n: 2, name: 'Wastegate (hedef)', unit: '%', min: 0, max: 100, f: (a, b) => pct(b), grp: 'Turbo' },
  { id: '72', key: '72b', bit: 1, n: 3, name: 'Wastegate (konum)', unit: '%', min: 0, max: 100, f: (a, b, c) => pct(c), grp: 'Turbo' },
  { id: '73', bit: 0, n: 3, name: 'Egzoz Basıncı (Bank 1)', unit: 'kPa', min: 0, max: 655, f: (a, b, c) => (b * 256 + c) / 100, grp: 'Emisyon' },
  { id: '74', bit: 0, n: 3, name: 'Turbo Devri A', unit: 'rpm', min: 0, max: 300000, f: (a, b, c) => (b * 256 + c) * 10, grp: 'Turbo' },
  { id: '75', bit: 0, n: 2, long: true, name: 'Turbo A Kompresör Giriş Sıc.', unit: '°C', min: -40, max: 215, dec: 0, f: (a, b) => b - 40, grp: 'Turbo' },
  { id: '75', key: '75b', bit: 1, n: 3, long: true, name: 'Turbo A Kompresör Çıkış Sıc.', unit: '°C', min: -40, max: 215, dec: 0, f: (a, b, c) => c - 40, grp: 'Turbo' },
  { id: '77', bit: 0, n: 2, name: 'Intercooler Sıcaklığı', unit: '°C', min: -40, max: 215, dec: 0, f: (a, b) => b - 40, grp: 'Sıcaklık' },
  ...['78', '79'].flatMap((id, bank) => [0, 1, 2, 3].map((i) => ({ id, key: id + 's' + (i + 1), bit: i, n: 3 + i * 2, long: true, name: `Egzoz Gazı Sıc. B${bank + 1}S${i + 1}`, unit: '°C', min: -40, max: 1000, dec: 0, f: (...x) => (x[1 + i * 2] * 256 + x[2 + i * 2]) / 10 - 40, grp: 'Sıcaklık' }))),
  { id: '7A', bit: 0, n: 3, long: true, name: 'DPF Basınç Farkı (Bank 1)', unit: 'kPa', min: -10, max: 100, dec: 2, f: (a, b, c) => s16(b, c) / 100, grp: 'Emisyon' },
  { id: '7B', bit: 0, n: 3, long: true, name: 'DPF Basınç Farkı (Bank 2)', unit: 'kPa', min: -10, max: 100, dec: 2, f: (a, b, c) => s16(b, c) / 100, grp: 'Emisyon' },
  { id: '7C', bit: 0, n: 3, long: true, name: 'DPF Giriş Sıcaklığı', unit: '°C', min: -40, max: 1000, dec: 0, f: (a, b, c) => (b * 256 + c) / 10 - 40, grp: 'Emisyon' },
  { id: '7C', key: '7Cb', bit: 1, n: 5, long: true, name: 'DPF Çıkış Sıcaklığı', unit: '°C', min: -40, max: 1000, dec: 0, f: (a, b, c, d, e) => (d * 256 + e) / 10 - 40, grp: 'Emisyon' },
  { id: '7F', bit: 0, n: 5, long: true, name: 'Toplam Motor Çalışma Süresi', unit: 'saat', min: 0, max: 20000, dec: 0, f: (a, b, c, d, e) => u32(b, c, d, e) / 3600, grp: 'Araç' },
  { id: '83', bit: 0, n: 3, long: true, name: 'NOx Sensörü 1', unit: 'ppm', min: 0, max: 3000, dec: 0, f: (a, b, c) => b * 256 + c, grp: 'Emisyon' },
  { id: '84', name: 'Manifold Yüzey Sıcaklığı', unit: '°C', min: -40, max: 215, dec: 0, f: (a) => a - 40, grp: 'Sıcaklık' },
  { id: '85', bit: 2, n: 6, long: true, name: 'AdBlue Seviyesi', unit: '%', min: 0, max: 100, f: (a, b, c, d, e, g) => pct(g), grp: 'Emisyon' },
  { id: '87', alias: '0B', bit: 0, n: 3, mid: true, name: 'Emme Manifold Basıncı A', unit: 'kPa', min: 0, max: 400, f: (a, b, c) => (b * 256 + c) / 32, grp: 'Hava' },
  { id: '8D', name: 'Mutlak Gaz Kelebeği G', unit: '%', min: 0, max: 100, f: pct, grp: 'Hava' },
  { id: '8E', name: 'Motor Sürtünme Torku', unit: '%', min: -125, max: 130, dec: 0, f: (a) => a - 125, grp: 'Motor' },
  { id: '9A', bit: 1, n: 4, long: true, name: 'Hibrit/EV Batarya Voltajı', unit: 'V', min: 0, max: 1024, f: (a, b, c, d) => (c * 256 + d) / 64, grp: 'Batarya' },
  { id: '9A', key: '9Ab', bit: 2, n: 6, long: true, name: 'Hibrit/EV Batarya Akımı', unit: 'A', min: -500, max: 500, f: (a, b, c, d, e, g) => s16(e, g) / 10, grp: 'Batarya' },
  { id: '9D', n: 2, name: 'Motor Yakıt Debisi', unit: 'g/s', min: 0, max: 50, dec: 2, f: (a, b) => (a * 256 + b) / 50, grp: 'Yakıt' },
  { id: '9E', n: 2, name: 'Egzoz Gazı Debisi', unit: 'kg/h', min: 0, max: 2000, f: (a, b) => (a * 256 + b) / 5, grp: 'Emisyon' },
  { id: 'A2', n: 2, name: 'Silindir Başına Yakıt', unit: 'mg/str', min: 0, max: 200, f: (a, b) => (a * 256 + b) / 32, grp: 'Yakıt' },
  { id: 'A4', bit: 1, n: 4, name: 'Gerçek Vites Oranı', unit: '', min: 0, max: 10, dec: 2, f: (a, b, c, d) => (c * 256 + d) / 1000, grp: 'Araç' },
  { id: 'A5', bit: 0, n: 2, name: 'AdBlue Dozajı (komut)', unit: '%', min: 0, max: 100, f: (a, b) => b / 2, grp: 'Emisyon' },
  { id: 'A6', n: 4, name: 'Kilometre Sayacı', unit: 'km', min: 0, max: 500000, f: (a, b, c, d) => u32(a, b, c, d) / 10, grp: 'Araç' },
];
PIDS.forEach((p) => { p.key = p.key || p.id; });

// Yanıtı ilk pakete sığmayan PID'ler tam uzunlukta okunur
export const LONG_PIDS = new Set(PIDS.filter((p) => p.long).map((p) => p.id));
// Baytlardan değer; sensör yoksa (destek biti kapalı) ya da yanıt eksikse null
export function calcPid(p, b) {
  if (!b || (p.n && b.length < p.n) || (p.bit != null && !(b[0] & (1 << p.bit)))) return null;
  const x = [...b];
  while (x.length < 4) x.push(0);
  return p.f(...x);
}

// Gösterge dışı, yalnızca durum için okunan PID: 0101 (MIL + DTC sayısı + monitör durumu)
export const STATUS_PID = '01';

// Anormal değer eşikleri (SI birimleriyle). warn: dikkat, crit: kritik. hi: üst, lo: alt, abs: mutlak sapma
export const ALERTS = {
  '05': { name: 'Soğutma suyu', unit: '°C', hi: [100, 108], text: 'çok yüksek — motoru kontrol edin' },
  '5C': { name: 'Yağ sıcaklığı', unit: '°C', hi: [120, 135], text: 'çok yüksek' },
  '0C': { name: 'Motor devri', unit: 'rpm', hi: [6200, 6600], text: 'kırmızı bölgede' },
  '06': { name: 'Kısa dönem yakıt düzeltmesi', unit: '%', abs: [15, 25], text: 'normal dışı — karışım hatası olabilir' },
  '07': { name: 'Uzun dönem yakıt düzeltmesi', unit: '%', abs: [15, 25], text: 'normal dışı — hava kaçağı/enjektör olabilir' },
  '42': { name: 'Akü / modül voltajı', unit: 'V', lo: [11.8, 11], hi: [15, 15.6], text: 'normal dışı — şarj sistemini kontrol edin' },
  '0F': { name: 'Emme havası', unit: '°C', hi: [70, 90], text: 'çok yüksek' },
};
// -> null | { level: 'warn' | 'crit', msg }
export function alertOf(key, v) {
  const a = ALERTS[key];
  if (!a || v == null || isNaN(v)) return null;
  const test = (i) => (a.hi && v >= a.hi[i]) || (a.lo && v <= a.lo[i]) || (a.abs && Math.abs(v) >= a.abs[i]);
  const level = test(1) ? 'crit' : test(0) ? 'warn' : null;
  if (!level) return null;
  return { level, msg: `${a.name} ${(+v).toFixed(Math.abs(v) >= 100 ? 0 : 1)} ${a.unit} ${a.text}` };
}

// Telefonun/bilgisayarın GPS'inden gelen rakım: OBD'den okunmaz (gps: true), Geolocation ile beslenir
export const GPS_PID = { id: 'GPS', key: 'gpsAlt', gps: true, name: 'GPS Rakımı', unit: 'm', min: 0, max: 3000, dec: 0, f: (a) => a, grp: 'Konum' };
export const PID_BY_KEY = Object.fromEntries([...PIDS, GPS_PID].map((p) => [p.key, p]));
// aynı PID'den türeyen ilk tanım (listeleme için)
export const PID_BY_ID = {};
for (const p of PIDS) PID_BY_ID[p.id] ||= p;

// Panoda kart olarak gösterilmeyen, ama aracın bildirebildiği standart PID'lerin adları (yalnızca bilgi amaçlı)
export const EXTRA_NAMES = {
  '13': 'Lambda sondalarının yeri', '1D': 'Lambda sondalarının yeri (4 banka)', '1E': 'PTO durumu',
  '41': 'Bu sürüş döngüsünde monitör durumu', '4F': 'Lambda/MAP azami değerleri', '50': 'MAF azami değeri', '5F': 'Emisyon standardı', '64': 'Motor tork noktaları', '65': 'Yardımcı giriş/çıkışlar', '6E': 'Enjeksiyon basınç kontrolü', '76': 'Turbo B sıcaklıkları',
  '7D': 'NOx kontrol alanı', '7E': 'Partikül kontrol alanı', '81': 'Emisyon cihazı çalışma süresi', '82': 'Emisyon cihazı çalışma süresi', '86': 'Partikül sensörü', '88': 'SCR uyarı sistemi', '89': 'Emisyon cihazı çalışma süresi', '8A': 'Emisyon cihazı çalışma süresi',
  '8B': 'Dizel egzoz arıtma durumu', '8C': 'O2 sensörü (geniş aralık)', '8F': 'Partikül sensörü', '90': 'WWH-OBD bilgisi', '91': 'WWH-OBD bilgisi', '92': 'Yakıt sistemi kontrolü', '93': 'WWH-OBD sayaçları', '94': 'NOx uyarı sistemi', '98': 'Egzoz sıcaklık sensörleri', '99': 'Egzoz sıcaklık sensörleri',
  '9B': 'AdBlue sensörü', '9C': 'O2 sensör verisi', '9F': 'Yakıt sistemi kullanım oranı', 'A1': 'NOx düzeltilmiş', 'A3': 'EVAP basıncı', 'A7': 'NOx sensör 3-4', 'A8': 'NOx düzeltilmiş 3-4', 'A9': 'ABS kapatma anahtarı',
  '20': 'Desteklenen PID 21-40', '40': 'Desteklenen PID 41-60', '60': 'Desteklenen PID 61-80', '80': 'Desteklenen PID 81-A0', 'A0': 'Desteklenen PID A1-C0', 'C0': 'Desteklenen PID C1-E0',
};

// Varsayılan grafik seçimi
export const DEFAULT_CHARTS = ['0C', '0D', '05', '11'];

export function fmt(p, v) {
  if (v == null || Number.isNaN(v)) return '—';
  if (p.lbl) return p.lbl(v);
  const d = p.dec ?? ({ rpm: 0, 'km/h': 0, km: 0, s: 0, 'λ': 2, V: 2 }[p.unit] ?? 1);
  return v.toFixed(d);
}
