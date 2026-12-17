// Sparsamkeit: geteilte Kalender nur hochladen, wenn sich der Inhalt geändert hat
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { icsFingerprint } from '../www/js/abo.js';
import { aboFromDevice } from '../www/js/aboexport.js';

const rows = [{ id: '1', title: 'Zahnarzt', start: Date.UTC(2026, 11, 16, 8, 30), end: Date.UTC(2026, 11, 16, 9, 15), allDay: false, location: '', description: '' }];

test('gleiche Termine zu anderer Zeit ergeben denselben Fingerabdruck', () => {
  const a = aboFromDevice(rows, { name: 'Familie', calendarId: 1, now: new Date(Date.UTC(2026, 11, 16, 7)) });
  const b = aboFromDevice(rows, { name: 'Familie', calendarId: 1, now: new Date(Date.UTC(2026, 11, 17, 19)) });
  assert.notEqual(a, b, 'DTSTAMP unterscheidet sich');
  assert.equal(icsFingerprint(a), icsFingerprint(b));
});

test('geänderter Termin ergibt einen anderen Fingerabdruck', () => {
  const a = aboFromDevice(rows, { name: 'Familie', calendarId: 1 });
  const b = aboFromDevice([{ ...rows[0], title: 'Zahnarzt Ben' }], { name: 'Familie', calendarId: 1 });
  assert.notEqual(icsFingerprint(a), icsFingerprint(b));
  assert.match(icsFingerprint(a), /^[0-9a-z]+-[0-9a-z]+$/);
});
