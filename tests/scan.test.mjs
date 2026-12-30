import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIsoTp, dtcsFromCan, moduleDtcs, scanModules, scanPasses } from '../js/scan.js';
import { ELM } from '../js/elm.js';
import { PIDS, calcPid } from '../js/pids.js';

test('tek parça ve iki üniteli yanıt', () => {
  assert.deepEqual(dtcsFromCan(['7E80443010133', '7E9024300'], '03'), ['P0133']);
});
test('çok parçalı yanıtta tüm kodlar okunur', () => {
  // 43 04 + P0133 P0300 P0420 C0035
  const lines = ['7E8100A430401330300', '7E82104204035000000'];
  assert.deepEqual(dtcsFromCan(lines, '03'), ['P0133', 'P0300', 'P0420', 'C0035']);
});
test('yanıt yoksa "arıza yok" denmez', () => {
  assert.throws(() => dtcsFromCan(['NO DATA'], '03'), /yanıt alınamadı/);
});
test('UDS kayıtları', () => {
  assert.deepEqual(moduleDtcs(parseIsoTp(['768075902FF40351109'])[0].data).map((d) => d.code), ['C0035-11']);
});
// Sahte araç: state = son ayarlar, answer(state, istek) → satırlar
function fakeElm(answer) {
  const st = { sent: [] };
  return { st, cmd: async (c) => {
    st.sent.push(c);
    if (c === 'ATD') { st.sh = st.cra = st.cea = st.fcsh = null; }
    for (const [k, p] of [['sp', 'ATSP'], ['fcsh', 'ATFCSH'], ['fcsd', 'ATFCSD'], ['cra', 'ATCRA'], ['cea', 'ATCEA']]) if (c.startsWith(p)) st[k] = c.slice(p.length);
    if (c.startsWith('ATSH')) st.sh = c.slice(4);
    if (c.startsWith('AT')) return ['OK'];
    return answer(st, c) || ['NO DATA'];
  } };
}
test('11 bit: üniteyi bulur, ayarları geri yükler, güvenli komut dışına çıkmaz', async () => {
  const elm = fakeElm((s, c) => s.sp === '6' && s.sh === '760' && c === '19020D' && ['768075902FF40351109']);
  const found = await scanModules(elm, { protocol: '6' });
  assert.deepEqual(found.map((m) => [m.tx, m.dtcs[0].code, m.dtcs[0].state]), [['760', 'C0035-11', 'şu an aktif']]);
  assert.equal(elm.st.sent.at(-1), 'ATSP6');
  for (const c of elm.st.sent) assert.match(c, /^(AT|19|1003|1800)/); // silme/yazma komutu yok
});
test('29 bit: çok parçalı yanıt akış kontrolüyle tamamlanır', async () => {
  const elm = fakeElm((s, c) => {
    if (s.sp !== '7' || s.sh !== 'DA28F1' || c !== '19020D') return null;
    const ff = '18DAF128100B5902FF013311';
    return s.fcsh === '18DA28F1' && s.fcsd === '300000' ? [ff, '18DAF1282108420500080000'] : [ff];
  });
  const found = await scanModules(elm, { protocol: '7' });
  assert.deepEqual(found.map((m) => [m.tx, m.dtcs.map((d) => d.code)]), [['18DA28F1', ['P0133-11', 'C0205-00']]]);
});
test('BMW ve Peugeot adreslemesi yalnızca kendi markasında', async () => {
  const bmw = fakeElm((s, c) => s.sh === '6F1' && s.cea === '12' && c === '19020D' && ['612F1075902FF01710008']);
  assert.deepEqual((await scanModules(bmw, { protocol: '6', make: 'BMW' })).map((m) => [m.tx, m.dtcs[0].code]), [['6F1/12', 'P0171-00']]);
  const psa = fakeElm((s, c) => s.sh === '6AD' && s.cra === '68D' && (c === '19020D' ? ['68D037F1911'] : c === '1800FF00' && ['68D055801403521']));
  assert.deepEqual((await scanModules(psa, { protocol: '6', make: 'Peugeot' })).map((m) => m.dtcs[0].code), ['C0035']);
  assert.deepEqual(scanPasses('6', 'Ford').map((p) => p.label), ['11 bit', '29 bit']);
});
test('yavaş ünite ("bekleyin") atlanmaz', async () => {
  let slow = 0;
  const elm = fakeElm((s, c) => s.sp === '6' && s.sh === '726' && c === '19020D' && (slow++ ? ['72E037F1978', '72E035902FF'] : ['72E037F1978']));
  const found = await scanModules(elm, { protocol: '6' });
  assert.deepEqual(found.map((m) => [m.tx, m.dtcs]), [['726', []]]);
});

// Gerçek ELM sınıfı + sahte taşıyıcı
function elmWith(reply) {
  const t = { onData() {}, sp: '0', async write(s) { const c = s.trim(); if (c.startsWith('ATSP')) t.sp = c.slice(4); const r = c === 'ATDPN' ? t.sp : c.startsWith('AT') ? 'OK' : reply(c, t.sp); setImmediate(() => t.onData(r + '\r\r>')); } };
  return new ELM(t);
}
test('iki ünitenin sensör listesi birleştirilir, üst PID aralıkları okunur', async () => {
  const e = elmWith((c) => ({ '0100': '410000100001\r4100001A0001', '0120': '412000000001', '0140': '414000000001', '0160': '416004000001', '0180': '418000000001', '01A0': '41A004000000' })[c] || 'NO DATA');
  const sup = await e.init();
  assert.deepEqual([...sup].filter((x) => parseInt(x, 16) % 32).sort(), ['0C', '0D', '0F', '66', 'A6']);
});
test('OBDonUDS ve yanıt vermeyen elektrikli araç', async () => {
  const u = elmWith((c, p) => (p !== '6' ? 'CAN ERROR' : { '22F400': '62F40000180000', '22F40C': '62F40C1AF8', '190208': '7E8075902FF01710008' }[c] || 'NO DATA'));
  assert.ok((await u.init()).has('0C')); assert.ok(u.uds);
  assert.deepEqual(await u.readBytes('0C'), [0x1A, 0xF8]);
  assert.deepEqual(await u.readDtcs('03'), ['P0171-00']);
  const ev = elmWith((c, p) => (p === '6' ? 'NO DATA' : 'CAN ERROR'));
  assert.equal((await ev.init()).size, 0); assert.ok(ev.scanOnly); assert.equal(ev.protoDigit, '6');
  await assert.rejects(elmWith(() => 'UNABLE TO CONNECT').init(), /bağlanılamadı/);
});
test('yeni sensör formülleri', () => {
  const v = (key, ...b) => calcPid(PIDS.find((p) => p.key === key), b);
  assert.equal(v('66', 1, 0x03, 0x20), 25); assert.equal(v('66b', 1, 0, 0, 0, 0), null); assert.equal(v('67', 1, 130), 90);
  assert.equal(v('A6', 0, 0x12, 0xD6, 0x87), 123456.7); assert.equal(v('78s2', 3, 0, 0, 0x13, 0x88), 460); assert.equal(v('78s2', 1, 0, 0, 0x13, 0x88), null);
  assert.equal(v('9Ab', 7, 0, 0, 0, 0xFF, 0x9C), -10); assert.equal(v('7F', 1, 0, 0, 0x0E, 0x10), 1); assert.equal(v('70b', 3, 0, 0, 0x19, 0x00), 200);
  assert.equal(v('A6', 0, 1), null);
  for (const p of PIDS) { const x = calcPid(p, [255, 255, 255, 255, 255, 255, 255, 255, 255, 255]); assert.ok(Number.isFinite(x), p.key); }
});
