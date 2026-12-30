import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIsoTp, dtcsFromCan, moduleDtcs, scanModules } from '../js/scan.js';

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
test('tarama yanıt veren üniteyi bulur ve ayarları geri yükler', async () => {
  let header = '';
  const sent = [];
  const elm = { cmd: async (c) => {
    sent.push(c);
    if (c.startsWith('ATSH')) header = c.slice(4);
    if (c === '19020D') return header === '760' ? ['768075902FF40351109'] : ['NO DATA'];
    return ['OK'];
  } };
  const found = await scanModules(elm, { from: 0x75E, to: 0x762 });
  assert.equal(found.length, 1);
  assert.equal(found[0].tx, '760');
  assert.equal(found[0].dtcs[0].code, 'C0035-11');
  assert.ok(sent.includes('ATD') && sent.at(-1) === 'ATSP6');
});
