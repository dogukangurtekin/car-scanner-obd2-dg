import { PIDS, GPS_PID, PID_BY_ID, PID_BY_KEY, STATUS_PID, DEFAULT_CHARTS, EXTRA_NAMES, alertOf, calcPid } from './pids.js?v=48';
import { SerialTransport, BleTransport, SimTransport } from './transport.js?v=48';
import { ELM } from './elm.js?v=48';
import { decodeVin, carLabel, lookupNhtsa } from './vin.js?v=48';
import { dtcDescribe } from './dtc.js?v=48';
import { scanModules } from './scan.js?v=48';
import { drawGauge, drawLine } from './charts.js?v=48';
import { loadSettings, saveSettings, activeProfile, conv, show, fuelFlowLps } from './calc.js?v=48';
import { saveTrip, tserSave } from './store.js?v=48';
import { initExtra } from './extra.js?v=48';
import { initCloud, pushPending } from './cloud.js?v=48';

const $ = (s) => document.querySelector(s);
const now = () => performance.now() / 1000;
const COLORS = ['#3fb6ff', '#3ddc84', '#ffb020', '#c58cff', '#ff7aa8', '#4fe0d0', '#ff8f4f', '#a3d94a'];

const S = {
  elm: null, running: false, defs: [], byId: new Map(), latest: {}, hist: {}, status: null,
  chartSel: new Set(JSON.parse(localStorage.getItem('chartSel') || 'null') || DEFAULT_CHARTS),
  tab: 'dash', rate: 0, settings: loadSettings(), trip: null, car: null, vin: '', online: null, onSample: null,
};

// ---------- yardımcılar ----------
function toast(msg, err) {
  const el = document.createElement('div');
  el.className = 'toast' + (err ? ' err' : '');
  el.textContent = msg;
  document.body.append(el);
  setTimeout(() => el.remove(), err ? 6000 : 3000);
}
const termLog = (kind, text) => {
  const t = $('#term');
  const d = document.createElement('div');
  d.className = kind;
  d.textContent = (kind === 'tx' ? '→ ' : kind === 'rx' ? '← ' : '') + text.replace(/\r/g, '⏎');
  t.append(d);
  while (t.childElementCount > 400) t.firstChild.remove();
  t.scrollTop = t.scrollHeight;
};

// Metni dosya olarak kaydet. iOS/iPadOS'ta (Safari, Bluefy dahil) <a download> sessizce başarısız olur:
// önce paylaşım menüsü ("Dosyalara Kaydet"), kullanıcı hareketi süresi dolduysa tek dokunuşluk onay penceresi, en son indirme bağlantısı
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function downloadLink(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.style.display = 'none';
  document.body.append(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 10000);
  toast('İndiriliyor: ' + name);
}
function shareDialog(name, file) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  const box = document.createElement('div');
  box.style.cssText = 'background:var(--card,#fff);color:var(--text,#111);border-radius:14px;padding:18px;max-width:340px;width:100%;text-align:center;font:15px system-ui';
  box.innerHTML = '<p style="margin:0 0 12px"><b></b> hazır.</p>';
  box.querySelector('b').textContent = name;
  const go = document.createElement('button'), no = document.createElement('button');
  go.textContent = 'Kaydet / Paylaş'; no.textContent = 'Kapat';
  go.style.cssText = 'padding:10px 18px;border:0;border-radius:10px;background:#2b6fe0;color:#fff;font:600 15px system-ui;margin:4px';
  no.style.cssText = 'padding:10px 18px;border:0;border-radius:10px;background:#8883;color:inherit;font:15px system-ui;margin:4px';
  go.onclick = async () => { try { await navigator.share({ files: [file], title: name }); wrap.remove(); } catch (e) { if (e.name === 'AbortError') wrap.remove(); else toast('Paylaşılamadı: ' + e.message, true); } };
  no.onclick = () => wrap.remove();
  box.append(go, no); wrap.append(box); document.body.append(wrap);
}
async function saveFile(name, text, mime = 'text/csv') {
  let file = null;
  try { file = new File([text], name, { type: mime }); } catch {}
  const canShare = !!(file && navigator.canShare?.({ files: [file] }));
  if (canShare && (IOS || !('download' in HTMLAnchorElement.prototype))) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) {
      if (e.name === 'AbortError') return;
      if (e.name === 'NotAllowedError') return shareDialog(name, file); // dokunma izni süresi dolmuş: yeni dokunuş iste
    }
  }
  downloadLink(name, text, mime);
}

const val = (key) => S.latest[key]?.v ?? null;
// Hesaplarda yalnızca son 10 sn içinde okunmuş değerler kullanılır (donmuş veriyle yanlış hesap yapılmasın)
const valsMap = () => {
  const t = now();
  return Object.fromEntries(Object.entries(S.latest).filter(([, x]) => t - x.t < 10).map(([k, x]) => [k, x.v]));
};

// ---------- yolculuk istatistikleri ----------
const newTrip = () => ({
  id: Date.now(), start: Date.now(), t: 0, dist: 0, fuel: 0, vmax: 0, rmax: 0, idle: 0, vsum: 0, vt: 0, cmax: -99,
  rpmH: new Array(8).fill(0), spdH: new Array(8).fill(0), inst: null, lph: null,
  ser: { iv: 5, acc: 0, d: [], cols: [...new Set([...(S.defs?.length ? S.defs : PIDS).map((p) => p.key), '42', 'gpsAlt', 'lph', 'inst', 'fuel', 'dist'])] },
});
S.trip = newTrip();

function tripStep(dt) {
  const trip = S.trip, v = valsMap();
  const spd = v['0D'], rpm = v['0C'];
  trip.t += dt;
  if (spd != null) {
    trip.dist += (spd * dt) / 3600;
    trip.vmax = Math.max(trip.vmax, spd);
    trip.vsum += spd * dt; trip.vt += dt;
    trip.spdH[Math.min(7, Math.floor(spd / 25))] += dt;
  }
  if (rpm != null) {
    trip.rmax = Math.max(trip.rmax, rpm);
    trip.rpmH[Math.min(7, Math.floor(rpm / 1000))] += dt;
    if ((spd ?? 0) < 1 && rpm > 400) trip.idle += dt;
  }
  if (v['05'] != null) trip.cmax = Math.max(trip.cmax, v['05']);
  const lps = fuelFlowLps(v, activeProfile(S.settings));
  if (lps != null) {
    trip.fuel += lps * dt;
    trip.lph = lps * 3600;
    trip.inst = spd > 3 ? (lps * 3600 / spd) * 100 : null;
  }
  // zaman serisi: her ser.iv saniyede bir örnek (4000 satırı geçince seyreltilir, hiçbir şey atılmaz)
  const ser = trip.ser;
  ser.acc += dt;
  if (ser.acc >= ser.iv) {
    ser.acc -= ser.iv;
    const t = now();
    const calc = { lph: lps != null ? lps * 3600 : null, inst: trip.inst, fuel: trip.fuel, dist: trip.dist };
    for (const k of ser.cols) {
      let x = k in calc ? calc[k] : S.latest[k] && t - S.latest[k].t < 30 ? S.latest[k].v : null;
      if (k === '42' && x == null) x = S.elm?.info?.voltage ?? null;
      ser.d.push(x == null || isNaN(+x) ? null : Math.round(+x * 1000) / 1000);
    }
    if (ser.d.length > 60000) { // ~60 bin değer: Firestore belge sınırı için seyrelt, hiçbir aralık atılmaz
      const w = ser.cols.length, out = [];
      for (let i = 0; i < ser.d.length; i += w * 2) out.push(...ser.d.slice(i, i + w));
      ser.d = out; ser.iv *= 2;
    }
  }
}

function persistTrip() {
  const t = S.trip;
  if (t.t < 20 || (t.dist < 0.05 && t.t < 60)) return Promise.resolve();
  saveTrip({
    id: t.id, start: t.start, end: Date.now(), t: t.t, dist: t.dist, fuel: t.fuel, vsum: t.vsum, vt: t.vt,
    idle: t.idle, vmax: t.vmax, rmax: t.rmax, price: S.settings.price, cur: S.settings.cur,
    car: S.car ? carLabel(S.car, S.online) : activeProfile(S.settings).name,
    rpmH: t.rpmH, spdH: t.spdH, cmax: t.cmax, hasSer: t.ser.d.length > 0,
  });
  return tserSave(t.id, { iv: t.ser.iv, d: t.ser.d.slice(), cols: t.ser.cols }).catch(() => {});
}

// ---------- veri girişi ----------
// Adaptör/ECU kaynaklı tek örnek sıçramalarını eler: mutlak sınır + ardışık ikinci örnek doğrulaması
const JUMP = { '0C': 3500, '0D': 30, '05': 15 };
S.pend = {};
function accept(key, v, t) {
  if (key === '0C' && (v > 8500 || (v < 100 && (S.latest['0D']?.v ?? 0) > 10 && (S.latest['0C']?.v ?? 0) > 500))) return false;
  // Fiziksel olarak imkânsız değerler (adaptör/ECU yanıtı karışması): su >130 °C, MIL mesafesi 0x8000, gaz kapalıyken emme basıncı barometrenin çok üstünde
  if (key === '05' && (v > 130 || v < -40)) return false;
  if (key === '21' && v >= 32768) return false;
  if (key === '0B' && v > (S.latest['33']?.v ?? 101) + 8 && (S.latest['11']?.v ?? 100) < 40) return false;
  const j = JUMP[key], prev = S.latest[key];
  if (j && prev && t - prev.t < 3) {
    if (Math.abs(v - prev.v) > j) {
      const pend = S.pend[key];
      if (pend != null && Math.abs(v - pend) <= j / 2) { delete S.pend[key]; return true; }
      S.pend[key] = v;
      return false;
    }
    delete S.pend[key];
  }
  return true;
}

function onValue(key, v) {
  const t = now();
  S.lastT = t;
  if (!accept(key, v, t)) return;
  S.latest[key] = { v, t };
  const h = (S.hist[key] ||= []);
  h.push([t, v]);
  if (h.length > 6000) h.splice(0, 1500);
  S.onSample?.(key, v, t);
}

async function pollLoop() {
  let cycle = 0, last = now(), count = 0, rateT = now();
  const status = S.elm.supported.has(STATUS_PID);
  const ids = [...S.byId.keys()];
  const fastIds = ids.filter((id) => S.byId.get(id).some((p) => p.fast));
  const midIds = ids.filter((id) => !fastIds.includes(id) && S.byId.get(id).some((p) => p.mid));
  const slowIds = ids.filter((id) => !fastIds.includes(id) && !midIds.includes(id));
  while (S.running) {
    const order = [...fastIds, ...(cycle % 3 === 0 ? midIds : []), ...(slowIds.length ? [slowIds[(cycle * 2) % slowIds.length], slowIds[(cycle * 2 + 1) % slowIds.length]] : [])];
    for (const id of order) {
      await idle();
      if (!S.running) break;
      try {
        const b = await S.elm.readBytes(id);
        if (b) {
          for (const p of S.byId.get(id)) {
            const x = calcPid(p, b);
            if (x == null) continue;
            onValue(p.key, x);
            if (p.alias && !S.byId.has(p.alias)) onValue(p.alias, x);
          }
          count++;
        }
      } catch (e) {
        if (S.running) { termLog('sys', 'Hata: ' + e.message); await new Promise((r) => setTimeout(r, 300)); }
      }
    }
    await idle();
    if (status && cycle % 20 === 0) {
      try { const b = await S.elm.readStatusBytes('01'); if (b) S.status = { bytes: b, t: now() }; } catch {}
    }
    if (cycle % 40 === 0) S.elm.refreshVoltage().catch(() => {});
    const t = now();
    tripStep(Math.min(2, t - last)); last = t;
    if (cycle % 40 === 39) persistTrip();
    if (t - rateT >= 2) { S.rate = count / (t - rateT); count = 0; rateT = t; }
    cycle++;
    if (!order.length) await new Promise((r) => setTimeout(r, 500));
  }
}

// ---------- bağlantı ----------
const dbg = (m) => { const d = $('#dbg'); if (d) d.textContent += new Date().toLocaleTimeString() + ' ' + m + '\n'; };
window.addEventListener('error', (e) => dbg('JS hatası: ' + e.message));
window.addEventListener('unhandledrejection', (e) => dbg('Yakalanmamış hata: ' + (e.reason?.message || e.reason)));

async function connect() {
  const kind = $('#selTransport').value;
  $('#dbg').textContent = '';
  dbg('Bağlan basıldı, tür=' + kind);
  let tr;
  try {
    if (kind === 'serial') {
      if (!SerialTransport.supported) throw new Error('Bu tarayıcı Web Serial desteklemiyor — Chrome/Edge masaüstü kullanın.');
      tr = new SerialTransport({ baud: +$('#selBaud').value });
    } else if (kind === 'ble') {
      if (!BleTransport.supported) throw new Error('Bu tarayıcı Web Bluetooth desteklemiyor.');
      tr = new BleTransport();
    } else tr = new SimTransport();
    $('#btnConn').disabled = true;
    $('#connMsg').textContent = kind === 'ble' ? 'Açılan listeden ELM327 cihazınızı seçin…' : '';
    $('#stConn').textContent = 'Bağlanıyor…';
    S.elm = new ELM(tr, termLog);
    const stepTimer = setInterval(() => tr.step && dbg('adım: ' + tr.step), 700);
    try { await tr.open(); } finally { clearInterval(stepTimer); }
    dbg('open() tamam, ELM başlatılıyor');
    tr.onClose = () => { if (S.running) keepAlive(tr); };
    const sup = await S.elm.init({ protocol: $('#selProto').value, fast: $('#selFast').value === '1' });
    S.defs = PIDS.filter((p) => sup.has(p.id));
    // Aynı PID'de birden çok sensör olabilir: aracın bildirmediği alt sensörler listeye girmesin
    for (const id of new Set(S.defs.filter((p) => p.bit != null).map((p) => p.id))) {
      const b = await S.elm.readBytes(id).catch(() => null);
      if (b) S.defs = S.defs.filter((p) => p.id !== id || p.bit == null || b[0] & (1 << p.bit));
    }
    if (!S.defs.length && !S.elm.scanOnly) throw new Error('Araç hiçbir standart PID bildirmedi.');
    S.byId = new Map();
    for (const p of S.defs) (S.byId.get(p.id) ?? S.byId.set(p.id, []).get(p.id)).push(p);
    if (navigator.geolocation) S.defs.push(GPS_PID);
    S.latest = {}; S.hist = {}; S.status = null; S.trip = newTrip(); S.pend = {}; S.lastT = now();
    S.running = true;
    startGps();
    $('#connect').classList.add('hidden');
    $('#btnDisc').classList.remove('hidden');
    $('#stConn').textContent = kind === 'sim' ? 'Demo' : 'Bağlı';
    $('#stConn').classList.add('on');
    buildTiles(); buildChartPick(); buildInfo();
    X.onConnect();
    pollLoop();
    S.online = null;
    S.elm.readVin().then((v) => {
      S.vin = v; S.car = decodeVin(v); updateCar(); buildInfo();
      if (v) X.onVin(v, S.car ? carLabel(S.car, S.online) : '');
    }).catch(() => {});
    if (S.elm.scanOnly) toast('Araç hattı bulundu ama motor verisi gelmiyor. Kontak kapalı olabilir; elektrikli araçta Arıza Kodları sekmesinden "Tüm üniteleri tara" deneyin.', true);
    else toast(`${S.defs.length} PID bulundu, okuma başladı`);
    setTimeout(showTestResult, 3500);
  } catch (e) {
    const msg = (e && (e.name ? e.name + ' — ' : '') + (e.message || '')) || String(e);
    dbg('HATA: ' + (typeof e) + ' ' + JSON.stringify(e && e.name) + ' ' + msg);
    const full = msg + (tr?.step ? ' [adım: ' + tr.step + ']' : '');
    toast(full, true);
    $('#connMsg').textContent = 'Hata: ' + full;
    $('#connMsg').scrollIntoView({ block: 'center' });
    try { await tr?.close(); } catch {}
    S.elm = null;
    $('#stConn').textContent = 'Bağlı değil';
  } finally { $('#btnConn').disabled = false; }
}

// BLE bağlantısı koparsa (ör. iPhone'da Bluefy arka plana alınınca) yeniden bağlanmayı dene; olmazsa oturumu kapat
let reconnecting = false;
async function keepAlive(tr) {
  if (!tr.reconnect) { toast('Bağlantı koptu', true); disconnect(true); return; }
  if (reconnecting) return;
  reconnecting = true;
  toast('Bağlantı koptu, yeniden bağlanılıyor…', true);
  $('#stConn').textContent = 'Yeniden bağlanıyor…';
  const t0 = Date.now();
  try {
    while (S.running && Date.now() - t0 < 120000) {
      try {
        await tr.reconnect();
        $('#stConn').textContent = 'Bağlı';
        toast('Yeniden bağlandı');
        return;
      } catch (e) { dbg('yeniden bağlanma: ' + (e.message || e)); await new Promise((r) => setTimeout(r, 2000)); }
    }
    if (S.running) { toast('Bağlantı kurulamadı', true); disconnect(true); }
  } finally { reconnecting = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.running && S.elm?.t?.reconnect && S.elm.t.dev && !S.elm.t.dev.gatt.connected) keepAlive(S.elm.t); });

function startGps() {
  stopGps();
  if (!navigator.geolocation) return;
  try {
    S.gpsId = navigator.geolocation.watchPosition(
      (pos) => { const a = pos.coords.altitude; if (a != null && isFinite(a)) onValue('gpsAlt', a); },
      (e) => { if (e.code === 1) toast('Konum izni verilmedi: GPS rakımı gösterilemez', true); },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  } catch {}
}
function stopGps() { if (S.gpsId != null) { try { navigator.geolocation.clearWatch(S.gpsId); } catch {} S.gpsId = null; } }

async function disconnect(silent) {
  stopGps();
  await persistTrip();
  pushPending();
  S.running = false;
  X.onDisconnect();
  try { await S.elm?.t.close(); } catch {}
  S.elm = null; S.car = null; S.online = null; S.vin = '';
  $('#testCard').classList.add('hidden');
  updateCar();
  $('#connect').classList.remove('hidden');
  $('#btnDisc').classList.add('hidden');
  $('#stConn').textContent = 'Bağlı değil';
  $('#stConn').classList.remove('on');
  if (!silent) toast('Bağlantı kapatıldı');
}

// ---------- bağlantı testi sonucu kartı ----------
const PROTO = { 1: 'SAE J1850 PWM', 2: 'SAE J1850 VPW', 3: 'ISO 9141-2', 4: 'ISO 14230-4 KWP (5 baud)', 5: 'ISO 14230-4 KWP (hızlı)', 6: 'CAN 11 bit · 500k', 7: 'CAN 29 bit · 500k', 8: 'CAN 11 bit · 250k', 9: 'CAN 29 bit · 250k' };
function showTestResult() {
  const e = S.elm, box = $('#testCard');
  if (!S.running || !e) return;
  const sb = S.status?.bytes[0], volt = e.info.voltage ?? val('42');
  const rows = [
    ['Adaptör bağlantısı', e.info.elm || 'ELM327'],
    ['Araç protokolü', PROTO[(e.info.protocol || '').replace(/^A/, '')] || e.info.protocol || '—'],
    ['Desteklenen sensör', S.defs.length + ' değer'],
    ['Motor arıza lambası', sb == null ? '—' : sb & 0x80 ? `AÇIK · ${sb & 0x7f} kod` : 'Kapalı'],
    ['Akü voltajı', volt ? Number(volt).toFixed(1) + ' V' : '—'],
  ];
  box.innerHTML = `<div class="row" style="justify-content:space-between"><b>✓ Bağlantı testi başarılı</b><button class="btn alt" id="testClose" type="button">Kapat</button></div>` +
    `<table><tbody>${rows.map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right;font-weight:600">${b}</td></tr>`).join('')}</tbody></table>`;
  box.classList.remove('hidden');
  $('#testClose').addEventListener('click', () => box.classList.add('hidden'));
}

// ---------- arayüz kurulumu ----------
const gaugeable = (p) => !p.lbl; // metin değerli PID'ler kart/grafik olmaz

function buildTiles() {
  const box = $('#tiles');
  box.innerHTML = '';
  for (const p of S.defs.filter(gaugeable)) {
    const d = document.createElement('div');
    d.className = 'card tile'; d.id = 'tile' + p.key;
    d.innerHTML = `<div class="n">${p.name}</div><div class="v"><span>—</span><small>${p.unit}</small></div><canvas></canvas>`;
    box.append(d);
  }
}

function buildChartPick() {
  const box = $('#chartPick');
  box.innerHTML = '';
  for (const p of S.defs.filter(gaugeable)) {
    const l = document.createElement('label');
    l.innerHTML = `<input type="checkbox" value="${p.key}" ${S.chartSel.has(p.key) ? 'checked' : ''}>${p.name}`;
    l.firstChild.addEventListener('change', (e) => {
      e.target.checked ? S.chartSel.add(p.key) : S.chartSel.delete(p.key);
      localStorage.setItem('chartSel', JSON.stringify([...S.chartSel]));
      buildCharts();
    });
    box.append(l);
  }
  buildCharts();
}

function buildCharts() {
  const box = $('#charts');
  box.innerHTML = '';
  S.defs.filter((p) => gaugeable(p) && S.chartSel.has(p.key)).forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'card chart'; d.id = 'ch' + p.key; d.dataset.color = COLORS[i % COLORS.length];
    d.innerHTML = `<div class="hd"><b>${p.name}</b><span>—</span></div><canvas></canvas><div class="mm"></div>`;
    box.append(d);
  });
}

function updateCar() {
  const name = S.car ? carLabel(S.car, S.online) : activeProfile(S.settings).name !== 'Varsayılan araç' && S.running ? activeProfile(S.settings).name : 'OBD2';
  $('#carName').textContent = name + ' · OBD Panosu';
  document.title = name + ' OBD Panosu';
}

function buildInfo() {
  const e = S.elm;
  const rows = [
    ['ELM327', e?.info.elm || '—'],
    ['VIN', S.vin || '— (araç desteklemiyor olabilir)'],
    ['Araç (VIN\'den)', S.car ? carLabel(S.car, S.online) + (S.car.model || S.online?.model ? '' : ' — model VIN\'den çıkarılamadı') : '—'],
    ['Model kodu (7-8. hane)', S.car ? S.car.code : '—'],
    ['Protokol (ATDPN)', e?.info.protocol || '—'],
    ['Akü voltajı (ATRV)', e?.info.voltage ? e.info.voltage + ' V' : '—'],
    ['Desteklenen PID sayısı', S.defs.length + ' tanımlı değer / ' + (e?.supported?.size ?? 0) + ' PID (araçta toplam)'],
  ];
  $('#infoBody').innerHTML = rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
  $('#pidBody').innerHTML = S.defs.map((p) => `<tr><td>${p.id}</td><td>${p.name}</td><td id="pv${p.key}">—</td></tr>`).join('');
  const extra = [...(e?.supported || [])].filter((id) => !PID_BY_ID[id] && id !== STATUS_PID).sort();
  $('#rawCount').textContent = extra.length + ' PID';
  $('#rawBody').innerHTML = extra.map((id) => `<tr><td>${id}</td><td>${EXTRA_NAMES[id] || 'Tanımsız / üreticiye özel'}</td><td id="rw${id}">—</td></tr>`).join('');
}

// ---------- çizim döngüsü ----------
function sparkOpts(color) { return { tmin: now() - 60, tmax: now(), min: null, max: null, color, fill: true }; }

const disp = {};
function ease(k, target) {
  if (target == null) return (disp[k] = null);
  disp[k] = disp[k] == null ? target : disp[k] + (target - disp[k]) * 0.3;
  return disp[k];
}

let tick = 0;
function render() {
  tick++;
  const t = now(), st = S.settings;
  const stalled = S.running && S.lastT && t - S.lastT > 6;
  $('#stRate').textContent = stalled ? 'Veri akışı durdu' : (S.running ? S.rate.toFixed(1) : '—') + ' PID/sn';
  if (stalled && !S.stallWarned) { S.stallWarned = true; toast('Araçtan veri gelmiyor — kontak/adaptör bağlantısını kontrol edin', true); }
  if (!stalled) S.stallWarned = false;
  const volt = val('42') ?? S.elm?.info.voltage;
  $('#stVolt').textContent = 'Akü ' + (volt ? volt.toFixed(1) + ' V' : '—');
  const sb = S.status?.bytes[0];
  const mil = $('#stMil');
  mil.textContent = sb == null ? 'MIL —' : sb & 0x80 ? `MIL AÇIK · ${sb & 0x7f} kod` : 'MIL kapalı';
  mil.classList.toggle('on', sb != null && !!(sb & 0x80));

  // anormal değer uyarıları (yalnızca taze veride): üst şerit + kart/grafik/gösterge animasyonu
  const alerts = {};
  const fresh = valsMap();
  for (const p of S.defs) { const a = alertOf(p.key, fresh[p.key]); if (a) alerts[p.key] = a; }
  const bar = $('#alertBar'), list = Object.values(alerts);
  const worst = list.some((a) => a.level === 'crit') ? 'crit' : list.length ? 'warn' : '';
  bar.classList.toggle('hidden', !list.length);
  bar.dataset.level = worst;
  if (list.length) { const txt = '⚠ ' + list.map((a) => a.msg).join('  ·  '); if (bar.textContent !== txt) bar.textContent = txt; }

  if (S.tab === 'dash') {
    const mph = st.speed === 'mph';
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    drawGauge($('#gRpm'), { value: ease('rpm', val('0C')), min: 0, max: 7000, ticks: 7, unit: 'rpm', label: 'Motor Devri', warn: 6200, alert: alerts['0C']?.level, pulse });
    const sv = val('0D');
    drawGauge($('#gSpd'), { value: ease('spd', sv == null ? null : mph ? sv * 0.621371 : sv), min: 0, max: mph ? 150 : 240, ticks: mph ? 5 : 8, unit: mph ? 'mph' : 'km/h', label: 'Hız' });
    for (const p of S.defs) {
      const el = document.getElementById('tile' + p.key); if (!el) continue;
      const v = val(p.key), [txt, unit] = show(p, v, st);
      el.querySelector('.v span').textContent = txt;
      el.querySelector('.v small').textContent = unit;
      el.classList.toggle('bad', p.warn != null && v != null && v >= p.warn);
      el.dataset.alert = alerts[p.key]?.level || '';
      el.classList.toggle('stale', !!S.latest[p.key] && t - S.latest[p.key].t > 8);
      drawLine(el.querySelector('canvas'), S.hist[p.key] || [], { ...sparkOpts(alerts[p.key] ? '#ff4d4d' : '#3fb6ff'), min: p.min, max: p.max });
    }
  } else if (S.tab === 'charts') {
    if (tick % 2) return;
    const win = +$('#selWin').value;
    document.querySelectorAll('.chart').forEach((el) => {
      const p = PID_BY_KEY[el.id.slice(2)], h = S.hist[p.key] || [];
      const vis = h.filter((x) => x[0] >= t - win).map((x) => [x[0], conv(p.unit, x[1], st)[0]]);
      const [cur, unit] = show(p, val(p.key), st);
      el.querySelector('.hd span').textContent = cur + ' ' + unit;
      if (vis.length) {
        const vs = vis.map((x) => x[1]), f = (x) => x.toFixed(Math.abs(x) >= 100 ? 0 : 1);
        el.querySelector('.mm').textContent = `min ${f(Math.min(...vs))} · ort ${f(vs.reduce((a, b) => a + b, 0) / vs.length)} · maks ${f(Math.max(...vs))}`;
      }
      const al = alerts[p.key];
      el.dataset.alert = al?.level || '';
      let tag = el.querySelector('.al');
      if (al) { if (!tag) { tag = document.createElement('div'); tag.className = 'al'; el.querySelector('canvas').before(tag); } tag.textContent = '⚠ ' + al.msg; } else tag?.remove();
      drawLine(el.querySelector('canvas'), vis, { tmin: t - win, tmax: t, color: al ? '#ff4d4d' : el.dataset.color, grid: true, labels: true, fill: true });
    });
  } else if (S.tab === 'info') {
    for (const p of S.defs) { const c = document.getElementById('pv' + p.key); if (c) { const [x, u] = show(p, val(p.key), st); c.textContent = x + ' ' + u; } }
  } else {
    X.render(S.tab, tick);
  }
}

// ---------- olaylar ----------
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.tab = b.dataset.tab;
  document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('main > section[id^=tab-]').forEach((s) => s.classList.toggle('hidden', s.id !== 'tab-' + S.tab));
  X.tabShown(S.tab);
  render();
});
$('#selTransport').addEventListener('change', () => {
  const k = $('#selTransport').value;
  $('#selBaud').disabled = k !== 'serial';
  $('#connHelp').textContent = {
    serial: 'Klasik BT için: önce Windows\'ta ELM327\'yi eşleştirin (PIN 1234 / 0000), kontağı açın, sonra "Bağlan" → sanal COM portunu seçin. Chrome veya Edge (masaüstü) gerekir.',
    ble: 'Yalnızca BLE (Bluetooth 4+) ELM327 modelleri. Klasik BT modeller listede görünmez/bağlanmaz — onun için Web Serial seçin.',
    sim: 'Demo: gerçek araç olmadan ELM327 yanıtlarını taklit eder. Arayüzü denemek içindir.',
  }[k];
});
$('#btnConn').addEventListener('click', connect);
$('#btnDisc').addEventListener('click', () => disconnect());
$('#selWin').addEventListener('change', render);

// arıza kodları: kayıtlı + bekleyen + kalıcı
const dtcRow = (c) => `<tr><td class="code">${c}</td><td>${dtcDescribe(c)}</td></tr>`;
async function readCodes(mode) { try { return await S.elm.readDtcs(mode); } catch { return null; } }
// Arıza okuma/tarama sırasında canlı veri sorgusu durur (adaptör ayarları değiştiği için)
async function idle() { while (S.scanning && S.running) await new Promise((r) => setTimeout(r, 200)); }
async function exclusive(fn) {
  if (S.scanning) return toast('Okuma sürüyor, bekleyin', true);
  S.scanning = true;
  try { return await fn(); } finally { S.scanning = false; S.lastT = now(); }
}
let scanStop = false;
$('#btnScan').addEventListener('click', () => {
  if (S.scanning) { scanStop = true; return; }
  if (!S.elm) return toast('Önce bağlanın', true);
  const proto = S.elm.protoDigit;
  if (!/^[6-9]$/.test(proto)) return toast('Bu araç eski K-hattı kullanıyor: ünite taraması yalnızca CAN araçlarda çalışır, motor kodları okunabilir', true);
  if ((val('0D') ?? 0) > 0) return toast('Taramayı araç dururken yapın', true);
  const btn = $('#btnScan'), body = $('#scanBody'), info = $('#scanInfo');
  scanStop = false; body.innerHTML = '';
  exclusive(async () => {
    btn.textContent = 'Taramayı durdur';
    try {
      const found = await scanModules(S.elm, {
        protocol: proto, make: S.online?.make || S.car?.make || '', cancelled: () => scanStop || !S.running,
        onProgress: (p, tx) => { info.textContent = `Taranıyor… %${Math.floor(p * 100)} (${tx})`; },
        onModule: (m) => {
          const head = `<tr><td class="code">${m.tx}</td><td><b>${m.name}</b></td></tr>`;
          const rows = m.dtcs == null ? '<tr><td></td><td class="na">Yanıt verdi ama arıza kodu listesi vermedi</td></tr>'
            : m.dtcs.length ? m.dtcs.map((d) => `<tr><td class="code">${d.code}</td><td>${dtcDescribe(d.code)}${d.state ? ` <span class="na">· ${d.state}</span>` : ''}</td></tr>`).join('') : '<tr><td></td><td class="ok">Arıza yok</td></tr>';
          body.insertAdjacentHTML('beforeend', head + rows);
        },
      });
      const n = found.reduce((a, m) => a + (m.dtcs?.length || 0), 0);
      info.textContent = `${scanStop ? 'Durduruldu' : 'Bitti'}: ${found.length} ünite yanıt verdi, ${n} kod`;
    } catch (e) { info.textContent = 'Tarama yarıda kaldı: ' + e.message; }
    finally { btn.textContent = 'Tüm üniteleri tara'; }
  });
});
$('#btnDtc').addEventListener('click', async () => {
  if (!S.elm) return toast('Önce bağlanın', true);
  exclusive(async () => {
  try {
    const codes = await S.elm.readDtcs('03');
    $('#dtcCount').textContent = codes.length ? codes.length + ' kod' : 'Kayıtlı arıza yok';
    $('#dtcBody').innerHTML = codes.length ? codes.map(dtcRow).join('') : '<tr><td colspan="2" class="ok">Kayıtlı arıza kodu bulunmuyor.</td></tr>';
    const pend = await readCodes('07'), perm = await readCodes('0A');
    const fill = (id, a) => { $(id).innerHTML = a == null ? '<tr><td class="na">Araç desteklemiyor / yanıt yok</td></tr>' : a.length ? a.map(dtcRow).join('') : '<tr><td class="ok">Yok</td></tr>'; };
    fill('#dtcPend', pend); fill('#dtcPerm', perm);
  } catch (e) { $('#dtcCount').textContent = 'Okunamadı'; $('#dtcBody').innerHTML = '<tr><td colspan="2" class="na">Kodlar okunamadı; arıza olup olmadığı bilinmiyor.</td></tr>'; toast(e.message, true); }
  });
});
$('#btnDtcClr').addEventListener('click', async () => {
  if (!S.elm) return toast('Önce bağlanın', true);
  if (!confirm('Arıza kodları ve MIL silinecek. Devam edilsin mi?')) return;
  try { await S.elm.clearDtcs(); toast('Silme komutu gönderildi'); $('#btnDtc').click(); } catch (e) { toast(e.message, true); }
});

$('#termForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const c = $('#termIn').value.trim(); if (!c) return;
  if (!S.elm) return toast('Önce bağlanın', true);
  $('#termIn').value = '';
  try { await S.elm.cmd(c, 8000); } catch (err) { termLog('sys', err.message); }
});

$('#btnRaw').addEventListener('click', async () => {
  if (!S.elm) return toast('Önce bağlanın', true);
  for (const td of document.querySelectorAll('#rawBody td[id^=rw]')) {
    if (!S.elm) break;
    try { td.textContent = (await S.elm.readRaw(td.id.slice(2))) ?? 'yanıt yok'; } catch { td.textContent = 'hata'; }
  }
});
$('#btnVinOnline').addEventListener('click', async () => {
  if (!S.vin) return toast('VIN okunamadı', true);
  if (!confirm('VIN (' + S.vin + ') model doğrulaması için ABD NHTSA sunucusuna (vpic.nhtsa.dot.gov) gönderilecek. Devam edilsin mi?')) return;
  try {
    S.online = await lookupNhtsa(S.vin);
    if (!S.online.make && !S.online.model) toast('NHTSA bu VIN için kayıt bulamadı (Avrupa araçlarında normal)', true);
    updateCar(); buildInfo();
  } catch (e) { toast('Sorgulanamadı: ' + e.message, true); }
});

function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#btnTheme').textContent = t === 'light' ? '🌙 Gece' : '☀ Gündüz';
  try { localStorage.setItem('theme', t); } catch {}
  render();
}
$('#btnTheme').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'));
$('#btnTheme').textContent = document.documentElement.dataset.theme === 'light' ? '🌙 Gece' : '☀ Gündüz';

window.addEventListener('pagehide', persistTrip);
document.addEventListener('visibilitychange', () => { if (document.hidden) persistTrip(); });

// ---------- ek özellikler (sensörler, istatistik, monitörler, performans, kayıt, ayarlar) ----------
const X = initExtra({
  S, $, toast, now, saveFile, val, valsMap, saveSettings,
  resetTrip: () => { S.trip = newTrip(); },
  persistTrip, updateCar,
});

if (!SerialTransport.supported && BleTransport.supported) {
  $('#selTransport').value = 'ble';
  $('#selTransport').dispatchEvent(new Event('change'));
}
if (!SerialTransport.supported && !BleTransport.supported) {
  $('#connHelp').textContent = 'Bu tarayıcı Web Serial/Bluetooth desteklemiyor. Chrome veya Edge (masaüstü, HTTPS) kullanın; demo modu yine çalışır.';
  $('#selTransport').value = 'sim';
}
if (new URLSearchParams(location.search).has('demo')) {
  $('#selTransport').value = 'sim';
  $('#selTransport').dispatchEvent(new Event('change'));
  $('#btnConn').click();
}
setInterval(render, 60);

initCloud({ toast });
