import { DTC_DB, FAILURE_TYPE } from './dtcdb.js?v=48';
// Mode 03 yanıtını kod listesine çevirir ve yaygın kodlara Türkçe açıklama verir.
export function decodeDtcs(lines, isCAN, prefix = '43') {
  const out = [];
  for (const raw of lines) {
    const l = raw.replace(/^\d+:/, '').replace(/\s+/g, '').toUpperCase();
    if (!l.startsWith(prefix) || !/^[0-9A-F]+$/.test(l)) continue;
    const bytes = l.slice(prefix.length).match(/../g) || [];
    // CAN'da 43'ten sonra kod sayısı baytı gelir
    const data = isCAN || bytes.length % 2 === 1 ? bytes.slice(1) : bytes;
    for (let i = 0; i + 1 < data.length; i += 2) {
      const a = parseInt(data[i], 16), b = parseInt(data[i + 1], 16);
      if (!a && !b) continue;
      const code = 'PCBU'[a >> 6] + ((a >> 4) & 3) + (a & 15).toString(16).toUpperCase() +
        (b >> 4).toString(16).toUpperCase() + (b & 15).toString(16).toUpperCase();
      if (!out.includes(code)) out.push(code);
    }
  }
  return out;
}

export const DTC_INFO = DTC_DB;

const P0_AREA = { 0: 'yakıt/hava ölçümü', 1: 'yakıt/hava ölçümü', 2: 'yakıt enjeksiyonu', 3: 'ateşleme', 4: 'emisyon kontrolü', 5: 'hız/rölanti/yardımcı sistemler', 6: 'kontrol ünitesi', 7: 'şanzıman', 8: 'şanzıman', 9: 'şanzıman', A: 'hibrit/elektrikli tahrik', B: 'hibrit/elektrikli tahrik', C: 'hibrit/elektrikli tahrik' };
const AREA = { P: 'motor/şanzıman', C: 'şasi (fren, direksiyon, süspansiyon)', B: 'gövde (airbag, konfor, aydınlatma)', U: 'üniteler arası iletişim' };
// Üreticiye özel mi? (aynı kod her markada başka anlama gelir)
export const isMakerCode = (c) => (c[0] === 'P' ? c[1] === '1' || /^P3[0-3]/.test(c) : c[1] === '1' || c[1] === '2');

// Her koda bir açıklama verir; sözlükte yoksa hangi sisteme ait olduğunu söyler. "P0113-11" biçimi de kabul edilir.
export function dtcDescribe(code) {
  const [c, ftb] = String(code).split('-');
  const area = c[0] === 'P' && /[02]/.test(c[1]) ? P0_AREA[c[2]] || AREA.P : AREA[c[0]] || 'bilinmeyen sistem';
  const text = DTC_INFO[c] || (isMakerCode(c) ? `Üreticiye özel kod (${area}): anlamı markaya göre değişir, kodu aracın markasıyla aratın` : `Standart kod, sistem: ${area} (ayrıntılı açıklaması sözlükte yok)`);
  return FAILURE_TYPE[ftb] ? `${text} (${FAILURE_TYPE[ftb]})` : text;
}
