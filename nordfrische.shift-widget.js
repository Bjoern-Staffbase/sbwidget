/*
 * NordFrische Schichtplan-Widget (Beispiel) für Staffbase Custom Widgets
 *
 * Zeigt die Schichten einer Person für die nächsten 7 Tage.
 * Ohne "apiurl" läuft das Widget mit Beispieldaten (Prototyp).
 * Mit "apiurl" erwartet es:
 *   GET  {apiurl}/shifts?from=YYYY-MM-DD&to=YYYY-MM-DD
 *        -> [{ id, date: "YYYY-MM-DD", start: "HH:MM", end: "HH:MM", area, store }]
 * Der Proxy hinter apiurl muss die angemeldete Person selbst bestimmen (Token prüfen).
 * Das Widget schickt keine Mitarbeiter-ID mit.
 *
 * Registrierung: window.defineBlock, wie es der Staffbase-Widget-Generator erzeugt.
 * Nicht auf einer echten Staffbase-Instanz getestet.
 */
(function () {
  'use strict';

  var LOGO = '<svg viewBox="0 0 1024 1024" width="34" height="34" aria-hidden="true"><rect width="1024" height="1024" rx="230" fill="#1E7B4F"/><path d="M330 724V300L694 724V300" fill="none" stroke="#fff" stroke-width="96" stroke-linejoin="round" stroke-linecap="round"/><path d="M694 300C694 190 790 150 872 160C862 245 800 300 694 300Z" fill="#F5A524"/></svg>';

  var CSS = [
    '.nf{--ink:#0F3D2A;--green:#1E7B4F;--tint:#E6F3EB;--leaf:#F5A524;--line:#DCE5DF;--muted:#55695E;--warn:#8A5A00;--warnbg:#FFF0CC;--bad:#B3261E;',
    'font-family:inherit;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:15px;padding:20px;box-sizing:border-box;max-width:560px;line-height:1.4}',
    '.nf *{box-sizing:border-box}',
    '.nf-head{display:flex;align-items:center;gap:12px}',
    '.nf-head img{height:34px;width:auto}',
    '.nf-brand{font-weight:700;font-size:15px;line-height:1.1}',
    '.nf-brand small{display:block;font-weight:500;color:var(--muted);font-size:12px;margin-top:2px}',
    '.nf-sum{margin-left:auto;text-align:right;font-size:13px;color:var(--muted)}',
    '.nf-sum b{display:block;color:var(--ink);font-size:18px}',
    '.nf h3{margin:18px 0 8px;font-size:20px;line-height:1.2}',
    '.nf-list{display:flex;flex-direction:column;gap:8px}',
    '.nf-day{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin:8px 2px 0}',
    '.nf-shift{border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}',
    '.nf-shift.next{border-color:var(--green);background:var(--tint)}',
    '.nf-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
    '.nf-time{font-weight:700;font-size:18px;font-variant-numeric:tabular-nums}',
    '.nf-meta{font-size:14px;color:var(--muted)}',
    '.nf-pill{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;background:var(--green);color:#fff}',
    '.nf-pill.warn{background:var(--warnbg);color:var(--warn)}',
    '.nf-btn{border:1px solid var(--green);background:#fff;color:var(--green);border-radius:999px;padding:7px 14px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;min-height:36px}',
    '.nf-btn:hover{background:var(--tint)}',
    '.nf-btn.primary{background:var(--green);color:#fff}',
    '.nf-btn.quiet{border-color:var(--line);color:var(--ink)}',
    '.nf-btn[disabled]{opacity:.55;cursor:not-allowed}',
    '.nf-btn:focus-visible,.nf input:focus-visible{outline:3px solid var(--leaf);outline-offset:2px}',

    '.nf-note{font-size:13px;color:var(--muted)}',
    '.nf-state{padding:18px 4px;color:var(--muted)}',
    '.nf-state b{display:block;color:var(--ink);font-size:16px;margin-bottom:4px}',
    '.nf-skel{height:64px;border-radius:12px;background:#EEF2EF}'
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

  function factory(BaseBlock) {
    return class NordFrischeShifts extends BaseBlock {
      renderBlock(container) {
        var self = this;
        this._c = container;
        if (!this._st) this._st = { shifts: null, error: false };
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
        var person = this.getAttribute('personname') || 'Lena Hartmann';
        var store = this.getAttribute('store') || 'Filiale Hamburg-Altona';
        var logoUrl = this.getAttribute('logourl');
        var shifts = st.shifts || [];
        var total = shifts.reduce(function (a, s) { return a + hours(s.start, s.end); }, 0);
        var h = '<style>' + CSS + '</style><div class="nf">';
        h += '<div class="nf-head">' + (logoUrl ? '<img src="' + esc(logoUrl) + '" alt="">' : LOGO) +
          '<div class="nf-brand">NordFrische<small>' + esc(person) + ' · ' + esc(store) + '</small></div>';
        if (st.shifts && shifts.length) h += '<div class="nf-sum"><b>' + shifts.length + ' Schichten</b>' + String(Math.round(total * 10) / 10).replace('.', ',') + ' Std. in 7 Tagen</div>';
        h += '</div><h3>' + esc(heading) + '</h3>';
        if (st.shifts === null && !st.error) h += '<div class="nf-list"><div class="nf-skel"></div><div class="nf-skel"></div></div>';
        else if (st.error) h += '<div class="nf-state"><b>Schichtplan gerade nicht erreichbar</b>Dein Plan konnte nicht geladen werden.<br><br><button class="nf-btn primary" data-act="retry">Erneut laden</button></div>';
        else if (!shifts.length) h += '<div class="nf-state"><b>Keine Schichten in den nächsten 7 Tagen</b>Sobald dein Plan veröffentlicht ist, siehst du ihn hier.</div>';
        else {
          h += '<div class="nf-list">'; var last = '';
          shifts.forEach(function (s, i) {
            var lab = dayLabel(s.date);
            if (lab !== last) { h += '<div class="nf-day">' + esc(lab) + '</div>'; last = lab; }
            h += '<div class="nf-shift' + (i === 0 ? ' next' : '') + '"><div class="nf-row"><span class="nf-time">' + esc(s.start) + '–' + esc(s.end) + '</span>' +
              (i === 0 ? '<span class="nf-pill">Nächste Schicht</span>' : '') + '</div>' +
              '<div class="nf-meta">' + esc(s.area) + ' · ' + esc(s.store || store) + '</div>';
            h += '</div>';
          });
          h += '</div>';
        }
        h += '</div>';
        c.innerHTML = h;
        c.querySelectorAll('[data-act=retry]').forEach(function (b) {
          b.addEventListener('click', function () { st.error = false; st.shifts = null; self._draw(); self._fetch(); });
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
        personname: { type: 'string', title: 'Name (nur Beispieldaten)', default: 'Lena Hartmann' },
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
