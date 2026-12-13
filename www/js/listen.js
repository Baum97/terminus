// Listen (Einkauf, Packliste, To-dos). Mit Tasks.org/OpenTasks auf dem Handy über DAVx⁵ geteilt,
// sonst lokal in Terminus. Reine Hilfsfunktionen, die Oberfläche steht in listenui.js.

// "Milch, 2 Eier und Brot" → ["Milch", "2 Eier", "Brot"]
export function splitItems(text) {
  return String(text || '')
    .split(/\s*(?:[,;،\n]|\bund\b|\s\+\s)\s*/i)
    .map((s) => s.replace(/^[-•*☐☑✓]\s*/, '').trim())
    .filter(Boolean)
    .map((s) => s.slice(0, 120));
}

// "Einkauf: Milch, Eier und Brot" → eine Aufgabe „Einkauf“ mit drei Unterpunkten
export function splitTitled(text) {
  const m = String(text || '').match(/^\s*([^:\n]{1,40}?)\s*:\s*(.+)$/s);
  // keine Uhrzeit („um 12:30“), kein Link („https://…“)
  if (!m || !/\p{L}/u.test(m[1]) || (/\d$/.test(m[1]) && /^\d/.test(m[2])) || /^\//.test(m[2])) return null;
  const items = splitItems(m[2]);
  return items.length ? { title: m[1][0].toUpperCase() + m[1].slice(1), items } : null;
}

// Unterpunkte stehen bei Tasks.org/OpenTasks als Markdown-Checkliste in der Beschreibung
// („- [ ] Milch“): So zeigen auch Tasks.org und Nextcloud Tasks sie als Häkchen-Liste.
const CHECK = /^\s*(?:[-*+]\s*)?\[([ xX])\]\s+(.+?)\s*$|^\s*([☐☑✓])\s*(.+?)\s*$/;
export function parseChecklist(notes) {
  const sub = [];
  const rest = [];
  for (const line of String(notes || '').split(/\r?\n/)) {
    const m = line.match(CHECK);
    if (m) sub.push({ text: (m[2] || m[4]).slice(0, 120), done: m[1] ? m[1] !== ' ' : m[3] !== '☐' });
    else rest.push(line);
  }
  return { sub, rest: rest.join('\n').trim() };
}

export function checklistNotes(sub, rest = '') {
  const lines = (sub || []).map((s) => `- [${s.done ? 'x' : ' '}] ${s.text}`);
  return [String(rest || '').trim(), lines.join('\n')].filter(Boolean).join('\n\n');
}

// Unterpunkte dazu: gleiche werden nicht doppelt angelegt, abgehakte wieder geöffnet
export function addSubs(sub, texts) {
  let out = [...(sub || [])];
  for (const t of texts) {
    const hit = out.findIndex((s) => s.text.toLowerCase() === t.toLowerCase());
    if (hit >= 0) out = out.map((s, i) => (i === hit ? { ...s, done: false } : s));
    else out.push({ text: t.slice(0, 120), done: false });
  }
  return out.slice(0, 100);
}

export const subProgress = (sub) => (sub?.length ? `${sub.filter((s) => s.done).length}/${sub.length}` : '');

// Zum Verschicken als Nachricht: offene zuerst, erledigte durchgestrichen am Ende; Unterpunkte eingerückt
export function listText(name, items) {
  const line = (i) => [`${i.done ? '☑' : '☐'} ${i.text}`, ...(i.sub || []).map((s) => `    ${s.done ? '☑' : '☐'} ${s.text}`)];
  const open = items.filter((i) => !i.done).flatMap(line);
  const done = items.filter((i) => i.done).flatMap(line);
  return [`📝 ${name}`, ...open, ...(done.length ? ['', ...done] : [])].join('\n');
}

// Liste als Link (#l=…): Empfänger kann sie als eigene Kopie übernehmen.
// Unterpunkte stehen getrennt in „s“ (Index → Texte), damit ältere Versionen den Link weiter lesen.
export function encodeList(name, items) {
  const open = items.filter((i) => !i.done);
  const s = {};
  open.forEach((i, n) => {
    const subs = (i.sub || []).filter((x) => !x.done).map((x) => x.text);
    if (subs.length) s[n] = subs;
  });
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, n: name, i: open.map((i) => i.text), ...(Object.keys(s).length ? { s } : {}) }));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeList(code) {
  try {
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    if (d.v !== 1 || !Array.isArray(d.i)) return null;
    const out = { name: String(d.n || 'Liste').slice(0, 60), items: d.i.filter((x) => typeof x === 'string').slice(0, 200).map((x) => x.slice(0, 120)) };
    if (d.s && typeof d.s === 'object') {
      const sub = {};
      for (const [k, v] of Object.entries(d.s)) {
        if (out.items[+k] !== undefined && Array.isArray(v)) sub[+k] = v.filter((x) => typeof x === 'string').slice(0, 100).map((x) => x.slice(0, 120));
      }
      if (Object.keys(sub).length) out.sub = sub;
    }
    return out;
  } catch {
    return null;
  }
}

// Ein Eintrag gleichen Namens wird nicht doppelt angelegt (offen oder wieder geöffnet)
export function mergeItem(items, text) {
  const hit = items.find((i) => i.text.toLowerCase() === text.toLowerCase());
  if (hit) return { items: items.map((i) => (i === hit ? { ...i, done: false } : i)), added: false };
  return { items: [...items, { id: `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, text, done: false }], added: true };
}

// Zettel ohne Datum (Einkaufszettel, To-do-Liste): jede kurze Zeile wird eine Aufgabe
export function taskLines(text, max = 20) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.replace(/^\s*(?:[-•*☐☑✓▪·]|\d{1,2}[.)]|\[\s?[xX]?\s?\])\s*/, '').replace(/\s+/g, ' ').trim();
    if (l.length < 2 || l.length > 60 || !/\p{L}{2}/u.test(l)) continue;
    if (l.split(' ').length > 8 || /[.!?]$/.test(l) && l.split(' ').length > 4) continue;
    if (/^(liebe|lieber|hallo|hi|sehr geehrte|viele grüße|mit freundlichen|einkauf(sliste)?|to-?do|liste|aufgaben)\b[:,]?$/i.test(l)) continue;
    const key = l.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(l);
    if (out.length >= max) break;
  }
  return out.length >= 2 ? out : [];
}

// Lebensmittel und Drogerie: daran erkennt Terminus einen Einkaufszettel
const GROCERY = /(?<![\p{L}])(milch|eier?|brot|brötchen|toast|butter|käse|joghurt|quark|sahne|mehl|zucker|salz|pfeffer|nudeln|spaghetti|reis|kartoffeln|tomaten|gurken?|äpfel|apfel|bananen?|birnen|trauben|zitronen?|orangen|obst|gemüse|salat|möhren|karotten|zwiebeln?|knoblauch|paprika|brokkoli|wurst|schinken|salami|hack|fleisch|hähnchen|fisch|kaffee|tee|saft|wasser|sprudel|bier|wein|cola|müsli|haferflocken|marmelade|honig|nutella|öl|essig|ketchup|senf|chips|schokolade|kekse|pizza|klopapier|toilettenpapier|küchenrolle|taschentücher|spülmittel|waschmittel|zahnpasta|shampoo|duschgel|seife|windeln|katzenfutter|hundefutter)(?![\p{L}])/iu;
const HEADING = /^(einkauf\w*|to-?dos?|zu erledigen|erledigen|liste|aufgaben|packliste.*|mitnehmen|besorgen|kaufen|baumarkt|drogerie|supermarkt|rewe|edeka|aldi|lidl|penny|netto|kaufland|dm|rossmann)\s*:?$/i;

// Zettel ohne Datum → eine Aufgabe mit Unterpunkten: { title, items } oder null.
// Überschrift („Einkaufsliste“, „Rewe:“) wird zum Titel, sonst „Einkauf“ bei Lebensmitteln, sonst „Zu erledigen“.
export function taskSheet(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let title = '';
  const first = lines[0]?.replace(/^[-•*☐☑✓▪·]\s*/, '') || '';
  if (first && (HEADING.test(first) || (/:$/.test(first) && first.split(' ').length <= 3))) title = first.replace(/\s*:$/, '');
  const items = taskLines(title ? lines.slice(1).join('\n') : lines.join('\n'), 100);
  if (title ? !items.length : items.length < 2) return null;
  if (!title) title = items.filter((i) => GROCERY.test(i)).length >= Math.max(2, Math.ceil(items.length / 3)) ? 'Einkauf' : 'Zu erledigen';
  return { title: title[0].toUpperCase() + title.slice(1), items };
}

// Gleiche Liste gemeint? „Einkaufsliste“ ≈ „Einkauf“, „Packzettel“ ≈ „Pack“
export const sameList = (a, b) => {
  const n = (x) => String(x || '').toLowerCase().trim().replace(/s?(liste|zettel)$/, '');
  return !!n(a) && n(a) === n(b);
};

// Fälligkeit für die Startseite: ISO-Datum (lokale Listen) oder Millisekunden (Tasks.org/OpenTasks).
// → { key: 'over' | 'today' | 'tomorrow' | 'later', label, date } oder null ohne Datum
export function dueInfo(due, today) {
  const date = dueISO(due);
  if (!date) return null;
  const t = new Date(`${today}T12:00:00`);
  t.setDate(t.getDate() + 1);
  const tomorrow = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  if (date < today) return { key: 'over', label: 'überfällig', date };
  if (date === today) return { key: 'today', label: 'heute', date };
  if (date === tomorrow) return { key: 'tomorrow', label: 'morgen', date };
  return { key: 'later', label: '', date };
}

/* ---------- Fälligkeit und Wiederholung ---------- */

const isoOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayAt = (iso) => new Date(`${iso}T12:00:00`);
export const plusDays = (iso, n) => {
  const d = dayAt(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};

// Fälligkeit als ISO-Datum: lokale Listen speichern es so, Tasks.org/OpenTasks liefern Millisekunden
export function dueISO(due) {
  if (due == null || due === '') return '';
  if (typeof due === 'number') return Number.isFinite(due) ? isoOf(new Date(due)) : '';
  const s = String(due).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}
// Für Tasks.org/OpenTasks: ganztägig, Mitternacht UTC (so legt Terminus auch neue Aufgaben an)
export const dueMillis = (iso) => (iso ? Date.parse(`${iso}T00:00:00Z`) : null);

export const REPEATS = { d: 'täglich', w: 'wöchentlich', '2w': 'alle 2 Wochen', m: 'monatlich', y: 'jährlich' };
const RRULE = { d: 'FREQ=DAILY', w: 'FREQ=WEEKLY', '2w': 'FREQ=WEEKLY;INTERVAL=2', m: 'FREQ=MONTHLY', y: 'FREQ=YEARLY' };
export const toRRule = (repeat) => RRULE[repeat] || '';

// Nur einfache Regeln übernimmt Terminus selbst; alles andere bleibt Sache der Aufgaben-App
export function fromRRule(rule) {
  const p = Object.fromEntries(String(rule || '').replace(/^RRULE:/i, '').split(';').map((x) => x.split('=').map((s) => s.trim().toUpperCase())));
  if (!p.FREQ || p.COUNT || p.UNTIL || p.BYDAY?.includes(',') || p.BYSETPOS) return '';
  const n = +(p.INTERVAL || 1);
  if (p.FREQ === 'DAILY' && n === 1) return 'd';
  if (p.FREQ === 'WEEKLY' && n === 1) return 'w';
  if (p.FREQ === 'WEEKLY' && n === 2) return '2w';
  if (p.FREQ === 'MONTHLY' && n === 1) return 'm';
  if (p.FREQ === 'YEARLY' && n === 1) return 'y';
  return '';
}

function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(y, m - 1 + n, 1, 12);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  first.setDate(Math.min(d, last));
  return isoOf(first);
}

// Nächster Termin nach dem Erledigen: ab der alten Fälligkeit weiterzählen, bis er nach heute liegt
// (wer zwei Wochen nicht dran war, bekommt den nächsten kommenden, nicht den verpassten).
// Monatlich vom 31. landet in kürzeren Monaten am Monatsende.
export function nextDue(due, repeat, today) {
  const start = dueISO(due) || today;
  if (!REPEATS[repeat]) return start;
  for (let k = 1; k < 5000; k++) {
    const d = repeat === 'd' ? plusDays(start, k) : repeat === 'w' ? plusDays(start, 7 * k) : repeat === '2w' ? plusDays(start, 14 * k)
      : addMonths(start, repeat === 'm' ? k : 12 * k);
    if (d > today) return d;
  }
  return plusDays(today, 1);
}

const WDAY = { sonntag: 0, montag: 1, dienstag: 2, mittwoch: 3, donnerstag: 4, freitag: 5, samstag: 6 };
const WD_RE = 'montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag';
const NUMS = { einem: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7 };
const B = '(?<![\\p{L}\\d-])';
const E = '(?![\\p{L}\\d-])';
const RE_REPEAT = [
  [new RegExp(`${B}(?:jeden\\s+tag|täglich)${E}`, 'iu'), 'd'],
  [new RegExp(`${B}(?:alle\\s+(?:2|zwei)\\s+wochen|zweiwöchentlich|(?:14|vierzehn)-?tägig)${E}`, 'iu'), '2w'],
  [new RegExp(`${B}(?:jede\\s+woche|wöchentlich)${E}`, 'iu'), 'w'],
  [new RegExp(`${B}(?:jeden\\s+monat|monatlich)${E}`, 'iu'), 'm'],
  [new RegExp(`${B}(?:jedes\\s+jahr|jährlich)${E}`, 'iu'), 'y'],
];
// „jeden Montag“, „montags“: wöchentlich, fällig am nächsten Montag (heute, wenn heute Montag ist)
const RE_WEEKDAY_REPEAT = new RegExp(`${B}(?:jeden\\s+(${WD_RE})|(${WD_RE})s)${E}`, 'iu');
const RE_REL_DAY = new RegExp(`${B}(heute|übermorgen|morgen|in\\s+(\\d{1,3}|einem|einer|zwei|drei|vier|fünf|sechs|sieben)\\s+(tag|tagen|woche|wochen))${E}`, 'iu');
const RE_WEEKDAY = new RegExp(`${B}(?:(nächsten|kommenden|am)\\s+)?(${WD_RE})${E}`, 'iu');
const RE_DATE = /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?![\d])/;

function weekdayFrom(today, wd, skipToday) {
  let diff = (wd - dayAt(today).getDay() + 7) % 7;
  if (diff === 0 && skipToday) diff = 7;
  return plusDays(today, diff);
}

// Eine Zeile aus der Listen-Eingabe: „Formular abgeben bis Freitag“, „Müll rausbringen jeden Montag“,
// „Blumen gießen täglich“, „Steuer bis 31.5.“ → { text, due (ISO), repeat }
export function parseTaskLine(line, today) {
  let s = ` ${String(line || '').replace(/\s+/g, ' ').trim()} `;
  let due = '';
  let repeat = '';
  const cut = (m) => {
    s = `${s.slice(0, m.index)} ${s.slice(m.index + m[0].length)}`;
  };
  const wr = s.match(RE_WEEKDAY_REPEAT);
  if (wr) {
    repeat = 'w';
    due = weekdayFrom(today, WDAY[(wr[1] || wr[2]).toLowerCase()], false);
    cut(wr);
  } else {
    for (const [re, key] of RE_REPEAT) {
      const m = s.match(re);
      if (m) {
        repeat = key;
        cut(m);
        break;
      }
    }
  }
  if (!due) {
    const d = s.match(RE_DATE);
    const rel = s.match(RE_REL_DAY);
    const wd = s.match(RE_WEEKDAY);
    if (d) {
      const [dd, mm] = [+d[1], +d[2]];
      let y = d[3] ? +d[3] : dayAt(today).getFullYear();
      if (y < 100) y += 2000;
      const probe = new Date(y, mm - 1, dd, 12);
      if (probe.getMonth() === mm - 1 && probe.getDate() === dd) {
        due = isoOf(probe);
        // Ohne Jahr und schon vorbei: nächstes Jahr
        if (!d[3] && due < today) due = isoOf(new Date(y + 1, mm - 1, dd, 12));
        cut(d);
      }
    } else if (rel) {
      const w = rel[1].toLowerCase();
      if (w === 'heute') due = today;
      else if (w === 'morgen') due = plusDays(today, 1);
      else if (w === 'übermorgen') due = plusDays(today, 2);
      else {
        const n = NUMS[rel[2].toLowerCase()] || +rel[2];
        due = plusDays(today, /^woche/i.test(rel[3]) ? 7 * n : n);
      }
      cut(rel);
    } else if (wd) {
      due = weekdayFrom(today, WDAY[wd[2].toLowerCase()], /^(n|k)/i.test(wd[1] || ''));
      cut(wd);
    }
  }
  if (repeat && !due) due = today;
  const text = s.replace(/\s+/g, ' ')
    .replace(/(?:\s(?:bis|bis\s+zum|bis\s+spätestens|spätestens|am|zum|ab|für|von))+\s*$/i, '')
    .replace(/^\s*(?:bis|spätestens|am|ab)\s+/i, '')
    .replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '').trim();
  // Nur ein Datum („morgen“) ist kein Eintrag: dann bleibt der Text, wie er war
  if (!text) return { text: String(line || '').trim(), due: '', repeat: '' };
  return { text, due, repeat };
}

// Kurz für die Liste: „überfällig“, „heute“, „morgen“ oder „bis Fr., 18.12.“
export function dueLabel(due, today) {
  const iso = dueISO(due);
  if (!iso) return null;
  const info = dueInfo(iso, today);
  if (info.key !== 'later') return { key: info.key, text: info.label };
  return { key: 'later', text: `bis ${dayAt(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}` };
}
