import { parseText } from './parse.js';
import { PROVIDERS, LANGUAGES, extractWithLLM, explainWithLLM, LLMError } from './llm.js';
import { recognize } from './ocr.js';
import { buildICS, googleLink, icsFileName, description, alarms, rrule, summary } from './ics.js';
import { STATES, loadSchoolHolidays, holidayNotes, holidayStartFinder, holidayExdates } from './holidays.js';
import { eventLink, decodeEvent, messageText, whatsappLink, mailLink, normalizePhone, inviteMail, mailtoMany } from './share.js';
import { normalizeEvent, normalizeGuests, newId, isEmail } from './events.js';
import { parseVCards, contactsToPeople, mergePeople, matches, initials } from './contacts.js';
import { fromISO, isoWeek, fmtWhen, fmtDate, fmtRepeat, WD_SHORT, MONTHS_SHORT, toISO, pad, addDays } from './dates.js';
import * as store from './store.js';
import { CONFIG } from './config.js';
import { isNative, Native } from './native.js';
import { initHub, onShow, invalidateBirthdays, setSearch, upNext, openItem, openDay } from './hub.js';
import { quickParse } from './quick.js';
import { initAbo, openShareCalendar, getAbos, setAbos, republishSoon, republishStale, handleAboCode, buildIcs, drawQR as drawQrCode } from './abo.js';
import { initKanal, handleKanalCode, getSubscriptions, setSubscriptions, getOwnChannels, setOwnChannels, endSubscription, webSubscriptionEvents, subscribedCalendarIds } from './kanalui.js';
import { berlinUtcStamp, parseICS, simpleRepeat } from './icsimport.js';
import { geocode, travelMinutes, leaveText, MODES } from './unterwegs.js';
import { UI_LANGS, pickLang, applyLang, t } from './i18n.js';
import { initGemeinsam, onShowFamily, openHub } from './hubui.js';
import { rsvpSummary } from './umfrage.js';
import { taskSheet, splitItems, sameList } from './listen.js';
import { buildBackup, parseBackup, backupFileName } from './backup.js';
import { loadQR } from './qr.js';
import { initNav, navTo, canGoBackTo, currentNav } from './nav.js';
import { VERSION } from './version.js';
import { checkUpdate, releasePage, isRelease } from './update.js';

const $ = (sel, root = document) => root.querySelector(sel);

/* ---------- Bereiche, die erst bei Bedarf laden ---------- */
// Hält den Start auf langsamen Handys schnell: Kasse, Wallet, Abstimmungen, Assistent usw.
// laden beim ersten Gebrauch (im Build als eigene kleine Dateien).
const once = (load) => {
  let p;
  return () => (p ??= load().catch((e) => {
    p = null;
    throw e;
  }));
};
const pub = () => (isNative ? CONFIG.publicUrl : location.origin + location.pathname);
const readJSON = (key, empty) => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? empty;
  } catch {
    return empty;
  }
};
const F = {
  setup: once(async () => {
    const m = await import('./setup.js');
    m.initSetup({ state, store, Native, isNative, toast, show, applySimple, publicUrl: pub, saveSettings: (s) => {
      state.settings = s;
      store.setSettings(s);
    } });
    return m;
  }),
  umfrage: once(async () => {
    const m = await import('./umfrageui.js');
    m.initUmfrage({ state, Native, isNative, toast, show, openHub: (k) => openHub(k), publicUrl: pub, reviewEvent: (raw, label) => reviewEvents([raw], label) });
    return m;
  }),
  kasse: once(async () => {
    const m = await import('./kasseui.js');
    m.initKasse({ state, Native, isNative, toast, show, openHub, drawQR: drawQrCode, publicUrl: pub });
    return m;
  }),
  wallet: once(async () => {
    const m = await import('./walletui.js');
    m.initWallet({ Native, isNative, toast });
    return m;
  }),
  info: once(async () => {
    const m = await import('./infokarteui.js');
    m.initInfokarte({ store, toast, show, reviewEvents, publicUrl: pub, shareText: (t, title) => shareTextAny(t, title) });
    return m;
  }),
  geschenke: once(async () => {
    const m = await import('./geschenkeui.js');
    m.initGeschenke({ Native, isNative, store, toast, reviewEvents });
    return m;
  }),
  aemtchen: once(async () => {
    const m = await import('./aemtchenui.js');
    m.initAemtchen({ store, toast, reviewEvents });
    return m;
  }),
  bruecken: once(async () => {
    const m = await import('./brueckenui.js');
    m.initBruecken({ state, show, reviewEvents, publicUrl: pub, shareText: (t, title) => shareTextAny(t, title) });
    return m;
  }),
  listen: once(async () => {
    const m = await import('./listenui.js');
    m.initListen({ Native, isNative, toast, show, openUrl: openExternal, publicUrl: pub });
    return m;
  }),
  ablauf: once(async () => {
    const m = await import('./ablaufui.js');
    m.initAblauf({ toast, addToCalendar, ocrFile: async (file) => recognize(await fileToCanvas(file)) });
    return m;
  }),
  dokument: once(() => import('./dokument.js')),
  plaene: once(() => Promise.all([import('./plan.js'), import('./muell.js')]).then(([plan, muell]) => ({ ...plan, ...muell }))),
};
// Beim Öffnen eines Bereichs „Gemeinsam“ das passende Modul laden
const HUB_MODULES = { abstimmen: 'umfrage', kasse: 'kasse', aemtchen: 'aemtchen', info: 'info', geschenke: 'geschenke' };
const fail = (e) => toast(e?.message || 'Das konnte nicht geladen werden. Bitte noch einmal versuchen.');

function reviewEvents(list, label) {
  const evs = list.map((e) => normalizeEvent(e)).filter(Boolean);
  if (!evs.length) return;
  state.input = { canvas: null, dataUrl: null, text: '', label };
  state.drafts = evs.map((e) => applySkip({ ...e, picked: true, skipHolidays: !!(e.repeat && state.settings.state && e.skipHolidays) }));
  renderReview('');
}

// Einrichtung nötig? (ohne den Assistenten zu laden)
function setupNeeded() {
  const s = store.getSetup();
  return isNative && !s.goal && !s.later;
}

const DEMO_TEXT = `Kita Sonnenschein · Lindenstraße 4
Einladung zum Laternenfest

Liebe Eltern,
am Freitag, den 13.11. feiern wir unser Laternenfest.
Beginn: 17:00 Uhr, Ende ca. 18:30 Uhr
Treffpunkt: Garten der Kita, Lindenstraße 4
Bitte mitbringen:
- Laterne
- Teelicht
Wir sammeln 3 € für Punsch.

Elternabend der Igelgruppe: Mi, 25.11., 19:30 Uhr
Schließtage: 22.12.–2.1.`;

const state = {
  settings: store.getSettings(),
  serverAvailable: false,
  drafts: [],
  input: null, // { canvas, dataUrl, text, label }
  abort: null,
  boot: Promise.resolve(), // Server-Erkennung und Ferien (siehe init)
};

/* ---------- Ansichten ---------- */

const TAB_OF = { infokarte: 'family', abo: 'calendar', kanal: 'calendar', umfrage: 'family', kasse: 'family', bruecken: 'calendar', wallet: 'wallet', home: 'home', busy: 'home', review: 'home', calendar: 'calendar', tasks: 'tasks', family: 'family', migrate: 'family', setup: 'family', join: 'family' };

// opts.tab: über die Tab-Leiste (Tabs ersetzen sich im Verlauf, „Zurück“ führt zum Start)
function show(view, opts = {}) {
  navTo({ view }, opts);
  document.documentElement.dataset.view = view;
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${view}`;
  document.documentElement.classList.toggle('tabbar-off', view === 'busy' || view === 'received');
  for (const b of document.querySelectorAll('#tabbar [data-tab]')) {
    if (b.dataset.tab === TAB_OF[view]) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  window.scrollTo({ top: 0 });
  onShow(view);
  if (view === 'setup') F.setup().then((m) => m.renderSetup()).catch(fail);
  if (view === 'home') {
    renderHello();
    renderSetupBanner();
    renderNext();
    renderDue().catch(() => {});
  }
  if (view === 'tasks') {
    F.listen().then((m) => m.renderListen()).catch(fail);
    F.ablauf().then((m) => m.renderAblauf()).catch(() => {});
  }
  if (view === 'wallet') F.wallet().then((m) => m.renderWallet()).catch(fail);
  if (view === 'family') onShowFamily();
}

const openFamilyInvite = (id) => F.setup().then((m) => m.openInvite(id)).catch(fail);

// Text einfügen: klappt unter den Kacheln auf
function togglePaste(open = $('#paste-box').hidden) {
  $('#paste-box').hidden = !open;
  $('#btn-paste-open').setAttribute('aria-expanded', String(open));
  if (open) setTimeout(() => $('#in-text').focus(), 30);
}

// Begrüßung: beim ersten Mal der Leitsatz, danach Datum und Name
function renderHello() {
  const now = new Date();
  $('#hello-date').textContent = now.toLocaleDateString(document.documentElement.lang || 'de', { weekday: 'long', day: 'numeric', month: 'long' });
  const returning = document.documentElement.classList.contains('returning');
  if (!returning) return;
  const h = now.getHours();
  const name = (state.settings.ownerName || '').split(' ')[0];
  const greet = t(h < 11 ? 'hello.morning' : h < 18 ? 'hello.day' : 'hello.evening');
  const el = $('#hello-title');
  delete el.dataset.i18nHtml;
  el.textContent = name ? `${greet}, ${name}` : greet;
}

// Startseite der App: was heute und morgen ansteht (aus dem Handykalender)
async function renderNext() {
  if (!isNative) return;
  const box = $('#home-next');
  const items = await upNext().catch(() => []);
  box.hidden = !items.length;
  const today = toISO(new Date());
  $('#next-list').replaceChildren(...items.map((it) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span class="bar"></span><span class="when"></span><span class="what"><strong></strong><small></small></span>';
    $('.bar', b).style.background = it.color || 'var(--pen)';
    const day = it.date === today ? 'Heute' : it.date === addDays(today, 1) ? 'Morgen' : fmtDate(it.date, false).replace(/^\w+, /, '');
    $('.when', b).textContent = it.frist ? `Frist\n${day}` : `${day}\n${it.allDay || !it.start ? 'ganztägig' : it.start}`;
    $('.when', b).style.whiteSpace = 'pre-line';
    $('strong', b).textContent = it.title;
    $('small', b).textContent = [it.location, it.calendar].filter(Boolean).join(' · ');
    b.addEventListener('click', () => openItem(it));
    li.append(b);
    return li;
  }));
}

// Startseite: Aufgaben, die überfällig, heute oder morgen fällig sind (lokale und geteilte Listen).
// Das Listen-Modul lädt nur, wenn es solche Aufgaben geben kann.
function mayHaveDue() {
  const lists = readJSON('terminus.listen', {}).lists || [];
  if (lists.some((l) => (l.items || []).some((i) => i.due && !i.done))) return true;
  try {
    return isNative && localStorage.getItem('terminus.listen.geraet') === '1';
  } catch {
    return false;
  }
}

const DUE_MAX = 5;

async function renderDue() {
  const box = $('#home-due');
  if (!mayHaveDue()) {
    box.hidden = true;
    return;
  }
  const m = await F.listen();
  const items = await m.dueTasks().catch(() => []);
  box.hidden = !items.length;
  $('#due-all').firstChild.textContent = items.length > DUE_MAX ? `Alle ${items.length}` : 'Aufgaben';
  $('#due-list').replaceChildren(...items.slice(0, DUE_MAX).map((it) => {
    const li = document.createElement('li');
    li.className = `is-${it.due.key}`;
    li.innerHTML = '<label class="ck"><input type="checkbox"></label><button class="due-open" type="button"><strong></strong><small></small></button>';
    const box = $('input', li);
    box.setAttribute('aria-label', `${it.text} erledigt`);
    box.addEventListener('change', async () => {
      let r;
      try {
        // Wiederkehrende Aufgaben bleiben offen und rücken auf den nächsten Termin
        r = await m.completeDue(it);
      } catch (e) {
        box.checked = false;
        return toast(e.message || 'Das Häkchen konnte nicht gespeichert werden.');
      }
      li.classList.add('done');
      toast(r.msg, { undo: async () => {
        await r.undo().catch(() => {});
        renderDue();
      } });
      setTimeout(renderDue, 700);
    });
    $('strong', li).textContent = it.text;
    const prog = it.sub.length ? ` · ${it.sub.filter((x) => x.done).length}/${it.sub.length}` : '';
    const when = it.due.key === 'over' ? `überfällig seit ${fmtDate(it.due.date, false).replace(/^\w+, /, '')}` : it.due.label;
    $('small', li).innerHTML = '<b></b><span></span>';
    $('small b', li).textContent = when;
    $('small span', li).textContent = ` · ${it.list}${prog}`;
    if (it.repeat) $('small', li).insertAdjacentHTML('beforeend', '<svg class="ic rep" aria-hidden="true"><use href="#i-rotate"/></svg>');
    $('.due-open', li).setAttribute('aria-label', `${it.text}, ${when}, Liste ${it.list}${prog ? `, ${prog.slice(3)} Punkte erledigt` : ''}${it.repeat ? ', wiederkehrend' : ''}: öffnen`);
    $('.due-open', li).addEventListener('click', () => m.openTask(it.ref));
    return li;
  }));
}

async function renderSetupBanner() {
  const b = $('#home-setup');
  if (!isNative || !store.getSetup().goal) return;
  const p = await F.setup().then((m) => m.setupSummary()).catch(() => null);
  b.hidden = !p || !p.next;
  if (p?.next) b.textContent = `Einrichtung: ${p.done} von ${p.total} erledigt · weiter ›`;
}

// Leerer Termin zum Ausfüllen, z. B. über "+" im Kalender
function startManual(date) {
  state.input = { canvas: null, dataUrl: null, text: '', label: 'Neuer Termin' };
  state.drafts = [{ ...normalizeEvent({ title: 'Neuer Termin', date, start: '10:00' }), picked: true }];
  renderReview('');
  const li = $('#cards > li');
  $('.edit', li).open = true;
  $('[data-f="title"]', li).select();
}

let toastTimer;
// Kurze Rückmeldung unten. Mit undo: Knopf „Rückgängig“ (statt vorher „Wirklich löschen?“ zu fragen)
// Kurzer Hinweis unten; mit undo ein „Rückgängig“-Knopf, mit action ein eigener ({ label, run })
function toast(msg, { undo, action } = {}) {
  const t = $('#toast');
  t.replaceChildren(Object.assign(document.createElement('span'), { textContent: msg }));
  const act = undo ? { label: 'Rückgängig', run: undo } : action;
  if (act) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'toast-undo', textContent: act.label });
    b.addEventListener('click', () => {
      clearTimeout(toastTimer);
      t.hidden = true;
      act.run();
    });
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), act ? 6000 : 3200);
}

const openExternal = (url) => window.open(url, '_blank', 'noopener');

// Version in den Einstellungen; „Nach neuer Version suchen“ fragt nur auf Knopfdruck bei GitHub
function renderAbout() {
  $('#about-version').textContent = VERSION.code ? `Version ${VERSION.name}` : 'Entwicklungsstand (ohne Versionsnummer)';
  const news = $('#about-news');
  news.hidden = !isRelease(VERSION.name);
  news.href = isRelease(VERSION.name) ? releasePage(VERSION.name) : '#';
  $('#update-status').replaceChildren();
}

async function searchUpdate() {
  const status = $('#update-status');
  const btn = $('#btn-update');
  btn.disabled = true;
  status.textContent = 'Suche …';
  try {
    const u = await checkUpdate({ signal: AbortSignal.timeout?.(15000) });
    noteChecked();
    if (!u.newer) {
      status.textContent = VERSION.code ? `Du hast die neueste Version (${VERSION.name}).` : 'Du hast die neueste Version.';
      return;
    }
    showUpdate(u);
  } catch (e) {
    status.textContent = e.name === 'TimeoutError' || e.name === 'TypeError' || e.name === 'AbortError' ? 'Keine Verbindung zu GitHub. Später noch einmal versuchen.' : e.message;
  } finally {
    btn.disabled = false;
  }
}

const el = (tag, props) => Object.assign(document.createElement(tag), props);

// Neue Version gefunden: in der App installieren (Android), sonst Download-Link
function showUpdate(u, note = '') {
  const status = $('#update-status');
  const row = el('span', { className: 'row' });
  if (isNative && u.apk) {
    const go = el('button', { type: 'button', className: 'btn primary small', textContent: 'Jetzt aktualisieren' });
    go.addEventListener('click', () => installUpdate(u));
    row.append(go);
  } else if (u.apk || u.page) row.append(el('a', { className: 'btn primary small', href: u.apk || u.page, target: '_blank', rel: 'noopener', textContent: 'Herunterladen' }));
  if (u.page) row.append(el('a', { className: 'text-btn', href: u.page, target: '_blank', rel: 'noopener', textContent: 'Was ist neu?' }));
  status.replaceChildren(el('span', { className: 'update-new', textContent: note || `Version ${u.name} ist da. Deine Daten bleiben beim Update erhalten.` }), row);
}

// Update aus der App: einmalig erlauben, laden (mit Fortschritt), installieren. Android beendet Terminus dabei.
let updateListener = null;
async function installUpdate(u) {
  const status = $('#update-status');
  const fallback = (msg) => {
    status.replaceChildren(
      el('span', { textContent: msg }),
      el('span', { className: 'row' }),
    );
    status.lastChild.append(el('a', { className: 'btn small', href: u.apk, target: '_blank', rel: 'noopener', textContent: 'Stattdessen herunterladen' }));
  };
  let sup;
  try {
    sup = await Native.updateSupport();
  } catch {
    // Ältere App ohne Update-Funktion: Download wie bisher
    return openExternal(u.apk);
  }
  if (!sup.allowed) {
    status.replaceChildren(
      el('span', { className: 'update-new', textContent: 'Einmal erlauben: Android öffnet gleich die Einstellung „Unbekannte Apps installieren“. Dort den Schalter für Terminus einschalten und zurückkommen, dann geht es von selbst weiter.' }),
      el('span', { className: 'row' }),
    );
    const ok = el('button', { type: 'button', className: 'btn primary small', textContent: 'Einstellung öffnen' });
    status.lastChild.append(ok);
    ok.focus();
    await new Promise((res) => ok.addEventListener('click', res, { once: true }));
    const r = await Native.openInstallPermission().catch(() => ({ allowed: false }));
    if (!r.allowed) return fallback('Ohne die Erlaubnis kann Terminus sich nicht selbst aktualisieren. Du kannst die neue Version auch herunterladen und die Datei öffnen.');
  }
  const bar = el('progress', { max: 100 });
  bar.setAttribute('aria-label', 'Download');
  const text = el('span', { textContent: `Lade Version ${u.name} …` });
  status.replaceChildren(text, bar);
  updateListener?.remove?.();
  updateListener = await Native.addListener('updateStatus', (st) => {
    if (st.state === 'download') {
      if (st.percent >= 0) bar.value = st.percent;
      else bar.removeAttribute('value');
      text.textContent = `Lade Version ${u.name} …${st.percent >= 0 ? ` ${st.percent} %` : ''}`;
    } else if (st.state === 'check') text.textContent = 'Prüfe die Datei …';
    else if (st.state === 'install') {
      bar.removeAttribute('value');
      text.textContent = sup.silent
        ? `Installiere Version ${u.name}. Terminus schließt sich gleich kurz; danach öffnest du es über die Benachrichtigung oder das App-Symbol.`
        : `Installiere Version ${u.name} …`;
    } else if (st.state === 'confirm') {
      bar.remove();
      text.textContent = 'Bitte im Fenster von Android auf „Aktualisieren“ tippen. Terminus schließt sich danach kurz.';
    } else if (st.state === 'aborted') showUpdate(u, 'Update abgebrochen. Du kannst es jederzeit noch einmal starten.');
    else if (st.state === 'error') fallback(st.message || 'Das Update hat nicht geklappt.');
  });
  try {
    const r = await Native.installUpdate({ url: u.apk });
    if (!r.started) text.textContent = 'Das Update läuft schon.';
  } catch (e) {
    fallback(e.message || 'Das Update hat nicht geklappt.');
  }
}

// Optional: beim Öffnen höchstens einmal am Tag nachsehen (Einstellungen → Über Terminus)
const CHECKED = 'terminus.update.geprueft';
function noteChecked() {
  try {
    localStorage.setItem(CHECKED, String(Date.now()));
  } catch {
    // egal
  }
}
async function autoCheckUpdate() {
  if (!isNative || !state.settings.autoUpdate || !VERSION.code) return;
  try {
    if (Date.now() - Number(localStorage.getItem(CHECKED) || 0) < 20 * 3600e3) return;
  } catch {
    return;
  }
  const u = await checkUpdate({ signal: AbortSignal.timeout?.(15000) }).catch(() => null);
  if (!u) return;
  noteChecked();
  if (u.newer) {
    toast(`Version ${u.name} ist da.`, { action: { label: 'Aktualisieren', run: async () => {
      await openSettings();
      $('#about-version').closest('fieldset').scrollIntoView({ block: 'center' });
      showUpdate(u);
      installUpdate(u);
    } } });
  }
}

// Nach einem Update einmal Bescheid geben, mit Link zu den Neuerungen
function noteUpdated() {
  if (!VERSION.code) return;
  let before = null;
  try {
    before = JSON.parse(localStorage.getItem('terminus.version') || 'null');
    localStorage.setItem('terminus.version', JSON.stringify(VERSION));
  } catch {
    return;
  }
  if (before?.code && VERSION.code > before.code) {
    toast(`Terminus ist jetzt auf Version ${VERSION.name}.`, isRelease(VERSION.name) ? { action: { label: 'Was ist neu?', run: () => openExternal(releasePage(VERSION.name)) } } : {});
  }
}

function usesLLM() {
  return state.settings.provider && state.settings.provider !== 'local';
}

function renderMode() {
  const p = PROVIDERS[state.settings.provider] || PROVIDERS.local;
  $('#mode-line').textContent = usesLLM()
    ? `Erkennung mit KI: ${p.label}`
    : 'Erkennung ohne KI, direkt auf diesem Gerät';
  $('#mode-dot').classList.toggle('off', !usesLLM());
}

/* ---------- Eingabe: Bild und Text ---------- */

async function fileToCanvas(file, max = 2000) {
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    await img.decode();
    src = img;
  }
  const scale = Math.min(1, max / Math.max(src.width, src.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(src.width * scale);
  canvas.height = Math.round(src.height * scale);
  canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isMail = (f) => f.type === 'message/rfc822' || /\.eml$/i.test(f.name);
const isIcs = (f) => f.type === 'text/calendar' || /\.ics$/i.test(f.name);

async function handleFile(file) {
  if (file && (isPdf(file) || isMail(file) || isIcs(file))) return handleDocument(file);
  if (!file || !file.type.startsWith('image/')) {
    toast('Bitte ein Bild, ein PDF oder eine E-Mail auswählen.');
    return;
  }
  let canvas;
  try {
    canvas = await fileToCanvas(file);
  } catch {
    toast('Dieses Bildformat kann der Browser nicht öffnen. Mach am besten einen Screenshot davon.');
    return;
  }
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  state.input = { canvas, dataUrl, text: '', label: 'Erkannt aus deinem Foto' };
  run();
}

// PDF (Ticket, Elternbrief, Rechnung), E-Mail (.eml) oder Kalenderdatei
async function handleDocument(file) {
  try {
    if (isIcs(file)) return showIcsDrafts(await file.text(), `Aus ${file.name || 'der Kalenderdatei'}`);
    if (isMail(file)) {
      const { readEmail } = await F.dokument();
      const mail = readEmail(await file.text());
      // Einladungen mit Kalenderanhang: der Anhang ist genauer als jede Erkennung
      if (mail.ics && parseICS(mail.ics).events.length) return showIcsDrafts(mail.ics, `Aus der E-Mail „${mail.subject || 'ohne Betreff'}“`);
      if (!mail.text.trim()) return toast('In dieser E-Mail steht kein Text.');
      state.input = { canvas: null, dataUrl: null, text: mail.text, label: `Erkannt aus der E-Mail „${mail.subject || 'ohne Betreff'}“` };
      return run();
    }
    show('busy');
    $('#busy-status').textContent = 'Lese das PDF …';
    $('.sheet').hidden = true;
    const { readPdf } = await import('./pdf.js');
    const pdf = await readPdf(await file.arrayBuffer());
    if (pdf.canvas) {
      state.input = { canvas: pdf.canvas, dataUrl: pdf.canvas.toDataURL('image/jpeg', 0.85), text: '', label: 'Erkannt aus dem eingescannten PDF' };
    } else {
      state.input = { canvas: null, dataUrl: null, text: pdf.text, label: `Erkannt aus ${file.name || 'dem PDF'}` };
    }
    state.input.file = file;
    return run();
  } catch (e) {
    console.error(e);
    show('home');
    toast(`Die Datei konnte nicht gelesen werden${e.message ? `: ${e.message}` : '.'}`);
  }
}

function showIcsDrafts(text, label) {
  const { events } = parseICS(text);
  const drafts = events.map((e) => normalizeEvent({ ...e, notes: e.description, repeat: simpleRepeat(e.rrule) })).filter(Boolean);
  if (!drafts.length) return toast('In der Datei sind keine Termine.');
  state.input = { canvas: null, dataUrl: null, text: '', label };
  state.drafts = drafts.map((e) => ({ ...e, picked: true }));
  renderReview('');
}

function handleText(text) {
  text = text.trim();
  if (!text) {
    toast('Füge zuerst einen Text ein.');
    return;
  }
  state.input = { canvas: null, dataUrl: null, text, label: 'Erkannt aus deinem Text' };
  run();
}

/* ---------- Erkennung ---------- */

async function run(forceLocal = false) {
  const { canvas, dataUrl, text } = state.input;
  const busyImg = $('#busy-img');
  if (dataUrl) busyImg.src = dataUrl;
  else busyImg.removeAttribute('src');
  $('.sheet').hidden = !dataUrl;
  $('#busy-error').hidden = true;
  $('#busy-progress').hidden = false;
  $('#busy-progress').removeAttribute('value');
  $('#btn-cancel').hidden = false;
  show('busy');

  state.abort?.abort();
  const abort = (state.abort = new AbortController());
  await state.boot;
  const local = forceLocal || !usesLLM();
  let rawText = text;

  try {
    // 1. Text auf dem Gerät lesen. Das Foto selbst bleibt auf dem Handy.
    // Mehrere Seiten (z. B. zweiseitiger Elternbrief) nacheinander lesen
    const pages = state.input.pages || (canvas ? [canvas] : []);
    const texts = [];
    for (let i = 0; i < pages.length; i++) {
      const label = pages.length > 1 ? `Lese Seite ${i + 1} von ${pages.length} …` : 'Lese den Text auf dem Foto …';
      $('#busy-status').textContent = label;
      texts.push(await recognize(pages[i], (m) => {
        if (m.status === 'recognizing text') {
          $('#busy-progress').value = (i + m.progress) / pages.length;
          $('#busy-status').textContent = label;
        } else if (m.status?.startsWith('loading')) $('#busy-status').textContent = 'Lade die Texterkennung (einmalig) …';
      }));
      if (abort.signal.aborted) return;
    }
    if (pages.length) rawText = texts.join('\n\n');
    state.lastText = rawText || '';
    // Fahrkarten erkennt Terminus selbst genauer als jede KI: Zug, Gleis, Platz, Umstiege
    const [{ parseTicket }, { parseWaste, parseShifts, parseTimetable }] = await Promise.all([F.dokument(), F.plaene()]);
    let events = parseTicket(rawText, new Date());
    // Dienst- und Stundenpläne: feste Raster, die Terminus selbst zuverlässiger liest als die KI
    if (!events.length) events = parseWaste(rawText, new Date());
    if (!events.length) events = parseShifts(rawText, new Date());
    if (!events.length) {
      const sommer = state.settings.state ? holidayStartFinder(state.settings.state)('sommer') : null;
      events = parseTimetable(rawText, new Date(), { until: sommer ? addDays(sommer, -1) : null });
    }
    if (events.length) {
      // nichts weiter zu tun
    } else if (local) {
      events = parseText(rawText, new Date(), { holidayStart: holidayStartFinder(state.settings.state) });
    } else {
      // 2. Nur den Text an die KI. Das Foto nur, wenn kaum Text erkannt wurde (Handschrift).
      $('#busy-progress').removeAttribute('value');
      $('#busy-status').textContent = 'Die KI sortiert die Termine …';
      const readable = (rawText.match(/\p{L}/gu) || []).length >= 25;
      const photoOk = canvas && state.settings.photoFallback !== false;
      if (readable || !photoOk) {
        events = await extractWithLLM({ settings: state.settings, text: rawText, signal: abort.signal });
      }
      if ((!events || !events.length) && photoOk) {
        $('#busy-status').textContent = 'Die KI schaut sich das Foto an …';
        events = await extractWithLLM({ settings: state.settings, imageDataUrl: dataUrl, signal: abort.signal });
      }
    }
    if (abort.signal.aborted) return;
    // Kein Datum, aber eine Liste (Einkaufszettel, To-dos): eine Aufgabe mit den Zeilen als Unterpunkten
    const sheet = !events.length && rawText ? taskSheet(rawText) : null;
    if (sheet) events = [normalizeEvent({ kind: 'aufgabe', title: sheet.title, items: sheet.items })];
    state.drafts = events.map((e) => applySkip({ ...e, picked: true, skipHolidays: !!(e.repeat && state.settings.state) }));
    renderReview(canvas || local ? rawText : '');
  } catch (e) {
    if (e.name === 'AbortError' || abort.signal.aborted) return;
    console.error(e);
    $('#busy-status').textContent = 'Das hat nicht geklappt.';
    $('#busy-progress').hidden = true;
    $('#btn-cancel').hidden = true;
    $('#busy-error-text').textContent = e instanceof LLMError ? e.message : `Fehler: ${e.message}`;
    $('#btn-local').hidden = local;
    $('#busy-error').hidden = false;
  }
}

/* ---------- Ergebnis prüfen ---------- */

function fillCard(li, ev) {
  const task = ev.kind === 'aufgabe';
  if (ev.date) {
    const d = fromISO(ev.date);
    $('.leaf-wd', li).textContent = WD_SHORT[d.getDay()];
    $('.leaf-day', li).textContent = d.getDate();
    $('.leaf-mon', li).textContent = MONTHS_SHORT[d.getMonth()];
  } else {
    $('.leaf-wd', li).textContent = '';
    $('.leaf-day', li).textContent = '✓';
    $('.leaf-mon', li).textContent = '';
  }
  $('.kw', li).textContent = ev.date ? `KW ${isoWeek(ev.date)}` : task && ev.items?.length ? plural(ev.items.length, 'Punkt', 'Punkte') : '';
  $('.title', li).textContent = ev.title;
  li.classList.toggle('is-frist', ev.kind === 'frist');
  li.classList.toggle('is-aufgabe', task);
  for (const b of li.querySelectorAll('.kind-switch [data-kind]')) b.setAttribute('aria-pressed', String(b.dataset.kind === ev.kind));
  $('.pill.frist', li).hidden = true;
  $('.when', li).textContent = task ? (ev.date ? `bis ${fmtDate(ev.date)}` : 'ohne Datum') : ev.kind === 'frist' ? `bis ${fmtDate(ev.date)}` : fmtWhen(ev);
  $('.when', li).hidden = task && !ev.date;
  const acts = $('.card-actions', li);
  if (acts) acts.hidden = task;
  fillSubs(li, ev);
  const rep = $('.repeat', li);
  rep.hidden = !ev.repeat;
  rep.textContent = ev.repeat
    ? `Wiederholt sich ${fmtRepeat(ev)}${ev.exdates?.length ? `, in Ferien und an Feiertagen nicht (${ev.exdates.length} ${ev.exdates.length === 1 ? 'Termin fällt' : 'Termine fallen'} aus)` : ''}`
    : '';
  const skipRow = $('.skip-row', li);
  if (skipRow) skipRow.hidden = !ev.repeat || !state.settings.state;
  const loc = $('.loc', li);
  loc.hidden = !ev.location;
  loc.textContent = ev.location ? `Ort: ${ev.location} ›` : '';
  loc.ariaLabel = ev.location ? `Weg zu ${ev.location} in der Karten-App zeigen` : '';
  const notes = [...holidayNotes(ev, state.settings.state), ...(ev._notes || [])];
  const ul = $('.notes', li);
  ul.hidden = !notes.length;
  ul.replaceChildren(...notes.map((n) => Object.assign(document.createElement('li'), { textContent: n.text, className: n.type === 'info' ? 'info' : '' })));
  const bring = $('.bring', li);
  const parts = [];
  if (ev.bring.length) parts.push(`Mitbringen: ${ev.bring.join(', ')}`);
  if (ev.cost) parts.push(`Kosten: ${ev.cost}`);
  if (ev.forWhom?.length) parts.push(`Für: ${ev.forWhom.join(', ')}`);
  if (ev.responsible) parts.push(`Zuständig: ${ev.responsible}`);
  bring.hidden = !parts.length;
  bring.textContent = parts.join(' · ');
  $('.pill.warn', li).hidden = !ev.unsure;
  $('[data-act="google"]', li).href = googleLink(ev, state.settings.defaultMinutes);
  const travelBtn = $('[data-act="travel"]', li);
  if (travelBtn) {
    travelBtn.hidden = !ev.location || !ev.start || !!ev.travel;
    $('.travel-text', li).textContent = ev.travel ? `${leaveText(ev.start, ev.travel.minutes, ev.travel.mode)} · Erinnerung kommt mit` : '';
  }
  const guests = $('.guests', li);
  if (guests) {
    guests.hidden = !ev.guests.length;
    $('.guest-chips', guests).replaceChildren(...ev.guests.map((g) => chip(g, () => {
      ev.guests = ev.guests.filter((x) => x.email !== g.email);
      fillCard(li, ev);
    })));
  }
}

// Unterpunkte einer Aufgabe (Einkaufszettel): auf der Prüf-Karte entfernen, ergänzen, aufteilen
function fillSubs(li, ev) {
  const box = $('.subs', li);
  if (!box) return;
  const items = ev.kind === 'aufgabe' ? ev.items || [] : [];
  const editable = !!$('.sub-add', li);
  box.hidden = ev.kind !== 'aufgabe' || (!editable && !items.length);
  $('.sub-list', box).replaceChildren(...items.map((t, n) => {
    const row = document.createElement('li');
    row.append(Object.assign(document.createElement('span'), { className: 'sub-t', textContent: t }));
    if (editable) {
      const x = Object.assign(document.createElement('button'), { type: 'button', className: 'icon-btn small', innerHTML: '<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>' });
      x.dataset.sub = n;
      x.setAttribute('aria-label', `„${t}“ entfernen`);
      row.append(x);
    }
    return row;
  }));
  const split = $('.sub-split', box);
  if (split) split.hidden = items.length < 2;
}

// „Als einzelne Aufgaben“: aus einer Aufgabe mit Unterpunkten wird je Punkt eine Karte
function splitTask(ev, li) {
  const parts = (ev.items || []).map((title) => normalizeEvent({ kind: 'aufgabe', title, date: ev.date, forWhom: ev.forWhom })).filter(Boolean).map((d) => ({ ...d, picked: ev.picked }));
  if (parts.length < 2) return;
  state.drafts.splice(state.drafts.indexOf(ev), 1, ...parts);
  const cards = parts.map((d) => cardFor(d, { onRemove: removeDraft }));
  li.replaceWith(...cards);
  updateActionbar();
  toast(`${parts.length} einzelne Aufgaben.`, { undo: () => {
    const at = state.drafts.indexOf(parts[0]);
    if (at < 0) return;
    state.drafts = state.drafts.filter((d) => !parts.includes(d));
    state.drafts.splice(at, 0, ev);
    const live = cards.filter((c) => c.isConnected);
    if (!live.length) return;
    live[0].replaceWith(cardFor(ev, { onRemove: removeDraft }));
    live.slice(1).forEach((c) => c.remove());
    updateActionbar();
  } });
}

// Ausfälle einer Serie in Ferien und an Feiertagen neu berechnen
function applySkip(ev) {
  ev.exdates = ev.skipHolidays && ev.repeat ? holidayExdates(ev, state.settings.state) : [];
  return ev;
}

async function shareTextAny(text, title = 'Teilen') {
  try {
    if (isNative) await Native.shareText({ text, title });
    else if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      toast('Kopiert.');
    }
  } catch {
    // abgebrochen
  }
}

/* ---------- Ersteinführung (einmalig) ---------- */

function maybeTour() {
  try {
    if (localStorage.getItem('terminus.tour')) {
      document.documentElement.classList.add('returning');
      return;
    }
    localStorage.setItem('terminus.tour', '1');
  } catch {
    return;
  }
  let i = 0;
  const slides = [...document.querySelectorAll('#tour-slides li')];
  const dots = [...document.querySelectorAll('#tour-dots span')];
  const draw = () => {
    slides.forEach((s, k) => (s.hidden = k !== i));
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
    $('#tour-next').textContent = t(i === slides.length - 1 ? 'tour.go' : 'tour.next');
  };
  $('#tour-next').onclick = () => {
    if (i === slides.length - 1) return $('#dlg-tour').close();
    i++;
    draw();
  };
  draw();
  $('#dlg-tour').showModal();
}

async function speak(input) {
  try {
    const { text } = await Native.listen({ lang: 'de-DE' });
    if (!text) return;
    input.value = text;
    handleQuick(input);
  } catch (e) {
    toast(e.message || 'Die Spracherkennung hat nicht geklappt.');
  }
}

function handleQuick(input) {
  const text = input.value.trim();
  if (!text) return toast('Schreib z. B. „Mi 16 Uhr Zahnarzt“.');
  const ev = quickParse(text, new Date(), { family: store.getFamily().map((m) => m.name) });
  if (!ev) {
    if (usesLLM()) return handleText(text);
    return toast('Kein Datum erkannt. Beispiel: „morgen 15 Uhr Kinderarzt“.');
  }
  input.value = '';
  state.input = { canvas: null, dataUrl: null, text, label: 'Schnelleingabe' };
  state.drafts = [applySkip({ ...ev, picked: true, skipHolidays: !!(ev.repeat && state.settings.state) })];
  renderReview('');
}

function editValue(ev, f) {
  if (f === 'bring') return ev.bring.join(', ');
  if (f === 'repeatFreq') return !ev.repeat ? '' : ev.repeat.freq === 'weekly' && ev.repeat.interval === 2 ? 'biweekly' : ev.repeat.freq;
  if (f === 'until') return ev.repeat?.until || '';
  return ev[f] || '';
}

const normalizeRepeatInput = (v) => (v === 'biweekly' ? { freq: 'weekly', interval: 2 } : { freq: v, interval: 1 });

function openMap(query) {
  if (!query) return;
  if (isNative) {
    Native.openMap({ query }).catch((e) => toast(e.message || 'Keine Karten-App gefunden.'));
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: `https://www.openstreetmap.org/search?query=${encodeURIComponent(query)}`, target: '_blank', rel: 'noopener' });
  document.body.append(a);
  a.click();
  a.remove();
}

/* ---------- Abgleich: doppelt und Überschneidungen ---------- */

const simpleTitle = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function sameTitle(a, b) {
  const x = simpleTitle(a), y = simpleTitle(b);
  return x === y || (Math.min(x.length, y.length) >= 5 && (x.includes(y) || y.includes(x)));
}
const localMs = (iso, time = '00:00') => {
  const [y, m, d] = iso.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi).getTime();
};
const hhmm = (ms) => new Date(ms).toTimeString().slice(0, 5);

async function checkConflicts() {
  // Aufgaben haben keinen Platz im Kalender und können sich nicht überschneiden
  const drafts = state.drafts.filter((d) => d.kind !== 'aufgabe' && d.date);
  if (!drafts.length) return;
  const saved = store.getSaved();
  for (const ev of drafts) {
    ev._notes = [];
    if (saved.some((x) => x.id !== ev.id && x.date === ev.date && sameTitle(x.title, ev.title))) ev._notes.push({ type: 'info', text: 'Schon gemerkt' });
  }
  if (isNative) {
    const from = localMs(drafts.reduce((m, e) => (e.date < m ? e.date : m), drafts[0].date));
    const to = localMs(addDays(drafts.reduce((m, e) => ((e.endDate || e.date) > m ? e.endDate || e.date : m), drafts[0].date), 1));
    try {
      const { granted, events } = await Native.findEvents({ from, to });
      $('#btn-check-calendar').hidden = granted;
      for (const ev of granted ? drafts : []) {
        const start = ev.start ? localMs(ev.date, ev.start) : null;
        const end = ev.start ? (ev.end ? localMs(ev.date, ev.end) : start + (+state.settings.defaultMinutes || 60) * 60000) : null;
        for (const cal of events) {
          const calDay = cal.allDay ? new Date(cal.begin).toISOString().slice(0, 10) : toISO(new Date(cal.begin));
          if (calDay === ev.date && sameTitle(cal.title || '', ev.title)) {
            ev._notes.push({ type: 'info', text: 'Steht schon in deinem Kalender' });
            break;
          }
          if (start && !cal.allDay && cal.begin < end && cal.end > start) {
            ev._notes.push({ type: 'warn', text: `Überschneidung: ${cal.title || 'Termin'} ${hhmm(cal.begin)}–${hhmm(cal.end)}` });
          }
        }
      }
    } catch {
      // Abgleich ist eine Hilfe, kein Muss.
    }
  }
  for (const li of document.querySelectorAll('#cards > li')) {
    const ev = drafts.find((d) => d.id === li.dataset.id);
    if (ev) fillCard(li, ev);
  }
}

/* ---------- QR-Code ---------- */

async function drawQR(ev) {
  const canvas = $('#qr-canvas');
  const ctx = canvas.getContext('2d');
  const qr = (await loadQR())(0, 'L');
  qr.addData(eventLink(ev, isNative ? CONFIG.publicUrl : undefined));
  qr.make();
  const n = qr.getModuleCount();
  const size = 520, cell = Math.floor(size / n), offset = (canvas.width - cell * n) / 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#15203a';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(offset + c * cell, 30 + r * cell, cell, cell);
  const y = 30 + cell * n + 50;
  ctx.textAlign = 'center';
  ctx.font = '700 32px system-ui, sans-serif';
  let title = ev.title;
  while (ctx.measureText(title).width > canvas.width - 60 && title.length > 4) title = title.slice(0, -2);
  ctx.fillText(title === ev.title ? title : `${title}…`, canvas.width / 2, y);
  ctx.font = '400 24px system-ui, sans-serif';
  ctx.fillText(ev.kind === 'frist' ? `bis ${fmtDate(ev.date)}` : fmtWhen(ev), canvas.width / 2, y + 38);
  ctx.fillStyle = '#4b5774';
  ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillText('Mit der Handykamera scannen: Termin in den Kalender', canvas.width / 2, y + 74);
  $('#qr-download').href = canvas.toDataURL('image/png');
}

async function shareQR() {
  const canvas = $('#qr-canvas');
  const dataUrl = canvas.toDataURL('image/png');
  if (isNative) {
    Native.shareFile({ base64: dataUrl.split(',')[1], mimeType: 'image/png', fileName: 'termin-qr.png', text: shareEvent.title, title: 'QR-Code teilen' })
      .catch((e) => toast(e.message || 'Teilen hat nicht geklappt.'));
    return;
  }
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], 'termin-qr.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file], text: shareEvent.title }).catch(() => {});
  } else {
    toast('Teilen geht in diesem Browser nicht. Nutze „Bild speichern“.');
  }
}

/* ---------- Kamera und Galerie in der App ---------- */

// Mehrere Bilder (Data-URLs) als Seiten eines Dokuments erkennen
async function runPages(images, label) {
  const pages = await Promise.all(images.map((d) => dataUrlToCanvas(d)));
  state.input = { canvas: pages[0], pages, dataUrl: images[0], text: '', label };
  run();
}

async function nativeCapture(kind) {
  try {
    const r = kind === 'camera' ? await Native.takePhoto() : await Native.pickImage();
    if (r.images?.length) return runPages(r.images, 'Erkannt aus deinen Bildern');
    if (!r.image) return;
    state.input = { canvas: await dataUrlToCanvas(r.image), dataUrl: r.image, text: '', label: kind === 'camera' ? 'Erkannt aus deinem Foto' : 'Erkannt aus deinem Bild' };
    run();
  } catch (e) {
    toast(e.message || 'Das Bild konnte nicht geöffnet werden.');
  }
}

function chip(person, onRemove) {
  const li = document.createElement('li');
  li.className = 'chip';
  li.title = person.email;
  li.innerHTML = '<span class="avatar" aria-hidden="true"></span><span class="who"></span>';
  $('.avatar', li).textContent = initials(person.name || person.email);
  $('.who', li).textContent = person.name || person.email;
  if (onRemove) {
    const x = Object.assign(document.createElement('button'), { type: 'button', textContent: '✕', ariaLabel: `${person.name || person.email} entfernen` });
    x.addEventListener('click', (e) => {
      e.stopPropagation();
      onRemove();
    });
    li.append(x);
  }
  return li;
}

function cardFor(ev, { editable = true, onRemove } = {}) {
  const li = $('#tpl-card').content.firstElementChild.cloneNode(true);
  li.dataset.id = ev.id;
  fillCard(li, ev);
  if (!editable) {
    $('.edit', li).remove();
    $('.pick', li).remove();
    $('.card-actions', li).remove();
    $('.guests', li).remove();
    $('.sub-add', li).remove();
    $('.sub-split', li).remove();
    fillSubs(li, ev);
    return li;
  }
  const syncFields = (except) => {
    for (const other of li.querySelectorAll('[data-f]')) {
      if (other === except) continue;
      if (other.type === 'checkbox') other.checked = !!ev[other.dataset.f];
      else other.value = editValue(ev, other.dataset.f);
    }
  };
  // Art wechseln. Ein Termin braucht ein Datum: ohne Datum wird es heute.
  // Unterpunkte einer Aufgabe wandern in die Notiz, damit nichts verloren geht.
  const switchKind = (kind, except) => {
    if (kind === ev.kind) return;
    const items = ev.kind === 'aufgabe' && kind !== 'aufgabe' ? ev.items || [] : [];
    const notes = items.length ? [ev.notes, ...items.map((t) => `- ${t}`)].filter(Boolean).join('\n') : ev.notes;
    const next = normalizeEvent({ ...ev, kind, notes, date: ev.date || (kind === 'aufgabe' ? '' : toISO(new Date())), unsure: false });
    if (!next) return;
    if (next.kind !== 'aufgabe') delete ev.items;
    Object.assign(ev, next);
    applySkip(ev);
    fillCard(li, ev);
    syncFields(except);
    updateActionbar();
  };
  for (const b of li.querySelectorAll('.kind-switch [data-kind]')) b.addEventListener('click', () => switchKind(b.dataset.kind));
  const subInput = $('.sub-add input', li);
  $('.sub-add', li).addEventListener('submit', (e) => {
    e.preventDefault();
    const parts = splitItems(subInput.value);
    if (!parts.length) return;
    ev.items = normalizeEvent({ kind: 'aufgabe', items: [...(ev.items || []), ...parts] }).items;
    subInput.value = '';
    fillCard(li, ev);
    updateActionbar();
  });
  $('.sub-list', li).addEventListener('click', (e) => {
    const x = e.target.closest('[data-sub]');
    if (!x) return;
    ev.items = ev.items.filter((_, k) => k !== +x.dataset.sub);
    fillCard(li, ev);
    updateActionbar();
    subInput.focus();
  });
  const pick = $('.pick input', li);
  pick.checked = ev.picked !== false;
  li.classList.toggle('off', !pick.checked);
  pick.addEventListener('change', () => {
    ev.picked = pick.checked;
    li.classList.toggle('off', !pick.checked);
    updateActionbar();
  });
  const family = store.getFamily();
  const resp = $('[data-f="responsible"]', li);
  resp.append(...family.map((m) => new Option(m.name, m.name)));
  const forChips = $('.for-chips', li);
  const renderFor = () => forChips.replaceChildren(...family.map((m) => {
    const item = document.createElement('li');
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: m.name });
    b.setAttribute('aria-pressed', String((ev.forWhom || []).includes(m.name)));
    b.addEventListener('click', () => {
      const on = (ev.forWhom || []).includes(m.name);
      ev.forWhom = on ? ev.forWhom.filter((n) => n !== m.name) : [...(ev.forWhom || []), m.name];
      renderFor();
      fillCard(li, ev);
    });
    item.append(b);
    return item;
  }));
  renderFor();
  for (const input of li.querySelectorAll('[data-f]')) {
    const f = input.dataset.f;
    if (input.type === 'checkbox') input.checked = !!ev[f];
    else input.value = editValue(ev, f);
    input.addEventListener('change', () => {
      if (f === 'kind') return switchKind(input.value, input);
      const raw = { ...ev, unsure: false };
      if (f === 'repeatFreq') raw.repeat = input.value ? { ...normalizeRepeatInput(input.value), until: ev.repeat?.until || null } : null;
      else if (f === 'until') {
        if (!ev.repeat) {
          toast('Wähle zuerst, wie oft sich der Termin wiederholt.');
          input.value = '';
          return;
        }
        raw.repeat = { ...ev.repeat, until: input.value || null };
      } else raw[f] = input.type === 'checkbox' ? input.checked : input.value;
      const next = normalizeEvent(raw);
      if (!next) {
        toast('Bitte ein gültiges Datum eintragen.');
        input.value = ev[f] || '';
        return;
      }
      Object.assign(ev, next);
      applySkip(ev);
      fillCard(li, ev);
      syncFields(input);
    });
  }
  li.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'share') openShare(ev);
    if (act === 'invite') openInvite(ev, li);
    if (act === 'map') openMap(ev.location);
    if (act === 'send-invite') sendInvite(ev);
    if (act === 'ics') addToCalendar([ev]);
    if (act === 'remove') onRemove?.(ev, li);
    if (act === 'travel') planTravel(ev, li);
    if (act === 'split') splitTask(ev, li);
  });
  return li;
}

// Fahrzeit vom Startort zum Termin, als Erinnerung „Losfahren“ mit eingetragen
/* ---------- Brief verstehen ---------- */

let explained = null;

async function explainLetter() {
  const text = (state.input?.text || state.lastText || '').trim();
  const dlg = $('#dlg-explain');
  const sel = $('#ex-lang');
  if (!sel.options.length) sel.replaceChildren(...Object.entries(LANGUAGES).map(([k, v]) => new Option(v, k)));
  if (!dlg.open) sel.value = state.settings.lang || 'de';
  dlg.open || dlg.showModal();
  $('#ex-result').hidden = true;
  $('#ex-speak').hidden = $('#ex-share').hidden = true;
  if (!usesLLM()) {
    $('#ex-status').textContent = 'Dafür braucht es die KI (z. B. Mistral mit eigenem Schlüssel). Schalte sie in den Einstellungen ein.';
    return;
  }
  $('#ex-status').textContent = 'Die KI liest den Brief …';
  try {
    explained = await explainWithLLM({ settings: state.settings, text, lang: sel.value });
    $('#ex-status').textContent = '';
    $('#ex-summary').textContent = explained.summary;
    $('#ex-todo-box').hidden = !explained.todo.length;
    $('#ex-todo').replaceChildren(...explained.todo.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    $('#ex-dates-box').hidden = !explained.dates.length;
    $('#ex-dates').replaceChildren(...explained.dates.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    $('#ex-result').hidden = false;
    $('#ex-result').dir = ['ar', 'fa'].includes(sel.value) ? 'rtl' : 'ltr';
    $('#ex-speak').hidden = !('speechSynthesis' in window);
    $('#ex-share').hidden = false;
  } catch (e) {
    $('#ex-status').textContent = e.message || 'Das hat nicht geklappt.';
  }
}

const explainedText = () => [explained.summary, explained.todo.length ? `\nZu tun:\n${explained.todo.map((t) => `• ${t}`).join('\n')}` : '', explained.dates.length ? `\nDaten:\n${explained.dates.map((t) => `• ${t}`).join('\n')}` : ''].join('\n').trim();

function speakExplained() {
  const u = new SpeechSynthesisUtterance(explainedText());
  u.lang = { de: 'de-DE', en: 'en-GB', tr: 'tr-TR', ar: 'ar', uk: 'uk-UA', ru: 'ru-RU', pl: 'pl-PL', ro: 'ro-RO', fa: 'fa-IR' }[$('#ex-lang').value] || 'de-DE';
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

async function planTravel(ev, li) {
  const home = state.settings.home;
  if (!home) {
    toast('Trag zuerst in den Einstellungen deine Startadresse ein.');
    return openSettings();
  }
  const btn = $('[data-act="travel"]', li);
  btn.disabled = true;
  btn.textContent = 'Rechne …';
  const mode = state.settings.mode || 'auto';
  try {
    const [a, b] = [await geocode(home), await geocode(ev.location)];
    if (!a) throw new Error('Die Startadresse wurde nicht gefunden.');
    if (!b) throw new Error(`„${ev.location}“ wurde nicht gefunden. Ergänze Straße oder Ort.`);
    const [y, mo, d] = ev.date.split('-').map(Number);
    const [h, mi] = ev.start.split(':').map(Number);
    const r = await travelMinutes(a, b, mode, new Date(y, mo - 1, d, h, mi));
    if (!r) throw new Error(mode === 'oepnv' ? 'Keine passende Verbindung mit Bus und Bahn gefunden.' : 'Keine Route gefunden.');
    ev.travel = { minutes: r.minutes, mode };
    fillCard(li, ev);
  } catch (e) {
    toast(e.message || 'Die Fahrzeit konnte nicht berechnet werden.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Wann losfahren?';
  }
}

// Name der Liste, in die Aufgaben kommen (zuletzt gewählte Liste im Bereich Aufgaben)
function taskListName() {
  let pref = '';
  try {
    pref = localStorage.getItem('terminus.listen.auswahl') || '';
  } catch {
    // ohne Speicher: Standard
  }
  const lists = readJSON('terminus.listen', {}).lists || [];
  if (pref.startsWith('l:')) return lists.find((l) => `l:${l.id}` === pref)?.name || 'Aufgaben';
  if (pref.startsWith('d:')) return state.taskList || 'deine geteilte Liste';
  return lists[0]?.name || 'Aufgaben';
}

function renderReview(rawText) {
  state.taskList = taskListName();
  const list = $('#cards');
  list.replaceChildren(...state.drafts.map((ev) => cardFor(ev, { onRemove: removeDraft })));
  $('#review-source').textContent = state.input?.label || 'Erkannt';
  $('#btn-wallet-add').hidden = !state.input?.file;
  $('#btn-explain').hidden = (state.input?.text || state.lastText || '').trim().length < 80 || !state.input || (!state.input.text && !state.input.canvas);
  $('#raw-box').hidden = !rawText;
  $('#raw-text').textContent = rawText || '';
  updateActionbar();
  show('review');
  checkConflicts();
}

function removeDraft(ev, li) {
  state.drafts = state.drafts.filter((d) => d !== ev);
  li.remove();
  updateActionbar();
}

function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

function updateActionbar() {
  const n = state.drafts.length;
  const picked = state.drafts.filter((d) => d.picked !== false);
  const tasks = state.drafts.filter((d) => d.kind === 'aufgabe').length;
  const dates = n - tasks;
  const found = [dates && plural(dates, 'Termin', 'Termine'), tasks && plural(tasks, 'Aufgabe', 'Aufgaben')].filter(Boolean).join(' und ');
  $('#review-title').textContent = n === 0 ? 'Nichts gefunden' : `${found} gefunden`;
  $('#review-hint').textContent = n === 0
    ? 'Auf dem Bild wurde kein Datum und keine Liste erkannt. Lege den Termin von Hand an oder versuche ein schärferes Foto.'
    : 'Kurz prüfen. Oben auf der Karte wählst du, ob es ein Termin, eine Frist oder eine Aufgabe ist.';
  const pt = picked.filter((d) => d.kind === 'aufgabe').length, pd = picked.length - pt;
  $('#btn-ics-all').textContent = !picked.length ? 'Übernehmen'
    : pt && pd ? `${picked.length} übernehmen`
    : pt ? (pt === 1 ? 'Aufgabe übernehmen' : `${pt} Aufgaben übernehmen`)
    : pd === 1 ? 'In den Kalender' : `${pd} Termine in den Kalender`;
  $('#btn-ics-all').disabled = picked.length === 0;
  $('#btn-save').disabled = pd === 0;
  $('#btn-save').hidden = tasks === n && n > 0;
  const note = $('#review-tasks');
  note.hidden = !tasks;
  const target = state.taskList || 'Aufgaben';
  const flat = state.drafts.some((d) => d.kind === 'aufgabe' && d.items?.length && sameList(d.title, target));
  note.textContent = !tasks ? '' : `${flat ? `Die Punkte kommen direkt in die Liste „${target}“.` : `Aufgaben kommen in die Liste „${target}“.`} Andere Liste: im Bereich Aufgaben wählen.`;
  $('.actionbar').hidden = n === 0;
}

// Übernehmen: Termine und Fristen in den Kalender, Aufgaben in die Liste
async function commitDrafts(list) {
  const tasks = list.filter((d) => d.kind === 'aufgabe');
  const dates = list.filter((d) => d.kind !== 'aufgabe');
  let note = '';
  if (tasks.length) {
    try {
      const { addTasks } = await F.listen();
      const r = await addTasks(tasks.map((t) => ({ text: t.title, due: t.date || null, sub: t.items || [] })));
      const subs = tasks.reduce((n, t) => n + (t.items?.length || 0), 0);
      note = r.flat ? `${plural(subs, 'Eintrag', 'Einträge')} in „${r.name}“`
        : tasks.length === 1 && subs ? `„${tasks[0].title}“ mit ${plural(subs, 'Punkt', 'Punkten')} in „${r.name}“`
        : `${plural(tasks.length, 'Aufgabe', 'Aufgaben')} in „${r.name}“`;
      state.taskList = r.name;
    } catch (e) {
      toast(e.message || 'Die Aufgaben konnten nicht gespeichert werden.');
      return;
    }
  }
  if (dates.length) await addToCalendar(dates, { note });
  else toast(`${note}.`, { undo: undefined });
  // Übernommen: der eingefügte Text muss beim nächsten Mal nicht mehr im Feld stehen
  $('#in-text').value = '';
  togglePaste(false);
}

/* ---------- Kalender ---------- */

function icsFor(events) {
  const alarm = state.settings.alarmMinutes;
  return buildICS(events, { defaultMinutes: +state.settings.defaultMinutes || 60, alarmMinutes: alarm === '' || alarm == null ? null : +alarm, eveReminder: state.settings.eveReminder !== false });
}

// Termine für die Android-Brücke: Beschreibung fertig zusammengesetzt, fehlende Werte als null.
function nativeEvent(ev) {
  const alarm = state.settings.alarmMinutes;
  return {
    title: ev.title, summary: summary(ev), date: ev.date, endDate: ev.endDate, start: ev.start, end: ev.end,
    location: ev.location, description: description(ev),
    defaultMinutes: +state.settings.defaultMinutes || 60,
    rrule: rrule(ev),
    exdate: (ev.exdates || []).map((d) => (ev.start ? berlinUtcStamp(d, ev.start) : `${d.replace(/-/g, '')}T000000Z`)).join(','),
    reminders: alarms(ev, { alarmMinutes: alarm === '' || alarm == null ? null : +alarm, eveReminder: state.settings.eveReminder !== false }).map((a) => a.minutes),
  };
}

// Im Browser: Kalenderdatei. In der App: einzelner Termin öffnet die Kalender-App,
// mehrere werden nach einmaliger Erlaubnis direkt eingetragen.
// In der App werden Termine direkt eingetragen (in den Familien- bzw. gewählten Kalender).
// Ohne Kalender-Erlaubnis öffnet sich bei einem einzelnen Termin die Kalender-App ausgefüllt.
async function addToCalendar(events, { note = '' } = {}) {
  if (!isNative) return downloadICS(events, note);
  try {
    const { count, calendarId, ids = [] } = await Native.insertEvents({ events: events.map(nativeEvent), calendarId: state.settings.calendarId || undefined });
    republishSoon(calendarId);
    toast(`${count === 1 ? `Eingetragen${state.settings.calendarName ? ` in „${state.settings.calendarName}“` : ''}` : `${count} Termine eingetragen`}${note ? ` · ${note}` : ''}.`, {
      undo: ids.length ? async () => {
        for (const id of ids) await Native.deleteEvent({ id }).catch(() => {});
        republishSoon(calendarId);
        toast(ids.length === 1 ? 'Wieder entfernt.' : `${ids.length} Termine wieder entfernt.`);
      } : undefined,
    });
  } catch (e) {
    if (e.code === 'denied' && events.length === 1) {
      Native.openInCalendar({ event: nativeEvent(events[0]) }).catch(() => toast(e.message));
      return;
    }
    toast(e.message || 'Eintragen hat nicht geklappt.');
  }
}

function downloadICS(events, note = '') {
  const blob = new Blob([icsFor(events)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: icsFileName(events) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast(`${events.length > 1 ? `${events.length} Termine als Kalenderdatei erstellt. Öffne sie, um sie zu übernehmen` : 'Kalenderdatei erstellt. Öffne sie, um den Termin zu übernehmen'}${note ? ` · ${note}` : ''}.`);
}

/* ---------- Teilen ---------- */

let shareEvent = null;

function openShare(ev) {
  shareEvent = ev;
  $('#share-text').value = messageText(ev, eventLink(ev, isNative ? CONFIG.publicUrl : undefined));
  $('#qr-box').open = false;
  renderPeople();
  updateShareLinks();
  const native = $('#share-native');
  native.hidden = !isNative && !navigator.share;
  $('#dlg-share').showModal();
}

function currentShareText() {
  return $('#share-text').value;
}

function updateShareLinks() {
  const text = currentShareText();
  $('#share-wa').href = whatsappLink(text);
  $('#share-mail').href = mailLink(text, `Termin: ${shareEvent.title}`);
  for (const li of document.querySelectorAll('#people-list li')) {
    const p = store.getPeople().find((x) => x.id === li.dataset.id);
    if (!p) continue;
    const wa = $('[data-ch="wa"]', li);
    const mail = $('[data-ch="mail"]', li);
    if (wa) wa.href = whatsappLink(text, p.phone);
    if (mail) mail.href = mailLink(text, `Termin: ${shareEvent.title}`, p.email);
  }
}

function renderPeople() {
  const people = store.getPeople();
  $('#people-empty').hidden = people.length > 0;
  $('#people-list').replaceChildren(...people.map((p) => {
    const li = document.createElement('li');
    li.dataset.id = p.id;
    const name = Object.assign(document.createElement('span'), { className: 'name', textContent: p.name });
    li.append(name);
    if (p.phone) li.append(Object.assign(document.createElement('a'), { className: 'btn small primary', textContent: 'WhatsApp', target: '_blank', rel: 'noopener', ariaLabel: `WhatsApp an ${p.name}` }));
    if (p.email) li.append(Object.assign(document.createElement('a'), { className: 'btn small', textContent: 'E-Mail', ariaLabel: `E-Mail an ${p.name}` }));
    const links = li.querySelectorAll('a');
    if (p.phone) links[0].dataset.ch = 'wa';
    if (p.email) links[links.length - 1].dataset.ch = 'mail';
    const del = Object.assign(document.createElement('button'), { type: 'button', className: 'btn ghost small icon', textContent: '✕', ariaLabel: `${p.name} löschen`, title: 'Person löschen' });
    del.addEventListener('click', () => {
      store.setPeople(store.getPeople().filter((x) => x.id !== p.id));
      renderPeople();
      updateShareLinks();
    });
    li.append(del);
    return li;
  }));
}

function addPerson() {
  const name = $('#p-name').value.trim();
  const phoneRaw = $('#p-phone').value.trim();
  const email = $('#p-mail').value.trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : '';
  if (!name) return toast('Gib einen Namen ein.');
  if (phoneRaw && !phone) return toast('Die Handynummer sieht nicht vollständig aus.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Die E-Mail-Adresse sieht nicht vollständig aus.');
  if (!phone && !email) return toast('Gib eine Handynummer oder eine E-Mail-Adresse an.');
  store.setPeople([...store.getPeople(), { id: newId(), name, phone, email }]);
  $('#p-name').value = $('#p-phone').value = $('#p-mail').value = '';
  $('#add-person').open = false;
  renderPeople();
  updateShareLinks();
  toast(`${name} gespeichert.`);
}

async function shareNative() {
  const text = currentShareText();
  if (isNative) {
    Native.shareText({ text, title: 'Termin teilen' }).catch(() => toast('Keine App zum Teilen gefunden.'));
    return;
  }
  const file = new File([icsFor([shareEvent])], icsFileName([shareEvent]), { type: 'text/calendar' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ text, files: [file] });
    else await navigator.share({ text });
  } catch (e) {
    if (e.name !== 'AbortError') toast('Teilen wurde vom Gerät abgelehnt. Nutze WhatsApp oder E-Mail.');
  }
}

async function copyShareText() {
  const ta = $('#share-text');
  try {
    await navigator.clipboard.writeText(ta.value);
    toast('Text kopiert.');
  } catch {
    ta.select();
    toast('Text markiert. Jetzt kopieren.');
  }
}

/* ---------- Personen einladen ---------- */

const invite = { ev: null, card: null, device: [], deviceAsked: false };

function openInvite(ev, card) {
  invite.ev = ev;
  invite.card = card;
  $('#invite-event').textContent = `${ev.title} · ${fmtWhen(ev)}`;
  $('#invite-search').value = '';
  $('#invite-picker').hidden = !('contacts' in navigator && 'select' in navigator.contacts);
  renderInvite();
  $('#dlg-invite').showModal();
  if (isNative && !invite.deviceAsked) loadDeviceContacts(true);
}

function invitePool() {
  const byEmail = new Map();
  for (const p of [...store.getPeople(), ...invite.device]) {
    if (p.email && !byEmail.has(p.email)) byEmail.set(p.email, p);
  }
  return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

function renderInvite() {
  const ev = invite.ev;
  const q = $('#invite-search').value.trim();
  $('#invite-chosen').replaceChildren(...ev.guests.map((g) => chip(g, () => toggleGuest(g, false))));
  const pool = invitePool();
  const hits = pool.filter((p) => matches(p, q));
  const chosen = new Set(ev.guests.map((g) => g.email));
  $('#invite-list').replaceChildren(...hits.slice(0, 150).map((p) => {
    const li = document.createElement('li');
    li.innerHTML = '<label><input type="checkbox"><span class="avatar" aria-hidden="true"></span><span class="t"><strong></strong><small></small></span></label>';
    const box = $('input', li);
    box.checked = chosen.has(p.email);
    box.addEventListener('change', () => toggleGuest(p, box.checked));
    $('.avatar', li).textContent = initials(p.name || p.email);
    $('strong', li).textContent = p.name || p.email;
    $('small', li).textContent = p.email;
    return li;
  }));
  const typed = q.toLowerCase();
  const addBtn = $('#invite-add-address');
  addBtn.hidden = !isEmail(typed) || chosen.has(typed);
  addBtn.textContent = `+ ${typed} einladen`;
  $('#invite-empty').textContent = !pool.length
    ? 'Noch keine Kontakte hier. Gib eine E-Mail-Adresse ein oder importiere deine Kontakte.'
    : !hits.length ? 'Kein Treffer. Gib die vollständige E-Mail-Adresse ein.' : '';
  $('#invite-empty').hidden = !$('#invite-empty').textContent;
  const n = ev.guests.length;
  $('#invite-send').textContent = n ? `Einladung per E-Mail senden (${n})` : 'Einladung per E-Mail senden';
  $('#invite-send').disabled = !n;
}

function toggleGuest(person, on) {
  const ev = invite.ev;
  ev.guests = on
    ? normalizeGuests([...ev.guests, { name: person.name, email: person.email }])
    : ev.guests.filter((g) => g.email !== person.email);
  if (invite.card) fillCard(invite.card, ev);
  renderInvite();
}

function addTypedAddress() {
  const email = $('#invite-search').value.trim().toLowerCase();
  if (!isEmail(email)) return toast('Das ist noch keine vollständige E-Mail-Adresse.');
  const known = invitePool().find((p) => p.email === email);
  const person = known || { id: newId(), name: email, email, phone: '' };
  if (!known) store.setPeople(mergePeople(store.getPeople(), [person]).people);
  $('#invite-search').value = '';
  toggleGuest(person, true);
}

async function loadDeviceContacts(quiet = false) {
  invite.deviceAsked = true;
  try {
    const { contacts } = await Native.listContacts();
    invite.device = contacts.map((c) => ({ id: `d:${c.email}`, name: c.name, email: c.email, phone: '' }));
    if (!quiet) toast(`${invite.device.length} Adressen aus dem Adressbuch.`);
    renderInvite();
  } catch (e) {
    if (!quiet) toast(e.message || 'Das Adressbuch konnte nicht gelesen werden.');
  }
}

async function pickBrowserContacts() {
  try {
    const picked = await navigator.contacts.select(['name', 'email'], { multiple: true });
    const people = contactsToPeople(picked.map((c) => ({ name: c.name?.[0] || '', emails: (c.email || []).map((e) => e.toLowerCase()).filter(isEmail), phone: '' })));
    store.setPeople(mergePeople(store.getPeople(), people).people);
    invite.ev.guests = normalizeGuests([...invite.ev.guests, ...people]);
    if (invite.card) fillCard(invite.card, invite.ev);
    renderInvite();
  } catch (e) {
    if (e.name !== 'AbortError') toast('Die Kontaktauswahl ist in diesem Browser nicht verfügbar.');
  }
}

async function importVCard(file) {
  if (!file) return;
  try {
    const contacts = parseVCards(await file.text());
    const { people, added } = mergePeople(store.getPeople(), contactsToPeople(contacts));
    if (!contacts.length) return toast('In der Datei wurden keine Kontakte gefunden.');
    store.setPeople(people);
    renderInvite();
    toast(added ? `${added} Kontakte importiert.` : 'Alle Kontakte waren schon vorhanden.');
  } catch {
    toast('Die Datei konnte nicht gelesen werden. Exportiere die Kontakte als vCard (.vcf).');
  }
}

async function sendInvite(ev) {
  if (!ev.guests.length) return toast('Wähle zuerst mindestens eine Person aus.');
  const { ownerName = '', ownerEmail = '' } = state.settings;
  const link = eventLink(ev, isNative ? CONFIG.publicUrl : undefined);
  const { subject, body } = inviteMail(ev, ev.guests, { ownerName, link, withAttachment: isNative });
  const to = ev.guests.map((g) => g.email);
  if (isNative) {
    const ics = buildICS([ev], { defaultMinutes: +state.settings.defaultMinutes || 60, organizer: ownerEmail ? { name: ownerName, email: ownerEmail } : null });
    try {
      await Native.sendEmail({ to, subject, body, ics, fileName: icsFileName([ev]) });
    } catch (e) {
      return toast(e.message || 'Das Mailprogramm konnte nicht geöffnet werden.');
    }
  } else {
    const a = Object.assign(document.createElement('a'), { href: mailtoMany(to, subject, body) });
    document.body.append(a);
    a.click();
    a.remove();
  }
  toast('Dein Mailprogramm ist geöffnet. Prüfe die Nachricht und tippe auf Senden.');
}

/* ---------- Gemerkte Termine ---------- */

function renderSaved() {
  const today = toISO(new Date());
  const saved = store.getSaved().filter((e) => (e.endDate || e.date) >= today);
  $('#saved-empty').hidden = saved.length > 0;
  $('#saved-list').replaceChildren(...saved.map((ev) => {
    const li = document.createElement('li');
    const d = fromISO(ev.date);
    li.innerHTML = `<span class="d" aria-hidden="true"><i>${WD_SHORT[d.getDay()]}</i><b>${d.getDate()}</b><i>${MONTHS_SHORT[d.getMonth()]}</i></span>
      <span class="t"><strong></strong><small></small></span>
      <span class="acts"><button class="icon-btn small" type="button" data-a="share" aria-label="Teilen" title="Teilen"><svg class="ic" aria-hidden="true"><use href="#i-share"/></svg></button><button class="icon-btn small" type="button" data-a="del" aria-label="Entfernen" title="Entfernen"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></span>`;
    li.classList.toggle('is-frist', ev.kind === 'frist');
    $('strong', li).textContent = ev.title;
    $('small', li).textContent = [ev.start ? `${ev.start} Uhr` : ev.endDate ? 'mehrtägig' : 'ganztägig', ev.location].filter(Boolean).join(' · ');
    li.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'share') openShare(ev);
      if (a === 'del') {
        store.removeSaved(ev.id);
        renderSaved();
        toast(`„${ev.title}“ entfernt.`, { undo: () => (store.addSaved([ev]), renderSaved()) });
      }
    });
    return li;
  }));
}

/* ---------- Einstellungen ---------- */

function renderProviders() {
  const fs = $('#providers');
  fs.querySelectorAll('.provider').forEach((n) => n.remove());
  const order = state.serverAvailable ? ['server', 'mistral', 'custom', 'local'] : ['mistral', 'custom', 'local'];
  for (const key of order) {
    const p = PROVIDERS[key];
    const label = document.createElement('label');
    label.className = 'provider';
    label.innerHTML = `<input type="radio" name="provider" value="${key}"><strong></strong><small></small>`;
    $('strong', label).textContent = p.label;
    if (key === 'mistral') $('strong', label).insertAdjacentHTML('beforeend', '<span class="tag">EU</span>');
    if (key === 'local') $('strong', label).insertAdjacentHTML('beforeend', '<span class="tag">offline</span>');
    $('small', label).textContent = p.hint;
    fs.append(label);
  }
  fs.onchange = syncProviderFields;
}

function syncProviderFields(fromSaved = false) {
  const key = $('#providers input:checked')?.value || 'local';
  const p = PROVIDERS[key];
  const fields = $('#llm-fields');
  fields.hidden = key === 'local' || key === 'server';
  const same = fromSaved === true && state.settings.provider === key;
  $('#s-endpoint').value = same && state.settings.endpoint ? state.settings.endpoint : p.endpoint || '';
  $('#s-model').value = same && state.settings.model ? state.settings.model : p.model || '';
  $('#s-key').value = same ? state.settings.apiKey : '';
  $('#s-key').placeholder = p.needsKey ? 'erforderlich' : 'optional';
}

async function openSettings() {
  renderAbout();
  await state.boot;
  const current = state.settings.provider || 'local';
  const radio = $(`#providers input[value="${current}"]`) || $('#providers input[value="local"]');
  radio.checked = true;
  syncProviderFields(true);
  $('#s-alarm').value = state.settings.alarmMinutes ?? '';
  $('#s-duration').value = String(state.settings.defaultMinutes || 60);
  $('#s-state').value = state.settings.state || '';
  $('#s-lang').value = state.settings.lang || 'de';
  $('#s-ui-lang').value = state.settings.uiLang || '';
  $('#s-eve').checked = state.settings.eveReminder !== false;
  $('#s-photo').checked = state.settings.photoFallback !== false;
  $('#s-bdays').checked = state.settings.showBirthdays !== false;
  $('#s-simple').checked = !!state.settings.simple;
  $('#s-brief').checked = !!state.settings.brief;
  $('#s-brief-time').value = state.settings.briefTime || '07:00';
  $('#s-lock').checked = !!state.settings.lock;
  $('#s-auto-update').checked = !!state.settings.autoUpdate;
  $('#backup-confirm').hidden = true;
  $('#s-owner-name').value = state.settings.ownerName || '';
  $('#s-abo-server').value = state.settings.aboServer || '';
  $('#s-owner-email').value = state.settings.ownerEmail || '';
  $('#s-home').value = state.settings.home || '';
  $('#s-mode').value = state.settings.mode || 'auto';
  if (isNative) {
    const sel = $('#s-calendar');
    if (state.settings.calendarId && !sel.querySelector(`option[value="${CSS.escape(state.settings.calendarId)}"]`)) {
      sel.append(new Option(state.settings.calendarName || 'Gewählter Kalender', state.settings.calendarId));
    }
    sel.value = state.settings.calendarId || '';
  }
  $('#dlg-settings').showModal();
}

async function pickCalendar() {
  try {
    const { calendars } = await Native.listCalendars();
    const sel = $('#s-calendar');
    const current = sel.value;
    sel.replaceChildren(new Option('Hauptkalender des Geräts', ''), ...calendars.map((c) => new Option(`${c.name}${c.account && c.account !== c.name ? ` (${c.account})` : ''}`, c.id)));
    sel.value = calendars.some((c) => c.id === current) ? current : '';
    toast(calendars.length ? `${calendars.length} Kalender gefunden.` : 'Kein beschreibbarer Kalender gefunden.');
  } catch (e) {
    toast(e.message || 'Kalender konnten nicht geladen werden.');
  }
}

function saveSettings() {
  const provider = $('#providers input:checked')?.value || 'local';
  const p = PROVIDERS[provider];
  const s = {
    ...state.settings,
    provider,
    endpoint: $('#s-endpoint').value.trim() === p.endpoint ? '' : $('#s-endpoint').value.trim(),
    model: $('#s-model').value.trim() === p.model ? '' : $('#s-model').value.trim(),
    apiKey: $('#s-key').value.trim(),
    alarmMinutes: $('#s-alarm').value === '' ? '' : +$('#s-alarm').value,
    defaultMinutes: +$('#s-duration').value,
    state: $('#s-state').value,
    lang: $('#s-lang').value,
    uiLang: $('#s-ui-lang').value,
    eveReminder: $('#s-eve').checked,
    photoFallback: $('#s-photo').checked,
    showBirthdays: $('#s-bdays').checked,
    simple: $('#s-simple').checked,
    brief: $('#s-brief').checked,
    briefTime: $('#s-brief-time').value || '07:00',
    lock: $('#s-lock').checked,
    autoUpdate: $('#s-auto-update').checked,
    ownerName: $('#s-owner-name').value.trim(),
    aboServer: $('#s-abo-server').value.trim(),
    ownerEmail: $('#s-owner-email').value.trim().toLowerCase(),
    home: $('#s-home').value.trim(),
    mode: $('#s-mode').value,
  };
  if (s.ownerEmail && !isEmail(s.ownerEmail)) {
    toast('Deine E-Mail-Adresse sieht nicht vollständig aus.');
    return false;
  }
  if (isNative) {
    const sel = $('#s-calendar');
    s.calendarId = sel.value;
    s.calendarName = sel.value ? sel.selectedOptions[0]?.textContent : '';
  }
  if (p.needsKey && !s.apiKey) {
    toast('Für Mistral wird ein API-Schlüssel gebraucht.');
    return false;
  }
  const briefChanged = s.brief !== !!state.settings.brief || s.briefTime !== state.settings.briefTime;
  state.settings = s;
  store.setSettings(s);
  invalidateBirthdays();
  applySimple();
  applyLang(pickLang(s.uiLang));
  renderMode();
  if (isNative && briefChanged) {
    const [hour, minute] = s.briefTime.split(':').map(Number);
    Native.setMorningBrief({ enabled: s.brief, hour, minute })
      .then(() => s.brief && toast(`Morgen-Überblick jeden Tag um ${s.briefTime} Uhr.`))
      .catch((e) => toast(e.message || 'Benachrichtigungen sind nicht erlaubt.'));
  }
  toast('Gespeichert.');
  return true;
}

/* ---------- Empfänger-Ansicht und geteilte Bilder ---------- */

function showReceived(ev) {
  $('#received-card').replaceChildren(cardFor(ev, { editable: false }));
  $('#btn-recv-google').href = googleLink(ev, state.settings.defaultMinutes);
  $('#btn-recv-ics').onclick = () => addToCalendar([ev]);
  F.umfrage().then((m) => $('#received-rsvp').replaceChildren(m.rsvpButtons(ev))).catch(() => {});
  document.title = `${ev.title} · Terminus`;
  show('received');
}

async function takeSharedFile() {
  // Android: Bild über "Teilen → Terminus" (Service Worker legt es im Cache ab)
  if (!('caches' in window)) return false;
  const cache = await caches.open('terminus-share');
  const img = await cache.match('shared-image');
  const txt = await cache.match('shared-text');
  await cache.delete('shared-image');
  await cache.delete('shared-text');
  history.replaceState(null, '', location.pathname);
  if (img) {
    const blob = await img.blob();
    await handleFile(new File([blob], 'geteilt', { type: blob.type || 'image/jpeg' }));
    return true;
  }
  if (txt) {
    handleText(await txt.text());
    return true;
  }
  return false;
}

// Erst, wenn die App nichts Wichtigeres zu tun hat
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 1500));

// Sprünge aus den Startbildschirm-Widgets
function openFromWidget(w) {
  const what = w.what || 'home';
  if (what === 'event' || what === 'day') return openDay(w.date, what === 'event' ? { id: w.eventId, begin: w.begin } : null).catch(fail);
  if (what === 'ticket') {
    show('wallet');
    return F.wallet().then((m) => m.show(w.id)).catch(fail);
  }
  if (what === 'new') {
    // "+" passt zum Tab: Termin, Aufgabe oder Karte; Eingabefeld gleich mit Tastatur
    const target = { tasks: ['tasks', '#ls-input'], cards: ['wallet', 'label[for="wl-file"]'] }[w.tab] || ['calendar', '#quick-cal'];
    show(target[0]);
    setTimeout(() => {
      const el = $(target[1]);
      if (!el) return;
      if (el.tagName === 'LABEL') el.setAttribute('tabindex', '-1');
      el.focus();
      if (el.tagName === 'INPUT') Native.showKeyboard().catch(() => {});
    }, 250);
    return;
  }
  show(['calendar', 'tasks', 'wallet', 'home'].includes(what) ? what : 'home');
}

async function takeNativeShare() {
  try {
    const shared = await Native.takeShared();
    if (shared.action === 'join') {
      (await F.setup()).handleJoinLink(shared.link);
      return true;
    }
    if (shared.action === 'kanal') {
      const d = new URL(shared.link).searchParams.get('d');
      if (d) return handleKanalCode(d);
    }
    if (shared.action === 'widget') {
      openFromWidget(shared.widget || {});
      return true;
    }
    if (shared.action === 'tasks') {
      show('tasks');
      return true;
    }
    if (shared.action === 'calendar') {
      show('calendar');
      return true;
    }
    if (shared.action) {
      nativeCapture(shared.action);
      return true;
    }
    if (shared.file) {
      const bytes = Uint8Array.from(atob(shared.file), (c) => c.charCodeAt(0));
      const name = shared.name || (shared.type === 'application/pdf' ? 'geteilt.pdf' : shared.type === 'message/rfc822' ? 'geteilt.eml' : 'geteilt.ics');
      await handleFile(new File([bytes], name, { type: shared.type === 'application/octet-stream' ? '' : shared.type }));
      return true;
    }
    if (shared.images?.length) {
      await runPages(shared.images, 'Erkannt aus den geteilten Bildern');
      return true;
    }
    if (shared.image) {
      state.input = { canvas: await dataUrlToCanvas(shared.image), dataUrl: shared.image, text: '', label: 'Erkannt aus dem geteilten Bild' };
      run();
      return true;
    }
    if (shared.text) {
      $('#in-text').value = shared.text;
      handleText(shared.text);
      return true;
    }
  } catch (e) {
    toast(e.message || 'Das Geteilte konnte nicht gelesen werden.');
  }
  return false;
}

async function dataUrlToCanvas(dataUrl) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return canvas;
}

async function detectServer() {
  const base = CONFIG.serverUrl || (isNative ? '' : './');
  PROVIDERS.server.endpoint = `${base}api/chat`;
  if (!base) {
    state.serverAvailable = false;
  } else try {
    const res = await fetch(`${base}api/health`, { cache: 'no-store' });
    state.serverAvailable = res.ok && (await res.json()).ok === true;
  } catch {
    state.serverAvailable = false;
  }
  if (!state.settings.provider) {
    state.settings.provider = state.serverAvailable ? 'server' : 'local';
  }
  if (state.settings.provider === 'server' && !state.serverAvailable) state.settings.provider = 'local';
}

/* ---------- Einfach-Modus, Sicherung, App-Sperre ---------- */

function applySimple() {
  document.documentElement.classList.toggle('simple', !!state.settings.simple);
}

let pendingBackup = null;

async function saveBackup() {
  const json = buildBackup({
    settings: state.settings, people: store.getPeople(), family: store.getFamily(), saved: store.getSaved(), abos: getAbos(),
    kanaele: { own: getOwnChannels(), subs: getSubscriptions() },
    listen: readJSON('terminus.listen', {}).lists || [], ablauf: readJSON('terminus.ablauf', []), kassen: readJSON('terminus.kassen', {}),
    infokarten: readJSON('terminus.infokarten', []), geschenke: readJSON('terminus.geschenke', []),
  });
  const name = backupFileName();
  if (isNative) {
    const base64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
    Native.shareFile({ base64, mimeType: 'application/json', fileName: name, title: 'Sicherung speichern' }).catch((e) => toast(e.message));
    return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast('Sicherung gespeichert.');
}

function readBackup(text) {
  try {
    pendingBackup = parseBackup(text);
  } catch (e) {
    toast(e.message);
    return;
  }
  const b = pendingBackup;
  const when = b.created ? ` vom ${new Date(b.created).toLocaleDateString('de-DE')}` : '';
  $('#backup-confirm-text').textContent = `Sicherung${when}: ${b.people.length} Personen, ${b.family.length} Familienmitglieder, ${b.saved.length} gemerkte Termine. Das ersetzt die Daten auf diesem Gerät.`;
  $('#backup-confirm').hidden = false;
}

async function applyBackup() {
  if (!pendingBackup) return;
  const b = pendingBackup;
  const [{ getCards, setCards }, { getGifts, setGifts }, { getGroups, setGroups }, { getExpiries, setExpiries }, { getLocalLists, setLocalLists }] = await Promise.all([F.info(), F.geschenke(), F.kasse(), F.ablauf(), F.listen()]);
  store.setPeople(b.people);
  store.setFamily(b.family);
  if (b.abos) setAbos(b.abos);
  if (Object.keys(b.kanaele.own).length) setOwnChannels({ ...getOwnChannels(), ...b.kanaele.own });
  if (b.infokarten.length) setCards([...getCards().filter((x) => !b.infokarten.some((y) => y.id === x.id)), ...b.infokarten]);
  if (b.geschenke.length) setGifts([...getGifts().filter((x) => !b.geschenke.some((y) => y.id === x.id)), ...b.geschenke]);
  if (Object.keys(b.kassen).length) setGroups({ ...b.kassen, ...getGroups() });
  if (b.ablauf.length) setExpiries([...getExpiries().filter((x) => !b.ablauf.some((y) => y.id === x.id)), ...b.ablauf]);
  if (b.listen.length) setLocalLists([...getLocalLists().filter((l) => !b.listen.some((x) => x.id === l.id)), ...b.listen]);
  if (Object.keys(b.kanaele.subs).length) setSubscriptions({ ...b.kanaele.subs, ...getSubscriptions() });
  store.clearSaved();
  store.addSaved(b.saved);
  state.settings = { ...state.settings, ...b.settings, apiKey: state.settings.apiKey };
  store.setSettings(state.settings);
  pendingBackup = null;
  $('#backup-confirm').hidden = true;
  $('#dlg-settings').close();
  applySimple();
  renderMode();
  renderSaved();
  document.documentElement.classList.toggle('has-family', b.family.length > 0);
  toast('Sicherung eingelesen.');
}

const lockState = { hiddenAt: 0 };

function lock() {
  $('#lock').hidden = false;
  unlock();
}

async function unlock() {
  try {
    await Native.authenticate({ reason: 'Familientermine sind privat.' });
    $('#lock').hidden = true;
  } catch {
    // bleibt gesperrt, "Entsperren" versucht es erneut
  }
}

/* ---------- Start ---------- */

function bind() {
  $('#btn-explain').addEventListener('click', explainLetter);
  $('#next-cal').addEventListener('click', () => show('calendar', { tab: true }));
  document.addEventListener('visibilitychange', () => !document.hidden && !$('#view-home').hidden && renderNext());
  $('#btn-wallet-add').addEventListener('click', () => {
    const ev = state.drafts[0];
    F.wallet().then((m) => m.openAdd(state.input.file, ev ? { title: ev.title, date: ev.date, eventKey: `${ev.date}|${ev.title.toLowerCase()}` } : {})).catch(fail);
  });
  $('#ex-lang').addEventListener('change', explainLetter);
  $('#ex-speak').addEventListener('click', speakExplained);
  $('#ex-share').addEventListener('click', () => shareTextAny(explainedText()));
  $('#dlg-explain').addEventListener('close', () => 'speechSynthesis' in window && speechSynthesis.cancel());
  for (const form of document.querySelectorAll('[data-quick]')) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleQuick($('input', form));
    });
    $('[data-mic]', form)?.addEventListener('click', () => speak($('input', form)));
  }
  // Spracheingabe über die Spracherkennung des Handys (nur in der App)
  if (isNative) {
    Native.speechAvailable().then(({ available }) => {
      for (const b of document.querySelectorAll('[data-mic]')) b.hidden = !available;
    }, () => {});
  }
  $('#s-brief-test').addEventListener('click', () => Native.showMorningBrief().then((r) => !r.shown && toast('Benachrichtigungen sind nicht erlaubt.'), () => {}));
  $('#s-lock').addEventListener('change', async (e) => {
    if (!e.target.checked) return;
    const { available } = await Native.lockAvailable().catch(() => ({ available: false }));
    if (!available) {
      e.target.checked = false;
      toast('Richte zuerst in den Android-Einstellungen eine Displaysperre ein.');
    }
  });
  $('#backup-save').addEventListener('click', saveBackup);
  $('#backup-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) readBackup(await file.text());
  });
  $('#backup-apply').addEventListener('click', applyBackup);
  $('#backup-cancel').addEventListener('click', () => ($('#backup-confirm').hidden = true));
  $('#lock-open').addEventListener('click', unlock);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lockState.hiddenAt = Date.now();
    else if (state.settings.lock && isNative && Date.now() - lockState.hiddenAt > 60000) lock();
  });
  for (const id of ['#in-camera', '#in-file', '#in-doc']) {
    $(id).addEventListener('change', async (e) => {
      const files = [...(e.target.files || [])];
      e.target.value = '';
      // Mehrere Bilder: als Seiten eines Dokuments lesen
      if (files.length > 1 && files.every((f) => f.type.startsWith('image/'))) {
        try {
          const canvases = await Promise.all(files.slice(0, 6).map((f) => fileToCanvas(f)));
          state.input = { canvas: canvases[0], pages: canvases, dataUrl: canvases[0].toDataURL('image/jpeg', 0.85), text: '', label: `Erkannt aus ${canvases.length} Bildern` };
          run();
        } catch {
          toast('Eines der Bilder kann der Browser nicht öffnen.');
        }
        return;
      }
      handleFile(files[0]);
    });
  }
  $('#btn-text').addEventListener('click', () => handleText($('#in-text').value));
  $('#btn-paste-open').addEventListener('click', () => togglePaste());
  $('#btn-demo').addEventListener('click', () => {
    $('#in-text').value = DEMO_TEXT;
    togglePaste(true);
    state.input = { canvas: null, dataUrl: null, text: DEMO_TEXT, label: 'Beispiel: Elternbrief der Kita' };
    run(true);
  });
  // Screenshot direkt einfügen (Strg+V / Einfügen)
  document.addEventListener('paste', (e) => {
    if (!$('#view-home').hidden && !e.target.closest('textarea, input')) {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
      if (file) {
        e.preventDefault();
        handleFile(file);
      }
    }
  });
  const sheet = $('#view-home');
  sheet.addEventListener('dragover', (e) => e.preventDefault());
  sheet.addEventListener('drop', (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0]);
  });

  $('#btn-cancel').addEventListener('click', () => {
    state.abort?.abort();
    show('home');
  });
  $('#btn-retry').addEventListener('click', () => run());
  $('#btn-local').addEventListener('click', () => run(true));
  $('#btn-error-settings').addEventListener('click', openSettings);
  $('#btn-back').addEventListener('click', () => {
    renderSaved();
    show('home');
  });
  $('#btn-add').addEventListener('click', () => {
    const ev = { ...normalizeEvent({ title: 'Neuer Termin', date: toISO(new Date()) }), picked: true };
    state.drafts.push(ev);
    const li = cardFor(ev, { onRemove: removeDraft });
    $('#cards').append(li);
    $('.edit', li).open = true;
    $('[data-f="title"]', li).select();
    updateActionbar();
  });
  $('#btn-ics-all').addEventListener('click', () => commitDrafts(state.drafts.filter((d) => d.picked !== false)));
  $('#btn-save').addEventListener('click', () => {
    const picked = state.drafts.filter((d) => d.picked !== false && d.kind !== 'aufgabe');
    republishSoon('local');
    if (store.addSaved(picked)) toast(picked.length > 1 ? `${picked.length} Termine gemerkt.` : 'Termin gemerkt.');
    else toast('Speichern ist in diesem Browser nicht möglich (privater Modus?).');
    renderSaved();
  });

  $('#share-text').addEventListener('input', updateShareLinks);
  $('#share-native').addEventListener('click', shareNative);
  $('#share-copy').addEventListener('click', copyShareText);
  $('#btn-person-add').addEventListener('click', addPerson);

  if (isNative) {
    // In der App: Kamera und Galerie direkt über Android statt über das Dateifeld.
    $('label[for="in-camera"]').addEventListener('click', (e) => {
      e.preventDefault();
      nativeCapture('camera');
    });
    $('label[for="in-file"]').addEventListener('click', (e) => {
      e.preventDefault();
      nativeCapture('pick');
    });
  }
  for (const b of document.querySelectorAll('#tabbar [data-tab]')) {
    b.addEventListener('click', () => {
      if (b.dataset.tab === 'home') renderSaved();
      if (canGoBackTo(b.dataset.tab)) history.back();
      else show(b.dataset.tab, { tab: true });
    });
  }
  $('#open-migrate').addEventListener('click', () => show('migrate'));
  for (const id of ['#home-setup', '#open-setup']) $(id).addEventListener('click', () => show('setup'));
  $('#s-open-setup').addEventListener('click', () => {
    $('#dlg-settings').close();
    show('setup');
  });
  $('#open-invite').addEventListener('click', () => openFamilyInvite());
  $('#btn-invite-top').addEventListener('click', () => openFamilyInvite());
  $('#s-open-migrate').addEventListener('click', () => {
    $('#dlg-settings').close();
    show('migrate');
  });
  $('#migrate-back').addEventListener('click', () => openHub('setup'));
  $('#btn-check-calendar').addEventListener('click', async () => {
    try {
      await Native.listCalendars();
      await checkConflicts();
    } catch (e) {
      toast(e.message || 'Kein Zugriff auf den Kalender.');
    }
  });
  $('#qr-box').addEventListener('toggle', () => $('#qr-box').open && drawQR(shareEvent));
  $('#qr-share').addEventListener('click', shareQR);
  $('#s-state').append(...Object.entries(STATES).map(([k, v]) => new Option(v, k)));
  $('#s-lang').append(...Object.entries(LANGUAGES).map(([k, v]) => new Option(v, k)));
  $('#s-ui-lang').append(...Object.entries(UI_LANGS).map(([k, v]) => new Option(v, k)));
  $('#invite-search').addEventListener('input', renderInvite);
  $('#invite-search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTypedAddress();
    }
  });
  $('#invite-add-address').addEventListener('click', addTypedAddress);
  $('#invite-send').addEventListener('click', () => sendInvite(invite.ev));
  $('#invite-device').addEventListener('click', () => loadDeviceContacts());
  $('#invite-picker').addEventListener('click', pickBrowserContacts);
  $('#invite-vcf').addEventListener('change', (e) => {
    importVCard(e.target.files?.[0]);
    e.target.value = '';
  });
  $('#dlg-invite').addEventListener('close', () => invite.card && fillCard(invite.card, invite.ev));

  $('#btn-settings').addEventListener('click', openSettings);
  $('#btn-update').addEventListener('click', searchUpdate);
  $('#due-all').addEventListener('click', () => show('tasks'));
  $('#settings-form').addEventListener('submit', (e) => {
    if (e.submitter?.value === 'save' && !saveSettings()) e.preventDefault();
  });

  window.addEventListener('hashchange', route);
}

async function route() {
  // Empfänger eines Links sehen die Seite in der Sprache ihres Handys (falls nichts eingestellt)
  if (!state.settings.uiLang && /^#(t|k|u)=/.test(location.hash)) await applyLang(pickLang('', undefined, { auto: true }));
  const j = location.hash.match(/^#j=([\w-]+)/);
  if (j && (await F.setup()).handleJoinCode(j[1])) return;
  const abo = location.hash.match(/^#abo=([\w-]+)/);
  if (abo && handleAboCode(abo[1])) return;
  const ik = location.hash.match(/^#ik=([\w-]+)/);
  if (ik && (await (await F.info()).handleCardsCode(ik[1]))) return;
  const ka = location.hash.match(/^#ka=([\w-]+)/);
  if (ka && (await (await F.kasse()).handleGroupCode(ka[1]))) return;
  const u = location.hash.match(/^#(u|ua|z|l)=([\w-]+)/);
  if (u) {
    const m = u[1] === 'l' ? await F.listen() : await F.umfrage();
    if ({ u: m.handlePollCode, ua: m.handleAnswerCode, z: m.handleRsvpCode, l: m.handleListCode }[u[1]](u[2])) return;
  }
  const k = location.hash.match(/^#k=([\w.-]+)/);
  if (k && (await handleKanalCode(k[1]))) return;
  const m = location.hash.match(/^#t=([\w-]+)/);
  if (m) {
    const ev = decodeEvent(m[1]);
    if (ev) return showReceived(ev);
    toast('Dieser Termin-Link ist unvollständig.');
  }
  if (isNative && (await takeNativeShare())) return;
  if (setupNeeded()) return show('setup');
  if (new URLSearchParams(location.search).has('shared') && (await takeSharedFile())) return;
  renderSaved();
  show('home');
  maybeTour();
}

async function init() {
  document.documentElement.classList.toggle('native', isNative);
  initNav({
    native: isNative,
    locked: () => !$('#lock').hidden,
    leave: () => isNative && Native.moveToBackground().catch(() => {}),
    restore: (st, from) => {
      if (from?.view === 'busy') state.abort?.abort();
      if (st.view === 'busy') show('home');
      else if (st.view === 'family' && st.hub) openHub(st.hub);
      else if (st.view === 'calendar') {
        show('calendar');
        if (st.hub === 'suche') setSearch(true);
      }
      else {
        if (st.view === 'home') renderSaved();
        show(st.view);
      }
    },
  });
  try {
    if (localStorage.getItem('terminus.tour')) document.documentElement.classList.add('returning');
  } catch {
    // ohne Speicher: wie beim ersten Mal
  }
  const applyLangReady = applyLang(pickLang(state.settings.uiLang, undefined, { auto: /^#(t|k|u)=/.test(location.hash) }));
  applySimple();
  if (isNative && state.settings.lock) lock();
  bind();
  initHub({
    state, store, Native, isNative, toast, show, openShare, openMap, startManual, openInvite: (id) => openFamilyInvite(id),
    shareCalendar: (cal) => openShareCalendar(cal), isAbo: (id) => !!getAbos()[id], republish: (id) => republishSoon(id),
    subscriptions: getSubscriptions, endSubscription, webSubscriptionEvents, subscribedCalendarIds,
    rsvpSummary: (item) => rsvpSummary(item, readJSON('terminus.zusagen', {})),
    openBruecken: () => F.bruecken().then((m) => m.openBruecken()).catch(fail),
    ticketFor: async (ev) => (await F.wallet()).ticketFor(ev),
    showTicket: (id) => F.wallet().then((m) => m.show(id)).catch(fail),
    openHub: (k) => openHub(k),
    navTo, currentNav,
    saveSettings: (s) => {
      state.settings = s;
      store.setSettings(s);
    },
  });
  initAbo({
    state, store, Native, isNative, toast, show, config: CONFIG,
    openInvite: (id) => openFamilyInvite(id),
    publicUrl: () => (isNative ? CONFIG.publicUrl : location.origin + location.pathname),
  });
  initGemeinsam({
    show,
    back: () => (currentNav()?.hub ? history.back() : show('family')),
    onSection: (k) => {
      navTo({ view: 'family', ...(k ? { hub: k } : {}) });
      if (!HUB_MODULES[k]) return;
      F[HUB_MODULES[k]]().then((m) => (k === 'geschenke' ? m.renderGifts() : k === 'info' ? m.renderCards() : null)).catch(fail);
    },
  });
  $('#muell-search').addEventListener('click', (e) => {
    const city = (state.settings.home || '').match(/\d{5}\s+([^,]+)/)?.[1] || '';
    e.currentTarget.href = `https://www.qwant.com/?q=${encodeURIComponent(`Abfallkalender ${city} ics abonnieren`.replace(/\s+/g, ' '))}`;
  });
  initKanal({
    state, Native, isNative, show, buildIcs, openShareCalendar,
    publicUrl: () => (isNative ? CONFIG.publicUrl : location.origin + location.pathname),
  });
  if (isNative) {
    Native.addListener('shared', () => takeNativeShare());
    $('#btn-calendar-pick').addEventListener('click', pickCalendar);
  }
  // Server-Erkennung und Ferien laufen im Hintergrund; die erste Ansicht wartet nicht darauf
  state.boot = Promise.all([detectServer(), loadSchoolHolidays()]).then(() => {
    renderProviders();
    renderMode();
  });
  await applyLangReady;
  await route();
  noteUpdated();
  // Hintergrundarbeit erst, wenn die erste Ansicht steht (schnellerer Start)
  idle(() => {
    republishStale().catch(() => {});
    autoCheckUpdate().catch(() => {});
  });
  // Einmalig: vorhandene Wallet-Karten ans Widget geben (erst, wenn die App frei ist)
  if (isNative) idle(() => F.wallet().then((m) => m.syncWidget()).catch(() => {}));
  if (!isNative && 'serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
