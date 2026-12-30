// CAN yanıtlarını (başlıklar açıkken) birleştirme ve tüm kontrol ünitelerinde arıza kodu taraması (yalnızca okuma)
import { decodeDtcs } from './dtc.js?v=48';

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
  for (const [id, m] of open) done.push({ id, data: m.data, short: true }); // eksik kalan mesajdaki kodlar da kaybolmasın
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
  '7E0': 'Motor', '7E1': 'Şanzıman', '18DA10F1': 'Motor', '18DA18F1': 'Şanzıman', '760': 'ABS / ESP (Ford)', '737': 'Airbag (Ford)', '726': 'Gövde kontrol (Ford)', '720': 'Gösterge paneli (Ford)',
  '730': 'Direksiyon (Ford)', '713': 'ABS / ESP (VW grubu)', '715': 'Airbag (VW grubu)', '714': 'Gösterge paneli (VW grubu)', '710': 'Gateway (VW grubu)', '712': 'Direksiyon (VW grubu)',
};

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const PSA = ['Peugeot', 'Citroën', 'DS'];

// Tarama adımları: her adım bir adresleme biçimidir. setup: adım başı ayarları; addr: adrese geçiş; fc: akış kontrolü başlığı
export function scanPasses(protocol, make = '') {
  const is29 = protocol === '7' || protocol === '9';
  const p11 = is29 ? String(+protocol - 1) : protocol, p29 = is29 ? protocol : String(+protocol + 1);
  const std11 = {
    proto: p11, idLen: 3, label: '11 bit', setup: ['ATCF700', 'ATCM700'],
    list: range(0x700, 0x7F7).filter((a) => a !== 0x7DF && !(a >= 0x7E8 && a <= 0x7EF)).map((a) => ({ tx: hex(a, 3), addr: ['ATSH' + hex(a, 3)], fc: ['ATFCSH' + hex(a, 3), 'ATFCSD300000'] })),
  };
  const ext29 = {
    proto: p29, idLen: 8, label: '29 bit', setup: ['ATCP18', 'ATCF18DAF100', 'ATCM1FFFFF00'],
    list: range(0, 0xFF).filter((a) => a !== 0xF1).map((a) => ({ tx: `18DA${hex(a)}F1`, addr: [`ATSHDA${hex(a)}F1`], fc: [`ATFCSH18DA${hex(a)}F1`, 'ATFCSD300000'] })),
  };
  const passes = is29 ? [ext29, std11] : [std11, ext29];
  // BMW/MINI: tüm üniteler 6F1 üzerinden, hedef adresi ilk veri baytındadır; yanıt 6xx F1 ... biçimindedir
  if (/BMW|MINI/i.test(make)) passes.splice(1, 0, {
    proto: p11, idLen: 5, label: 'BMW', setup: ['ATSH6F1', 'ATCF600', 'ATCM700'], teardown: ['ATCEA'],
    list: range(0, 0xEF).map((a) => ({ tx: '6F1/' + hex(a), addr: ['ATCEA' + hex(a)], fc: ['ATFCSH6F1', `ATFCSD${hex(a)}300000`] })),
  });
  // Peugeot/Citroën: yanıt adresi istek adresinin 0x20 ya da 0x100 altındadır
  if (PSA.some((m) => make.startsWith(m))) passes.splice(1, 0, {
    proto: p11, idLen: 3, label: 'PSA', setup: [],
    list: [...range(0x6A0, 0x6BF).map((a) => [a, a - 0x20]), ...range(0x740, 0x77F).map((a) => [a, a - 0x100])]
      .map(([t, r]) => ({ tx: hex(t, 3), addr: ['ATSH' + hex(t, 3), 'ATCRA' + hex(r, 3)], fc: ['ATFCSH' + hex(t, 3), 'ATFCSD300000'] })),
  });
  return passes;
}

// Teşhis adreslerine sırayla "arıza kodlarını bildir" sorar (yalnızca okuma). protocol: sonda geri yüklenecek protokol
export async function scanModules(elm, { protocol = '6', make = '', onProgress, onModule, cancelled = () => false, passes = scanPasses(protocol, make) } = {}) {
  const send = (c, t = 3000) => elm.cmd(c, t);
  const pending = (m) => m.data[0] === 0x7F && m.data[2] === 0x78; // "yanıt hazırlanıyor"
  const ask = async (req, pass, a) => {
    const once = async () => parseIsoTp(await send(req, 8000), pass.idLen);
    let all = await once();
    if (all.length && all.every(pending)) { // ünite yavaş: daha uzun bekleyerek yeniden sor
      await send('ATSTFF'); all = await once(); await send('ATST32');
    }
    if (all.some((m) => m.short)) { // çok parçalı yanıt: devam paketleri için akış kontrolünü bu adrese ayarla
      for (const c of [...a.fc, 'ATFCSM1']) await send(c);
      all = await once();
    }
    return all.find((m) => !pending(m));
  };
  const nrc = (m) => (m?.data[0] === 0x7F ? m.data[2] : null);
  const found = [], seen = new Set();
  const total = passes.reduce((n, p) => n + p.list.length, 0);
  let i = 0;
  try {
    for (const pass of passes) {
      if (cancelled()) break;
      for (const c of ['ATD', 'ATE0', 'ATL0', 'ATS0', 'ATSP' + pass.proto, 'ATH1', 'ATAT0', 'ATST32', ...pass.setup]) await send(c, 4000);
      for (const a of pass.list) {
        if (cancelled()) break;
        onProgress?.(i++ / total, `${pass.label}: ${a.tx}`);
        try {
          for (const c of a.addr) await send(c);
          let m = await ask('19020D', pass, a);
          if (!m) continue;
          if (nrc(m) === 0x7E || nrc(m) === 0x7F) { await ask('1003', pass, a); m = await ask('19020D', pass, a); }
          if (nrc(m) != null && nrc(m) !== 0x11) m = (await ask('1902FF', pass, a)) || m;
          if (nrc(m) != null) m = (await ask('1800FF00', pass, a)) || m;
          const key = pass.idLen + ':' + m?.id;
          if (seen.has(key)) continue;
          seen.add(key);
          const uds = m?.data[0] === 0x59;
          const dtcs = uds || m?.data[0] === 0x58 ? moduleDtcs(m.data).filter((d) => !uds || d.status & 0x0D) : null;
          const mod = { tx: a.tx, rx: m?.id, name: MODULE_NAMES[a.tx] || 'Ünite', dtcs: dtcs?.map((d) => ({ ...d, state: uds ? (d.status & 1 ? 'şu an aktif' : d.status & 8 ? 'kayıtlı' : 'bekleyen') : '' })) ?? null };
          found.push(mod); onModule?.(mod);
        } catch (e) { if (!/Zaman aşımı/.test(e.message)) throw e; }
      }
      for (const c of pass.teardown || []) await send(c);
    }
  } finally {
    // adaptörü canlı veri ayarlarına geri döndür
    for (const c of ['ATD', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATAT2', 'ATSTFF', 'ATSP' + protocol]) await send(c, 4000).catch(() => {});
  }
  return found;
}
