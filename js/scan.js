// CAN yanıtlarını (başlıklar açıkken) birleştirme ve tüm kontrol ünitelerinde arıza kodu taraması (yalnızca okuma)
import { decodeDtcs } from './dtc.js?v=47';

const bytesOf = (s) => (s.match(/../g) || []).map((h) => parseInt(h, 16));
const hex = (n, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');

// ATH1 + ATCAF1 satırları → [{ id, data }] (ISO-TP çok parçalı mesajlar gönderen üniteye göre birleştirilir)
export function parseIsoTp(lines, idLen = 3) {
  const done = [], open = new Map();
  for (const raw of lines) {
    const l = raw.replace(/\s+/g, '').toUpperCase();
    if (l.length < idLen + 2 || !/^[0-9A-F]+$/.test(l) || (l.length - idLen) % 2) continue;
    const id = l.slice(0, idLen), [pci, ...rest] = bytesOf(l.slice(idLen));
    const type = pci >> 4;
    if (type === 0) done.push({ id, data: rest.slice(0, pci & 15) });
    else if (type === 1) open.set(id, { len: ((pci & 15) << 8) | rest[0], data: rest.slice(1) });
    else if (type === 2 && open.has(id)) open.get(id).data.push(...rest);
    const m = open.get(id);
    if (m && m.data.length >= m.len) { done.push({ id, data: m.data.slice(0, m.len) }); open.delete(id); }
  }
  for (const [id, m] of open) done.push({ id, data: m.data }); // eksik kalan mesajdaki kodlar da kaybolmasın
  return done;
}

const codeOf = (hi, lo) => decodeDtcs(['43' + hex(hi) + hex(lo)], false)[0];

// Mode 03/07/0A yanıtı (CAN): 43 <adet> <kod çiftleri>
export function dtcsFromCan(lines, mode, idLen = 3) {
  const sid = parseInt(mode, 16) + 0x40;
  const msgs = parseIsoTp(lines, idLen).filter((m) => m.data[0] === sid);
  if (!msgs.length) throw new Error('Araçtan yanıt alınamadı' + (lines.length ? ': ' + lines.join(' ') : ''));
  const out = [];
  for (const { data } of msgs) {
    for (let i = 2; i + 1 < data.length && i < 2 + data[1] * 2; i += 2) {
      const c = codeOf(data[i], data[i + 1]);
      if (c && !out.includes(c)) out.push(c);
    }
  }
  return out;
}

// UDS 59 02 <maske> (kod3 + durum)* ya da KWP2000 58 <adet> (kod2 + durum)*
export function moduleDtcs(data) {
  const out = [], uds = data[0] === 0x59;
  const size = uds ? 4 : 3;
  for (let i = uds ? 3 : 2; i + size <= data.length; i += size) {
    const base = codeOf(data[i], data[i + 1]);
    if (!base) continue;
    out.push({ code: uds ? base + '-' + hex(data[i + 2]) : base, base, status: data[i + size - 1] });
  }
  return out;
}

// Yaygın teşhis adresleri (markaya göre değişebilir; bilinmeyen adres "Ünite" olarak gösterilir)
export const MODULE_NAMES = {
  '7E0': 'Motor', '7E1': 'Şanzıman', '760': 'ABS / ESP (Ford)', '737': 'Airbag (Ford)', '726': 'Gövde kontrol (Ford)', '720': 'Gösterge paneli (Ford)',
  '730': 'Direksiyon (Ford)', '713': 'ABS / ESP (VW grubu)', '715': 'Airbag (VW grubu)', '714': 'Gösterge paneli (VW grubu)', '710': 'Gateway (VW grubu)', '712': 'Direksiyon (VW grubu)',
};

// Tüm 11 bit teşhis adreslerine "arıza kodlarını bildir" sorar. protocol: ATSP ile geri yüklenecek protokol
export async function scanModules(elm, { protocol = '6', onProgress, onModule, cancelled = () => false, from = 0x700, to = 0x7F7 } = {}) {
  const send = (c, t = 3000) => elm.cmd(c, t);
  const ask = async (req) => {
    const lines = await send(req, 6000);
    // "yanıt bekleniyor" (7F xx 78) ara mesajlarını ele
    return parseIsoTp(lines).filter((m) => !(m.data[0] === 0x7F && m.data[2] === 0x78));
  };
  const found = [];
  try {
    for (const c of ['ATH1', 'ATAT0', 'ATST32', 'ATCF700', 'ATCM700']) await send(c);
    for (let addr = from; addr <= to; addr++) {
      if (cancelled()) break;
      if (addr === 0x7DF || (addr >= 0x7E8 && addr <= 0x7EF)) continue;
      const tx = hex(addr, 3);
      onProgress?.((addr - from) / (to - from || 1), tx);
      try {
        await send('ATSH' + tx);
        await send('ATFCSH' + tx); await send('ATFCSD300000'); await send('ATFCSM1');
        let [m] = await ask('19020D');
        if (!m) continue;
        if (m.data[0] === 0x7F && (m.data[2] === 0x7E || m.data[2] === 0x7F)) { await ask('1003'); [m] = await ask('19020D'); }
        if (m?.data[0] === 0x7F && m.data[2] === 0x11) [m] = await ask('1800FF00');
        const ok = m && (m.data[0] === 0x59 || m.data[0] === 0x58);
        const mod = { tx, rx: m?.id, name: MODULE_NAMES[tx] || 'Ünite', dtcs: ok ? moduleDtcs(m.data) : null };
        found.push(mod); onModule?.(mod);
      } catch (e) { if (!/Zaman aşımı/.test(e.message)) throw e; }
    }
  } finally {
    // adaptörü canlı veri ayarlarına geri döndür
    for (const c of ['ATD', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT2', 'ATSTFF', 'ATSP' + protocol]) await send(c, 4000).catch(() => {});
  }
  return found;
}
