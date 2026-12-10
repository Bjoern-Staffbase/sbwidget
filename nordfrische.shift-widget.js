/*
 * NordFrische Schichtplan-Widget (Beispiel) für Staffbase Custom Widgets
 *
 * Zeigt die Schichten einer Person für die nächsten 7 Tage.
 * Ohne "apiurl" läuft das Widget mit Beispieldaten (Prototyp).
 * Mit "apiurl" erwartet es:
 *   GET  {apiurl}/shifts?from=YYYY-MM-DD&to=YYYY-MM-DD
 *        -> [{ id, date: "YYYY-MM-DD", start: "HH:MM", end: "HH:MM", area, store }]
 *   POST {apiurl}/shift-swaps   { shiftId, target }  (Tauschanfrage, target = "pool" oder Name)
 * Der Proxy hinter apiurl muss die angemeldete Person selbst bestimmen (Token prüfen).
 * Das Widget schickt keine Mitarbeiter-ID mit.
 *
 * Registrierung: window.defineBlock, wie es der Staffbase-Widget-Generator erzeugt.
 * Nicht auf einer echten Staffbase-Instanz getestet.
 */
(function () {
  'use strict';

  var LOGO = '<svg viewBox="0 0 1024 1024" width="34" height="34" aria-hidden="true"><rect width="1024" height="1024" rx="230" fill="#548B9F"/><path d="M330 724V300L694 724V300" fill="none" stroke="#fff" stroke-width="96" stroke-linejoin="round" stroke-linecap="round"/><path d="M694 300C694 190 790 150 872 160C862 245 800 300 694 300Z" fill="#F5A524"/></svg>';

  var CSS = [
    '.nf{--ink:#1C3440;--green:#548B9F;--tint:#E5EFF3;--leaf:#F5A524;--line:#D8E3E8;--muted:#5A6B73;--warn:#8A5A00;--warnbg:#FFF0CC;--bad:#B3261E;',
    'font-family:inherit;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:15px;padding:20px;box-sizing:border-box;width:100%;container-type:inline-size;line-height:1.4}',
    '.nf *{box-sizing:border-box}',
    '.nf-head{display:flex;align-items:center;gap:12px}',
    '.nf-head img{height:34px;width:auto}',
    '.nf-brand{font-weight:700;font-size:15px;line-height:1.1}',
    '.nf-brand small{display:block;font-weight:500;color:var(--muted);font-size:12px;margin-top:2px}',
    '.nf-sum{margin-left:auto;text-align:right;font-size:13px;color:var(--muted);flex-shrink:0}',
    '.nf-sum b{white-space:nowrap}',
    '.nf-sum b{display:block;color:var(--ink);font-size:18px}',
    '.nf h3{margin:18px 0 8px;font-size:20px;line-height:1.2}',
    '.nf-list{display:flex;flex-direction:column;gap:8px}',
    '.nf-d{display:flex;flex-direction:column;gap:8px;min-width:0}',
    '.nf-d.free{display:none}',
    '.nf-panel{display:none}',
    '.nf-short{display:none}',
    '.nf-freecard{border:1px dashed var(--line);border-radius:12px;padding:12px 14px;color:var(--muted);font-size:14px}',
    '.nf-day{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:8px 2px 0}',
    '.nf-shift{border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}',
    '.nf-shift.next{border-color:var(--green);background:var(--tint)}',
    '.nf-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
    '.nf-time{font-weight:700;font-size:18px;font-variant-numeric:tabular-nums}',
    '.nf-meta{font-size:14px;color:var(--muted)}',
    '.nf-pill{white-space:nowrap;display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;background:var(--green);color:#fff}',
    '.nf-pill.warn{background:var(--warnbg);color:var(--warn)}',
    '.nf-btn{border:1px solid var(--green);background:#fff;color:var(--green);border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;min-height:36px}',
    '.nf-btn:hover{background:var(--tint)}',
    '.nf-btn.primary{background:var(--green);color:#fff}',
    '.nf-btn.quiet{border-color:var(--line);color:var(--ink)}',
    '.nf-btn[disabled]{opacity:.55;cursor:not-allowed}',
    '.nf-btn:focus-visible,.nf input:focus-visible{outline:3px solid var(--leaf);outline-offset:2px}',

    '.nf-shift>.nf-top{all:unset;box-sizing:border-box;display:flex;flex-direction:column;gap:8px;cursor:pointer;width:100%;font:inherit;color:inherit}',
    '.nf-shift>.nf-top:focus-visible{outline:3px solid var(--leaf);outline-offset:4px;border-radius:8px}',
    '.nf-shift:hover{border-color:var(--green)}',
    '.nf-chev{color:var(--muted);font-size:13px}',
    '.nf-det{border-top:1px dashed var(--line);padding-top:10px;display:flex;flex-direction:column;gap:8px;font-size:14px}',
    '.nf-det label{display:flex;gap:8px;align-items:center;min-height:30px}',
    '.nf-note{font-size:13px;color:var(--muted)}',
    '.nf-state{padding:18px 4px;color:var(--muted)}',
    '.nf-state b{display:block;color:var(--ink);font-size:16px;margin-bottom:4px}',
    '.nf-skel{height:64px;border-radius:12px;background:#EDF2F4}',
    '@container (min-width:640px){',
    '.nf{padding:28px}',
    '.nf h3{font-size:26px;margin:22px 0 12px}',
    '.nf-brand{font-size:17px}.nf-sum b{font-size:22px}.nf-head img,.nf-head svg{height:44px;width:44px}',
    '.nf-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px 12px;align-items:stretch}',
    '.nf-shift{flex:1}.nf-freecard{flex:1}',
    '.nf-row{flex-direction:column;align-items:flex-start;gap:6px}',
    '.nf-st{display:none}',
    '.nf-det .nf-row{flex-direction:row;align-items:center;justify-content:space-between}',
    '.nf-meta{font-size:12px}',
    '.nf-in{display:none}',
    '.nf-shift.sel{border-color:var(--green);box-shadow:0 0 0 2px var(--green) inset}',
    '.nf-panel{display:block;margin-top:16px;border:1px solid var(--green);background:var(--tint);border-radius:12px;padding:16px 18px;max-width:560px}',
    '.nf-ph{font-size:14px;margin-bottom:10px}',
    '.nf-d.free{display:flex}',
    '.nf-shift{overflow-wrap:anywhere}',
    '.nf-long{display:none}.nf-short{display:inline}',
    '.nf-time{font-size:16px}',
    '.nf-shift{padding:12px 10px}',
    '}',
    '@container (min-width:960px){.nf-pill{font-size:11px;padding:2px 8px}.nf-list{grid-template-columns:repeat(7,minmax(0,1fr))}}'
  ].join('');

  var DEMO = [
    [0, '14:00', '21:30', 'Kasse'], [1, '06:00', '13:30', 'Kasse'], [3, '14:00', '21:30', 'Kasse'],
    [4, '06:00', '13:30', 'Warenverräumung'], [6, '06:00', '13:30', 'Kasse']
  ];

  function dayOffset(n) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
  function iso(d) { var m = d.getMonth() + 1, day = d.getDate(); return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hours(s, e) { var a = s.split(':'), b = e.split(':'); return ((+b[0] * 60 + +b[1]) - (+a[0] * 60 + +a[1])) / 60; }
  function dayLabel(dateStr) {
    var d = new Date(dateStr + 'T00:00:00'), t = dayOffset(0), diff = Math.round((d - t) / 864e5);
    var base = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
    return diff === 0 ? 'Heute, ' + base : diff === 1 ? 'Morgen, ' + base : base;
  }

  function loadShifts(api, store) {
    if (!api) {
      return new Promise(function (res) {
        setTimeout(function () {
          res(DEMO.map(function (x) { return { id: 'demo-' + x[0], date: iso(dayOffset(x[0])), start: x[1], end: x[2], area: x[3], store: store }; }));
        }, 400);
      });
    }
    var url = api.replace(/\/$/, '') + '/shifts?from=' + iso(dayOffset(0)) + '&to=' + iso(dayOffset(6));
    return fetch(url, { credentials: 'include', headers: { Accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  var COLLEAGUES = ['Mehmet Kaya', 'Sophie Brandt', 'Tim Vogel'];

  function sendSwap(api, shift, target) {
    if (!api) return new Promise(function (res) { setTimeout(res, 600); });
    return fetch(api.replace(/\/$/, '') + '/shift-swaps', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shiftId: shift.id, target: target })
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); });
  }

  function factory(BaseBlock) {
    return class NordFrischeShifts extends BaseBlock {
      renderBlock(container) {
        var self = this;
        this._c = container;
        if (!this._st) this._st = { shifts: null, error: false, swaps: {}, open: null, step: 0, busy: false, fail: false };
        var key = [this.getAttribute('apiurl'), this.getAttribute('store')].join('|');
        if (this._key !== key) { this._key = key; this._st.shifts = null; this._st.error = false; this._fetch(); }
        this._draw();
      }
      _fetch() {
        var self = this, st = this._st;
        loadShifts(this.getAttribute('apiurl'), this.getAttribute('store') || 'Filiale Hamburg-Altona')
          .then(function (s) { st.shifts = s; st.error = false; })
          .catch(function () { st.error = true; })
          .then(function () { self._draw(); });
      }
      _draw() {
        var self = this, st = this._st, c = this._c;
        var heading = this.getAttribute('heading') || 'Meine Schichten';
        var person = this.getAttribute('personname') || 'Björn Nee';
        var store = this.getAttribute('store') || 'Filiale Hamburg-Altona';
        var logoUrl = this.getAttribute('logourl');
        var shifts = st.shifts || [];
        var total = shifts.reduce(function (a, s) { return a + hours(s.start, s.end); }, 0);
        var openShift = null;
        function detHtml(s) {
          var sw = st.swaps[s.id], h = '';
                if (sw) {
                  h += '<div>Deine Anfrage ging an: <b>' + esc(sw === 'pool' ? 'alle Kolleg:innen der Filiale' : sw) + '</b>. Du bekommst Bescheid, sobald jemand zusagt.</div>' +
                    '<div><button type="button" class="nf-btn quiet" data-act="withdraw" data-id="' + esc(s.id) + '">Anfrage zurückziehen</button></div>';
                } else if (st.step === 0) {
                  h += '<div>' + esc(dayLabel(s.date)) + ', ' + String(Math.round(hours(s.start, s.end) * 10) / 10).replace('.', ',') + ' Std.</div>' +
                    '<div><button type="button" class="nf-btn primary" data-act="start">Schicht tauschen</button></div>';
                } else {
                  h += '<form data-id="' + esc(s.id) + '"><strong>Wer soll übernehmen?</strong>' +
                    '<label><input type="radio" name="t" value="pool" checked> Alle Kolleg:innen der Filiale</label>' +
                    COLLEAGUES.map(function (n) { return '<label><input type="radio" name="t" value="' + esc(n) + '"> ' + esc(n) + '</label>'; }).join('') +
                    (st.fail ? '<div class="nf-note" style="color:var(--bad)">Das hat nicht geklappt. Bitte erneut versuchen.</div>' : '') +
                    '<div class="nf-row" style="margin-top:6px"><button type="button" class="nf-btn quiet" data-act="cancel">Abbrechen</button><button type="submit" class="nf-btn primary"' + (st.busy ? ' disabled' : '') + '>' + (st.busy ? 'Wird gesendet …' : 'Tausch anfragen') + '</button></div></form>';
                }
          return h;
        }
        var h = '<style>' + CSS + '</style><div class="nf">';
        h += '<div class="nf-head">' + (logoUrl ? '<img src="' + esc(logoUrl) + '" alt="">' : LOGO) +
          '<div class="nf-brand">NordFrische<small>' + esc(person) + ' · ' + esc(store) + '</small></div>';
        if (st.shifts && shifts.length) h += '<div class="nf-sum"><b>' + shifts.length + ' Schichten</b>' + String(Math.round(total * 10) / 10).replace('.', ',') + ' Std. in 7 Tagen</div>';
        h += '</div><h3>' + esc(heading) + '</h3>';
        if (st.shifts === null && !st.error) h += '<div class="nf-list"><div class="nf-skel"></div><div class="nf-skel"></div></div>';
        else if (st.error) h += '<div class="nf-state"><b>Schichtplan gerade nicht erreichbar</b>Dein Plan konnte nicht geladen werden.<br><br><button class="nf-btn primary" data-act="retry">Erneut laden</button></div>';
        else if (!shifts.length) h += '<div class="nf-state"><b>Keine Schichten in den nächsten 7 Tagen</b>Sobald dein Plan veröffentlicht ist, siehst du ihn hier.</div>';
        else {
          var firstId = shifts[0].id, byDay = {};
          shifts.forEach(function (s) { (byDay[s.date] = byDay[s.date] || []).push(s); });
          h += '<div class="nf-list">';
          for (var n = 0; n < 7; n++) {
            var dd = dayOffset(n), key = iso(dd), list = byDay[key] || [];
            var isOpen = list.some(function (x) { return x.id === st.open; });
            var wd = new Intl.DateTimeFormat('de-DE', { weekday: 'short' }).format(dd).replace('.', '');
            var dm = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' }).format(dd);
            h += '<div class="nf-d' + (list.length ? '' : ' free') + (isOpen ? ' open' : '') + '">' +
              '<div class="nf-day"><span class="nf-long">' + esc(dayLabel(key)) + '</span><span class="nf-short">' + (n === 0 ? 'Heute' : esc(wd)) + ' · ' + esc(dm) + '</span></div>';
            if (!list.length) h += '<div class="nf-freecard">Frei</div>';
            list.forEach(function (s) {
              var sw = st.swaps[s.id], open = st.open === s.id;
              h += '<div class="nf-shift' + (s.id === firstId ? ' next' : '') + (open ? ' sel' : '') + '"><button type="button" class="nf-top" data-act="toggle" data-id="' + esc(s.id) + '" aria-expanded="' + open + '">' +
                '<span class="nf-row"><span class="nf-time">' + esc(s.start) + '–' + esc(s.end) + '</span>' +
                (sw ? '<span class="nf-pill warn">Tausch angefragt</span>' : s.id === firstId ? '<span class="nf-pill">Nächste Schicht</span>' : '<span class="nf-chev">' + (open ? 'Schließen' : 'Details') + '</span>') + '</span>' +
                '<span class="nf-meta">' + esc(s.area) + '<span class="nf-st"> · ' + esc(s.store || store) + '</span></span></button>';
              if (open) { h += '<div class="nf-det nf-in">' + detHtml(s) + '</div>'; openShift = s; }
              h += '</div>';
            });
            h += '</div>';
          }
          h += '</div>';
          if (openShift) h += '<div class="nf-panel"><div class="nf-ph"><b>' + esc(dayLabel(openShift.date)) + '</b> · ' + esc(openShift.start) + '–' + esc(openShift.end) + ' · ' + esc(openShift.area) + ' · ' + esc(openShift.store || store) + '</div><div class="nf-det">' + detHtml(openShift) + '</div></div>';
        }
        h += '</div>';
        c.innerHTML = h;
        c.querySelectorAll('[data-act]').forEach(function (b) {
          b.addEventListener('click', function () {
            var a = b.getAttribute('data-act'), id = b.getAttribute('data-id');
            if (a === 'retry') { st.error = false; st.shifts = null; self._draw(); self._fetch(); }
            if (a === 'toggle') { st.open = st.open === id ? null : id; st.step = 0; st.fail = false; self._draw(); }
            if (a === 'start') { st.step = 1; self._draw(); }
            if (a === 'cancel') { st.step = 0; st.fail = false; self._draw(); }
            if (a === 'withdraw') { delete st.swaps[id]; st.step = 0; self._draw(); }
          });
        });
        c.querySelectorAll('form').forEach(function (f) {
          f.addEventListener('submit', function (e) {
            e.preventDefault();
            var id = f.getAttribute('data-id'), sel = f.querySelector('input:checked'), target = sel ? sel.value : 'pool';
            var shift = shifts.filter(function (x) { return x.id === id; })[0];
            st.busy = true; st.fail = false; self._draw();
            sendSwap(self.getAttribute('apiurl'), shift, target)
              .then(function () { st.swaps[id] = target; st.step = 0; })
              .catch(function () { st.fail = true; })
              .then(function () { st.busy = false; self._draw(); });
          });
        });
      }
    };
  }

  var blockDefinition = {
    name: 'nordfrische-shift-widget',
    factory: factory,
    attributes: ['heading', 'personname', 'store', 'apiurl', 'logourl'],
    blockLevel: 'block',
    label: 'NordFrische Schichtplan',
    configurationSchema: {
      properties: {
        heading: { type: 'string', title: 'Überschrift', default: 'Meine Schichten' },
        personname: { type: 'string', title: 'Name (nur Beispieldaten)', default: 'Björn Nee' },
        store: { type: 'string', title: 'Filiale (nur Beispieldaten)', default: 'Filiale Hamburg-Altona' },
        apiurl: { type: 'string', title: 'Adresse der Schichtplan-Schnittstelle (leer = Beispieldaten)' },
        logourl: { type: 'string', title: 'Logo-Adresse (leer = Beispiellogo)' }
      }
    },
    uiSchema: { apiurl: { 'ui:help': 'Zum Beispiel https://shifts.example.com/api/v1' } }
  };

  if (typeof window.defineBlock === 'function') {
    window.defineBlock({ blockDefinition: blockDefinition, author: 'Beispiel', version: '0.1.0' });
  }
})();
