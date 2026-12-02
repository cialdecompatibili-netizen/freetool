/* tools-reali.js - strumenti VERI di FreeTool: girano tutti nel browser, nessun file o testo esce dal dispositivo.
   COME SI AGGANCIA: freetool.js carica questo file solo nelle pagine di un tool elencato in REALI e, se esiste
   window.FTReal[id], chiama window.FTReal[id](contenitore, lingua) al posto della finta registrazione.
   NUOVO TOOL VERO: aggiungi qui una funzione R['id-tool'] e l'id in REALI di freetool.js; nel json metti "reale": true + seo + faq.
   NON toccare: l'estrattore P7M (BER con lunghezze indefinite: serve per i file reali italiani). Test: automation/test_p7m.js */
(function () {
  'use strict';
  var R = (typeof window !== 'undefined') ? (window.FTReal = window.FTReal || {}) : {};
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function kb(n) { return n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function num(v) { return parseFloat(String(v).replace(',', '.')); }
  function link(name, bytes, mime, label) {
    var a = h('a', 'ft-btn sm', label); a.href = URL.createObjectURL(new Blob([bytes], { type: mime || 'application/octet-stream' })); a.download = name; return a;
  }
  function pickFiles(box, accept, multi, label, hint, onFiles) {
    var fi = h('input'); fi.type = 'file'; fi.hidden = true; if (accept) fi.accept = accept; if (multi) fi.multiple = true;
    var b = h('button', 'ft-btn big', label); b.type = 'button';
    var ou = h('span', 'ft-or', hint);
    box.appendChild(b); box.appendChild(ou); box.appendChild(fi);
    b.onclick = function () { fi.click(); };
    fi.onchange = function () { if (fi.files && fi.files.length) onFiles(fi.files); fi.value = ''; };
    ['dragenter', 'dragover'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.remove('over'); }); });
    box.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) onFiles(e.dataTransfer.files); });
  }

  /* ============================== P7M (CAdES / PKCS#7 SignedData) ============================== */
  var OID_SIGNED = [0x2A, 0x86, 0x48, 0x86, 0xF7, 0x0D, 0x01, 0x07, 0x02];
  // Legge un nodo BER/DER (anche con lunghezza indefinita 0x80 ... 00 00, tipica dei p7m italiani).
  function parse(b, p, lim, depth) {
    if (depth > 40 || p >= lim) throw 'format';
    var t = b[p++], cons = !!(t & 0x20), cls = t >> 6, tn = t & 0x1f;
    if (tn === 0x1f) { var x; tn = 0; do { x = b[p++]; tn = (tn * 128) + (x & 0x7f); } while (x & 0x80 && p < lim); }
    var l = b[p++], len;
    if (l === 0x80) len = -1;
    else if (l & 0x80) { var n = l & 0x7f; if (n > 5) throw 'format'; len = 0; for (var i = 0; i < n; i++) len = len * 256 + b[p++]; }
    else len = l;
    var node = { cls: cls, num: tn, cons: cons, start: p, kids: [] };
    if (len >= 0) {
      node.end = p + len; if (node.end > lim) throw 'format';
      if (cons) { var q = p; while (q < node.end) { var k = parse(b, q, node.end, depth + 1); node.kids.push(k); q = k.next; } }
      node.next = node.end;
    } else {
      if (!cons) throw 'format';
      var q2 = p;
      for (;;) {
        if (q2 + 1 >= lim) throw 'format';
        if (b[q2] === 0 && b[q2 + 1] === 0) { node.end = q2; node.next = q2 + 2; break; }
        var k2 = parse(b, q2, lim, depth + 1); node.kids.push(k2); q2 = k2.next;
      }
    }
    return node;
  }
  function isSigned(b, n) {
    if (!n || n.num !== 6 || n.end - n.start !== OID_SIGNED.length) return false;
    for (var i = 0; i < OID_SIGNED.length; i++) if (b[n.start + i] !== OID_SIGNED[i]) return false;
    return true;
  }
  function octets(b, n, out) {
    if (n.num !== 4) throw 'format';
    if (!n.cons) out.push(b.subarray(n.start, n.end)); else n.kids.forEach(function (k) { octets(b, k, out); });
    return out;
  }
  function toDer(b) {
    if (b[0] === 0x30) return b;
    var s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    if (/^\s*Content-/i.test(s)) { var k = s.search(/\r?\n\r?\n/); if (k > 0) s = s.slice(k); }
    s = s.replace(/-----[^-]+-----/g, '').replace(/[^A-Za-z0-9+\/=_-]/g, '').replace(/-/g, '+').replace(/_/g, '/');
    var bin; try { bin = atob(s); } catch (e) { throw 'format'; }
    var o = new Uint8Array(bin.length); for (var j = 0; j < bin.length; j++) o[j] = bin.charCodeAt(j);
    if (o[0] !== 0x30) throw 'format';
    return o;
  }
  function uno(b) {
    var root = parse(b, 0, b.length, 0), k = root.kids;
    if (!k || k.length < 2 || !isSigned(b, k[0]) || !k[1].kids[0]) throw 'format';
    var sd = k[1].kids[0], e = sd.kids[2];
    if (!e || !e.kids || !e.kids.length) throw 'format';
    if (e.kids.length < 2 || !e.kids[1].kids[0]) throw 'nodata';   // firma staccata: il documento non e' nel file
    var parts = octets(b, e.kids[1].kids[0], []), tot = 0, i, p = 0;
    for (i = 0; i < parts.length; i++) tot += parts[i].length;
    var o = new Uint8Array(tot); for (i = 0; i < parts.length; i++) { o.set(parts[i], p); p += parts[i].length; }
    return o;
  }
  // Estrae il documento; se e' firmato piu' volte (p7m dentro p7m) scende fino al contenuto vero.
  function estraiP7M(bytes) {
    var out = uno(toDer(bytes)), livelli = 1;
    while (livelli < 8 && out[0] === 0x30) { try { out = uno(out); livelli++; } catch (e) { break; } }
    return { data: out, livelli: livelli };
  }
  function tipo(b) {
    function s(a) { for (var i = 0; i < a.length; i++) if (b[i] !== a.charCodeAt(i)) return false; return true; }
    if (s('%PDF')) return 'pdf'; if (s('PK\x03\x04')) return 'zip'; if (s('\xFF\xD8\xFF')) return 'jpg'; if (s('\x89PNG')) return 'png';
    if (s('{\\rtf')) return 'rtf'; if (s('\xD0\xCF\x11\xE0')) return 'doc';
    var t = ''; for (var i = 0; i < Math.min(b.length, 200); i++) t += String.fromCharCode(b[i]);
    if (/^\s*(\xEF\xBB\xBF)?<\?xml|^\s*<[A-Za-z]/.test(t)) return 'xml';
    return 'bin';
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { estraiP7M: estraiP7M, tipo: tipo }; }
  if (typeof document === 'undefined') return;

  var TP = {
    it: { sel: 'Scegli file .p7m', or: 'oppure trascinalo qui', ok: 'Documento estratto', lv: 'firmato %n volte', nodata: 'Questo file contiene solo la firma (firma staccata): il documento non e\' dentro. Serve il documento originale.', format: 'Non riesco a leggere questo file: non sembra un .p7m valido o e\' danneggiato.', dl: 'Scarica', note: 'Il file resta sul tuo dispositivo. L\'estrazione NON verifica la validita\' della firma.' },
    en: { sel: 'Choose a .p7m file', or: 'or drag it here', ok: 'Document extracted', lv: 'signed %n times', nodata: 'This file only holds the signature (detached signature): the document is not inside. You need the original document.', format: 'I cannot read this file: it does not look like a valid .p7m or it is damaged.', dl: 'Download', note: 'The file stays on your device. Extraction does NOT verify the signature.' }
  };
  R['apri-p7m'] = function (box, L) {
    var t = TP[L] || TP.it, res = h('div', 'ft-res');
    pickFiles(box, '.p7m', true, t.sel, t.or, function (fl) {
      res.innerHTML = '';
      Array.prototype.forEach.call(fl, function (f) {
        var row = h('div', 'ft-row'); res.appendChild(row);
        f.arrayBuffer().then(function (ab) {
          try {
            var r = estraiP7M(new Uint8Array(ab)), nome = f.name.replace(/\.p7m$/i, '') || 'documento';
            if (!/\.[A-Za-z0-9]{2,5}$/.test(nome)) { var ty = tipo(r.data); if (ty !== 'bin') nome += '.' + ty; }
            row.innerHTML = '<strong>' + esc(nome) + '</strong> <span>' + kb(r.data.length) + (r.livelli > 1 ? ' - ' + t.lv.replace('%n', r.livelli) : '') + '</span> ';
            row.appendChild(link(nome, r.data, 'application/octet-stream', t.dl));
          } catch (e) { row.innerHTML = '<strong>' + esc(f.name) + '</strong> <span class="ft-err">' + (t[e] || t.format) + '</span>'; }
        });
      });
    });
    box.appendChild(res); box.appendChild(h('p', 'ft-note', t.note));
  };

  /* ============================== WEBP -> JPG / PNG ============================== */
  var TW = {
    it: { sel: 'Scegli immagini WebP', or: 'oppure trascinale qui', fmt: 'Formato', dl: 'Scarica', err: 'Immagine non leggibile', note: 'Le immagini restano sul tuo dispositivo. In JPG lo sfondo trasparente diventa bianco.' },
    en: { sel: 'Choose WebP images', or: 'or drag them here', fmt: 'Format', dl: 'Download', err: 'Cannot read this image', note: 'Images stay on your device. In JPG, transparent areas become white.' }
  };
  R['webp-in-jpg'] = function (box, L) {
    var t = TW[L] || TW.it, res = h('div', 'ft-res');
    var sel = h('select', 'ft-in'); sel.innerHTML = '<option value="jpg">JPG</option><option value="png">PNG</option>';
    var lab = h('label', 'ft-lab', t.fmt + ' '); lab.appendChild(sel); box.appendChild(lab);
    pickFiles(box, 'image/*,.webp', true, t.sel, t.or, function (fl) {
      res.innerHTML = '';
      Array.prototype.forEach.call(fl, function (f) {
        var row = h('div', 'ft-row'); res.appendChild(row);
        var url = URL.createObjectURL(f), im = new Image();
        im.onload = function () {
          var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
          var x = c.getContext('2d'), jpg = sel.value === 'jpg';
          if (jpg) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(im, 0, 0);
          c.toBlob(function (bl) {
            var nome = f.name.replace(/\.[A-Za-z0-9]+$/, '') + (jpg ? '.jpg' : '.png');
            row.innerHTML = '<strong>' + esc(nome) + '</strong> <span>' + c.width + 'x' + c.height + ' - ' + kb(bl.size) + '</span> ';
            row.appendChild(link(nome, bl, bl.type, t.dl));
          }, jpg ? 'image/jpeg' : 'image/png', 0.92);
          URL.revokeObjectURL(url);
        };
        im.onerror = function () { row.innerHTML = '<strong>' + esc(f.name) + '</strong> <span class="ft-err">' + t.err + '</span>'; };
        im.src = url;
      });
    });
    box.appendChild(res); box.appendChild(h('p', 'ft-note', t.note));
  };

  /* ============================== AGGIUNGI GIORNI ============================== */
  var TD = {
    it: { d: 'Data di partenza', n: 'Giorni da aggiungere (negativi = indietro)', m: 'Tipo di giorni', sol: 'Giorni di calendario (solari)', lav: 'Giorni lavorativi (lun-ven)', fes: 'Escludi anche le festivita\' nazionali italiane', r: 'Data risultante', note: 'Il giorno di partenza non si conta. Santo patrono locale e ponti non sono inclusi: per termini di legge controlla le regole specifiche.' },
    en: { d: 'Start date', n: 'Days to add (negative = back)', m: 'Type of days', sol: 'Calendar days', lav: 'Working days (Mon-Fri)', fes: 'Also skip Italian national holidays', r: 'Resulting date', note: 'The start day is not counted. Local holidays and bridge days are not included: for legal deadlines check the specific rules.' }
  };
  function pasqua(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451),
      mese = Math.floor((hh + l - 7 * m + 114) / 31), g2 = ((hh + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, mese - 1, g2);
  }
  function festivo(ms) {
    var d = new Date(ms), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, g = d.getUTCDate();
    var fissi = ['1-1', '6-1', '25-4', '1-5', '2-6', '15-8', '1-11', '8-12', '25-12', '26-12'];
    return fissi.indexOf(g + '-' + m) >= 0 || ms === pasqua(y) + 86400000;
  }
  R['aggiungi-giorni'] = function (box, L) {
    var t = TD[L] || TD.it, oggi = new Date(), iso = oggi.getFullYear() + '-' + ('0' + (oggi.getMonth() + 1)).slice(-2) + '-' + ('0' + oggi.getDate()).slice(-2);
    box.className = 'ft-real';
    box.innerHTML = '<label class="ft-lab">' + t.d + '<input class="ft-in" type="date" id="fd-d" value="' + iso + '"></label>' +
      '<label class="ft-lab">' + t.n + '<input class="ft-in" type="text" inputmode="numeric" id="fd-n" value="30"></label>' +
      '<label class="ft-lab">' + t.m + '<select class="ft-in" id="fd-m"><option value="s">' + t.sol + '</option><option value="l">' + t.lav + '</option></select></label>' +
      '<label class="ft-chk" id="fd-fw" hidden><input type="checkbox" id="fd-f" checked> ' + t.fes + '</label>' +
      '<div class="ft-out" id="fd-o" aria-live="polite"></div><p class="ft-note">' + t.note + '</p>';
    var $ = function (i) { return box.querySelector('#' + i); };
    function calc() {
      var p = $('fd-d').value.split('-'), n = parseInt($('fd-n').value, 10), lav = $('fd-m').value === 'l';
      $('fd-fw').hidden = !lav;
      if (p.length !== 3 || isNaN(n)) { $('fd-o').innerHTML = ''; return; }
      var ms = Date.UTC(+p[0], +p[1] - 1, +p[2]), step = n < 0 ? -1 : 1, left = Math.abs(n), fes = $('fd-f').checked;
      if (!lav) ms += n * 86400000;
      else while (left > 0) { ms += step * 86400000; var wd = new Date(ms).getUTCDay(); if (wd !== 0 && wd !== 6 && !(fes && festivo(ms))) left--; }
      var d = new Date(ms);
      $('fd-o').innerHTML = '<span>' + t.r + '</span><strong>' + d.toLocaleDateString(L, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }) + '</strong>';
    }
    ['fd-d', 'fd-n', 'fd-m', 'fd-f'].forEach(function (i) { $(i).addEventListener('input', calc); $(i).addEventListener('change', calc); }); calc();
  };

  /* ============================== CARBURANTE ============================== */
  var TC = {
    it: { km: 'Distanza (km)', c: 'Consumo (litri ogni 100 km)', p: 'Prezzo carburante (euro al litro)', rt: 'Andata e ritorno', pe: 'Persone tra cui dividere', tk: 'Capacita\' serbatoio (litri, facoltativo)', l: 'Litri necessari', cost: 'Costo del viaggio', pp: 'Costo a persona', ckm: 'Costo per km', au: 'Autonomia con un pieno', pf: 'Costo di un pieno', note: 'Il prezzo lo inserisci tu: cambia ogni giorno e da un distributore all\'altro. Il consumo reale dipende da stile di guida, carico e traffico.' },
    en: { km: 'Distance (km)', c: 'Consumption (litres per 100 km)', p: 'Fuel price (per litre)', rt: 'Round trip', pe: 'People to split between', tk: 'Tank size (litres, optional)', l: 'Fuel needed', cost: 'Trip cost', pp: 'Cost per person', ckm: 'Cost per km', au: 'Range on a full tank', pf: 'Cost of a full tank', note: 'You enter the price: it changes daily and by station. Real consumption depends on driving style, load and traffic.' }
  };
  R['calcola-carburante'] = function (box, L) {
    var t = TC[L] || TC.it;
    box.className = 'ft-real';
    box.innerHTML = '<label class="ft-lab">' + t.km + '<input class="ft-in" type="text" inputmode="decimal" id="fc-k" placeholder="120"></label>' +
      '<label class="ft-lab">' + t.c + '<input class="ft-in" type="text" inputmode="decimal" id="fc-c" value="6,5"></label>' +
      '<label class="ft-lab">' + t.p + '<input class="ft-in" type="text" inputmode="decimal" id="fc-p" placeholder="1,85"></label>' +
      '<label class="ft-lab">' + t.pe + '<input class="ft-in" type="text" inputmode="numeric" id="fc-n" value="1"></label>' +
      '<label class="ft-lab">' + t.tk + '<input class="ft-in" type="text" inputmode="decimal" id="fc-t" placeholder="50"></label>' +
      '<label class="ft-chk"><input type="checkbox" id="fc-r"> ' + t.rt + '</label>' +
      '<div class="ft-out" id="fc-o" aria-live="polite"></div><p class="ft-note">' + t.note + '</p>';
    var $ = function (i) { return box.querySelector('#' + i); };
    function f2(x) { return x.toLocaleString(L, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function calc() {
      var km = num($('fc-k').value), c = num($('fc-c').value), p = num($('fc-p').value), n = Math.max(1, parseInt($('fc-n').value, 10) || 1), tk = num($('fc-t').value), o = '';
      if (km > 0 && c > 0) {
        if ($('fc-r').checked) km *= 2;
        var lit = km * c / 100; o += '<div><span>' + t.l + '</span><strong>' + f2(lit) + ' L</strong></div>';
        if (p > 0) {
          var cost = lit * p; o += '<div><span>' + t.cost + '</span><strong>' + f2(cost) + ' &euro;</strong></div>';
          if (n > 1) o += '<div><span>' + t.pp + '</span><strong>' + f2(cost / n) + ' &euro;</strong></div>';
          o += '<div><span>' + t.ckm + '</span><strong>' + f2(cost / km) + ' &euro;</strong></div>';
        }
      }
      if (c > 0 && tk > 0) {
        o += '<div><span>' + t.au + '</span><strong>' + Math.round(tk / c * 100) + ' km</strong></div>';
        if (p > 0) o += '<div><span>' + t.pf + '</span><strong>' + f2(tk * p) + ' &euro;</strong></div>';
      }
      $('fc-o').innerHTML = o;
    }
    box.addEventListener('input', calc); box.addEventListener('change', calc); calc();
  };

  /* ============================== SMS / MESSAGGIO TRUFFA (controllo a regole, indicativo) ============================== */
  var BRAND = [
    [/poste|postepay/i, /(^|\.)(poste\.it|postepay\.it|posteitaliane\.it)$/], [/\binps\b/i, /(^|\.)inps\.it$/], [/agenzia\s+(delle\s+)?entrate/i, /(^|\.)agenziaentrate\.gov\.it$/],
    [/amazon/i, /(^|\.)amazon\.[a-z.]{2,}$/], [/paypal/i, /(^|\.)paypal\.[a-z.]{2,}$/], [/\bdhl\b/i, /(^|\.)dhl\.[a-z.]{2,}$/], [/\bups\b/i, /(^|\.)ups\.com$/],
    [/fedex/i, /(^|\.)fedex\.com$/], [/\bgls\b/i, /(^|\.)gls[a-z-]*\.[a-z.]{2,}$/], [/\bsda\b/i, /(^|\.)sda\.it$/], [/\bbrt\b|bartolini/i, /(^|\.)brt\.it$/],
    [/intesa/i, /(^|\.)intesasanpaolo\.com$/], [/unicredit/i, /(^|\.)unicredit\.(it|eu)$/], [/\bbnl\b/i, /(^|\.)bnl\.it$/], [/netflix/i, /(^|\.)netflix\.com$/],
    [/\bapple\b|icloud/i, /(^|\.)(apple|icloud)\.com$/], [/microsoft/i, /(^|\.)(microsoft|live|office)\.com$/], [/telepass/i, /(^|\.)telepass\.com$/], [/\busps\b/i, /(^|\.)usps\.com$/]
  ];
  var BRNAME = ['Poste', 'INPS', 'Agenzia delle Entrate', 'Amazon', 'PayPal', 'DHL', 'UPS', 'FedEx', 'GLS', 'SDA', 'BRT', 'Intesa Sanpaolo', 'UniCredit', 'BNL', 'Netflix', 'Apple', 'Microsoft', 'Telepass', 'USPS'];
  var SHORT = /^(bit\.ly|bitly\.com|tinyurl\.com|cutt\.ly|t\.co|is\.gd|rb\.gy|ow\.ly|shorturl\.at|t\.ly|tiny\.cc|goo\.gl|rebrand\.ly|lnkd\.in|s\.id|v\.gd)$/i;
  var TLD_BAD = /\.(top|xyz|icu|vip|cfd|sbs|buzz|click|link|tk|ml|ga|cf|gq|pw|cc|site|online|shop|support|help|live|cloud|digital|store|rest|monster)$/i;
  var URLRE = /\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:com|it|net|org|info|eu|top|xyz|online|site|club|shop|cc|co|me|ly|gl|app|click|link|live|icu|vip|cfd|sbs|buzz|support|help|cloud|page|web|store|digital|pw|ru|cn|tk|ml|ga|cf|gq|id|is|gy|rest|monster)(?::\d+)?(?:\/[^\s]*)?)/gi;
  var TS = {
    it: { ph: 'Incolla qui il testo dell\'SMS o del messaggio sospetto', go: 'Controlla', hi: 'Rischio alto: molto probabilmente e\' una truffa', me: 'Rischio medio: ci sono segnali sospetti', lo: 'Rischio basso: nessun segnale tipico, ma non e\' una garanzia', none: 'Nessun segnale rilevato.',
      s_short: 'Il link e\' accorciato (%h): nasconde dove porta davvero.', s_ip: 'Il link usa un indirizzo numerico invece di un nome di sito (%h).', s_puny: 'Il link usa caratteri speciali che imitano un nome noto (%h).', s_dots: 'Il link ha un indirizzo molto lungo o con molti pezzi (%h).', s_tld: 'Il link ha un\'estensione usata spesso nelle truffe (%h).', s_http: 'Il link non e\' protetto (http).',
      s_brand: 'Cita %b ma il link non e\' un sito ufficiale (%h).', s_urg: 'Mette fretta o minaccia blocchi e scadenze.', s_cred: 'Chiede dati, codici (OTP/PIN), password o di accedere al conto.', s_fee: 'Chiede un pagamento per pacco, spedizione o giacenza.', s_prize: 'Promette rimborsi, premi o vincite.',
      tips: 'Non cliccare i link in messaggi inattesi: apri il sito o l\'app ufficiale digitando tu l\'indirizzo, o chiama il numero ufficiale. Se hai gia\' inserito dati o codici, contatta subito la banca per bloccare carte e accessi, cambia le password e segnala alla Polizia Postale.', note: 'Controllo automatico a regole, solo indicativo. Il testo resta sul tuo dispositivo e non viene inviato a nessuno.' },
    en: { ph: 'Paste the suspicious text message here', go: 'Check', hi: 'High risk: this is very likely a scam', me: 'Medium risk: there are suspicious signs', lo: 'Low risk: no typical signs found, but this is not a guarantee', none: 'No signs found.',
      s_short: 'The link is shortened (%h): it hides where it really goes.', s_ip: 'The link uses a numeric address instead of a site name (%h).', s_puny: 'The link uses special characters that imitate a known name (%h).', s_dots: 'The link has a very long address with many parts (%h).', s_tld: 'The link ends with an extension often used in scams (%h).', s_http: 'The link is not secure (http).',
      s_brand: 'It mentions %b but the link is not an official site (%h).', s_urg: 'It rushes you or threatens blocks and deadlines.', s_cred: 'It asks for data, codes (OTP/PIN), passwords or to log in to an account.', s_fee: 'It asks for a payment for a parcel, shipping or storage.', s_prize: 'It promises refunds, prizes or winnings.',
      tips: 'Do not click links in unexpected messages: open the official site or app by typing the address yourself, or call the official number. If you already entered data or codes, contact your bank at once to block cards and access, change your passwords and report it to the police.', note: 'Automatic rule-based check, indicative only. The text stays on your device and is sent to no one.' }
  };
  function analizza(testo, t) {
    var pts = 0, why = [], links = testo.match(URLRE) || [], hosts = [];
    links.forEach(function (u) {
      var host = u.replace(/^https?:\/\//i, '').split(/[\/?#:]/)[0].toLowerCase(); if (!host || hosts.indexOf(host) >= 0) return; hosts.push(host);
      if (SHORT.test(host)) { pts += 30; why.push(t.s_short.replace('%h', host)); }
      else if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) { pts += 30; why.push(t.s_ip.replace('%h', host)); }
      else {
        if (/xn--/.test(host)) { pts += 25; why.push(t.s_puny.replace('%h', host)); }
        if (host.split('.').length > 4 || (host.match(/-/g) || []).length >= 3) { pts += 15; why.push(t.s_dots.replace('%h', host)); }
        if (TLD_BAD.test(host)) { pts += 20; why.push(t.s_tld.replace('%h', host)); }
      }
      if (/^http:\/\//i.test(u)) { pts += 10; why.push(t.s_http); }
    });
    if (hosts.length) BRAND.forEach(function (b, i) { if (b[0].test(testo) && !hosts.some(function (hh) { return b[1].test(hh); })) { pts += 35; why.push(t.s_brand.replace('%b', BRNAME[i]).replace('%h', hosts[0])); } });
    if (/urgent|entro\s+\d+\s*(ore|giorni)|immediat|ultimo\s+avviso|sospes|bloccat|limitat|scadenz|ultim[oa]\s+giorn|within\s+\d+\s*(hours|days)|suspended|blocked|limited|final\s+notice|immediately|act\s+now/i.test(testo)) { pts += 15; why.push(t.s_urg); }
    if (/password|\bpin\b|\botp\b|codice\s+(di\s+)?(sicurezza|verifica|accesso)|\biban\b|carta\s+di\s+credito|credit\s+card|\bcvv\b|dati\s+(personali|bancari)|accedi|\blog\s?in\b|verify\s+your|verifica\s+(i\s+tuoi|il\s+tuo|account|identit)|conferma\s+(i\s+tuoi\s+)?dati|aggiorna\s+(i\s+tuoi\s+)?dati/i.test(testo)) { pts += 20; why.push(t.s_cred); }
    if (/(pacco|spedizione|giacenza|consegna|parcel|package|delivery|shipment)[\s\S]{0,120}(\u20ac|eur\b|\d+[,.]\d{2}|tassa|spese|pagare|pagamento|pay|fee)/i.test(testo)) { pts += 20; why.push(t.s_fee); }
    if (/rimborso|vincit|premio|congratulazioni|refund|you\s+won|prize|bonus|gift\s+card/i.test(testo)) { pts += 15; why.push(t.s_prize); }
    return { pts: Math.min(100, pts), why: why };
  }
  R['verifica-sms-truffa'] = function (box, L) {
    var t = TS[L] || TS.it;
    box.className = 'ft-real';
    var ta = h('textarea', 'ft-url ft-ta'); ta.rows = 6; ta.placeholder = t.ph;
    var go = h('button', 'ft-btn', t.go); go.type = 'button'; var out = h('div', 'ft-out', '');
    out.setAttribute('aria-live', 'polite');
    go.onclick = function () {
      var s = ta.value.trim(); if (!s) { ta.focus(); return; }
      var r = analizza(s, t), lv = r.pts >= 55 ? 'hi' : r.pts >= 25 ? 'me' : 'lo';
      out.innerHTML = '<div class="ft-verd ' + lv + '"><strong>' + t[lv] + '</strong></div>' +
        (r.why.length ? '<ul class="ft-why">' + r.why.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '<p>' + t.none + '</p>') + '<p class="ft-note">' + t.tips + '</p>';
    };
    box.appendChild(ta); box.appendChild(go); box.appendChild(out); box.appendChild(h('p', 'ft-note', t.note));
  };

  /* ============================== RIASSUMI TESTO (estrattivo, nel browser) ============================== */
  var TR = {
    it: { ph: 'Incolla qui il testo da riassumere', n: 'Frasi nel riassunto', go: 'Riassumi', cp: 'Copia', ok: 'Copiato', short: 'Il testo e\' troppo corto: scrivi almeno 3 frasi.', st: '%a parole -> %b parole', note: 'Il riassunto sceglie le frasi piu\' importanti del tuo testo. Il testo non esce dal dispositivo.' },
    en: { ph: 'Paste the text to summarize', n: 'Sentences in summary', go: 'Summarize', cp: 'Copy', ok: 'Copied', short: 'The text is too short: write at least 3 sentences.', st: '%a words -> %b words', note: 'The summary picks the most important sentences of your text. Your text never leaves your device.' }
  };
  var STOP = /^(the|and|for|that|with|this|from|are|was|were|has|have|had|not|but|you|your|they|their|will|would|can|una|uno|che|per|con|del|della|dei|delle|degli|dal|dalla|nel|nella|sono|come|anche|alla|alle|gli|non|piu|più|ma|se|si|le|la|il|lo|un|di|da|in|su|a|e|i|o|è|al|ai|ha|ho|ci|mi|ti|li|ne|loro|essere|stato|questa|questo|quello|quella)$/;
  R['riassumi-testo'] = function (box, L) {
    var t = TR[L] || TR.it;
    box.className = 'ft-real';
    var ta = h('textarea', 'ft-url ft-ta'); ta.rows = 8; ta.placeholder = t.ph;
    var lab = h('label', '', t.n + ': <strong>3</strong>');
    var rg = h('input'); rg.type = 'range'; rg.min = 1; rg.max = 10; rg.value = 3;
    rg.oninput = function () { lab.querySelector('strong').textContent = rg.value; };
    lab.appendChild(rg);
    var go = h('button', 'ft-btn', t.go); go.type = 'button'; var out = h('div', 'ft-out', ''); out.setAttribute('aria-live', 'polite');
    go.onclick = function () {
      var s = ta.value.trim(); if (!s) { ta.focus(); return; }
      var fr = s.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [];
      fr = fr.map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 15; });
      if (fr.length < 3) { out.innerHTML = '<p class="ft-err">' + t.short + '</p>'; return; }
      var fq = {};
      s.toLowerCase().split(/[^a-z\u00e0-\u00f9]+/).forEach(function (w) { if (w.length > 2 && !STOP.test(w)) fq[w] = (fq[w] || 0) + 1; });
      var sc = fr.map(function (x, i) {
        var ws = x.toLowerCase().split(/[^a-z\u00e0-\u00f9]+/).filter(function (w) { return w.length > 2 && !STOP.test(w); });
        var p = 0; ws.forEach(function (w) { p += fq[w] || 0; });
        return { i: i, p: ws.length ? p / Math.pow(ws.length, 0.7) * (i === 0 ? 1.3 : 1) : 0 };
      });
      var n = Math.min(parseInt(rg.value, 10), fr.length - 1 || 1);
      var pick = sc.slice().sort(function (a, b) { return b.p - a.p; }).slice(0, n).sort(function (a, b) { return a.i - b.i; });
      var res = pick.map(function (x) { return fr[x.i]; }).join(' ');
      var wa = s.split(/\s+/).length, wb = res.split(/\s+/).length;
      out.innerHTML = '<p class="ft-note">' + t.st.replace('%a', wa).replace('%b', wb) + '</p><div class="ft-verd lo" style="font-weight:400">' + esc(res) + '</div>';
      var cb = h('button', 'ft-btn sm', t.cp); cb.type = 'button';
      cb.onclick = function () { if (navigator.clipboard) navigator.clipboard.writeText(res).then(function () { cb.textContent = t.ok; }); };
      out.appendChild(cb);
    };
    box.appendChild(ta); box.appendChild(lab); box.appendChild(go); box.appendChild(out); box.appendChild(h('p', 'ft-note', t.note));
  };
})();
