// Aufgaben mit Datum und Wiederholung: Eingabe verstehen, nächster Termin, Tasks.org-Regeln
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTaskLine, nextDue, fromRRule, toRRule, dueLabel, dueISO, dueMillis } from '../www/js/listen.js';

const SA = '2026-12-12'; // ein Samstag

test('Listen-Eingabe: Datum und Wiederholung', () => {
  const p = (s) => parseTaskLine(s, SA);
  assert.deepEqual(p('Formular abgeben bis Freitag'), { text: 'Formular abgeben', due: '2026-12-18', repeat: '' });
  assert.deepEqual(p('Müll rausbringen jeden Montag'), { text: 'Müll rausbringen', due: '2026-12-14', repeat: 'w' });
  assert.deepEqual(p('Wocheneinkauf samstags'), { text: 'Wocheneinkauf', due: SA, repeat: 'w' });
  assert.deepEqual(p('Blumen gießen täglich'), { text: 'Blumen gießen', due: SA, repeat: 'd' });
  assert.deepEqual(p('Miete überweisen monatlich'), { text: 'Miete überweisen', due: SA, repeat: 'm' });
  assert.deepEqual(p('Kita-Beitrag alle zwei Wochen'), { text: 'Kita-Beitrag', due: SA, repeat: '2w' });
  assert.deepEqual(p('Arzt anrufen morgen'), { text: 'Arzt anrufen', due: '2026-12-13', repeat: '' });
  assert.deepEqual(p('Rasen mähen nächsten Samstag'), { text: 'Rasen mähen', due: '2026-12-19', repeat: '' });
  assert.deepEqual(p('Zahnarzt in 3 Tagen'), { text: 'Zahnarzt', due: '2026-12-15', repeat: '' });
  assert.deepEqual(p('Wasserfilter in 2 Wochen'), { text: 'Wasserfilter', due: '2026-12-26', repeat: '' });
  assert.deepEqual(p('Geschenk am 24.12.'), { text: 'Geschenk', due: '2026-12-24', repeat: '' });
  // Ohne Jahr und schon vorbei: nächstes Jahr
  assert.deepEqual(p('Steuer bis 31.5.'), { text: 'Steuer', due: '2027-05-31', repeat: '' });
});

test('Listen-Eingabe: keine falschen Daten', () => {
  const p = (s) => parseTaskLine(s, SA);
  for (const s of ['Heute-Show aufnehmen', 'Morgenmantel', 'Sonntagsbrötchen', 'Montagehalle', 'Termin 12:30', '1.5l Milch', '2 Eier']) {
    assert.deepEqual(p(s), { text: s, due: '', repeat: '' }, s);
  }
  // Nur ein Datum ist kein Eintrag: der Text bleibt
  assert.deepEqual(p('morgen'), { text: 'morgen', due: '', repeat: '' });
  // Ungültiges Datum bleibt Text
  assert.equal(p('Kiste 31.02.').due, '');
});

test('Nächster Termin nach dem Erledigen', () => {
  assert.equal(nextDue('2026-12-07', 'w', SA), '2026-12-14'); // verpasst: der nächste kommende
  assert.equal(nextDue('2026-12-12', 'w', SA), '2026-12-19');
  assert.equal(nextDue('2026-12-12', 'd', SA), '2026-12-13');
  assert.equal(nextDue('2026-12-12', '2w', SA), '2026-12-26');
  assert.equal(nextDue('2026-01-31', 'm', '2026-01-31'), '2026-02-28');
  assert.equal(nextDue('2024-02-29', 'y', '2024-02-29'), '2025-02-28');
  assert.equal(nextDue('', 'd', SA), '2026-12-13'); // ohne Datum ab heute
  // Tasks.org liefert Millisekunden (Mitternacht UTC)
  assert.equal(nextDue(dueMillis(SA), 'w', SA), '2026-12-19');
  assert.equal(dueISO(dueMillis('2026-03-29')), '2026-03-29');
});

test('Wiederholung als RRULE für Tasks.org', () => {
  for (const k of ['d', 'w', '2w', 'm', 'y']) assert.equal(fromRRule(toRRule(k)), k);
  assert.equal(fromRRule('RRULE:FREQ=MONTHLY'), 'm');
  // Was Terminus nicht selbst kann, bleibt der Aufgaben-App überlassen
  assert.equal(fromRRule('FREQ=WEEKLY;BYDAY=MO,TH'), '');
  assert.equal(fromRRule('FREQ=DAILY;COUNT=5'), '');
  assert.equal(fromRRule('FREQ=WEEKLY;INTERVAL=3'), '');
  assert.equal(fromRRule(null), '');
  assert.equal(toRRule(''), '');
});

test('Fälligkeit in der Liste', () => {
  assert.deepEqual(dueLabel('2026-12-10', SA), { key: 'over', text: 'überfällig' });
  assert.deepEqual(dueLabel(SA, SA), { key: 'today', text: 'heute' });
  assert.deepEqual(dueLabel('2026-12-13', SA), { key: 'tomorrow', text: 'morgen' });
  assert.equal(dueLabel('2026-12-18', SA).key, 'later');
  assert.match(dueLabel('2026-12-18', SA).text, /^bis Fr\.?, 18\.12\.$/);
  assert.equal(dueLabel(null, SA), null);
});
