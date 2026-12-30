import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DTC_INFO, dtcDescribe } from '../js/dtc.js';

test('kod aileleri doğru numaralara düşer', () => {
  const has = (c, re) => assert.match(DTC_INFO[c] || '', re, c);
  has('P0135', /B1S1.*ısıtıcı/); has('P0141', /B1S2.*ısıtıcı/); has('P0161', /B2S2.*ısıtıcı/); has('P0155', /B2S1.*ısıtıcı/);
  has('P0113', /Emme havası.*yüksek/); has('P0117', /Soğutma suyu.*düşük/); has('P0209', /silindir 9/); has('P0210', /silindir 10/); has('P0212', /silindir 12/);
  has('P0312', /Silindir 12/); has('P0362', /bobini L/); has('P0270', /Silindir 4.*düşük/); has('P0296', /Silindir 12.*denge/); has('P2335', /bobini L.*ikincil/);
  has('P0335', /Krank/); has('P0753', /solenoidi A.*elektrik/); has('P2127', /sensörü E.*düşük/); has('P0238', /Turbo.*yüksek/); has('P0246', /Wastegate.*yüksek/);
  has('U0121', /ABS/); has('U0155', /Gösterge/);
  for (const k of Object.keys(DTC_INFO)) assert.match(k, /^[PCBU][0-3][0-9A-F]{3}$/);
  for (const k of ['P020A', 'P030A', 'P035A']) assert.equal(DTC_INFO[k], undefined);
  console.log(Object.keys(DTC_INFO).length + ' kod');
});
test('her koda açıklama verilir', () => {
  assert.match(dtcDescribe('P1128'), /Üreticiye özel/);
  assert.match(dtcDescribe('P0999'), /şanzıman/);
  assert.match(dtcDescribe('C0035-11'), /Sol ön.*şaseye kısa devre/);
  for (const l of 'PCBU') for (let n = 0; n < 0x4000; n++) assert.ok(dtcDescribe(l + n.toString(16).toUpperCase().padStart(4, '0')).length > 10);
});
