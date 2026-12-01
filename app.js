/* =========================================================================
   NutriNA — interfaccia
   Ogni schermata è un oggetto { render(), update() }:
   render() disegna i campi, update() ricalcola e riempie i risultati
   a ogni tasto premuto, senza ricaricare la pagina.
   Le schede seguono le sezioni di Ayrton 2.11.26 (tab numerate). I dettagli
   per esperti stanno in riquadri apribili: "Vista completa" li apre tutti.
   ========================================================================= */
(function () {
  const C = NA.calc, D = NA.data, fmt = C.fmt, num = C.num, has = C.has;
  const KEY = 'nutrina.v2';
  const OGGI = (() => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); })();
  const trova = (lista, id) => lista.find((x) => x.id === id);

  /* ---------------- Archivio (salvato nel browser) ---------------- */
  let state = null;
  try { const raw = localStorage.getItem(KEY); state = raw ? JSON.parse(raw) : null; } catch (e) { state = null; }
  if (!state || !Array.isArray(state.patients)) { state = NA.seed(); importaV1(); }
  state.ui = state.ui || {}; state.ui.tab = state.ui.tab || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* archivio solo in memoria */ } };
  const cur = () => state.patients.find((p) => p.id === state.currentId) || state.patients[0];

  /* La prima versione dell'archivio aveva un altro modello dati: si recuperano solo i pazienti creati a mano */
  function importaV1() {
    try {
      const old = JSON.parse(localStorage.getItem('nutrina.v1') || 'null');
      if (!old || !Array.isArray(old.patients)) return;
      const nuovi = old.patients.filter((p) => /^p\d{10,}$/.test(p.id));
      nuovi.forEach((p) => {
        const v = p.valutazione = p.valutazione || {};
        if (num(v.perditeNgL) != null && v.perditeNgMl == null) v.perditeNgMl = num(v.perditeNgL) / 1000;
        if (!v.fonte) v.fonte = { arbitrario: 'arbitrario', calorimetria: 'calorimetria', impedenza: 'impedenza' }[v.metodo] || 'calcolato';
        if (v.metodo === 'mifflin') v.formulaREE = 'mifflin';
        // le bozze della prima versione usano chiavi diverse: si ripartono dai valori proposti
        p.documenti = p.documenti || []; p.drafts = {};
      });
      state.patients.push(...nuovi);
      state.plans.push(...(old.plans || []).filter((x) => nuovi.some((p) => p.id === x.patientId)));
    } catch (e) { /* archivio precedente illeggibile: si parte dagli esempi */ }
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  function setPath(o, path, val) {
    const ks = path.split('.'); let t = o;
    ks.slice(0, -1).forEach((k) => { if (t[k] == null || typeof t[k] !== 'object') t[k] = {}; t = t[k]; });
    t[ks[ks.length - 1]] = val;
  }
  const draft = (tipo) => { const p = cur(); p.drafts = p.drafts || {}; return (p.drafts[tipo] = p.drafts[tipo] || {}); };
  const dataIt = (s) => s ? new Date(s).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
  const etaTxt = (e) => e ? `${e.anni} a, ${e.mesi} m, ${e.giorni} gg` : '—';
  const segno = (x, dec) => { const v = +Number(x).toFixed(dec) || 0; return `${v > 0 ? '+' : ''}${fmt(v, dec)}`; };
  const TIPI = { commerciale: 'NP commerciale', standard: 'NP standard', personalizzata: 'NP personalizzata', enterale: 'Enterale', mista: 'NA mista' };
  const TIPI_NP = ['commerciale', 'personalizzata', 'standard'];
  const SUPPORTI = Object.fromEntries(D.supporti);
  const viaTxt = (v) => (v === 'centrale' ? 'Centrale' : v === 'periferica' ? 'Periferica' : '—');

  const nuovaValutazione = () => ({
    dataInizio: OGGI, nScheda: '', nCartella: '', inTrattamento: 'si', telefono: '', stanza: '', letto: '', medicoRichiedente: '', recapitoMedico: '',
    pesoRifScelta: 'attuale', pesoManuale: '', caloMesi: 3, tsf: '', pb: '', esameObiettivo: '',
    ureaG: '', urea: '', diuresi: '', nLab: '', perditeTipo: '', perditeNgMl: '', perditeMl: '', creatinina: '',
    calorimetriaKcal: '', vo2: '', vco2: '', impedenzaKcal: '', temperatura: 37, formulaREE: 'harris', attivita: 'letto', faArb: '',
    patologia: 'nessuna', fpArb: '', kcalKg: '', kcalArbTot: '', fonte: 'auto', azotoMetodo: 'auto', nKg: 0.2, supporto: '', invioFarmacia: '', dataFine: '',
  });

  /* ---------------- Calcoli comuni alle schermate ---------------- */
  /* Debito lasciato dalla nutrizione enterale (scheda Enterale del paziente) */
  function deficitNE(p, c) {
    const s = p.drafts && p.drafts.enterale;
    if (!s || !s.prodottoId) return null;
    const ne = C.enterale(c, s);
    return { ne, kcal: Math.max(0, c.kcal - ne.kcalTot), n: Math.max(0, c.nRichiesto - ne.n) };
  }
  const suDebito = (c, d) => ({ ...c, kcal: d.kcal, nRichiesto: d.n, nBilancio: d.n });

  /* Risultato di una prescrizione con le bozze del paziente (usato da mista, stampa, relazione) */
  function risultato(tipo, p, c) {
    const dr = (p.drafts && p.drafts[tipo]) || {};
    const def = dr.integraNE ? deficitNE(p, c) : null;
    if (tipo === 'commerciale') return C.npCommerciale(def ? suDebito(c, def) : c, dr);
    if (tipo === 'standard') return C.npStandard(def ? suDebito(c, def) : c, dr);
    if (tipo === 'personalizzata') return C.npPersonalizzata(c, dr, def);
    if (tipo === 'enterale') return C.enterale(c, dr);
    if (tipo === 'mista') {
      const tipoNP = TIPI_NP.includes(dr.tipoNP) ? dr.tipoNP : 'commerciale';
      const npR = risultato(tipoNP, p, c);
      const neD = p.drafts && p.drafts.enterale;
      const ne = neD && neD.prodottoId ? C.enterale(c, neD) : null;
      return Object.assign(C.mista(c, C.riassuntoNP(tipoNP, npR), ne), { tipoNP, npR, integraNE: !!((p.drafts || {})[tipoNP] || {}).integraNE });
    }
    return null;
  }

  /* ---------------- Componenti ---------------- */
  const fid = (path) => 'f_' + path.replace(/[^a-zA-Z0-9]/g, '_');
  const help = (t) => `<details class="help"><summary aria-label="Spiegazione e formula">?</summary><div class="help-pop">${t}</div></details>`;
  const vuoto = (v) => v == null || String(v).trim() === '';

  function field(path, label, o = {}) {
    // o.def: valore che il calcolo usa quando il campo è vuoto (un menu mostra quello, non la prima voce)
    const raw = getPath(cur(), path);
    const val = (vuoto(raw) && o.def != null ? o.def : raw) ?? '';
    const id = fid(path);
    const rr = o.rerender ? ' data-rerender' : '';
    const req = o.req ? ' aria-required="true"' : '';
    let ctrl;
    if (o.options) {
      ctrl = `<select id="${id}" data-k="${path}"${rr}${req}>${o.options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    } else if (o.textarea) {
      ctrl = `<textarea id="${id}" data-k="${path}" rows="${o.rows || 3}" placeholder="${esc(o.ph ?? '')}">${esc(val)}</textarea>`;
    } else {
      const type = o.type || 'text';
      const im = o.num ? ' inputmode="decimal" autocomplete="off"' : '';
      ctrl = `<input id="${id}" type="${type}"${im} data-k="${path}" value="${esc(val)}" placeholder="${esc(o.ph ?? '')}"${o.phOut ? ` data-ph="${o.phOut}"` : ''}${rr}${req}>`;
    }
    const miss = o.req && vuoto(val) ? ' is-missing' : '';
    return `<div class="field${o.cls ? ' ' + o.cls : ''}${o.num ? ' is-num' : ''}${miss}"${o.req ? ' data-req' : ''}><div class="lbl"><label for="${id}">${label}${o.req ? '<span class="req" title="Campo indispensabile">*</span>' : ''}</label>${o.help ? help(o.help) : ''}</div><div class="ctrl">${ctrl}${o.unit ? `<span class="unit">${o.unit}</span>` : ''}</div>${o.note ? `<small class="fnote">${o.note}</small>` : ''}</div>`;
  }

  function seg(path, label, options, o = {}) {
    const raw = getPath(cur(), path);
    const val = vuoto(raw) ? o.def : raw;
    const name = fid(path);
    const miss = o.req && vuoto(val) ? ' is-missing' : '';
    return `<div class="field seg-field${o.cls ? ' ' + o.cls : ''}${miss}"${o.req ? ' data-req' : ''}><div class="lbl"><span>${label}${o.req ? '<span class="req" title="Campo indispensabile">*</span>' : ''}</span>${o.help ? help(o.help) : ''}</div>
      <div class="seg" role="radiogroup" aria-label="${esc(label)}">${options.map(([v, l]) => `<label class="seg-opt"><input type="radio" name="${name}" data-k="${path}" value="${esc(v)}"${String(v) === String(val) ? ' checked' : ''}${o.rerender ? ' data-rerender' : ''}><span>${l}</span></label>`).join('')}</div></div>`;
  }
  /* come seg, ma per una preferenza dell'interfaccia e non per un dato del paziente */
  const segUi = (key, label, options, val) => `<div class="field seg-field"><div class="lbl"><span>${label}</span></div><div class="seg" role="radiogroup" aria-label="${esc(label)}">${options.map(([v, l]) => `<label class="seg-opt"><input type="radio" name="ui_${key}" data-ui="${key}" value="${esc(v)}"${v === val ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div></div>`;

  const check = (path, label, o = {}) => `<label class="check"><input type="checkbox" data-k="${path}"${getPath(cur(), path) ? ' checked' : ''}${o.rerender ? ' data-rerender' : ''}><span>${label}</span></label>`;

  /* valore calcolato */
  const ro = (label, key, unit = '', o = {}) => `<div class="ro${o.big ? ' ro-big' : ''}${o.cls ? ' ' + o.cls : ''}"><span class="lbl">${label}${o.help ? help(o.help) : ''}</span><span class="val"><b class="num" data-o="${key}">—</b>${unit ? `<i class="unit">${unit}</i>` : ''}</span></div>`;
  /* valore già noto al momento del disegno (schermate senza update) */
  const roV = (label, val, unit = '') => `<div class="ro"><span class="lbl">${label}</span><span class="val"><b class="num">${esc(val)}</b>${unit ? `<i class="unit">${unit}</i>` : ''}</span></div>`;
  const out = (key, tag = 'div', cls = '') => `<${tag} data-o="${key}"${cls ? ` class="${cls}"` : ''}></${tag}>`;

  function fill(root, map) {
    for (const k in map) root.querySelectorAll(`[data-o="${k}"]`).forEach((el) => { el.innerHTML = map[k]; });
  }
  function placeholders(root, map) {
    for (const k in map) root.querySelectorAll(`[data-ph="${k}"]`).forEach((el) => { el.placeholder = map[k]; });
  }

  const SEV = { alto: ['crit', 'Critico'], medio: ['warn', 'Attenzione'], info: ['note', 'Nota'] };
  const ICON = {
    crit: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 6v3.6M8 11.6v.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    warn: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.6v4.2M8 11v.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    note: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 7.2v4.2M8 4.8v.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    ok: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3.2 3L13 4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };
  function alarms(list) {
    if (!list || !list.length) return `<div class="alarm ok"><span class="ico">${ICON.ok}</span><div><b>Nessun allarme</b><span>Tutti i parametri controllati sono nei limiti.</span></div></div>`;
    const order = { alto: 0, medio: 1, info: 2 };
    return list.slice().sort((a, b) => order[a[0]] - order[b[0]]).map(([s, t]) => {
      const [cls, lab] = SEV[s];
      return `<div class="alarm ${cls}"><span class="ico">${ICON[cls]}</span><div><b>${lab}</b><span>${esc(t)}</span></div></div>`;
    }).join('');
  }
  const alarmCount = (list) => {
    const c = (list || []).filter((a) => a[0] === 'alto').length, w = (list || []).filter((a) => a[0] === 'medio').length;
    return c ? `<span class="pill crit">${c} critic${c === 1 ? 'o' : 'i'}</span>` : w ? `<span class="pill warn">${w} da verificare</span>` : '<span class="pill ok">Nei limiti</span>';
  };

  function balance(label, a, aLab, b, bLab, unit, dec) {
    const d = b - a;
    const cls = unit === 'g' ? stBilN(d) : stKcal(b, a);
    return `<div class="bal"><div class="bal-h">${label}</div>
      <div class="bal-r"><span>${aLab}</span><b class="num">${fmt(a, dec)}</b></div>
      <div class="bal-r"><span>${bLab}</span><b class="num">${fmt(b, dec)}</b></div>
      <div class="bal-t ${cls}"><span>Bilancio</span><b class="num">${segno(d, dec)} <i>${unit}</i></b></div></div>`;
  }

  const panel = (title, body, o = {}) => `<section class="panel${o.cls ? ' ' + o.cls : ''}"${o.id ? ` id="${o.id}"` : ''}>${title ? `<header class="panel-h"><h3>${title}</h3>${o.aside || ''}</header>` : ''}<div class="panel-b">${body}</div></section>`;
  /* riquadro per esperti: chiuso nella vista essenziale, aperto con "Vista completa" */
  const more = (title, body, o = {}) => `<details class="more"${state.ui.espanso || o.open ? ' open' : ''}><summary><span>${title}</span><small>${o.hint || 'per esperti'}</small></summary><div class="more-b">${body}</div></details>`;

  function pageHead(title, sub, actions = '') {
    return `<div class="page-h"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
  }

  /* schede a tab: le sezioni restano tutte nella pagina, si mostra solo quella attiva.
     Con "Vista completa" si vedono tutte, una sotto l'altra; i pulsanti in alto portano alla sezione. */
  function tabs(route, list) {
    if (state.ui.espanso) {
      return `<div class="tabbed is-full" data-route="${route}"><nav class="tabs" aria-label="Vai alla sezione"><span class="tabs-l" aria-hidden="true">Vai a</span>${list.map(([id, l], i) => `<button type="button" class="tab" data-act="jump" data-pane="pane_${id}"><span class="tab-n">${i + 1}</span>${l}</button>`).join('')}</nav>` +
        list.map(([id, l, body], i) => `<section class="tabpane" id="pane_${id}" data-pane="${id}" aria-labelledby="ph_${id}"><h2 class="pane-h" id="ph_${id}"><span class="tab-n">${i + 1}</span>${l}</h2>${body}</section>`).join('') + '</div>';
    }
    const scelta = state.ui.tab[route];
    const act = list.some((t) => t[0] === scelta) ? scelta : list[0][0];
    return `<div class="tabbed"><div class="tabs" role="tablist" aria-label="Sezioni della scheda">${list.map(([id, l], i) => `<button type="button" role="tab" class="tab${id === act ? ' is-active' : ''}" id="tab_${id}" aria-controls="pane_${id}" aria-selected="${id === act}" tabindex="${id === act ? 0 : -1}" data-act="tab" data-route="${route}" data-tab="${id}"><span class="tab-n">${i + 1}</span>${l}</button>`).join('')}</div>` +
      list.map(([id, , body]) => `<div class="tabpane" role="tabpanel" id="pane_${id}" aria-labelledby="tab_${id}" data-pane="${id}"${id === act ? '' : ' hidden'}>${body}</div>`).join('') + '</div>';
  }

  /* indicatori sempre visibili in cima alle prescrizioni */
  const stKcal = (tot, target) => { const d = Math.abs(tot - target) / (target || 1); return d <= 0.1 ? 'ok' : d <= 0.2 ? 'warn' : 'crit'; };
  const stBilN = (d) => (d >= -1 ? (d > 6 ? 'warn' : 'ok') : d >= -3 ? 'warn' : 'crit');
  const stSoglia = (v, warn, crit) => (v > crit ? 'crit' : v > warn ? 'warn' : 'ok');
  const ind = (k, l, u, h) => `<div class="ind" data-ind="${k}"><span class="ind-l">${l}${h ? help(h) : ''}</span><span class="ind-v"><b class="num" data-o="ind_${k}">—</b>${u ? `<i>${u}</i>` : ''}</span><span class="ind-s" data-o="inds_${k}"></span></div>`;
  function setInd(root, k, val, st, note) {
    const el = root.querySelector(`[data-ind="${k}"]`); if (!el) return;
    el.className = 'ind ' + (st || '');
    el.querySelector(`[data-o="ind_${k}"]`).innerHTML = val;
    el.querySelector(`[data-o="inds_${k}"]`).textContent = note || '';
  }
  const indicatoriNP = () => `<div class="ind-strip" aria-label="Indicatori principali">
    ${ind('kcal', 'Calorie', 'kcal/die', 'Kcal totali somministrate confrontate con la quota calorica richiesta (o con il debito lasciato dalla nutrizione enterale). Verde entro ±10%, giallo entro ±20%.')}
    ${ind('azoto', 'Azoto', 'g/die', 'Azoto somministrato (g) e bilancio con l’azoto escreto. 1 g di azoto = 6,25 g di proteine.')}
    ${ind('gir', 'Glucosio', 'mg/kg/min', 'Ossidazione del glucosio = glucosio (mg) / (peso × 1.440 minuti). Consigliato ≤ 4 nel critico, massimo 5.')}
    ${ind('lip', 'Lipidi', 'g/kg/die', 'Lipidi totali (compreso il propofol) per kg. In fase iniziale non superare 1,1 g/kg/die; massimo 2.')}
    ${ind('osm', 'Osmolarità', 'mOsm/L', 'Sopra 850 mOsm/L la soluzione va infusa in vena centrale.')}
  </div>`;
  function indNP(root, r, target, nRif, nTot) {
    const dk = r.kcalTot - target, dn = nTot - nRif;
    setInd(root, 'kcal', fmt(r.kcalTot, 0), stKcal(r.kcalTot, target), `${segno(dk, 0)} rispetto a ${fmt(target, 0)}`);
    setInd(root, 'azoto', fmt(nTot, 2), stBilN(dn), `bilancio ${segno(dn, 2)} g`);
    setInd(root, 'gir', fmt(r.ossG, 2), stSoglia(r.ossG, 4, 5), r.ossG > 5 ? 'oltre il massimo' : r.ossG > 4 ? 'sopra 4' : 'nei limiti');
    setInd(root, 'lip', fmt(r.lipKg, 2), stSoglia(r.lipKg, D.LIPIDI_KG_INIZIALE, 2), r.lipKg > 2 ? 'oltre il massimo' : r.lipKg > D.LIPIDI_KG_INIZIALE ? 'sopra 1,1' : 'nei limiti');
    const per = r.osm > D.OSM_LIMITE_PERIFERICA;
    setInd(root, 'osm', fmt(r.osm, 0), per ? 'note' : 'ok', per ? 'vena centrale' : 'anche periferica');
  }

  function saveBar(tipo, o = {}) {
    return `<div class="savebar">
      ${field(`drafts.${tipo}.giorni`, 'Durata prescrizione', { num: true, unit: 'giorni', ph: '7', cls: 'w-s' })}
      ${o.scadenza ? field(`drafts.${tipo}.scadenza`, 'Data scadenza prescrizione', { type: 'date', cls: 'w-s' }) : ''}
      <div class="savebar-b">
        <button class="btn primary" data-act="save-plan" data-tipo="${tipo}">Salva prescrizione</button>
        <button class="btn" data-act="print-tipo" data-tipo="${tipo}">Foglio per la farmacia</button>
        <button class="btn ghost" data-act="reset-draft" data-tipo="${tipo}">Ripristina valori proposti</button>
      </div>
    </div>`;
  }

  /* "Integra la nutrizione enterale": la NP copre solo il debito lasciato dalla scheda Enterale */
  const neToggle = (tipo) => panel('', `<div class="mode-row">${check(`drafts.${tipo}.integraNE`, 'Integra la nutrizione enterale in corso: la NP copre solo il debito')}${help('Si legge la scheda Enterale del paziente: kcal e azoto della NE vengono sottratti dal fabbisogno e la NP copre solo ciò che manca. È il modo di prescrivere la NA mista partendo dalla parenterale.')}<span data-o="neInfo" class="hint"></span></div>`, { cls: 'slim' });
  function neInfo(p, c, s) {
    if (!s.integraNE) return '';
    const d = deficitNE(p, c);
    if (!d) return 'Scheda Enterale non compilata: apri “Enterale” e scegli un prodotto.';
    return `NE ${fmt(d.ne.kcalTot, 0)} kcal e ${fmt(d.ne.n, 2)} g N: la NP copre <b>${fmt(d.kcal, 0)} kcal</b> e <b>${fmt(d.n, 2)} g N</b>.`;
  }

  /* vitamine e oligoelementi in sacca (comuni a tutte le NP) */
  const OPT_FREQ = [['', 'Ogni giorno'], ['alterni', 'A giorni alterni'], ['bisettimanale', 'Due volte a settimana']];
  function vitBlock(tipo) {
    const d = `drafts.${tipo}.vit.`;
    return `<p class="hint">Ciò che si aggiunge in sacca conta nel volume finale. Se non scrivi il volume si usa quello della confezione.</p>
      <div class="grid g3">
        ${field(d + 'oligo', 'Oligoelementi', { options: D.oligoelementi })}
        ${field(d + 'oligoMl', 'Volume', { num: true, unit: 'ml', phOut: 'vit_oligo' })}
        ${field(d + 'frequenza', 'Frequenza', { options: OPT_FREQ })}
        ${field(d + 'p1', 'Polivitaminico 1', { options: D.vitamine })}
        ${field(d + 'p1Ml', 'Volume', { num: true, unit: 'ml', phOut: 'vit_p1' })}
        <div class="grid-gap"></div>
        ${field(d + 'p2', 'Polivitaminico 2', { options: D.vitamine })}
        ${field(d + 'p2Ml', 'Volume', { num: true, unit: 'ml', phOut: 'vit_p2' })}
        <div class="grid-gap"></div>
        ${field(d + 'altre', 'Altre vitamine', { cls: 'span2', ph: 'es. tiamina 100 mg e.v. prima di iniziare' })}
      </div>
      <div class="ro-grid">${ro('Volume in sacca', 'vitMl', 'ml')}${ro('Frequenza', 'vitFreq')}</div>`;
  }
  function vitFill(s, map, ph) {
    const v = C.vitamine(s.vit), x = s.vit || {};
    const conf = (lista, id) => { const e = lista.find((r) => r[0] === id); return e && e[2] ? fmt(e[2], 0) : '—'; };
    ph.vit_oligo = conf(D.oligoelementi, x.oligo); ph.vit_p1 = conf(D.vitamine, x.p1); ph.vit_p2 = conf(D.vitamine, x.p2);
    map.vitMl = fmt(v.ml, 0);
    map.vitFreq = (OPT_FREQ.find((f) => f[0] === (x.frequenza || '')) || OPT_FREQ[0])[1];
  }
  function farmaciBlock(tipo) {
    return `<p class="hint">Farmaci da somministrare a parte, fuori dalla sacca: compaiono nel foglio per la farmacia e nella relazione.</p>
      <div class="grid g2">${D.farmaciExtra.map(([id, l]) => field(`drafts.${tipo}.fx.${id}`, l, { ph: 'dose, via e frequenza (vuoto = no)' })).join('')}</div>`;
  }
  const farmaciTesto = (s) => D.farmaciExtra.filter(([id]) => s.fx && !vuoto(s.fx[id]) && !/^no$/i.test(String(s.fx[id]).trim())).map(([id, l]) => `${l}: ${s.fx[id]}`);

  /* tabella dei sali (NP standard e personalizzata) */
  function saliTable(tipo) {
    const s = draft(tipo);
    return `<div class="table-wrap"><table class="tbl compact sali"><thead><tr><th>Sale</th><th class="num">mEq/ml ${help('Concentrazione della fiala: si può cambiare se il prodotto in uso è diverso.')}</th><th class="num">mEq</th><th class="num">ml</th><th class="num">mmol</th><th class="num">mOsm</th></tr></thead><tbody>${D.sali.map((x) => `<tr><th>${x.label}${x.organico ? ' <small>(fosforo organico)</small>' : ''}</th>
      <td><input class="cell s" type="text" inputmode="decimal" data-k="drafts.${tipo}.conc_${x.id}" value="${esc(s['conc_' + x.id] ?? '')}" placeholder="${fmt(x.mEqMl, 3)}" aria-label="${x.label}: mEq per ml"></td>
      <td><input class="cell" type="text" inputmode="decimal" data-k="drafts.${tipo}.sale_${x.id}" value="${esc(s['sale_' + x.id] ?? '')}" data-ph="sale_${x.id}" aria-label="${x.label}: mEq da aggiungere"></td>
      <td class="num" data-o="ml_${x.id}">—</td><td class="num" data-o="mmol_${x.id}">—</td><td class="num" data-o="osm_${x.id}">—</td></tr>`).join('')}
      <tr class="tot"><th>Totale</th><td></td><td></td><td class="num" data-o="ml_tot">—</td><td></td><td class="num" data-o="osm_tot">—</td></tr></tbody></table></div>
      <p class="hint">Casella vuota = valore proposto (in grigio). Scrivi 0 per non aggiungere quel sale. Per i sali di fosfato le mmol sono di fosforo.</p>`;
  }
  function saliFill(r, map, ph) {
    r.saliRighe.forEach((s) => {
      map['ml_' + s.id] = fmt(s.ml, 1);
      map['mmol_' + s.id] = s.fosfato ? `${fmt(s.pMmol, 2)} <small>P</small>` : fmt(s.mmol, 2);
      map['osm_' + s.id] = fmt(s.mOsm, 0);
      ph['sale_' + s.id] = fmt(r.saliTeorici[s.id] || 0, 1);
    });
    map.ml_tot = fmt(r.volSali, 1);
    map.osm_tot = fmt(r.saliRighe.reduce((a, s) => a + s.mOsm, 0), 0);
  }
  const ioniBlock = () => `<div class="ro-grid">${ro('Sodio', 'io_Na', 'mEq')}${ro('Potassio', 'io_K', 'mEq')}${ro('Calcio', 'io_Ca', 'mEq')}${ro('Magnesio', 'io_Mg', 'mEq')}
    ${ro('Fosfato inorganico', 'io_HPO4', 'mmol', { help: 'Fosforo da potassio fosfato: mEq / 1,8.' })}${ro('Fosforo organico', 'io_Porg', 'mmol', { help: 'Fosforo da fruttosio 1,6-difosfato: non precipita con il calcio.' })}${ro('Cloro', 'io_Cl', 'mEq')}${ro('Acetato', 'io_Ac', 'mEq')}</div>
    <div class="sid" data-o="sid"></div>`;
  function ioniFill(r, map) {
    const io = r.ioni;
    Object.assign(map, {
      io_Na: fmt(io.Na, 1), io_K: fmt(io.K, 1), io_Ca: fmt(io.Ca, 1), io_Mg: fmt(io.Mg, 1), io_HPO4: fmt(io.HPO4, 2), io_Porg: fmt(io.Porg, 2), io_Cl: fmt(io.Cl, 1), io_Ac: fmt(io.Ac, 1),
      sid: `<span>SID = Na + K + Ca + Mg − Cl ${help('Strong Ion Difference della miscela. Se è positiva la soluzione tende ad alcalinizzare, se è negativa ad acidificare. Si corregge scambiando cloruri e acetati.')}</span><b class="num">${fmt(io.sid, 1)} mEq</b><span class="pill ${io.sid > 0 ? 'ok' : 'warn'}">${io.effetto}</span>`,
    });
  }
  const q3 = (x) => String(+x.toFixed(3)).replace('.', ',');
  const legendaQR = () => `<table class="tbl compact qr-leg"><thead><tr><th>QR</th><th>Significato</th></tr></thead><tbody>${D.legendaQR.map(([a, b, l]) => `<tr data-qr="${esc(l)}"><td class="num">${q3(a)} – ${b > 1 ? '1' : q3(b)}</td><td>${l}</td></tr>`).join('')}</tbody></table>`;

  /* ---------------- Grafici SVG (nessuna libreria) ---------------- */
  function lineChart(pts, o) {
    const W = 320, H = 150, L = 40, R = 14, T = 14, B = 26;
    const xs = pts.map((p) => +new Date(p.x)), ys = pts.map((p) => p.y);
    let lo = Math.min(...ys, o.min ?? Infinity), hi = Math.max(...ys, o.max ?? -Infinity);
    if (lo === hi) { lo -= 1; hi += 1; }
    const padY = (hi - lo) * 0.12; lo -= padY; hi += padY;
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const sx = (x) => xs.length === 1 || x1 === x0 ? (L + W - R) / 2 : L + (x - x0) / (x1 - x0) * (W - L - R);
    const sy = (y) => T + (hi - y) / (hi - lo) * (H - T - B);
    const ticks = [lo + padY, (lo + hi) / 2, hi - padY];
    const dec = (hi - lo) < 10 ? 1 : 0;
    let g = '';
    if (o.min != null && o.max != null) {
      const a = sy(Math.min(o.max, hi)), b = sy(Math.max(o.min, lo));
      g += `<rect x="${L}" y="${a}" width="${W - L - R}" height="${Math.max(0, b - a)}" class="ch-band"/>`;
    }
    ticks.forEach((t) => { g += `<line x1="${L}" x2="${W - R}" y1="${sy(t)}" y2="${sy(t)}" class="ch-grid"/><text x="${L - 6}" y="${sy(t) + 3.5}" class="ch-tick" text-anchor="end">${fmt(t, dec)}</text>`; });
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(+new Date(p.x)).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
    g += `<path d="${d}" class="ch-line"/>`;
    pts.forEach((p, i) => {
      const cx = sx(+new Date(p.x)), cy = sy(p.y);
      g += `<circle cx="${cx}" cy="${cy}" r="${i === pts.length - 1 ? 5 : 4}" class="ch-dot${i === pts.length - 1 ? ' last' : ''}"/>`;
      g += `<circle cx="${cx}" cy="${cy}" r="14" class="ch-hit" data-tip="${esc(`${dataIt(p.x)} · ${fmt(p.y, o.dec ?? 1)} ${o.unit}`)}"/>`;
    });
    const fd = (x) => new Date(x).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
    g += `<text x="${sx(x0)}" y="${H - 8}" class="ch-tick" text-anchor="${xs.length === 1 ? 'middle' : 'start'}">${fd(x0)}</text>`;
    if (xs.length > 1) g += `<text x="${sx(x1)}" y="${H - 8}" class="ch-tick" text-anchor="end">${fd(x1)}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(o.label)}">${g}</svg>`;
  }
  function barsH(rows, o = {}) {
    const max = Math.max(1, ...rows.map((r) => r.v));
    return `<div class="hbars">${rows.map((r) => `<div class="hbar" data-tip="${esc(`${r.l}: ${r.v} ${o.unit || ''}`)}"><span class="hbar-l">${esc(r.l)}</span><span class="hbar-t"><span class="hbar-f" style="width:${(r.v / max * 100).toFixed(1)}%"></span></span><b class="num">${r.v}</b></div>`).join('')}</div>`;
  }
  function columns(rows, o = {}) {
    const W = 1000, H = 230, L = 34, R = 8, T = 14, B = 26;
    const max = Math.max(1, ...rows.map((r) => r.v));
    const nice = Math.ceil(max / 5) * 5;
    const bw = (W - L - R) / rows.length;
    let g = '';
    [0, nice / 2, nice].forEach((t) => { const y = T + (1 - t / nice) * (H - T - B); g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="ch-grid"/><text x="${L - 6}" y="${y + 3.5}" class="ch-tick" text-anchor="end">${t}</text>`; });
    rows.forEach((r, i) => {
      const h = r.v / nice * (H - T - B), x = L + i * bw + bw * 0.18, w = bw * 0.64, y = H - B - h;
      if (h > 0) g += `<path d="M${x},${H - B}V${y + 3}q0,-3 3,-3h${w - 6}q3,0 3,3V${H - B}z" class="ch-col"/>`;
      g += `<rect x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}" class="ch-hitr" data-tip="${esc(`${r.full || r.l}: ${r.v} ${o.unit || ''}`)}"/>`;
      g += `<text x="${L + i * bw + bw / 2}" y="${H - 10}" class="ch-tick" text-anchor="middle">${esc(r.l)}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(o.label || '')}">${g}</svg>`;
  }

  /* =====================================================================
     SCHERMATE
     ===================================================================== */
  const views = {};

  /* ---------- Inizio (come lo schema d'uso di Ayrton) ---------- */
  views.inizio = {
    title: 'Inizio', noPatient: true,
    render() {
      const p = cur(), v = p.valutazione || {};
      const step = (n, t, d, links) => `<li class="flow-step"><span class="flow-n">${n}</span><div><h3>${t}</h3><p>${d}</p><div class="flow-links">${links.map(([r, l]) => `<a href="#${r}" class="chip">${l}</a>`).join('')}</div></div></li>`;
      return `
      <section class="hero">
        <div class="hero-txt">
          <p class="eyebrow">Nutrizione artificiale · Ayrton 2.11 sul web</p>
          <h1>Dalla valutazione del paziente alla sacca, con il calcolo che si aggiorna mentre scrivi.</h1>
          <p class="lead">Tutti i campi e le formule di Ayrton, riorganizzati: l’essenziale in vista, i dettagli per esperti a un clic, la formula di ogni numero nel punto interrogativo.</p>
          <div class="entries">
            <button class="entry" data-act="new-patient"><b>Nuovo paziente</b><span>Anagrafica → nuova scheda nutrizionale</span></button>
            <a class="entry" href="#pazienti"><b>Archivio pazienti</b><span>${state.patients.length} schede · cerca e apri</span></a>
            <a class="entry is-main" href="#valutazione"><b>Ultima scheda utilizzata</b><span>${esc(p.cognome)} ${esc(p.nome)}${v.nScheda ? ` · scheda ${esc(v.nScheda)}` : ''}</span></a>
          </div>
        </div>
        <div class="hero-demo" aria-hidden="true">${heroDemo()}</div>
      </section>

      <div class="cols-2 home-cols">
        ${panel('Il percorso, come in Ayrton', `<ol class="flow">
          ${step(1, 'Scheda anagrafica', 'Dati del paziente e del ricovero. I campi con l’asterisco rosso sono indispensabili per i calcoli.', [['anagrafica', 'Anagrafica'], ['pazienti', 'Pazienti']])}
          ${step(2, 'Scheda paziente', 'Antropometria, azoto escreto, fabbisogno calorico (calcolato, misurato o arbitrario). Si chiude scegliendo il supporto nutrizionale.', [['valutazione', 'Scheda paziente']])}
          ${step(3, 'Prescrizione', 'Sacca commerciale, standard, personalizzata, enterale o mista: ognuna con elettroliti, integrazioni, bilancio calorico e azotato.', [['commerciale', 'NP comm.'], ['standard', 'NP std'], ['personalizzata', 'NP pers.'], ['enterale', 'Enterale'], ['mista', 'Mista']])}
          ${step(4, 'Farmacia e monitoraggio', 'Foglio per la farmacia con la sequenza di preparazione, esami nel tempo e indici prognostici.', [['stampa', 'Foglio farmacia'], ['andamento', 'Esami']])}
          ${step(5, 'Documenti e statistiche', 'Relazione da copiare nella lettera di dimissione, consuntivi e richieste alla farmacia.', [['relazione', 'Relazione'], ['statistiche', 'Statistiche']])}
        </ol>`)}
        ${panel('Come leggere le schermate', `<ul class="diff">
          <li><b>Verde, giallo, rosso.</b> Gli indicatori in cima alle prescrizioni dicono a colpo d’occhio se calorie, azoto, glucosio, lipidi e osmolarità sono nei limiti.</li>
          <li><b>Il punto interrogativo</b> accanto a ogni valore calcolato mostra la formula usata e i valori di riferimento.</li>
          <li><b>Le caselle con il valore in grigio</b> usano già la proposta del programma: scrivi solo se vuoi cambiarla.</li>
          <li><b>Le sezioni “per esperti”</b> (conversioni, osmolarità per componente, SID, QR…) sono chiuse: si aprono con un clic o tutte insieme con “Vista completa” nella barra laterale.</li>
          <li><b>Formule verificate.</b> Tutti i calcoli stanno in <code>calc.js</code>; oltre 200 controlli automatici (<code>test.js</code>) li confrontano con i numeri delle schermate di Ayrton.</li>
        </ul>
        <p class="fine">Prototipo dimostrativo. Prodotti e valori del prontuario sono generici, le formule sono ricostruite dagli screenshot di Ayrton 2.11.26: non usare per decisioni cliniche. I dati restano solo in questo browser.</p>`)}
      </div>`;
    },
  };

  function heroDemo() {
    const p = cur(), c = C.contesto(p);
    if (!c.valido) return '';
    const sup = (p.valutazione || {}).supporto;
    const tipo = TIPI_NP.includes(sup) ? sup : 'personalizzata';
    const r = risultato(tipo, p, c);
    const nome = tipo === 'commerciale' ? r.bag.nome : tipo === 'standard' ? r.st.nome : 'NP personalizzata';
    const n = tipo === 'personalizzata' ? r.nCorr : r.n;
    const bar = (lab, v, max, unit, lim) => `<div class="hd-row"><span>${lab}</span><span class="hd-track"><span class="hd-fill${v > lim ? ' over' : ''}" style="width:${Math.min(100, v / max * 100)}%"></span><span class="hd-lim" style="left:${lim / max * 100}%"></span></span><b class="num">${fmt(v, 2)}</b><i>${unit}</i></div>`;
    return `<div class="hd-card">
      <div class="hd-top"><span>${esc(p.cognome)} ${esc(p.nome)}</span><span class="num">${fmt(c.kcal, 0)} kcal · ${fmt(c.nRichiesto, 2)} g N</span></div>
      <div class="hd-bag">${esc(nome)}</div>
      ${bar('Glucosio', r.ossG, 6, 'mg/kg/min', 4)}
      ${bar('Lipidi', r.lipKg, 2.5, 'g/kg/die', D.LIPIDI_KG_INIZIALE)}
      ${bar('Azoto', n / c.peso, 0.4, 'g/kg/die', 0.35)}
      <div class="hd-foot"><span>Bilancio calorico <b class="num">${segno(r.bilKcal, 0)}</b></span><span>Bilancio N <b class="num">${segno(r.bilN, 2)}</b></span></div>
    </div>`;
  }

  /* ---------- Pazienti ---------- */
  let filtro = '', confermaElimina = null;
  views.pazienti = {
    title: 'Pazienti', noPatient: true,
    render() {
      return pageHead('Archivio pazienti', `${state.patients.length} schede in archivio`, `<button class="btn primary" data-act="new-patient">Nuovo paziente</button>`) +
        `<div class="toolbar"><div class="field search"><div class="ctrl"><input id="q" type="search" placeholder="Cerca per cognome, codice, scheda, reparto o patologia" value="${esc(filtro)}" aria-label="Cerca paziente"></div></div></div>` +
        out('lista', 'div', 'table-wrap panel');
    },
    update(root) {
      const q = filtro.toLowerCase();
      const rows = state.patients.filter((p) => !q || [p.cognome, p.nome, p.codice, p.reparto, p.patologia, p.valutazione?.nScheda].join(' ').toLowerCase().includes(q));
      const tr = rows.map((p) => {
        const e = C.eta(p.dataNascita), pl = state.plans.filter((x) => x.patientId === p.id), v = p.valutazione || {};
        return `<tr class="${p.id === state.currentId ? 'is-cur' : ''}">
          <td class="num">${esc(p.codice)}</td>
          <td><a href="#valutazione" data-act="open-patient" data-id="${p.id}" class="strong">${esc(p.cognome)} ${esc(p.nome)}</a><br><small>${esc(p.sesso)} · ${e ? e.anni + ' anni' : '—'}</small></td>
          <td class="num">${esc(v.nScheda || '—')}</td><td>${dataIt(v.dataInizio)}</td>
          <td>${esc(p.reparto)}</td><td class="wrap">${esc(p.patologia)}</td>
          <td>${v.supporto ? `<span class="tag">${esc(SUPPORTI[v.supporto] || v.supporto)}</span>` : '<span class="tag t-miss">da scegliere</span>'}</td>
          <td class="num">${pl.length}</td><td>${v.inTrattamento === 'no' ? 'No' : 'Sì'}</td>
          <td class="actions">${confermaElimina === p.id
            ? `<button class="btn small danger" data-act="del-patient" data-id="${p.id}">Conferma eliminazione</button><button class="btn small ghost" data-act="del-cancel">Annulla</button>`
            : `<button class="btn small" data-act="dup-patient" data-id="${p.id}">Duplica</button><button class="btn small ghost" data-act="del-ask" data-id="${p.id}">Elimina</button>`}</td></tr>`;
      }).join('');
      fill(root, { lista: `<table class="tbl"><thead><tr><th>Codice</th><th>Paziente</th><th>Scheda</th><th>Data scheda</th><th>Reparto</th><th>Patologia</th><th>Supporto</th><th>Prescr.</th><th>In tratt.</th><th></th></tr></thead><tbody>${tr || '<tr><td colspan="10" class="empty">Nessun paziente corrisponde alla ricerca.</td></tr>'}</tbody></table>` });
    },
  };

  /* ---------- Scheda anagrafica ---------- */
  const TER = [['nessuna', 'Nessuna'], ['effettuata', 'Effettuata'], ['da effettuarsi', 'Da effettuarsi'], ['in corso', 'In corso']];
  const TIPI_DOC = [['referto', 'Referto'], ['lettera', 'Lettera di dimissione'], ['consenso', 'Consenso informato'], ['strumentale', 'Esame strumentale'], ['altro', 'Altro']];
  views.anagrafica = {
    title: 'Scheda anagrafica',
    render() {
      const p = cur();
      return pageHead('Scheda anagrafica', `Codice ${esc(p.codice)} · data scheda ${dataIt(p.valutazione?.dataInizio)} · È indispensabile compilare i campi con l’asterisco rosso.`) +
      `<div class="cols-main">
        <div class="stack">
        ${panel('Dati principali', `<div class="grid g4">
          ${field('cognome', 'Cognome', { req: true })}${field('nome', 'Nome', { req: true })}
          ${field('dataNascita', 'Data di nascita', { type: 'date', req: true, help: 'Per i pazienti in età pediatrica i fabbisogni vanno calcolati con le tabelle ESPGHAN/ESPEN 2018: le formule dell’adulto (Harris-Benedict, Cockcroft-Gault) non valgono. I valori pediatrici degli elettroliti sono nella NP personalizzata.' })}
          ${seg('sesso', 'Sesso', [['M', 'M'], ['F', 'F']], { req: true })}
          ${field('altezza', 'Altezza', { num: true, unit: 'cm', req: true })}
          ${field('pesoAttuale', 'Peso attuale', { num: true, unit: 'kg', req: true })}
          ${field('pesoAbituale', 'Peso abituale', { num: true, unit: 'kg', req: true })}
          ${seg('taglia', 'Taglia', D.taglie.map((t) => [t.id, t.label]), { req: true, help: 'Serve per il peso desiderabile: peso ideale di Lorentz × fattore della taglia (esile 0,918, media 0,972, robusta 1,049; ricavati dalle schermate di Ayrton, “ALIC mod.”).' })}
        </div>
        <div class="ro-grid">${ro('Età relativa (alla data della scheda)', 'etaRel')}${ro('Età oggi', 'etaOggi')}${ro('BMI', 'bmi', 'kg/m²')}${ro('Peso desiderabile', 'pd', 'kg')}</div>`)}
        ${tabs('anagrafica', [
          ['scheda', 'Scheda', `<div class="grid g2">
              ${field('asl', 'ASL / AO')}${field('codSanitario', 'Codice sanitario')}
              ${field('presidio', 'Presidio')}${field('reparto', 'Reparto', { req: true })}
              ${field('medicoBase', 'Medico di base')}${field('patologia', 'Patologia', { req: true })}
              ${field('emogruppo', 'Emogruppo')}${field('allergie', 'Allergie, note')}
              ${field('patologieConcomitanti', 'Patologie concomitanti', { textarea: true, rows: 2, cls: 'span2' })}
            </div>
            <div class="grid g1">
              ${seg('radioterapia', 'Radioterapia', TER)}${seg('chemioterapia', 'Chemioterapia', TER)}${seg('immunoterapia', 'Immunoterapia', TER)}
              ${seg('intervento', 'Intervento chirurgico', [['nessuno', 'Nessuno'], ['effettuato', 'Effettuato'], ['da effettuarsi', 'Da effettuarsi']])}
              ${field('descrizioneIntervento', 'Descrizione intervento', { textarea: true, rows: 2 })}
              ${field('annotazioni', 'Annotazioni', { textarea: true, rows: 2 })}
            </div>`],
          ['dati', 'Dati anagrafici', `<div class="grid g2">
              ${field('luogoNascita', 'Luogo di nascita')}${field('codiceFiscale', 'Codice fiscale')}
              ${field('indirizzo', 'Indirizzo')}${field('comune', 'Comune')}
              ${field('telefono', 'Telefono')}${field('email', 'E-mail', { type: 'email' })}
              ${field('caregiver', 'Familiare o caregiver di riferimento', { cls: 'span2' })}
            </div>`],
          ['consulenze', 'Consulenze', `${out('consulenze')}<div class="row-end"><a class="btn primary" href="#valutazione">Crea consulenza (scheda paziente)</a></div>`],
          ['documenti', 'Documenti sanitari', `${out('documenti')}
            <div class="grid g4 doc-new">
              <div class="field"><div class="lbl"><label for="doc_data">Data</label></div><div class="ctrl"><input id="doc_data" type="date" value="${OGGI}"></div></div>
              <div class="field"><div class="lbl"><label for="doc_tipo">Tipo</label></div><div class="ctrl"><select id="doc_tipo">${TIPI_DOC.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div></div>
              <div class="field span2"><div class="lbl"><label for="doc_desc">Descrizione</label></div><div class="ctrl"><input id="doc_desc" type="text" placeholder="es. TC addome del 28/11"></div></div>
            </div><div class="row-end"><button class="btn" data-act="add-doc">Aggiungi documento</button></div>`],
          ['esami', 'Esami', `${out('esamiAna')}<div class="row-end"><a class="btn" href="#andamento">Visualizza esami del paziente</a></div>`],
        ])}
        </div>
        <div class="stack side sticky">
          ${panel('Dati derivati', `<div class="ro-list">${ro('BMI', 'bmi2', 'kg/m²')}${ro('Superficie corporea', 'bsa', 'm²')}${ro('Peso ideale (Lorentz)', 'pi', 'kg')}${ro('Peso desiderabile', 'pd2', 'kg')}${ro('Calo ponderale', 'calo', '%')}</div><a class="btn wide primary" href="#valutazione">Vai alla scheda paziente</a>`)}
          ${panel('Campi indispensabili', out('mancanti'))}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p), an = c.an || {};
      const pl = state.plans.filter((x) => x.patientId === p.id).slice().reverse();
      const docs = (p.documenti || []).slice().sort((a, b) => b.data.localeCompare(a.data));
      const ex = (p.esami || []).slice().sort((a, b) => b.data.localeCompare(a.data)).slice(0, 3);
      const req = [['cognome', 'Cognome'], ['nome', 'Nome'], ['sesso', 'Sesso'], ['dataNascita', 'Data di nascita'], ['altezza', 'Altezza'], ['pesoAttuale', 'Peso attuale'], ['pesoAbituale', 'Peso abituale'], ['taglia', 'Taglia'], ['reparto', 'Reparto'], ['patologia', 'Patologia']];
      const manca = req.filter(([k]) => vuoto(p[k]));
      const esCols = D.esami.filter((e) => ex.some((x) => num(x[e.id]) != null)).slice(0, 8);
      fill(root, {
        etaRel: etaTxt(C.eta(p.dataNascita, p.valutazione?.dataInizio)), etaOggi: etaTxt(C.eta(p.dataNascita)),
        bmi: fmt(an.bmi, 2), bmi2: fmt(an.bmi, 2), bsa: fmt(an.bsa, 2), pi: fmt(an.pesoIdeale, 1), pd: fmt(an.pesoDesiderabile, 1), pd2: fmt(an.pesoDesiderabile, 1),
        calo: an.caloPerc != null ? fmt(an.caloPerc, 2) : '—',
        mancanti: manca.length ? `<p class="hint">Mancano: <b>${manca.map((m) => m[1]).join(', ')}</b>.</p>` : `<div class="alarm ok"><span class="ico">${ICON.ok}</span><div><b>Completa</b><span>Tutti i campi indispensabili sono compilati.</span></div></div>`,
        consulenze: pl.length ? `<ul class="plans">${pl.slice(0, 10).map((x) => `<li><span class="tag">${TIPI[x.tipo]}</span><span>${dataIt(x.data)} · ${esc(x.titolo || '')}</span><b class="num">${fmt(x.riepilogo.kcal, 0)} kcal</b></li>`).join('')}</ul>${pl.length > 10 ? `<p class="hint">e altre ${pl.length - 10} prescrizioni archiviate.</p>` : ''}` : '<p class="empty">Nessuna consulenza salvata.</p>',
        documenti: docs.length ? `<table class="tbl compact"><thead><tr><th>Data</th><th>Tipo</th><th>Descrizione</th><th></th></tr></thead><tbody>${docs.map((d) => `<tr><td>${dataIt(d.data)}</td><td>${esc((TIPI_DOC.find((t) => t[0] === d.tipo) || ['', d.tipo])[1])}</td><td>${esc(d.descrizione)}</td><td class="actions"><button class="btn small ghost" data-act="del-doc" data-id="${esc(d.id)}">Elimina</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nessun documento registrato.</p>',
        esamiAna: ex.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Data</th>${esCols.map((e) => `<th class="num">${e.label}<br><small>${e.unita}</small></th>`).join('')}</tr></thead><tbody>${ex.map((x) => `<tr><td>${dataIt(x.data)}</td>${esCols.map((e) => `<td class="num">${num(x[e.id]) != null ? fmt(num(x[e.id]), e.id === 'linfociti' ? 0 : 1) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="empty">Nessun esame registrato.</p>',
      });
    },
  };

  /* ---------- Scheda paziente: valutazione e fabbisogni ---------- */
  const FONTI = [['auto', 'Automatico'], ['calcolato', 'Calcolato'], ['calorimetria', 'Calorimetria'], ['impedenza', 'Impedenziometria'], ['arbitrario', 'Arbitrario']];
  views.valutazione = {
    title: 'Scheda paziente',
    render() {
      const v = 'valutazione.', p = cur();
      return pageHead('Scheda paziente', `${esc(p.cognome)} ${esc(p.nome)} · cod. ${esc(p.codice)} · antropometria, azoto, fabbisogno calorico e scelta del supporto nutrizionale`) +
      `<div class="cols-main">
        <div class="stack">
        ${panel('Scheda', `<div class="grid g4">
            ${field(v + 'dataInizio', 'Data scheda', { type: 'date', help: 'È anche la data a cui si calcola l’età relativa usata nelle formule.' })}
            ${field(v + 'nScheda', 'N. scheda')}
            ${field(v + 'nCartella', 'N. cartella clinica')}
            ${seg(v + 'inTrattamento', 'In trattamento', [['si', 'Sì'], ['no', 'No']], { def: 'si' })}
          </div>
          ${more('Ricovero e medico richiedente', `<div class="grid g4">
            ${field('reparto', 'Reparto')}${field(v + 'telefono', 'Telefono')}${field(v + 'stanza', 'Stanza')}${field(v + 'letto', 'Letto')}
            ${field('patologia', 'Patologia', { cls: 'span2' })}${field(v + 'medicoRichiedente', 'Medico richiedente')}${field(v + 'recapitoMedico', 'Recapiti')}
            ${field('patologieConcomitanti', 'Patologie concomitanti', { textarea: true, rows: 2, cls: 'span4' })}
          </div>`, { hint: 'reparto, stanza, recapiti' })}`)}

        ${panel('Antropometria', `<div class="grid g4">
            ${field('altezza', 'Altezza', { num: true, unit: 'cm', req: true })}
            ${field('pesoAttuale', 'Peso attuale', { num: true, unit: 'kg', req: true })}
            ${field('pesoAbituale', 'Peso abituale', { num: true, unit: 'kg' })}
            ${field(v + 'caloMesi', 'Calo avvenuto in', { num: true, unit: 'mesi' })}
          </div>
          <div class="ro-grid">
            ${ro('BMI', 'bmi', 'kg/m²', { help: 'Peso (kg) / altezza² (m).' })}${ro('Classe', 'bmiCl')}
            ${ro('Massa magra calcolata (LBW)', 'lbw', 'kg', { help: 'James. Uomo: 1,10 × P − 128 × (P/H)². Donna: 1,07 × P − 148 × (P/H)².' })}
            ${ro('Calo ponderale', 'calo', '%', { help: '(peso abituale − peso attuale) / peso abituale × 100.' })}
            ${ro('Peso ideale (Lorentz)', 'pi', 'kg', { help: 'Uomo: H − 100 − (H − 150)/4. Donna: H − 100 − (H − 150)/2.' })}
            ${ro('Peso desiderabile (ALIC mod.)', 'pd', 'kg', { help: 'Peso di Lorentz × fattore della taglia (esile 0,918, media 0,972, robusta 1,049).' })}
            ${ro('Peso aggiustato', 'pa', 'kg', { help: 'Per l’obesità: peso ideale + 25% dell’eccesso di peso.' })}
            ${ro('Superficie corporea', 'bsa', 'm²', { help: 'Takahira, come Ayrton: 0,007241 × peso<sup>0,425</sup> × altezza<sup>0,725</sup>.' })}
          </div>
          <div class="peso-rif">
            ${seg(v + 'pesoRifScelta', 'Peso per i calcoli (“inserimento variazione peso”)', [['attuale', 'Attuale'], ['ideale', 'Ideale'], ['desiderabile', 'Desiderabile'], ['aggiustato', 'Aggiustato'], ['manuale', 'Altro valore']], { def: 'attuale', help: 'Tutti i calcoli per kg (kcal, azoto, lipidi, glucosio, clearance) usano questo peso. Con BMI ≥ 30 si consiglia il peso aggiustato.' })}
            ${field(v + 'pesoManuale', 'Altro valore', { num: true, unit: 'kg', phOut: 'pesoManuale', cls: 'w-s' })}
            <div class="prif"><span>Peso di riferimento</span><b class="num" data-o="prif">—</b><i>kg</i></div>
          </div>
          ${more('Plicometria', `<div class="grid g4">
            ${field(v + 'tsf', 'Plica tricipitale', { num: true, unit: 'mm' })}
            ${field(v + 'pb', 'Circonferenza del braccio', { num: true, unit: 'cm' })}
            ${ro('Circonferenza muscolare del braccio', 'cmb', 'cm', { help: 'CMB = circonferenza del braccio − π × plica tricipitale (in cm).' })}
            ${ro('% del peso abituale', 'pab', '%')}
          </div>`, { hint: 'plica e circonferenza del braccio' })}`)}

        ${tabs('valutazione', [
          ['azoto', 'Azoto', `
            <div class="grid g4">
              ${field(v + 'urea', 'Urea urinaria', { num: true, unit: 'mg/dL', help: 'Urea urinaria sulle 24 ore in mg/dL, da moltiplicare per la diuresi. In alternativa scrivi i grammi di urea nelle 24 ore nel campo accanto.' })}
              ${field(v + 'diuresi', 'Diuresi 24 h', { num: true, unit: 'ml' })}
              ${field(v + 'ureaG', 'oppure urea nelle 24 h', { num: true, unit: 'g' })}
              ${field(v + 'nLab', 'N urinario dal laboratorio', { num: true, unit: 'g', help: 'Se il laboratorio dosa l’azoto urinario totale, sostituisce il TUN stimato.' })}
            </div>
            <div class="grid g4">
              ${field(v + 'perditeTipo', 'Ulteriori perdite di azoto', { options: D.perditeN.map((x) => [x.id, x.gMl ? `${x.label} · ${fmt(x.gMl, 4)} g/ml` : x.label]), cls: 'span2', help: 'Drenaggi, fistole, stomie, aspirato gastrico: azoto contenuto nel liquido perso. Solo il valore del succo gastrico viene da Ayrton; gli altri sono indicativi e si possono correggere.' })}
              ${field(v + 'perditeNgMl', 'Azoto nel liquido', { num: true, unit: 'g/ml', phOut: 'perditeGMl' })}
              ${field(v + 'perditeMl', 'Volume perso', { num: true, unit: 'ml/die' })}
            </div>
            <div class="ro-grid">
              ${ro('UUN', 'uun', 'g', { help: 'Azoto ureico urinario = urea (mg/dL) × diuresi (ml) × 28/60 / 100.000, oppure urea (g) × 28/60. 28/60 è la quota di azoto nella molecola di urea.' })}
              ${ro('TUN', 'tun', 'g', { help: 'Azoto urinario totale = UUN + 2,62 g di azoto non ureico (valore ricavato dalle schermate di Ayrton). Sostituito dal dato di laboratorio se presente.' })}
              ${ro('Perdite cutanee e fecali', 'ins', 'g', { help: '15 mg di azoto per kg di peso di riferimento.' })}
              ${ro('Ulteriori perdite', 'extra', 'g', { help: 'Azoto del liquido (g/ml) × volume perso (ml).' })}
              ${ro('N escreto pro die', 'nesc', 'g', { cls: 'accent', help: 'TUN + perdite cutanee e fecali + ulteriori perdite.' })}
              ${ro('N g/kg', 'nkg', 'g/kg', { help: 'Azoto escreto / peso di riferimento.' })}
              ${ro('Perdita di massa magra', 'mm', 'g/die', { help: 'N escreto × 31,25: 1 g di azoto = 6,25 g di proteine = circa 31 g di tessuto magro.' })}
              ${ro('Equivalente proteico', 'eqp', 'g', { help: 'N × 6,25.' })}
            </div>
            <h4 class="sub">Clearance della creatinina (Cockcroft e Gault)</h4>
            <div class="grid g4">
              ${field(v + 'creatinina', 'Creatininemia', { num: true, unit: 'mg/dL' })}
              ${ro('Clearance', 'cg', 'ml/min', { help: '(140 − età) × peso di riferimento / (72 × creatinina); × 0,85 nella donna.' })}
              ${ro('Normalizzata a 1,73 m²', 'cgb', 'ml/min', { help: 'Clearance × 1,73 / superficie corporea.' })}
            </div>
            <h4 class="sub">Azoto da somministrare</h4>
            ${seg(v + 'azotoMetodo', 'Criterio', [['auto', 'Pari all’azoto escreto'], ['teorico', 'Apporto teorico'], ['arbitrario', 'Valore in g/kg']], { def: 'auto', help: 'Escreto: pareggia il bilancio azotato (serve l’urea urinaria). Apporto teorico: kcal / 125 (kcal NP/g N = 100). Valore in g/kg: adulto stabile 0,13–0,16, critico 0,20–0,25 g/kg/die.' })}
            <div class="grid g4">${field(v + 'nKg', 'Valore arbitrario', { num: true, unit: 'g/kg/die' })}${ro('Azoto richiesto', 'nrich', 'g/die', { cls: 'accent' })}${ro('Proteine', 'protrich', 'g/die')}${ro('Apporto teorico', 'nteo', 'g/kg/die', { help: 'Quota calorica / 125 / peso: è l’azoto che dà un rapporto kcal NP/g N di 100.' })}</div>`],
          ['fabbisogno', 'Fabbisogno calorico', `
            <h4 class="sub">Fabbisogno calcolato</h4>
            ${seg(v + 'formulaREE', 'Formula del dispendio a riposo', [['harris', 'Harris-Benedict × 1,10'], ['mifflin', 'Mifflin-St Jeor']], { def: 'harris', help: 'Harris-Benedict con i coefficienti originali ed età decimale, moltiplicato per 1,10 come in Ayrton. Uomo: 66,473 + 13,7516 P + 5,0033 H − 6,755 E. Donna: 655,0955 + 9,5634 P + 1,8496 H − 4,6756 E. Mifflin-St Jeor: 10 P + 6,25 H − 5 E + 5 (uomo) o − 161 (donna).' })}
            <div class="grid g4">
              ${ro('REE', 'ree', 'kcal')}
              ${field(v + 'attivita', 'Correzione per attività', { options: D.attivita.map((a) => [a.id, `${a.label} × ${fmt(a.f, 2)}`]), cls: 'span2' })}
              ${field(v + 'faArb', 'Valore arbitrario', { num: true, phOut: 'faArb' })}
              ${ro('Kcal totali con l’attività', 'kAtt', 'kcal')}
              ${field(v + 'patologia', 'Correzione per patologia', { options: D.patologie.map((a) => [a.id, `${a.label} × ${fmt(a.f, 2)}`]), cls: 'span2' })}
              ${field(v + 'fpArb', 'Valore arbitrario', { num: true, phOut: 'fpArb' })}
            </div>
            ${more('Febbre', `<div class="grid g4">${field(v + 'temperatura', 'Temperatura corporea', { num: true, unit: '°C', help: '+13% del dispendio per ogni grado sopra 37 °C.' })}${ro('Fattore termico', 'ft')}</div>`, { hint: 'correzione per la temperatura' })}
            <div class="calc-line" data-o="calcLine"></div>
            <h4 class="sub">Fabbisogno misurato</h4>
            <div class="grid g4">
              ${field(v + 'calorimetriaKcal', 'Calorimetria indiretta', { num: true, unit: 'kcal/die' })}
              ${field(v + 'vco2', 'VCO₂', { num: true, unit: 'ml/min' })}
              ${field(v + 'vo2', 'VO₂', { num: true, unit: 'ml/min' })}
              ${ro('QR', 'qr', '', { help: 'Quoziente respiratorio = VCO₂ / VO₂. Fisiologico tra 0,67 e 1,3. Con VO₂ e VCO₂ e senza kcal misurate si usa la formula di Weir.' })}
              ${field(v + 'impedenzaKcal', 'Fabbisogno da impedenziometria', { num: true, unit: 'kcal/die', cls: 'span2' })}
              ${ro('REE (Weir)', 'weir', 'kcal', { help: '(3,941 × VO₂ + 1,106 × VCO₂) × 1,44.' })}
            </div>
            <h4 class="sub">Fabbisogno arbitrario</h4>
            <div class="grid g4">
              ${field(v + 'kcalKg', 'Kcal/kg/die', { num: true, help: 'Riferimenti ESPEN: 20–25 kcal/kg nella fase acuta del critico, 25–30 in fase stabile.' })}
              ${field(v + 'kcalArbTot', 'oppure kcal totali', { num: true, unit: 'kcal/die' })}
              ${ro('Kcal arbitrarie', 'kArb', 'kcal')}${ro('per kg', 'kArbKg', 'kcal/kg')}
            </div>
            <h4 class="sub">Quale fabbisogno usare</h4>
            ${seg(v + 'fonte', 'Quota calorica richiesta', FONTI, { def: 'auto', help: 'Automatico: il valore arbitrario se presente, altrimenti la calorimetria, poi l’impedenziometria, infine il calcolato.' })}`],
          ['esami', 'Esami da laboratorio', `${out('esamiVal')}<div class="row-end"><a class="btn" href="#andamento">Visualizza esami del paziente</a></div>`],
          ['obiettivo', 'Esame obiettivo', `${field(v + 'esameObiettivo', 'Esame obiettivo dello stato nutrizionale', { textarea: true, rows: 6, ph: 'Condizioni generali, cute e mucose, edemi, masse muscolari, tratto gastroenterico…' })}`],
        ])}

        ${panel('Quota calorica e supporto nutrizionale', `<div class="quota">
            <div class="quota-k"><span>Quota calorica richiesta</span><b class="num" data-o="kcalBig">—</b><small data-o="kcalBigSub"></small></div>
            <div class="quota-k"><span>Azoto richiesto</span><b class="num" data-o="nBig">—</b><small data-o="nBigSub"></small></div>
          </div>
          <div class="grid g4">
            ${field(v + 'supporto', 'Supporto nutrizionale scelto', { options: D.supporti, req: true, cls: 'span2', help: 'È indispensabile scegliere un supporto nutrizionale: guida la stampa e la relazione.' })}
            ${field(v + 'invioFarmacia', 'Invio alla farmacia', { type: 'date' })}
            ${field(v + 'dataFine', 'Data fine terapia', { type: 'date' })}
          </div>
          <div class="row-end" data-o="vaiSupporto"></div>`)}
        </div>

        <div class="stack side sticky">
          ${panel('Fabbisogni', `<div class="needs">
              <div class="need"><span>Calorie</span><b class="num" data-o="kcalSide">—</b><i>kcal/die</i><small data-o="kcalKgSide"></small></div>
              <div class="need"><span>Azoto</span><b class="num" data-o="nSide">—</b><i>g/die</i><small data-o="nOrig"></small></div>
            </div>`)}
          ${panel('Allarmi', out('allarmi', 'div', 'alarms'), { aside: out('allCount', 'span') })}
          ${panel('Scegli la nutrizione', `<div class="pick">
            <a href="#commerciale">NP commerciale<small>sacche all in one</small></a>
            <a href="#standard">NP standard<small>sacche della farmacia</small></a>
            <a href="#personalizzata">NP personalizzata<small>galenica su misura</small></a>
            <a href="#enterale">Enterale<small>sonda, PEG, per os</small></a>
            <a href="#mista">NA mista<small>enterale + parenterale</small></a></div>`)}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p), v = p.valutazione || {};
      if (!c.valido) { fill(root, { allarmi: alarms([['alto', 'Inserisci altezza e peso attuale per avviare i calcoli.']]), allCount: '' }); return; }
      const an = c.an, az = c.az, en = c.en;
      const fl = trova(D.perditeN, v.perditeTipo || '');
      const att = trova(D.attivita, v.attivita) || D.attivita[0], pat = trova(D.patologie, v.patologia) || D.patologie[0];
      placeholders(root, { perditeGMl: fl && fl.gMl ? fmt(fl.gMl, 4) : '0', faArb: fmt(att.f, 2), fpArb: fmt(pat.f, 2), pesoManuale: fmt(num(p.pesoAttuale), 1) });
      const line = `<span>REE <b class="num">${fmt(en.ree, 2)}</b></span><span>× attività <b class="num">${fmt(en.fa, 2)}</b></span><span>× patologia <b class="num">${fmt(en.fp, 2)}</b></span>${en.ft > 1 ? `<span>× febbre <b class="num">${fmt(en.ft, 2)}</b></span>` : ''}<span class="eq">= <b class="num">${fmt(en.calcolato, 2)}</b> kcal/die</span>`;
      const fonteTxt = { calcolato: 'fabbisogno calcolato', calorimetria: 'calorimetria indiretta', impedenza: 'impedenziometria', arbitrario: 'fabbisogno arbitrario' }[en.fonte];
      const ex = (p.esami || []).slice().sort((a, b) => a.data.localeCompare(b.data));
      const last = ex[ex.length - 1], ind = C.indici(p, last);
      const sup = v.supporto;
      const dest = TIPI[sup] ? sup : sup === 'os' ? 'enterale' : null;
      fill(root, {
        bmi: fmt(an.bmi, 2), bmiCl: an.bmiClasse, bsa: fmt(an.bsa, 2), pi: fmt(an.pesoIdeale, 1), pd: fmt(an.pesoDesiderabile, 1),
        lbw: fmt(an.lbw, 2), pa: fmt(an.pesoAggiustato, 1), calo: an.caloPerc != null ? fmt(an.caloPerc, 2) : '—',
        pab: an.pesoAbitualePerc != null ? fmt(an.pesoAbitualePerc, 2) : '—', prif: fmt(c.peso, 1), cmb: fmt(an.cmb, 2),
        uun: fmt(az.uun, 2), tun: fmt(az.tun, 2), ins: fmt(az.insensibili, 2), extra: fmt(az.perditeExtra, 2), nesc: fmt(az.nEscreto, 2), nkg: fmt(az.nKg, 3), eqp: fmt(az.eqProteico, 1), mm: fmt(az.massaMagra, 2),
        cg: fmt(c.ren.clearance, 1), cgb: fmt(c.ren.clearanceBsa, 1), nrich: fmt(c.nRichiesto, 2), protrich: fmt(c.nRichiesto * 6.25, 1), nteo: fmt(en.nTeoricoKg, 3),
        ree: fmt(en.ree, 2), kAtt: fmt(en.kcalAttivita, 2), ft: fmt(en.ft, 2), calcLine: line, qr: fmt(en.qr, 2), weir: fmt(en.weir, 1),
        kArb: fmt(en.arbitrario, 1), kArbKg: fmt(en.arbitrario ? en.arbitrario / c.peso : null, 2),
        kcalBig: `${fmt(c.kcal, 2)} <i>kcal</i>`, kcalBigSub: `${fmt(en.kcalKg, 2)} pro kg · ${fonteTxt}`,
        nBig: `${fmt(c.nRichiesto, 2)} <i>g</i>`, nBigSub: `${fmt(c.nRichiesto / c.peso, 3)} g/kg · ${c.nOrigine}`,
        kcalSide: fmt(c.kcal, 0), kcalKgSide: `${fmt(en.kcalKg, 2)} kcal/kg · peso ${fmt(c.peso, 1)} kg`, nSide: fmt(c.nRichiesto, 2), nOrig: c.nOrigine,
        vaiSupporto: dest ? `<a class="btn primary" href="#${dest}">Apri la prescrizione: ${esc(SUPPORTI[sup])}</a>` : '',
        esamiVal: last ? `<div class="ro-grid">${D.esami.filter((e) => num(last[e.id]) != null).map((e) => { const x = num(last[e.id]); const fuori = (e.min != null && x < e.min) || (e.max != null && x > e.max); return `<div class="ro"><span class="lbl">${e.label}</span><span class="val"><b class="num${fuori ? ' bad' : ''}">${fmt(x, e.id === 'linfociti' ? 0 : 1)}</b><i class="unit">${e.unita}</i></span></div>`; }).join('')}
            <div class="ro"><span class="lbl">NRI (Buzby)${help('1,519 × albumina (g/L) + 41,7 × peso attuale / peso abituale. > 100 nessun rischio, < 83,5 rischio severo.')}</span><span class="val"><b class="num">${fmt(ind.nri, 1)}</b></span></div>
            <div class="ro"><span class="lbl">PNI (Onodera)${help('10 × albumina (g/dL) + 0,005 × linfociti/mm³. ≥ 45 buono, < 40 rischio elevato.')}</span><span class="val"><b class="num">${fmt(ind.pni, 1)}</b></span></div></div>
            <p class="hint">Ultimo esame del ${dataIt(last.data)}. In rosso i valori fuori dall’intervallo di riferimento.</p>` : '<p class="empty">Nessun esame registrato.</p>',
        allarmi: alarms(c.allarmi), allCount: alarmCount(c.allarmi),
      });
    },
  };

  /* ---------- NP commerciale ---------- */
  const OPT_LIP = [[10, 'Lipidi 10%'], [20, 'Lipidi 20%'], [30, 'Lipidi 30%']];
  views.commerciale = {
    title: 'NP commerciale',
    render() {
      const d = 'drafts.commerciale.', e = d + 'ex.';
      const exRow = (k, label, extra, h) => `<tr><th>${label}${h ? ' ' + help(h) : ''}</th><td>${extra}</td>
        <td><input class="cell" type="text" inputmode="decimal" data-k="${e}${k}Mlh" value="${esc(getPath(cur(), e + k + 'Mlh') ?? '')}" placeholder="0" aria-label="${label}: ml/ora"></td>
        <td><input class="cell s" type="text" inputmode="decimal" data-k="${e}${k}Ore" value="${esc(getPath(cur(), e + k + 'Ore') ?? '')}" placeholder="24" aria-label="${label}: ore"></td>
        <td class="num" data-o="x_${k}_ml">—</td><td class="num" data-o="x_${k}_g">—</td><td class="num" data-o="x_${k}_gkg">—</td><td class="num" data-o="x_${k}_n">—</td><td class="num" data-o="x_${k}_kcal">—</td></tr>`;
      const sel = (k, opts, def) => { const raw = getPath(cur(), e + k); const val = vuoto(raw) ? def : raw; return `<select class="cell-sel" data-k="${e}${k}" aria-label="Prodotto">${opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`; };
      return pageHead('NP commerciale', 'Sacche “all in one” pronte. Il programma le ordina per vicinanza al fabbisogno e controlla che glucosio, lipidi, azoto ed elettroliti siano tollerati.') +
      neToggle('commerciale') + indicatoriNP() +
      `<div class="cols-main">
        <div class="stack">
        ${tabs('commerciale', [
          ['sacca', 'Sacca', `
            <div class="grid g4">
              ${field(d + 'ricercaKcal', 'Ricerca kcal', { num: true, unit: 'kcal', phOut: 'ricerca', help: 'Le sacche sono ordinate per vicinanza a queste kcal. Vuoto: quota calorica richiesta (o debito lasciato dalla NE).' })}
              ${field(d + 'volume', 'Volume arbitrario desiderato', { num: true, unit: 'ml', phOut: 'volBag', help: 'Vuoto = sacca intera. Il volume corretto è la parte di sacca che copre esattamente il fabbisogno calorico.' })}
              ${field(d + 'ore', 'Durata infusione', { num: true, unit: 'ore', ph: '24' })}
              ${seg(d + 'via', 'Accesso venoso', [['centrale', 'Centrale'], ['periferica', 'Periferica']], { def: 'centrale' })}
            </div>
            <div class="row-start">${out('volCorr', 'span', 'hint')}<button class="btn small" data-act="usa" data-k="${d}volume">Usa il volume corretto</button></div>
            ${out('lista', 'div', 'table-wrap')}
            <h4 class="sub" data-o="bagNome">Composizione</h4>
            <div class="ro-grid">
              ${ro('Kcal', 'sKcal', 'kcal')}${ro('Kcal non proteiche', 'sKcalNP', 'kcal')}${ro('Kcal/kg/die', 'sKcalKg')}${ro('Kcal NP / g N', 'sNpn', '', { help: 'Kcal non proteiche / azoto: ottimale 100–150.' })}
              ${ro('Glucosio', 'sGlu', 'g')}${ro('Oss. glucosio', 'sGir', 'mg/kg/min', { help: 'Glucosio (mg) / (peso × 1.440).' })}${ro('Kcal glucidiche/kg', 'sKgk', 'kcal/kg', { help: 'Glucosio × 3,75 / peso.' })}${ro('Rapporto kcal G/L', 'sGl', '', { help: 'Glucosio × 3,75 / (lipidi × 9), come in Ayrton.' })}
              ${ro('Lipidi', 'sLip', 'g')}${ro('Lipidi g/kg/die', 'sLipKg')}${ro('Aminoacidi', 'sAa', 'g')}${ro('Azoto', 'sN', 'g')}
              ${ro('N g/kg/die', 'sNkg')}${ro('Equivalente proteico', 'sEqp', 'g', { help: 'N × 6,25.' })}${ro('Proteine g/kg', 'sEqpKg')}${ro('ml/kg/die', 'sMlKg')}
            </div>
            ${out('lipMin')}`],
          ['elettroliti', 'Elettroliti', `
            <div class="table-wrap"><table class="tbl compact el"><thead><tr><th>Ione</th><th class="num">In sacca</th><th class="num">Fabbisogno ${help('Sodio 1,5 mEq/kg; calcio 0,2 mEq/kg; potassio 7, magnesio 2, fosforo 4 mEq per g di azoto della sacca (Ayrton).')}</th><th class="num">Da aggiungere</th><th class="num">Max in sacca ${help('Quantità massima che il produttore consente di aggiungere alla sacca (P in mmol).')}</th><th class="num">Imposta</th><th class="num">Extra sacca</th></tr></thead><tbody>
              ${Object.entries(D.fabbisognoSacca).map(([ion, x]) => `<tr><th>${x.label} <small>${x.unita}</small></th><td class="num" data-o="el_${ion}_in">—</td><td class="num" data-o="el_${ion}_fab">—</td><td class="num" data-o="el_${ion}_sug">—</td><td class="num" data-o="el_${ion}_max">—</td>
                <td><input class="cell" type="text" inputmode="decimal" data-k="${d}add_${ion}" value="${esc(draft('commerciale')['add_' + ion] ?? '')}" data-ph="add_${ion}" aria-label="${x.label} da aggiungere"></td><td class="num" data-o="el_${ion}_ex">—</td></tr>`).join('')}
            </tbody></table></div>
            <p class="hint">Casella vuota = quota da aggiungere arrotondata, entro il massimo consentito. La parte oltre il massimo va somministrata fuori sacca.</p>
            <div class="ro-grid">${ro('Fosforo organico in alternativa (F 1-6 DP)', 'f16', 'ml', { help: 'Fosforo da aggiungere / 1,8 = mmol; ml = mmol / 0,47. Il fosforo organico non precipita con il calcio.' })}${ro('Osmolarità sacca', 'osmS', 'mOsm/L', { help: '(osmolarità di etichetta × volume + mOsm degli elettroliti aggiunti) / volume.' })}${ro('Ca + P', 'caPS', '', { help: 'Calcio (mEq/L) + fosforo (mmol/L): sopra 30 rischio, sopra 45 alto rischio di precipitazione.' })}${ro('Zinco', 'zn', 'mmol')}</div>
            ${more('Altri ioni della sacca', `<div class="ro-grid">${ro('Cloro', 'cl', 'mmol')}${ro('Acetato', 'ac', 'mmol')}</div>`, { hint: 'cloro e acetato' })}`],
          ['insacca', 'Integrazioni in sacca', vitBlock('commerciale')],
          ['extra', 'Integrazioni extra sacca', `
            <p class="hint">Infusioni a parte, con pompa: si sommano alla sacca nel bilancio.</p>
            <div class="table-wrap"><table class="tbl compact exs"><thead><tr><th>Integrazione</th><th>Prodotto</th><th class="num">ml/ora</th><th class="num">ore</th><th class="num">ml/die</th><th class="num">g</th><th class="num">g/kg</th><th class="num">N g</th><th class="num">kcal</th></tr></thead><tbody>
              ${exRow('gln', 'Glutamina', 'Alanil-glutamina 20%', 'N = g / 5,59; kcal = N × 25. Dose usuale 0,3–0,5 g/kg/die.')}
              ${exRow('aa', 'Aminoacidi', sel('aaId', D.soluzioniAA.filter((x) => x.tipo !== 'gln').map((x) => [x.id, x.label]), 'aa10'), 'g = ml × concentrazione; N = g / FC della soluzione; kcal = N × 25.')}
              ${exRow('glu', 'Glucosio', sel('gluConc', D.concGlucosio.map((x) => [x, `Glucosio ${x}%`]), 10), 'kcal = g × 3,75.')}
              ${exRow('lip', 'Lipidi', sel('lipConc', OPT_LIP, 20), 'kcal = g × 10.')}
              <tr><th>Sedazione ${help('Propofol 1%: 0,1 g di lipidi e 1,1 kcal per ml, sulle 24 ore.')}</th><td>Propofol 1%</td><td><input class="cell" type="text" inputmode="decimal" data-k="${d}propofol" value="${esc(draft('commerciale').propofol ?? '')}" placeholder="0" aria-label="Propofol ml/ora"></td><td class="num">24</td><td class="num" data-o="x_prop_ml">—</td><td class="num" data-o="x_prop_g">—</td><td class="num" data-o="x_prop_gkg">—</td><td class="num">—</td><td class="num" data-o="x_prop_kcal">—</td></tr>
              <tr class="tot"><th>Totale</th><td></td><td></td><td></td><td class="num" data-o="x_tot_ml">—</td><td></td><td></td><td class="num" data-o="x_tot_n">—</td><td class="num" data-o="x_tot_kcal">—</td></tr>
            </tbody></table></div>
            <div class="ro-grid">${ro('Potassio per l’azoto aggiunto', 'xK', 'mEq', { help: '7 mEq per g di azoto della soluzione aminoacidica.' })}${ro('Fosforo per l’azoto aggiunto', 'xP', 'mEq', { help: '4 mEq per g di azoto.' })}${ro('Magnesio per l’azoto aggiunto', 'xMg', 'mEq', { help: '1,5 mEq per g di azoto.' })}${ro('Lipidi totali', 'xLipKg', 'g/kg/die')}</div>`],
          ['farmaci', 'Farmaci extra sacca', farmaciBlock('commerciale')],
        ])}
        ${more('Consuntivi: sacca + integrazioni', `<div class="ro-grid">
            ${ro('Kcal totali', 'cKcal', 'kcal', { cls: 'accent' })}${ro('Kcal/kg/die', 'cKcalKg')}${ro('Kcal non proteiche', 'cKcalNP', 'kcal', { help: 'Sacca + glucosio, lipidi e propofol extra sacca. Glutamina e aminoacidi non sono kcal non proteiche.' })}${ro('Kcal NP / g N', 'cNpn')}
            ${ro('Glucosio', 'cGlu', 'g')}${ro('Lipidi', 'cLip', 'g')}${ro('Azoto', 'cN', 'g')}${ro('Rapporto kcal G/L', 'cGl')}
            ${ro('Volume totale', 'cVol', 'ml')}${ro('ml/kg/die', 'cMlKg')}${ro('Vitamine in sacca', 'cVit', 'ml')}${ro('Integrazioni attive', 'cAtt')}
          </div>`, { hint: 'totali della giornata', open: true })}
        ${saveBar('commerciale')}
        </div>
        <div class="stack side sticky">
          ${panel('Bilanci', out('bilanci'))}
          ${panel('Infusione della sacca', `<div class="ro-list">${ro('Volume', 'vol', 'ml')}${ro('Velocità', 'mlh', 'ml/ora')}${ro('Gocce', 'gtt', 'gtt/min', { help: 'ml/ora × 20 gocce/ml / 60.' })}${ro('Osmolarità', 'osm', 'mOsm/L')}${ro('Via indicata', 'via')}</div>`)}
          ${panel('Allarmi', out('allarmi', 'div', 'alarms'), { aside: out('allCount', 'span') })}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p), s = draft('commerciale');
      if (!c.valido) { fill(root, { allarmi: alarms([['alto', 'Completa altezza e peso nella scheda anagrafica.']]) }); return; }
      const r = risultato('commerciale', p, c);
      const def = s.integraNE ? deficitNE(p, c) : null;
      const target = def ? def.kcal : c.kcal, nRif = def ? def.n : c.nBilancio;
      const sc = r.sacca, ig = r.integ, W = c.peso;
      const lista = r.lista.map((x) => `<tr class="${x.b.id === r.bag.id ? 'is-cur' : ''}"><td><label class="radio"><input type="radio" name="sacca" data-k="drafts.commerciale.saccaId" value="${x.b.id}"${x.b.id === r.bag.id ? ' checked' : ''}><span>${esc(x.b.nome)}</span></label></td>
        <td class="num">${fmt(x.b.vol, 0)}</td><td class="num">${fmt(x.kcal, 0)}</td><td class="num">${fmt(x.b.kcalNP, 0)}</td><td class="num ${Math.abs(x.scarto) <= 10 ? 'good' : ''}">${segno(x.scarto, 0)}%</td><td class="num">${fmt(x.b.n, 1)}</td><td class="num">${fmt(x.nKg, 2)}</td><td class="num">${x.b.lip ? fmt(x.b.lip, 0) : '<span class="tag">senza</span>'}</td><td class="num">${x.b.osm}</td></tr>`).join('');
      const map = {
        neInfo: neInfo(p, c, s),
        lista: `<table class="tbl compact"><thead><tr><th>Sacca</th><th class="num">ml</th><th class="num">kcal</th><th class="num">kcal NP</th><th class="num">Scarto</th><th class="num">N g</th><th class="num">N g/kg</th><th class="num">Lipidi g</th><th class="num">mOsm/L</th></tr></thead><tbody>${lista}</tbody></table>`,
        volCorr: `Volume corretto sul fabbisogno: <b class="num">${fmt(r.volCorretto, 0)} ml</b>${help('Parte della sacca che copre esattamente le kcal richieste, arrotondata per difetto ai 10 ml: min(volume, volume × kcal richieste / kcal sacca).')}`,
        bagNome: `Composizione: ${esc(r.bag.nome)} · ${fmt(r.vol, 0)} ml`,
        sKcal: fmt(sc.kcal, 0), sKcalNP: fmt(sc.kcalNP, 0), sKcalKg: fmt(sc.kcalKg, 2), sNpn: fmt(sc.kcalNPn, 2), sGlu: fmt(sc.glu, 1), sGir: fmt(sc.ossG, 2), sKgk: fmt(sc.kcalGKg, 2),
        sGl: sc.rapportoGL ? fmt(sc.rapportoGL, 2) + ' : 1' : 'solo glucidi', sLip: fmt(sc.lip, 1), sLipKg: fmt(sc.lipKg, 2), sAa: fmt(sc.aa, 1), sN: fmt(sc.n, 2), sNkg: fmt(sc.nKg, 3),
        sEqp: fmt(sc.eqProt, 2), sEqpKg: fmt(sc.eqProtKg, 2), sMlKg: fmt(sc.mlKg, 2),
        lipMin: r.lipidiMinimi ? `<div class="callout warn"><b>Sacca senza lipidi.</b> Lipidi minimi (8% del fabbisogno): <b class="num">${r.lipidiMinimi.g} g</b> (${fmt(r.lipidiMinimi.gKg, 2)} g/kg), cioè <b class="num">${fmt(r.lipidiMinimi.ml, 0)} ml</b> di emulsione al 20%: extra sacca <b class="num">${fmt(r.lipidiMinimi.mlh, 2)} ml/ora</b>, <b class="num">${fmt(r.lipidiMinimi.gtt, 2)} gtt/min</b>. Si possono impostare nelle integrazioni extra sacca.</div>` : '',
        f16: `${fmt(r.f16dp.ml, 1)} <small>(${fmt(r.f16dp.mmol, 2)} mmol)</small>`, osmS: fmt(r.osm, 0), caPS: fmt(r.caP, 1), zn: fmt(r.altriIoni.Zn, 2), cl: fmt(r.altriIoni.Cl, 1), ac: fmt(r.altriIoni.Ac, 1),
        xK: fmt(ig.el.K, 2), xP: fmt(ig.el.P, 2), xMg: fmt(ig.el.Mg, 2), xLipKg: fmt(r.lipKg, 2),
        cKcal: fmt(r.kcalTot, 1), cKcalKg: fmt(r.kcalKg, 2), cKcalNP: fmt(r.kcalNP, 1), cNpn: fmt(r.kcalNPn, 2), cGlu: fmt(r.glu, 1), cLip: fmt(r.lip, 1), cN: fmt(r.n, 2),
        cGl: r.rapportoGL ? fmt(r.rapportoGL, 2) + ' : 1' : '—', cVol: fmt(r.volTot, 0), cMlKg: fmt(r.mlKg, 2), cVit: fmt(r.vit.ml, 0), cAtt: String(ig.attive),
        vol: fmt(r.vol, 0), mlh: fmt(r.mlh, 1), gtt: fmt(r.gtt, 1), osm: fmt(r.osm, 0), via: viaTxt(r.via),
        bilanci: balance(def ? 'Calorie (debito NE)' : 'Calorie', target, 'Richieste', r.kcalTot, 'Somministrate', 'kcal', 0) + balance('Azoto', nRif, def ? 'Debito NE' : c.nEscreto != null ? 'Escreto' : 'Richiesto', r.n, 'Somministrato', 'g', 2),
        allarmi: alarms(r.allarmi), allCount: alarmCount(r.allarmi),
      };
      r.elettroliti.forEach((e) => {
        map[`el_${e.ion}_in`] = fmt(e.inSacca, 1); map[`el_${e.ion}_fab`] = fmt(e.fabbisogno, 1); map[`el_${e.ion}_sug`] = fmt(e.suggerita, 1);
        map[`el_${e.ion}_max`] = fmt(e.max, 1); map[`el_${e.ion}_ex`] = e.extra > 0 ? `<span class="bad">${fmt(e.extra, 1)}</span>` : '—';
      });
      [['gln', ig.gln], ['aa', ig.aa], ['glu', ig.glu], ['lip', ig.lip]].forEach(([k, x]) => {
        map[`x_${k}_ml`] = x.ml ? fmt(x.ml, 0) : '—'; map[`x_${k}_g`] = x.ml ? fmt(x.g, 2) : '—'; map[`x_${k}_gkg`] = x.ml ? fmt(x.gKg, 2) : '—';
        map[`x_${k}_n`] = x.ml && x.n ? fmt(x.n, 2) : '—'; map[`x_${k}_kcal`] = x.ml ? fmt(x.kcal, 1) : '—';
      });
      Object.assign(map, { x_prop_ml: ig.prop.ml ? fmt(ig.prop.ml, 0) : '—', x_prop_g: ig.prop.ml ? fmt(ig.prop.lip, 1) : '—', x_prop_gkg: ig.prop.ml ? fmt(ig.prop.lip / W, 2) : '—', x_prop_kcal: ig.prop.ml ? fmt(ig.prop.kcal, 1) : '—', x_tot_ml: fmt(ig.vol, 0), x_tot_n: fmt(ig.n, 2), x_tot_kcal: fmt(ig.kcal, 1) });
      const ph = { ricerca: fmt(r.kcalRicerca, 0), volBag: fmt(r.bag.vol, 0) };
      r.elettroliti.forEach((e) => { ph['add_' + e.ion] = fmt(Math.min(Math.round(e.suggerita), Math.floor(e.max)), 0); });
      vitFill(s, map, ph);
      fill(root, map); placeholders(root, ph);
      const b = root.querySelector('[data-act="usa"]'); if (b) b.dataset.v = String(r.volCorretto);
      indNP(root, r, target, nRif, r.n);
      views.commerciale.last = r;
    },
  };

  /* ---------- NP standard ---------- */
  views.standard = {
    title: 'NP standard',
    render() {
      const d = 'drafts.standard.';
      const tipoDef = (trova(D.saccheStandard, draft('standard').saccaId) || {}).tipo || D.tipiSaccaStandard[0].id;
      return pageHead('NP standard', 'Sacche preparate dalla farmacia (post operatorie, galeniche, periferiche). Elettroliti proposti sul peso e sull’azoto della sacca.') +
      neToggle('standard') + indicatoriNP() +
      `<div class="cols-main">
        <div class="stack">
        ${tabs('standard', [
          ['apporti', 'Apporti', `
            ${seg(d + 'tipo', 'Tipo sacca', D.tipiSaccaStandard.map((t) => [t.id, t.label]), { def: tipoDef })}
            <div class="grid g4">
              ${field(d + 'ricercaKcal', 'Ricerca kcal', { num: true, unit: 'kcal', phOut: 'ricerca', help: 'Le sacche del tipo scelto sono ordinate per vicinanza a queste kcal.' })}
              ${field(d + 'acqua', 'Acqua bidistillata', { num: true, unit: 'ml', phOut: 'acqua', help: 'Le formule sono archiviate con l’acqua modificabile per regolare volume e osmolarità.' })}
              ${field(d + 'ore', 'Durata infusione', { num: true, unit: 'ore', ph: '24' })}
              ${seg(d + 'via', 'Accesso venoso', [['centrale', 'Centrale'], ['periferica', 'Periferica']], { def: 'centrale' })}
            </div>
            ${out('lista', 'div', 'table-wrap')}
            <h4 class="sub" data-o="stNome">Composizione</h4>
            <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Componente</th><th class="num">Quantità</th><th class="num">Volume</th><th class="num">Kcal</th><th class="num">Per kg</th></tr></thead><tbody data-o="comp"></tbody></table></div>
            <div class="ro-grid">
              ${ro('Kcal totali', 'kcalTot', 'kcal', { cls: 'accent' })}${ro('Kcal/kg', 'kcalKg')}${ro('Kcal non proteiche', 'kcalNP', 'kcal')}${ro('Kcal NP / g N', 'npn')}
              ${ro('Glucosio (GIR)', 'ossG', 'mg/kg/min')}${ro('Rapporto G/L', 'gl')}${ro('Azoto', 'n', 'g')}${ro('N g/kg/die', 'nKg')}
              ${ro('Equivalente proteico', 'eqp', 'g')}${ro('Acqua', 'acquaRo', 'ml')}${ro('Osmolarità', 'osm2', 'mOsm/L')}${ro('Volume', 'vol2', 'ml')}
            </div>
            ${more('Sedazione e insulina', `<div class="grid g4">${field(d + 'propofol', 'Propofol 1%', { num: true, unit: 'ml/ora', help: '0,1 g di lipidi e 1,1 kcal per ml, sommati al bilancio.' })}${field(d + 'insulinaG', 'Glucosio per unità di insulina', { num: true, unit: 'g/UI', ph: 'nessuna' })}${ro('Insulina in sacca', 'ins', 'UI')}${ro('Kcal da propofol', 'propK', 'kcal')}</div>`, { hint: 'propofol, insulina' })}`],
          ['elettroliti', 'Elettroliti', `<p class="hint">Proposta: fabbisogno teorico medio sul peso di riferimento e sull’azoto della sacca (Na 1,5 e Ca 0,2 mEq/kg; Mg 1,5, K 3 e K fosfato 4 mEq per g di N).</p>
            ${saliTable('standard')}
            ${more('Conversioni ioni e SID', ioniBlock(), { hint: 'mEq per ione, SID' })}
            <div class="ro-grid">${ro('Ca + P', 'caP', '', { help: 'Calcio (mEq/L) + fosfato inorganico (mmol/L). Sopra 30 rischio, sopra 45 alto rischio di precipitazione.' })}${ro('P dai fosfolipidi', 'pfl', 'mmol', { help: 'Emulsione lipidica: circa 15 mmol di fosforo per litro.' })}${ro('Fosforo totale', 'ptot', 'mmol')}</div>`],
          ['vitamine', 'Vitamine e oligoelementi', vitBlock('standard')],
          ['farmaci', 'Farmaci extra sacca', farmaciBlock('standard')],
        ])}
        ${saveBar('standard')}
        </div>
        <div class="stack side sticky">
          ${panel('Bilanci', out('bilanci'))}
          ${panel('Volume e infusione', `<div class="ro-list">${ro('Volume sacca', 'vol', 'ml')}${ro('ml/kg/die', 'mlKg')}${ro('Osmolarità', 'osm', 'mOsm/L', { help: 'Somma delle mOsm dei componenti (glucosio 5,55 mOsm/g, soluzioni, sali) / volume in litri.' })}${ro('Infusione', 'mlh', 'ml/ora')}${ro('Gocce', 'gtt', 'gtt/min')}${ro('Via indicata', 'via')}</div>`)}
          ${panel('Allarmi', out('allarmi', 'div', 'alarms'), { aside: out('allCount', 'span') })}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p), s = draft('standard');
      if (!c.valido) { fill(root, { allarmi: alarms([['alto', 'Completa altezza e peso nella scheda anagrafica.']]) }); return; }
      const r = risultato('standard', p, c), W = c.peso, k = r.comp;
      const def = s.integraNE ? deficitNE(p, c) : null;
      const target = def ? def.kcal : c.kcal, nRif = def ? def.n : c.nBilancio;
      const rows = [];
      if (k.composta) {
        rows.push([`Glucosio ${r.st.gluConc}%`, `${fmt(k.glu, 0)} g`, k.volGlu, k.kcalG, `${fmt(r.ossG, 2)} mg/kg/min`]);
        if (k.lip) rows.push([`Emulsione lipidica ${r.st.lipConc}%`, `${fmt(k.lip, 0)} g`, k.volLip, k.kcalL, `${fmt(k.lip / W, 2)} g/kg`]);
        rows.push([k.aaSol.label, `${fmt(k.aa, 2)} g · N ${fmt(k.n, 2)} g`, k.volAA, k.aa * D.KCAL.aminoacidi, `${fmt(k.aa / W, 2)} g/kg`]);
      } else {
        rows.push(['Glucosio', `${fmt(k.glu, 0)} g`, null, k.kcalG, `${fmt(r.ossG, 2)} mg/kg/min`]);
        if (k.lip) rows.push(['Lipidi', `${fmt(k.lip, 0)} g`, null, k.kcalL, `${fmt(k.lip / W, 2)} g/kg`]);
        rows.push(['Aminoacidi', `${fmt(k.aa, 2)} g · N ${fmt(k.n, 2)} g`, null, k.kcal - k.kcalNP, `${fmt(k.aa / W, 2)} g/kg`]);
        rows.push(['Soluzioni (volume dichiarato meno acqua)', '', k.volComp, null, '']);
      }
      rows.push(['Elettroliti', '', r.volSali, null, ''], ['Vitamine e oligoelementi', '', r.vit.ml, null, ''], ['Acqua bidistillata', '', r.acqua, null, '']);
      if (r.prop.ml) rows.push(['Propofol (fuori sacca)', `${fmt(r.prop.lip, 1)} g lipidi`, null, r.prop.kcal, '']);
      const lista = r.lista.map((x) => `<tr class="${x.st.id === r.st.id ? 'is-cur' : ''}"><td><label class="radio"><input type="radio" name="sstd" data-k="drafts.standard.saccaId" value="${esc(x.st.id)}"${x.st.id === r.st.id ? ' checked' : ''}><span>${esc(x.st.nome)}</span></label></td><td class="num">${fmt(x.kcal, 0)}</td><td class="num ${Math.abs(x.scarto) <= 10 ? 'good' : ''}">${segno(x.scarto, 0)}%</td><td class="num">${fmt(x.n, 2)}</td><td class="num">${fmt(x.n / W, 3)}</td></tr>`).join('');
      const map = {
        neInfo: neInfo(p, c, s),
        lista: `<table class="tbl compact"><thead><tr><th>Sacca (${esc((D.tipiSaccaStandard.find((t) => t.id === r.tipo) || {}).label || '')})</th><th class="num">kcal</th><th class="num">Scarto</th><th class="num">N g</th><th class="num">N g/kg</th></tr></thead><tbody>${lista}</tbody></table>`,
        stNome: `Composizione: ${esc(r.st.nome)}`,
        comp: rows.map((x) => `<tr><th>${x[0]}</th><td class="num">${x[1]}</td><td class="num">${x[2] ? fmt(x[2], 1) + ' ml' : '—'}</td><td class="num">${x[3] ? fmt(x[3], 0) : '—'}</td><td class="num">${x[4]}</td></tr>`).join('') + `<tr class="tot"><th>Totale</th><td></td><td class="num">${fmt(r.vol, 1)} ml</td><td class="num">${fmt(r.kcalTot, 0)}</td><td class="num">${fmt(r.kcalKg, 2)} kcal/kg</td></tr>`,
        kcalTot: fmt(r.kcalTot, 0), kcalKg: fmt(r.kcalKg, 2), kcalNP: fmt(r.kcalNP, 0), gl: r.rapportoGL ? fmt(r.rapportoGL, 2) + ' : 1' : 'solo glucidi', ossG: fmt(r.ossG, 2), n: fmt(r.n, 2), nKg: fmt(r.nKg, 3), npn: fmt(r.kcalNPn, 0),
        eqp: fmt(r.eqProt, 2), acquaRo: fmt(r.acqua, 0), osm2: fmt(r.osm, 0), vol2: fmt(r.vol, 0),
        ins: r.insulina ? fmt(r.insulina, 1) : '—', propK: fmt(r.prop.kcal, 0), vol: fmt(r.vol, 0), mlKg: fmt(r.mlKg, 2), osm: fmt(r.osm, 0), caP: fmt(r.caP, 1), pfl: fmt(r.pFosfolipidi, 2), ptot: fmt(r.pTotale, 2),
        mlh: fmt(r.mlh, 2), gtt: fmt(r.gtt, 2), via: viaTxt(r.via),
        bilanci: balance(def ? 'Calorie (debito NE)' : 'Calorie', target, 'Richieste', r.kcalTot, 'Somministrate', 'kcal', 0) + balance('Azoto', nRif, def ? 'Debito NE' : c.nEscreto != null ? 'Escreto' : 'Richiesto', r.n, 'Somministrato', 'g', 2),
        allarmi: alarms(r.allarmi), allCount: alarmCount(r.allarmi),
      };
      const ph = { ricerca: fmt(r.kcalRicerca, 0), acqua: String(k.acqua) };
      saliFill(r, map, ph); ioniFill(r, map); vitFill(s, map, ph);
      fill(root, map); placeholders(root, ph);
      indNP(root, r, target, nRif, r.n);
      views.standard.last = r;
    },
  };

  /* ---------- NP personalizzata ---------- */
  views.personalizzata = {
    title: 'NP personalizzata',
    render() {
      const d = 'drafts.personalizzata.';
      return pageHead('NP personalizzata', 'Galenica su misura, come nella scheda di Ayrton: azoto e aminoacidi, elettroliti, kcal non proteiche, vitamine, consuntivi e infusione.') +
      `<div class="ne-bar panel">
        <div class="ne-k"><span>Debito kcal della N. enterale</span><b class="num" data-o="neDebKg">—</b><i>kcal/kg/die</i></div>
        <div class="ne-c">${check(d + 'integraNE', 'Integra la nutrizione enterale: la sacca copre solo il debito')}<span data-o="neInfo" class="hint"></span></div>
        ${field(d + 'variazioneKcalKg', 'Variazione', { num: true, unit: 'kcal/kg/die', cls: 'w-s', help: 'Aumenta o riduce le kcal da somministrare (es. −5 per una fase iniziale ipocalorica, +5 per un recupero). Si somma alla quota richiesta o al debito della NE.' })}
      </div>` + indicatoriNP() +
      `<div class="cols-main">
        <div class="stack">
        ${tabs('personalizzata', [
          ['azoto', 'Azoto', `
            <div class="grid g4">
              ${field(d + 'nKg', 'Debito di azoto', { num: true, unit: 'N g/kg', phOut: 'nKg', help: 'Proposto: azoto richiesto (o debito della NE) / peso, arrotondato a 3 decimali. Si può scrivere un valore diverso.' })}
              ${ro('N totale', 'n', 'g', { help: 'N g/kg × peso di riferimento.' })}
              ${ro('Kcal da somministrare', 'kcalTarget', 'kcal')}
              ${ro('Aminoacidi totali', 'aa', 'g', { help: 'N × FC della soluzione base (g di aminoacidi per g di azoto).' })}
            </div>
            <div class="grid g3">
              ${field(d + 'aaId', 'Soluzione aminoacidica base', { options: D.soluzioniAA.filter((x) => x.tipo === 'base').map((x) => [x.id, `${x.label} · FC ${fmt(x.fc, 2)}`]) })}
              ${field(d + 'bcaaId', 'Aminoacidi ramificati', { options: [['', 'Nessuna aggiunta'], ...D.soluzioniAA.filter((x) => x.tipo === 'bcaa').map((x) => [x.id, x.label])] })}
              ${field(d + 'bcaaPerc', 'BCAA desiderati', { num: true, unit: '% degli AA', help: 'Percentuale di ramificati voluta sugli aminoacidi (esclusa la glutamina). La soluzione base ne contiene già una parte: si aggiunge solo la differenza. g BCAA = AA × (% voluta − % base) / (100 − % base).' })}
              <div class="grid-gap"></div>
              ${field(d + 'glnId', 'Glutamina', { options: [['', 'Nessuna aggiunta'], ...D.soluzioniAA.filter((x) => x.tipo === 'gln').map((x) => [x.id, x.label])] })}
              ${field(d + 'glnPerc', 'Glutamina', { num: true, unit: '% degli AA', help: 'g di glutamina = % × aminoacidi totali. Dose usuale 0,3–0,5 g/kg/die (massimo circa 30% degli AA).' })}
            </div>
            <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Soluzione</th><th class="num">Conc.</th><th class="num">FC</th><th class="num">g</th><th class="num">ml</th><th class="num">N g</th></tr></thead><tbody data-o="aaTab"></tbody></table></div>
            <div class="ro-grid">
              ${ro('N corretto', 'nCorr', 'g', { cls: 'accent', help: 'Somma dei g di ogni soluzione / il suo FC: è l’azoto realmente somministrato.' })}${ro('Equivalente proteico', 'eqp', 'g', { help: 'N corretto × 6,25.' })}${ro('Proteine g/kg', 'eqpKg')}${ro('AA g/kg', 'aaKg')}
              ${ro('Kcal non proteiche', 'kcalNP', 'kcal', { help: 'Kcal da somministrare − N corretto × 25.' })}${ro('Kcal NP / g N', 'npn')}${ro('Glutamina g/kg', 'glnKg')}${ro('N corretto g/kg', 'nCorrKg')}
            </div>`],
          ['elettroliti', 'Elettroliti', `
            <div class="el-top">
              <div>
                <h4 class="sub">Fabbisogno teorico medio ${help('Na 1,5 e Ca 0,2 mEq/kg di peso; Mg 1,5, K 3 e K fosfato 4 mEq per g di N. In alternativa al fosfato inorganico: fosforo da F 1-6 DP = 4 mEq per g di N corretto.')}</h4>
                <table class="tbl compact"><tbody data-o="teorTab"></tbody></table>
              </div>
              <div class="el-opts">
                <div class="row-start">${check(d + 'insuffRenEp', 'Insufficienza renale o epatica')}${help('Nell’insufficienza renale ridurre potassio, fosforo e magnesio e scegliere la soluzione aminoacidica per l’insufficienza renale; nell’epatica limitare sodio e liquidi e preferire una soluzione arricchita in ramificati. I valori proposti non cambiano: vanno corretti a mano.')}</div>
                <div class="row-start"><span class="hint">Valori pediatrici di riferimento</span>${help(`Riferimenti ESPGHAN/ESPEN 2018 per kg/die: ${D.pediatrici.map(([a, b]) => `<b>${a}</b> ${b}`).join('; ')}.`)}</div>
                <p class="hint">La tabella dei sali parte da questi valori: scrivi un numero solo per cambiarli.</p>
              </div>
            </div>
            <h4 class="sub">Sali da aggiungere in sacca</h4>
            ${saliTable('personalizzata')}
            ${more('Conversioni ioni e SID', ioniBlock(), { hint: 'mEq per ione, SID' })}
            <div class="ro-grid">${ro('P dai fosfolipidi', 'pfl', 'mmol', { help: 'Emulsioni lipidiche: 15 mmol di fosforo per litro.' })}${ro('Fosforo totale', 'ptot', 'mmol')}${ro('Ca + P', 'caP', '', { help: 'Calcio (mEq/L) + fosfato inorganico (mmol/L). Sopra 30 rischio, sopra 45 alto rischio di precipitazione: usare il fosforo organico.' })}${ro('Volume dei sali', 'volSali', 'ml')}</div>`],
          ['kcal', 'Kcal NP e sedazione', `
            <div class="kpair"><span>Kcal NP/g N <b class="num" data-o="npn2">—</b></span><span>Kcal NP <b class="num" data-o="kcalNP2">—</b></span></div>
            <div class="cols-el">
              <div>
                <h4 class="sub">Lipidi ${help('Kcal lipidiche = % × kcal non proteiche. Le kcal del propofol si sottraggono dall’emulsione. g = kcal / kcal per g; ml = kcal / kcal per ml dell’emulsione.')}</h4>
                <div class="grid g2">
                  ${field(d + 'percLip', '% kcal lipidiche', { num: true, unit: '%', ph: '40', help: 'Quota delle kcal non proteiche data dai lipidi: abituale 30–50%, non oltre 60%.' })}
                  ${field(d + 'propofol', 'Sedazione: propofol', { num: true, unit: 'ml/ora', help: 'Propofol 1%: 0,1 g di lipidi e 1,1 kcal per ml, sulle 24 ore.' })}
                  ${field(d + 'emId', 'Emulsione lipidica', { options: D.emulsioni.map((x) => [x.id, x.label]), cls: 'span2' })}
                </div>
                <div class="ro-list">${ro('Tipo lipidi', 'tipoLip')}${ro('Kcal G/L', 'gl')}${ro('Kcal', 'kcalL', 'kcal')}${ro('g lipidi', 'lipG', 'g')}${ro('Lipidi g/kg/die', 'lipKg')}${ro('Volume', 'volEm', 'ml')}${ro('Propofol', 'prop', '')}</div>
                ${more('Integrazione omega-3', `${field(d + 'omega3', 'Integrazione omega-3', { num: true, unit: '% dei lipidi', ph: '0', help: 'Quota dei grammi di lipidi data dall’olio di pesce 10% (massimo 20%, circa 0,2 g/kg/die). Il resto viene dall’emulsione base.' })}
                  <div class="ro-list">${ro('Lipidi omega-3 (≤ 0,2)', 'omegaKg', 'g/kg/die')}${ro('Integrazione omega-3', 'omega', '')}${ro('Emulsione lipidica base', 'lipBase', '')}</div>`, { hint: 'olio di pesce' })}
              </div>
              <div>
                <h4 class="sub">Glucidi ${help('Kcal glucidiche = kcal non proteiche − kcal lipidiche. Glucosio g = kcal / 3,75. Volume = g / concentrazione.')}</h4>
                <div class="ro-list">${ro('Kcal glucidiche', 'kcalG', 'kcal')}${ro('Kcal glucidiche/kg', 'kcalGKg')}${ro('Oss. glucosio', 'gir2', 'mg/kg/min')}${ro('Glucosio', 'glu', 'g')}</div>
                <div class="grid g2">
                  ${field(d + 'gluConc', 'Soluzione glucosata', { options: D.concGlucosio.map((x) => [x, `Glucosio ${x}%`]), def: 50 })}
                  ${ro('Volume', 'volGlu', 'ml')}
                  ${field(d + 'insulinaG', 'Insulina: glucosio per unità', { num: true, unit: 'g/UI', ph: 'nessuna' })}
                  ${ro('Insulina', 'ins', 'UI')}
                </div>
                <div class="qr-box"><span>QR calcolato della soluzione ${help('(kcal glucidiche × 1,0 + kcal lipidiche × 0,7) / (kcal glucidiche + kcal lipidiche).')}</span><b class="num" data-o="qr">—</b><span class="pill" data-o="qrLeg"></span></div>
                ${more('Legenda dei valori QR', legendaQR(), { hint: 'come in Ayrton' })}
              </div>
            </div>`],
          ['vitamine', 'Vitamine e oligoelementi', vitBlock('personalizzata')],
          ['consuntivi', 'Consuntivi e infusione', `
            <div class="cons">
              <div class="frac"><span>Somma osmolarità</span><b class="num" data-o="mOsm">—</b><hr><b class="num" data-o="volBase">—</b><span>Volume base ml</span></div>
              <div class="frac-eq"><i aria-hidden="true">=</i><div><b class="num" data-o="osmBase">—</b><span>Osm. finale ${help('Somma delle mOsm di glucosio (5,55 mOsm/g), soluzioni aminoacidiche, emulsioni e sali, divisa per il volume dei componenti.')}</span></div></div>
              <div class="ro-list">
                ${ro('Volume aggiunto (acqua)', 'acqua', 'ml', { help: 'Volume finale − volume dei componenti.' })}
                ${ro('Acqua da ossidazione endogena', 'acquaEnd', 'ml', { help: '13 ml ogni 100 kcal.' })}
                ${ro('Osmolarità corretta', 'osm2', 'mOsm/L', { cls: 'accent', help: 'Somma delle mOsm / volume finale.' })}
              </div>
              <div class="grid g1">${field(d + 'volumeFinale', 'Volume finale', { num: true, unit: 'ml', phOut: 'volFin', help: 'Proposto: volume dei componenti arrotondato per eccesso ai 50 ml.' })}</div>
            </div>
            <div class="grid g4">
              ${ro('ml/kg/die', 'mlKg')}
              ${field(d + 'ore', 'Pompa', { num: true, unit: 'ore', ph: '24' })}
              ${ro('Velocità', 'mlh', 'ml/ora')}${ro('Infusione', 'gtt', 'gtt/min', { help: 'ml/ora × 20 gocce/ml / 60. Ayrton in questa scheda mostra 32 gtt/min per 83 ml/ora: vedi la documentazione.' })}
              ${field(d + 'venaInfusione', 'Infusione in vena', { options: [['', '— da scegliere —'], ['centrale', 'Centrale'], ['periferica', 'Periferica']], cls: 'span2' })}
              <div class="span2 vena" data-o="vena"></div>
            </div>
            <h4 class="sub">Sequenza di preparazione ${help('Ordine della stampa di Ayrton, utilizzabile per le preparazioni galeniche in assenza di miscelatore.')}</h4>
            ${out('seq', 'ol', 'seq')}`],
          ['farmaci', 'Farmaci extra sacca', farmaciBlock('personalizzata')],
        ])}
        ${saveBar('personalizzata', { scadenza: true })}
        </div>
        <div class="stack side sticky">
          ${panel('Bilanci', out('bilanci'))}
          ${panel('Sacca', `<div class="ro-list">${ro('Kcal totali', 'kcalTot', 'kcal')}${ro('Volume finale', 'vol2', 'ml')}${ro('Osmolarità', 'osm', 'mOsm/L')}${ro('Velocità', 'mlh2', 'ml/ora')}${ro('Via indicata', 'via')}</div>`)}
          ${panel('Allarmi', out('allarmi', 'div', 'alarms'), { aside: out('allCount', 'span') })}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p), s = draft('personalizzata');
      if (!c.valido) { fill(root, { allarmi: alarms([['alto', 'Completa altezza e peso nella scheda anagrafica.']]) }); return; }
      const def = s.integraNE ? deficitNE(p, c) : null;
      const r = C.npPersonalizzata(c, s, def), W = c.peso;
      const neD = p.drafts && p.drafts.enterale && p.drafts.enterale.prodottoId ? C.enterale(c, p.drafts.enterale) : null;
      const aaRow = (sol, g, ml) => sol ? `<tr><th>${esc(sol.label)}</th><td class="num">${fmt(sol.conc, 1)}%</td><td class="num">${fmt(sol.fc, 2)}</td><td class="num">${fmt(g, 2)}</td><td class="num">${fmt(ml, 1)}</td><td class="num">${fmt(g / sol.fc, 2)}</td></tr>` : '';
      const teor = [['Sodio cloruro', r.teorici.Na, '1,5 mEq/kg'], ['Calcio gluconato', r.teorici.Ca, '0,2 mEq/kg'], ['Magnesio solfato', r.teorici.Mg, '1,5 mEq/g N'], ['K (aspartato, cloruro, acetato)', r.teorici.K, '3 mEq/g N'], ['Potassio fosfato', r.teorici.KPO4, '4 mEq/g N']];
      const vena = s.venaInfusione;
      const map = {
        neDebKg: neD ? fmt(neD.bilKcalKg, 2) : '—',
        neInfo: neInfo(p, c, s),
        n: fmt(r.n, 2), kcalTarget: fmt(r.kcalTarget, 1), aa: fmt(r.aa, 2), aaKg: fmt(r.aaKg, 2),
        aaTab: aaRow(r.base, r.baseG, r.baseVol) + aaRow(r.bcaaSol, r.bcaaG, r.bcaaVol) + aaRow(r.glnSol, r.glnG, r.glnVol) + `<tr class="tot"><th>Totale aminoacidi</th><td></td><td></td><td class="num">${fmt(r.baseG + r.bcaaG + r.glnG, 2)}</td><td class="num">${fmt(r.aaVol, 1)}</td><td class="num">${fmt(r.nCorr, 2)}</td></tr>`,
        nCorr: fmt(r.nCorr, 2), eqp: fmt(r.eqProt, 2), eqpKg: fmt(r.eqProtKg, 2), kcalNP: fmt(r.kcalNP, 2), npn: fmt(r.kcalNPn, 2), glnKg: fmt(r.glnKg, 2), nCorrKg: fmt(r.nCorrKg, 3),
        teorTab: teor.map(([l, val, f]) => `<tr><th>${l}</th><td class="num">${fmt(val, 2)}</td><td class="u">mEq · ${f}</td></tr>`).join('') + `<tr><th>Fosforo da F 1-6 DP <small>(in alternativa)</small></th><td class="num">${fmt(r.teorici.F16DP, 2)}</td><td class="u">mEq · 4 mEq/g N corretto</td></tr>`,
        pfl: fmt(r.pFosfolipidi, 2), ptot: fmt(r.pTotale, 2), caP: fmt(r.caP, 1), volSali: fmt(r.volSali, 1),
        npn2: fmt(r.kcalNPn, 2), kcalNP2: fmt(r.kcalNP, 2), tipoLip: esc(r.em.tipo), gl: r.rapportoGL ? fmt(r.rapportoGL, 2) + ' : 1' : '—', kcalL: fmt(r.kcalLipTarget, 2),
        lipG: fmt(r.lipEm, 2), lipKg: fmt(r.lipKg, 2), volEm: fmt(r.volEm, 2), prop: r.prop.ml ? `${fmt(r.prop.kcal, 0)} kcal · ${fmt(r.prop.lip, 1)} g` : '—',
        omegaKg: fmt(r.omegaKg, 2), omega: `${fmt(r.omegaVol, 2)} ml · ${fmt(r.omegaG, 2)} g`, lipBase: `${fmt(r.lipBaseVol, 2)} ml · ${fmt(r.lipBaseG, 2)} g`,
        kcalG: fmt(r.kcalG, 2), kcalGKg: fmt(r.kcalGKg, 2), gir2: fmt(r.ossG, 2), glu: fmt(r.glu, 2), volGlu: fmt(r.volGlu, 1), ins: r.insulina ? fmt(r.insulina, 1) : '—',
        qr: fmt(r.qr, 2), qrLeg: esc(r.qrLegenda),
        mOsm: fmt(r.mOsm, 2), volBase: fmt(r.volBase, 0), osmBase: fmt(r.osmBase, 2), acqua: fmt(r.acqua, 0), acquaEnd: fmt(r.acquaEndogena, 0), osm2: fmt(r.osm, 0),
        mlKg: fmt(r.mlKg, 2), mlh: fmt(r.mlh, 0), gtt: fmt(r.gtt, 1),
        vena: r.via === 'centrale' ? `<span class="bad">Si consiglia infusione in vena centrale</span> (osmolarità ${fmt(r.osm, 0)} mOsm/L)${vena === 'periferica' ? ': la vena periferica scelta non è adatta.' : ''}` : `Infondibile anche in vena periferica (osmolarità ≤ 850 mOsm/L).`,
        seq: r.sequenza.map((x) => `<li>${esc(x)}</li>`).join(''),
        kcalTot: fmt(r.kcalTot, 1), vol2: fmt(r.vol, 0), osm: fmt(r.osm, 0), mlh2: fmt(r.mlh, 1), via: viaTxt(vena || r.via),
        bilanci: balance(def ? 'Calorie (debito NE)' : 'Bilancio calorico', r.kcalTarget, 'Kcal richieste', r.kcalTot, 'Kcal somministrate', 'kcal', 1) +
          balance('Bilancio azotato', r.nRif, def ? 'Debito NE g' : c.nEscreto != null ? 'N escreto/die g' : 'N richiesto g', r.nCorr, 'N somministrato/die g', 'g', 2),
        allarmi: alarms(r.allarmi), allCount: alarmCount(r.allarmi),
      };
      const ph = { nKg: fmt(r.nKgSuggerito, 3), volFin: fmt(Math.ceil(r.volBase / 50) * 50, 0) };
      saliFill(r, map, ph); ioniFill(r, map); vitFill(s, map, ph);
      fill(root, map); placeholders(root, ph);
      root.querySelectorAll('.qr-leg tr[data-qr]').forEach((tr) => tr.classList.toggle('is-cur', tr.dataset.qr === r.qrLegenda));
      const leg = root.querySelector('[data-o="qrLeg"]'); if (leg) leg.className = 'pill ' + (r.qrLegenda === 'Range ottimale' ? 'ok' : 'warn');
      indNP(root, r, r.kcalTarget, r.nRif, r.nCorr);
      views.personalizzata.last = r;
    },
  };

  /* ---------- Nutrizione enterale ---------- */
  views.enterale = {
    title: 'Enterale',
    render() {
      const d = 'drafts.enterale.';
      // la formula mostrata conta come scelta: così NP integrativa e NA mista leggono la stessa NE che si vede qui
      const s = draft('enterale'); if (!s.prodottoId) { s.prodottoId = D.enterali[0].id; save(); }
      return pageHead('Nutrizione enterale', 'Copertura del fabbisogno con le formule enterali, via e modalità di somministrazione, dieta per os e integrazioni.') +
      `<div class="ind-strip">
        ${ind('kcal', 'Calorie', 'kcal/die', 'Kcal totali (formula + dieta + integrazioni + propofol) rispetto alla quota calorica richiesta.')}
        ${ind('azoto', 'Azoto', 'g/die', 'Azoto = proteine / 6,25, confrontato con l’azoto escreto.')}
        ${ind('osm', 'Osmolarità', 'mOsm/L', 'Osmolarità della formula diluita con l’acqua aggiunta. Per via digiunale preferire ≤ 400.')}
        ${ind('vel', 'Velocità', 'ml/ora', '(Formula + acqua aggiunta) / ore di infusione.')}
        ${ind('liq', 'Liquidi', 'ml/kg/die', 'Volume totale (formula + acqua + lavaggi) per kg.')}
      </div>
      <div class="cols-main">
        <div class="stack">
        ${tabs('enterale', [
          ['apporti', 'Apporti', `
            <div class="grid g4">
              ${field(d + 'prodottoId', 'Formula enterale', { options: D.enterali.map((x) => [x.id, `${x.nome} · ${fmt(x.kcalMl, 2)} kcal/ml`]), cls: 'span2' })}
              ${field(d + 'volume', 'Volume della formula', { num: true, unit: 'ml', phOut: 'volTeo', help: 'Vuoto = volume teorico che copre il fabbisogno (al netto di dieta e integrazioni), arrotondato ai 50 ml.' })}
              ${ro('Volume teorico', 'volTeo2', 'ml')}
              ${field(d + 'volumeAggiunto', 'Acqua aggiunta', { num: true, unit: 'ml' })}
              ${field(d + 'lavaggio', 'Lavaggio della sonda', { num: true, unit: 'ml/die' })}
            </div>
            <div class="prod" data-o="prod"></div>
            <div class="ro-grid">
              ${ro('Kcal della formula', 'kcalNE', 'kcal', { cls: 'accent' })}${ro('Proteine', 'protNE', 'g')}${ro('Azoto', 'nNE', 'g', { help: 'Volume × proteine per 100 ml / 100 / 6,25.' })}${ro('Aminoacidi', 'aaNE', 'g', { help: 'N × 7, come in Ayrton.' })}
              ${ro('Kcal NP / g N', 'npnNE', '', { help: '(kcal − N × 25) / N.' })}${ro('Rapporto kcal G/L', 'gl', '', { help: 'Carboidrati × 4 / (lipidi × 9).' })}${ro('Osmolarità finale', 'osm', 'mOsm/L', { help: 'Osmolarità della formula × volume formula / (volume formula + acqua aggiunta).' })}${ro('Acqua libera', 'acqua', 'ml', { help: 'Acqua della formula + acqua aggiunta + lavaggi.' })}
              ${ro('Debito calorico', 'debKcal', 'kcal')}${ro('Debito per kg', 'debKg', 'kcal/kg/die')}${ro('Bilancio azotato', 'bilN', 'g')}${ro('Volume totale', 'volTot', 'ml')}
            </div>`],
          ['via', 'Via e modalità', `
            <div class="grid g4">
              ${field(d + 'via', 'Via di somministrazione', { options: D.vieEnterali, cls: 'span2' })}
              ${field(d + 'modalita', 'Modalità', { options: D.modalitaEnterali, cls: 'span2' })}
              ${field(d + 'ore', 'Ore di infusione', { num: true, unit: 'ore/die', ph: '24' })}
              ${ro('Velocità', 'mlh', 'ml/ora')}
            </div>
            <h4 class="sub">Induzione progressiva ${help('Si parte da 20 ml/ora e si aumenta ogni giorno fino alla velocità piena, controllando ristagno gastrico, diarrea e distensione.')}</h4>
            ${out('ind', 'div', 'table-wrap')}`],
          ['dieta', 'Dieta fisiologica', `
            <p class="hint">Quanto il paziente assume per bocca: si somma alla nutrizione enterale.</p>
            <div class="grid g4">${field(d + 'dietaKcal', 'Kcal assunte per os', { num: true, unit: 'kcal' })}${field(d + 'dietaProt', 'Proteine assunte per os', { num: true, unit: 'g' })}</div>
            ${field(d + 'dietaNote', 'Dieta e consistenza', { textarea: true, rows: 3, ph: 'es. dieta semiliquida, acqua gelificata, frazionata in 5 pasti' })}`],
          ['integrazioni', 'Integrazioni e sedazione', `
            <div class="grid g4">
              ${field(d + 'onsId', 'Integratore orale', { options: [['', 'Nessuno'], ...D.enterali.map((x) => [x.id, x.nome])], cls: 'span2' })}
              ${field(d + 'onsMl', 'Volume integratore', { num: true, unit: 'ml/die' })}
              ${ro('Kcal integratore', 'onsK', 'kcal')}
              ${field(d + 'moduloProt', 'Modulo proteico', { num: true, unit: 'g/die' })}
              ${field(d + 'glutamina', 'Glutamina', { num: true, unit: 'g/die', help: 'L’eventuale glutamina va calcolata in entrambe le prescrizioni: NE e NP.' })}
              ${field(d + 'propofol', 'Sedazione: propofol 1%', { num: true, unit: 'ml/ora', help: '1,1 kcal per ml sulle 24 ore.' })}
              ${ro('Kcal da propofol', 'propK', 'kcal')}
            </div>`],
        ])}
        ${panel('Totale della giornata', `<div class="ro-grid">
            ${ro('Kcal totali', 'kcalTot', 'kcal', { cls: 'accent' })}${ro('Kcal/kg', 'kcalKg')}${ro('Kcal NP', 'kcalNP', 'kcal')}${ro('Kcal NP / g N', 'npn')}
            ${ro('Proteine totali', 'prot', 'g')}${ro('Azoto', 'n', 'g')}${ro('N g/kg/die', 'nKg')}${ro('ml/kg/die', 'mlKg')}
          </div>`)}
        ${saveBar('enterale')}
        </div>
        <div class="stack side sticky">
          ${panel('Bilanci', out('bilanci'))}
          ${panel('Allarmi', out('allarmi', 'div', 'alarms'), { aside: out('allCount', 'span') })}
          ${panel('', `<a class="btn wide" href="#mista">Copri il debito con una NP (NA mista)</a>`, { cls: 'slim' })}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p), s = draft('enterale');
      if (!c.valido) { fill(root, { allarmi: alarms([['alto', 'Completa altezza e peso nella scheda anagrafica.']]) }); return; }
      const r = C.enterale(c, s), pr = r.pr;
      placeholders(root, { volTeo: fmt(Math.round(r.volTeorico / 50) * 50, 0) });
      fill(root, {
        volTeo2: fmt(r.volTeorico, 0),
        prod: `<span><b>${fmt(pr.kcalMl, 2)}</b> kcal/ml</span><span><b>${fmt(pr.prot, 2)}</b> g proteine/100 ml</span><span><b>${fmt(pr.carbo, 1)}</b> g carboidrati</span><span><b>${fmt(pr.lip, 1)}</b> g lipidi</span><span><b>${pr.osm}</b> mOsm/L</span><span>acqua <b>${pr.acqua}%</b></span>${pr.fibre ? `<span>fibre <b>${fmt(pr.fibre, 1)}</b> g</span>` : ''}`,
        kcalNE: fmt(r.kcalNE, 0), protNE: fmt(r.protNE, 2), nNE: fmt(r.nNE, 2), aaNE: fmt(r.aaNE, 2), npnNE: fmt(r.kcalNPnNE, 2), gl: r.rapportoGL ? fmt(r.rapportoGL, 2) + ' : 1' : '—',
        osm: fmt(r.osm, 2), acqua: fmt(r.acquaLibera, 0), debKcal: segno(r.bilKcal, 0), debKg: segno(r.bilKcalKg, 2), bilN: segno(r.bilN, 2), volTot: fmt(r.volTot, 0),
        mlh: fmt(r.mlh, 1), onsK: fmt(r.onsKcal, 0), propK: fmt(r.propofolKcal, 0),
        ind: `<table class="tbl compact"><thead><tr><th>Giorno</th><th class="num">Ore</th><th class="num">ml/ora</th><th class="num">Volume</th><th class="num">Kcal</th></tr></thead><tbody>${r.induzione.map((g) => `<tr><td class="num">${g.giorno}</td><td class="num">${g.ore}</td><td class="num">${g.mlh}</td><td class="num">${fmt(g.vol, 0)}</td><td class="num">${fmt(g.vol * pr.kcalMl * (r.vol / Math.max(1, r.vol + r.agg)), 0)}</td></tr>`).join('')}</tbody></table>`,
        kcalTot: fmt(r.kcalTot, 0), kcalKg: fmt(r.kcalKg, 2), kcalNP: fmt(r.kcalNP, 0), npn: fmt(r.kcalNPn, 0), prot: fmt(r.prot, 1), n: fmt(r.n, 2), nKg: fmt(r.nKg, 3), mlKg: fmt(r.mlKg, 2),
        bilanci: balance('Calorie', c.kcal, 'Richieste', r.kcalTot, 'Somministrate', 'kcal', 0) + balance('Azoto', c.nBilancio, c.nEscreto != null ? 'Escreto' : 'Richiesto', r.n, 'Somministrato', 'g', 2),
        allarmi: alarms(r.allarmi), allCount: alarmCount(r.allarmi),
      });
      const digiunale = s.via === 'snd' || s.via === 'pej';
      setInd(root, 'kcal', fmt(r.kcalTot, 0), stKcal(r.kcalTot, c.kcal), `${segno(r.bilKcal, 0)} rispetto a ${fmt(c.kcal, 0)}`);
      setInd(root, 'azoto', fmt(r.n, 2), stBilN(r.bilN), `bilancio ${segno(r.bilN, 2)} g`);
      setInd(root, 'osm', fmt(r.osm, 0), digiunale && r.osm > 400 ? 'crit' : r.osm > 450 ? 'warn' : 'ok', digiunale ? 'via digiunale' : 'via gastrica');
      setInd(root, 'vel', fmt(r.mlh, 0), r.mlh > 125 ? 'warn' : 'ok', `su ${r.ore} ore`);
      setInd(root, 'liq', fmt(r.mlKg, 1), r.mlKg > 40 ? 'warn' : r.mlKg < 25 ? 'note' : 'ok', r.mlKg > 40 ? 'sovraccarico?' : r.mlKg < 25 ? 'idratazione?' : 'nei limiti');
      views.enterale.last = r;
    },
  };

  /* ---------- NA mista ---------- */
  views.mista = {
    title: 'NA mista',
    render() {
      const d = 'drafts.mista.';
      return pageHead('NA mista (NE + NP)', 'La nutrizione enterale copre ciò che il paziente tollera; la parenterale completa il fabbisogno. Le due parti si modificano nelle rispettive schede.') +
      `<div class="ind-strip">
        ${ind('kcal', 'Calorie totali', 'kcal/die', 'Kcal di NP + NE rispetto alla quota calorica richiesta.')}
        ${ind('kcalkg', 'Kcal/kg', 'kcal/kg/die', 'Oltre 35 kcal/kg/die rischio di iperalimentazione.')}
        ${ind('nkg', 'Azoto', 'g/kg/die', 'Oltre 0,35 g/kg/die controllare funzione renale e urea.')}
        ${ind('vol', 'Liquidi', 'ml/kg/die', 'Oltre 40 ml/kg/die attenzione al sovraccarico idrico.')}
      </div>
      <div class="cols-main">
        <div class="stack">
          ${panel('Composizione', `${seg(d + 'tipoNP', 'Parenterale', [['commerciale', 'NP commerciale'], ['personalizzata', 'NP personalizzata'], ['standard', 'NP standard']], { def: 'commerciale' })}
            ${out('ne', 'div', 'callout-slot')}
            ${out('tab', 'div', 'table-wrap')}
            <div class="row-start">${out('links', 'span', 'links')}</div>`)}
          ${panel('Proposta per la parenterale', out('proposta'))}
          ${panel('Annotazioni', `<div class="grid g3">${field(d + 'note', 'Annotazioni', { textarea: true, rows: 3, cls: 'span2' })}${field(d + 'scadenza', 'Data scadenza prescrizione', { type: 'date' })}</div>`)}
          ${saveBar('mista')}
        </div>
        <div class="stack side sticky">
          ${panel('Bilanci', out('bilanci'))}
          ${panel('Allarmi', out('allarmi', 'div', 'alarms'), { aside: out('allCount', 'span') })}
        </div>
      </div>`;
    },
    update(root) {
      const p = cur(), c = C.contesto(p);
      if (!c.valido) { fill(root, { allarmi: alarms([['alto', 'Completa altezza e peso nella scheda anagrafica.']]) }); return; }
      const r = risultato('mista', p, c), W = c.peso, ne = r.ne, np = r.np;
      const row = (l, a, b, t, dec) => `<tr><th>${l}</th><td class="num">${fmt(a, dec)}</td><td class="num">${ne ? fmt(b, dec) : '—'}</td><td class="num strong">${fmt(t, dec)}</td></tr>`;
      const pr = r.proposta;
      const coperto = ne && r.deficitKcal < c.kcal * 0.1;   // la NE copre già oltre il 90% del fabbisogno
      fill(root, {
        ne: !ne ? `<div class="callout warn">La scheda Enterale non è compilata: <a href="#enterale">scegli formula e volume</a>. Ora la NA mista coincide con la sola parenterale.</div>`
          : !r.integraNE ? `<div class="callout note">La parenterale è calcolata sull’intero fabbisogno. <button class="btn small" data-act="integra-ne" data-tipo="${r.tipoNP}">Fai coprire alla NP solo il debito della NE</button></div>` : `<div class="callout ok">La parenterale copre il debito lasciato dalla NE (${fmt(r.deficitKcal, 0)} kcal).</div>`,
        tab: `<table class="tbl mix"><thead><tr><th></th><th>Parenterale<br><small>${esc(np.label)}</small></th><th>Enterale<br><small>${ne ? esc(ne.pr.nome) : '—'}</small></th><th>Totale</th></tr></thead><tbody>
          ${row('Kcal', np.kcal, ne && ne.kcalTot, r.tot.kcal, 0)}${row('Kcal/kg/die', r.perKg.np.kcal, r.perKg.ne.kcal, r.perKg.tot.kcal, 2)}
          ${row('Azoto g', np.n, ne && ne.n, r.tot.n, 2)}${row('N g/kg/die', r.perKg.np.n, r.perKg.ne.n, r.perKg.tot.n, 3)}
          ${row('Volume ml', np.vol, ne && ne.volTot, r.tot.vol, 0)}${row('ml/kg/die', r.perKg.np.vol, r.perKg.ne.vol, r.perKg.tot.vol, 2)}
          <tr><th>Glutamina ${help('In NP: ml della soluzione e g; in NE: g. La glutamina va calcolata in entrambe le prescrizioni.')}</th><td class="num">${r.gln.npMl ? `${fmt(r.gln.npMl, 2)} ml · ${fmt(r.gln.npG, 2)} g` : '—'}</td><td class="num">${r.gln.neG ? fmt(r.gln.neG, 1) + ' g' : '—'}</td><td class="num strong">${r.gln.totG ? `${fmt(r.gln.kg, 2)} g/kg · ${fmt(r.gln.mlh, 2)} ml/ora` : '—'}</td></tr>
          ${r.propMl ? `<tr><th>Propofol</th><td colspan="3" class="num">${fmt(r.propMl, 0)} ml/die, kcal incluse nei totali</td></tr>` : ''}
        </tbody></table>`,
        links: `<a class="btn small" href="#${r.tipoNP}">Modifica la ${TIPI[r.tipoNP]}</a> <a class="btn small" href="#enterale">Modifica l’enterale</a>`,
        proposta: coperto ? `<p>La nutrizione enterale copre già il ${fmt(Math.min(100, ne.kcalTot / (c.kcal || 1) * 100), 0)}% del fabbisogno calorico (debito ${fmt(r.deficitKcal, 0)} kcal): una parenterale integrativa non serve.</p>`
          : pr ? `<p>Debito da coprire con la parenterale: <b class="num">${fmt(r.deficitKcal, 0)} kcal</b>. La sacca commerciale più piccola che lo copre è <b>${esc(pr.b.nome)}</b> (${fmt(pr.b.kcal, 0)} kcal, ${fmt(pr.b.n, 1)} g N, ${fmt(pr.b.vol, 0)} ml${pr.b.lip ? '' : ', senza lipidi'}).</p><div class="row-start"><button class="btn primary small" data-act="use-bag" data-id="${pr.b.id}">Usa questa sacca nella NP commerciale</button></div>` : '',
        bilanci: balance('Calorie', c.kcal, 'Richieste', r.tot.kcal, 'Somministrate', 'kcal', 0) + balance('Azoto', c.nBilancio, c.nEscreto != null ? 'Escreto' : 'Richiesto', r.tot.n, 'Somministrato', 'g', 2),
        allarmi: alarms(r.allarmi), allCount: alarmCount(r.allarmi),
      });
      setInd(root, 'kcal', fmt(r.tot.kcal, 0), stKcal(r.tot.kcal, c.kcal), `${segno(r.bilKcal, 0)} rispetto a ${fmt(c.kcal, 0)}`);
      setInd(root, 'kcalkg', fmt(r.perKg.tot.kcal, 2), r.perKg.tot.kcal > 35 ? 'warn' : 'ok', r.perKg.tot.kcal > 35 ? 'oltre 35' : 'nei limiti');
      setInd(root, 'nkg', fmt(r.perKg.tot.n, 3), r.perKg.tot.n > 0.35 ? 'warn' : 'ok', `bilancio ${segno(r.bilN, 2)} g`);
      setInd(root, 'vol', fmt(r.perKg.tot.vol, 2), r.perKg.tot.vol > 40 ? 'warn' : 'ok', `${fmt(r.tot.vol, 0)} ml totali`);
      views.mista.last = r;
    },
  };

  /* ---------- Esami e andamento ---------- */
  views.andamento = {
    title: 'Esami e andamento',
    render() {
      return pageHead('Esami e andamento', 'Risposta alla terapia nutrizionale: proteine a turnover rapido, linfociti, bilancio azotato e peso.') +
      `${panel('Indici prognostici sull’ultimo esame', out('indici', 'div', 'ro-grid'))}
       ${panel('Andamento', out('charts', 'div', 'charts'), { aside: '<span class="hint">Fascia chiara: intervallo di riferimento</span>' })}
       ${panel('Nuovo esame', `<div class="grid g5">
          <div class="field"><div class="lbl"><label for="nx_data">Data</label></div><div class="ctrl"><input id="nx_data" type="date" value="${OGGI}"></div></div>
          ${D.esami.map((e) => `<div class="field is-num"><div class="lbl"><label for="nx_${e.id}">${e.label}</label></div><div class="ctrl"><input id="nx_${e.id}" type="text" inputmode="decimal" autocomplete="off"><span class="unit">${e.unita}</span></div></div>`).join('')}
        </div><div class="row-end"><button class="btn primary" data-act="add-esame">Aggiungi esame</button></div>`)}
       ${panel('Storico esami', out('tab', 'div', 'table-wrap'))}`;
    },
    update(root) {
      const p = cur(), ex = (p.esami || []).slice().sort((a, b) => a.data.localeCompare(b.data));
      const last = ex[ex.length - 1];
      const ind = C.indici(p, last);
      const nriCl = ind.nri == null ? '' : ind.nri > 100 ? 'Nessun rischio' : ind.nri >= 97.5 ? 'Rischio lieve' : ind.nri >= 83.5 ? 'Rischio moderato' : 'Rischio severo';
      const pniCl = ind.pni == null ? '' : ind.pni >= 45 ? 'Buono' : ind.pni >= 40 ? 'Intermedio' : 'Rischio elevato';
      const tile = (l, v, cl, h) => `<div class="ro"><span class="lbl">${l}${help(h)}</span><span class="val"><b class="num">${v}</b></span><span class="cl ${/severo|elevato/.test(cl) ? 'crit' : /moderato|Intermedio|lieve/.test(cl) ? 'warn' : 'ok'}">${cl}</span></div>`;
      const charts = D.esami.map((e) => {
        const pts = ex.filter((x) => num(x[e.id]) != null).map((x) => ({ x: x.data, y: num(x[e.id]) }));
        if (!pts.length) return '';
        const lv = pts[pts.length - 1].y;
        const fuori = (e.min != null && lv < e.min) || (e.max != null && lv > e.max);
        return `<figure class="mini"><figcaption><span>${e.label}</span><b class="num${fuori ? ' bad' : ''}">${fmt(lv, e.id === 'linfociti' ? 0 : 1)}</b><i>${e.unita}</i></figcaption>${lineChart(pts, { min: e.min, max: e.max, unit: e.unita, label: e.label, dec: e.id === 'linfociti' ? 0 : 1 })}</figure>`;
      }).join('');
      fill(root, {
        indici: last ? tile('NRI (Buzby)', fmt(ind.nri, 1), nriCl, '1,519 × albumina (g/L) + 41,7 × peso attuale / peso abituale.') + tile('PNI (Onodera)', fmt(ind.pni, 1), pniCl, '10 × albumina (g/dL) + 0,005 × linfociti/mm³.') + `<div class="ro"><span class="lbl">Ultimo esame</span><span class="val"><b>${dataIt(last.data)}</b></span></div>` : '<p class="empty">Nessun esame registrato.</p>',
        charts: charts || '<p class="empty">Aggiungi almeno un esame per vedere i grafici.</p>',
        tab: ex.length ? `<table class="tbl compact"><thead><tr><th>Data</th>${D.esami.map((e) => `<th class="num">${e.label}<br><small>${e.unita}</small></th>`).join('')}<th></th></tr></thead><tbody>${ex.slice().reverse().map((x) => `<tr><td>${dataIt(x.data)}</td>${D.esami.map((e) => `<td class="num">${num(x[e.id]) != null ? fmt(num(x[e.id]), e.id === 'linfociti' ? 0 : 1) : '—'}</td>`).join('')}<td><button class="btn small ghost" data-act="del-esame" data-id="${x.data}">Elimina</button></td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nessun esame.</p>',
      });
    },
  };

  /* ---------- Foglio per la farmacia (stampa) ---------- */
  const tipoStampa = (p) => (TIPI[state.ui.stampaTipo] ? state.ui.stampaTipo : TIPI[(p.valutazione || {}).supporto] ? p.valutazione.supporto : 'personalizzata');
  function foglio(p, tipo) {
    const c = C.contesto(p), v = p.valutazione || {};
    if (!c.valido) return '<p class="empty">Inserisci altezza e peso del paziente.</p>';
    const r = risultato(tipo, p, c), s = (p.drafts && p.drafts[tipo]) || {};
    const kv = (l, val) => `<div class="kv"><span>${l}</span><b>${val}</b></div>`;
    const tab = (head, rows) => `<table class="tbl compact sh-t"><thead><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((rw) => `<tr>${rw.map((x, i) => (i ? `<td class="num">${x}</td>` : `<th>${x}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
    const sec = (t, body) => `<section class="sh-sec"><h3>${t}</h3>${body}</section>`;
    const vitRighe = (x) => { const vv = x.vit || {}; const nome = (lista, id) => (lista.find((e) => e[0] === id) || ['', ''])[1]; const vm = C.vitamine(vv); return [[nome(D.oligoelementi, vv.oligo), vm.oligoMl], [nome(D.vitamine, vv.p1), vm.p1Ml], [nome(D.vitamine, vv.p2), vm.p2Ml]].filter((e) => e[0]).map(([n, ml]) => `${esc(n)} — ${fmt(ml, 0)} ml`).concat(vv.altre ? [esc(vv.altre)] : []); };
    const elenco = (arr) => arr.length ? `<ul class="sh-l">${arr.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p class="hint">Nessuna.</p>';
    const intest = `<header class="sh-h"><div><p class="sh-to">${tipo === 'enterale' ? 'Prescrizione di nutrizione enterale' : 'Al laboratorio di Galenica Nutrizionale'}</p><h2>${TIPI[tipo]}</h2></div><div class="sh-id">${kv('N. scheda', esc(v.nScheda || '—'))}${kv('Data', dataIt(OGGI))}</div></header>
      <section class="sh-sec sh-grid">${kv('Paziente', `${esc(p.cognome)} ${esc(p.nome)}`)}${kv('Reparto', esc(p.reparto || '—'))}${kv('Patologia', esc(p.patologia || '—'))}${kv('Telefono', esc(v.telefono || '—'))}${kv('Patologie concomitanti', esc(p.patologieConcomitanti || '—'))}${kv('Stanza / letto', `${esc(v.stanza || '—')} / ${esc(v.letto || '—')}`)}
        ${kv('Età', `${c.anni} anni`)}${kv('Sesso', esc(p.sesso))}${kv('Altezza', `${fmt(num(p.altezza), 0)} cm`)}${kv('Peso attuale', `${fmt(num(p.pesoAttuale), 1)} kg`)}${kv('Peso rif. calcoli', `${fmt(c.peso, 1)} kg`)}${kv('Kcal richieste', `${fmt(c.kcal, 0)} kcal`)}</section>`;
    const firma = `<footer class="sh-f"><div>${kv('Data scadenza prescrizione', dataIt(s.scadenza))}${kv('Durata', s.giorni ? `${esc(s.giorni)} giorni` : '—')}</div><div class="sign"><span>Il medico prescrittore</span><b>${esc(v.medicoRichiedente || '')}</b></div></footer>`;
    const farmaci = sec('Farmaci extra sacca', elenco(farmaciTesto(s).map(esc)));
    let corpo = '';
    if (tipo === 'personalizzata') {
      const sal = r.saliRighe.filter((x) => x.mEq > 0);
      corpo = sec('Riepilogo', `<div class="sh-grid">${kv('Kcal totali', fmt(r.kcalTot, 0))}${kv('Kcal/kg/die', fmt(r.kcalKg, 2))}${kv('Kcal NP', fmt(r.kcalNP, 0))}${kv('Kcal NP/g N', fmt(r.kcalNPn, 2))}${kv('Glucosio (GIR) mg/kg/min', fmt(r.ossG, 3))}${kv('Lipidi g/kg/die', fmt(r.lipKg, 3))}${kv('Azoto g/kg/die', fmt(r.nKg, 3))}${kv('N totale g', fmt(r.nCorr, 2))}</div>`) +
        sec('Glucosio', `<p>Glucosio <b>${fmt(r.glu, 2)} g</b> — soluzione al ${r.gluConc}% = <b>${fmt(r.volGlu, 1)} ml</b></p>`) +
        sec('Elettroliti', sal.length ? tab(['Sale', 'mEq/ml', 'mEq', 'mmol', 'ml'], sal.map((x) => [esc(x.label), fmt(x.conc, 3), fmt(x.mEq, 2), x.fosfato ? fmt(x.pMmol, 2) + ' P' : fmt(x.mmol, 2), fmt(x.ml, 1)])) + `<p class="hint">P da fosfolipidi ${fmt(r.pFosfolipidi, 2)} mmol</p>` : '<p class="hint">Nessun sale aggiunto.</p>') +
        sec('Acqua bidistillata', `<p><b>${fmt(r.acqua, 0)} ml</b></p>`) +
        sec('Aminoacidi', tab(['Soluzione', 'g', 'ml'], [[esc(r.base.label), fmt(r.baseG, 2), fmt(r.baseVol, 1)], ...(r.bcaaSol && r.bcaaG ? [[esc(r.bcaaSol.label), fmt(r.bcaaG, 2), fmt(r.bcaaVol, 1)]] : []), ...(r.glnSol && r.glnG ? [[`${esc(r.glnSol.label)} (${fmt(r.glnKg, 2)} g/kg)`, fmt(r.glnG, 2), fmt(r.glnVol, 1)]] : []), ['Totale AA', fmt(r.baseG + r.bcaaG + r.glnG, 2), fmt(r.aaVol, 1)]])) +
        sec('Lipidi', tab(['Emulsione', 'g', 'ml'], [[esc(r.em.label), fmt(r.lipBaseG, 2), fmt(r.lipBaseVol, 1)], ...(r.omegaG ? [[`${esc(D.emulsioneOmega3.label)} (${fmt(r.omegaPerc, 0)}%)`, fmt(r.omegaG, 2), fmt(r.omegaVol, 1)]] : [])])) +
        sec('Insulina', r.insulina ? `<p>Rapporto ${fmt(r.insulinaG, 1)} : 1 — <b>${fmt(Math.round(r.insulina), 0)} UI</b></p>` : '<p class="hint">Nessuna.</p>') +
        sec('Vitamine e oligoelementi', elenco(vitRighe(s))) +
        sec('Sequenza di preparazione', `<p class="hint">Utilizzabile per preparazioni galeniche in assenza di miscelatore.</p><ol class="seq">${r.sequenza.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`) +
        sec('Infusione', `<div class="sh-grid">${kv('Osmolarità corretta', `${fmt(r.osm, 0)} mOsm/L`)}${kv('Volume finale', `${fmt(r.vol, 0)} ml`)}${kv('ml/kg/die', fmt(r.mlKg, 2))}${kv('Pompa', `${fmt(r.ore, 0)} ore · ${fmt(r.mlh, 0)} ml/ora`)}${kv('Infusione', `${fmt(r.gtt, 1)} gtt/min`)}${kv('Infusione in vena', viaTxt(s.venaInfusione || r.via))}</div>`) + farmaci;
    } else if (tipo === 'commerciale') {
      const el = r.elettroliti.filter((e) => e.impostato > 0);
      const ig = r.integ;
      const exs = [['Glutamina 20%', ig.gln], [ig.aa.sol.label, ig.aa], [`Glucosio ${ig.glu.conc}%`, ig.glu], [`Lipidi ${ig.lip.conc}%`, ig.lip]].filter(([, x]) => x.ml > 0).map(([l, x]) => [esc(l), fmt(x.mlh, 1), fmt(x.ore, 0), fmt(x.ml, 0)]);
      if (ig.prop.ml) exs.push(['Propofol 1%', fmt(ig.prop.mlh, 1), '24', fmt(ig.prop.ml, 0)]);
      corpo = sec('Sacca', `<div class="sh-grid">${kv('Sacca', esc(r.bag.nome))}${kv('Volume da infondere', `${fmt(r.vol, 0)} ml su ${fmt(r.bag.vol, 0)}`)}${kv('Kcal (sacca)', fmt(r.sacca.kcal, 0))}${kv('Kcal totali con integrazioni', fmt(r.kcalTot, 0))}${kv('Azoto totale', `${fmt(r.n, 2)} g`)}${kv('Kcal/kg/die', fmt(r.kcalKg, 2))}</div>`) +
        sec('Elettroliti da aggiungere', el.length ? tab(['Ione', 'In sacca', 'Aggiunti in sacca', 'Extra sacca'], el.map((e) => [`${e.label} (${e.unita})`, fmt(e.inSacca, 1), fmt(e.inSaccaAgg, 1), e.extra ? fmt(e.extra, 1) : '—'])) : '<p class="hint">Nessuno.</p>') +
        sec('Integrazioni in sacca', elenco(vitRighe(s))) +
        sec('Integrazioni extra sacca', exs.length ? tab(['Prodotto', 'ml/ora', 'ore', 'ml/die'], exs) : '<p class="hint">Nessuna.</p>') +
        sec('Infusione', `<div class="sh-grid">${kv('Velocità', `${fmt(r.mlh, 1)} ml/ora`)}${kv('Gocce', `${fmt(r.gtt, 1)} gtt/min`)}${kv('Ore', fmt(r.ore, 0))}${kv('Osmolarità', `${fmt(r.osm, 0)} mOsm/L`)}${kv('Via', viaTxt(s.via || r.via))}</div>`) + farmaci;
    } else if (tipo === 'standard') {
      const sal = r.saliRighe.filter((x) => x.mEq > 0);
      corpo = sec('Sacca', `<div class="sh-grid">${kv('Sacca', esc(r.st.nome))}${kv('Tipo', esc((D.tipiSaccaStandard.find((t) => t.id === r.tipo) || {}).label || ''))}${kv('Kcal totali', fmt(r.kcalTot, 0))}${kv('Kcal NP', fmt(r.kcalNP, 0))}${kv('Azoto', `${fmt(r.n, 2)} g`)}${kv('Glucosio (GIR)', fmt(r.ossG, 2))}</div>`) +
        sec('Elettroliti', sal.length ? tab(['Sale', 'mEq/ml', 'mEq', 'ml'], sal.map((x) => [esc(x.label), fmt(x.conc, 3), fmt(x.mEq, 2), fmt(x.ml, 1)])) : '<p class="hint">Nessun sale aggiunto.</p>') +
        sec('Acqua bidistillata', `<p><b>${fmt(r.acqua, 0)} ml</b></p>`) +
        sec('Vitamine e oligoelementi', elenco(vitRighe(s))) +
        sec('Infusione', `<div class="sh-grid">${kv('Volume', `${fmt(r.vol, 0)} ml`)}${kv('Osmolarità', `${fmt(r.osm, 0)} mOsm/L`)}${kv('Velocità', `${fmt(r.mlh, 1)} ml/ora`)}${kv('Gocce', `${fmt(r.gtt, 1)} gtt/min`)}${kv('Via', viaTxt(s.via || r.via))}${kv('Insulina', r.insulina ? `${fmt(r.insulina, 0)} UI` : '—')}</div>`) + farmaci;
    } else if (tipo === 'enterale') {
      corpo = sec('Formula', `<div class="sh-grid">${kv('Prodotto', esc(r.pr.nome))}${kv('Volume', `${fmt(r.vol, 0)} ml`)}${kv('Acqua aggiunta', `${fmt(r.agg, 0)} ml`)}${kv('Lavaggi', `${fmt(r.lav, 0)} ml`)}${kv('Kcal totali', fmt(r.kcalTot, 0))}${kv('Proteine', `${fmt(r.prot, 1)} g`)}</div>`) +
        sec('Somministrazione', `<div class="sh-grid">${kv('Via', esc((D.vieEnterali.find((x) => x[0] === s.via) || D.vieEnterali[0])[1]))}${kv('Modalità', esc((D.modalitaEnterali.find((x) => x[0] === s.modalita) || D.modalitaEnterali[0])[1]))}${kv('Ore', fmt(r.ore, 0))}${kv('Velocità', `${fmt(r.mlh, 1)} ml/ora`)}${kv('Osmolarità finale', `${fmt(r.osm, 0)} mOsm/L`)}</div>`) +
        sec('Induzione', tab(['Giorno', 'ml/ora', 'Volume'], r.induzione.map((g) => [String(g.giorno), String(g.mlh), fmt(g.vol, 0)]))) +
        sec('Dieta e integrazioni', elenco([s.dietaNote, s.onsId && r.ons ? `${r.ons.nome}: ${fmt(r.onsMl, 0)} ml/die` : '', num(s.moduloProt) ? `Modulo proteico ${fmt(num(s.moduloProt), 0)} g/die` : '', num(s.glutamina) ? `Glutamina ${fmt(num(s.glutamina), 0)} g/die` : ''].filter(Boolean).map(esc))) + farmaci;
    } else if (tipo === 'mista') {
      corpo = sec('Composizione', tab(['', 'Parenterale', 'Enterale', 'Totale'], [['Prodotto', esc(r.np.label), r.ne ? esc(r.ne.pr.nome) : '—', ''], ['Kcal', fmt(r.np.kcal, 0), r.ne ? fmt(r.ne.kcalTot, 0) : '—', fmt(r.tot.kcal, 0)], ['Azoto g', fmt(r.np.n, 2), r.ne ? fmt(r.ne.n, 2) : '—', fmt(r.tot.n, 2)], ['Volume ml', fmt(r.np.vol, 0), r.ne ? fmt(r.ne.volTot, 0) : '—', fmt(r.tot.vol, 0)], ['ml/kg/die', fmt(r.perKg.np.vol, 2), r.ne ? fmt(r.perKg.ne.vol, 2) : '—', fmt(r.perKg.tot.vol, 2)]])) +
        sec('Annotazioni', `<p>${esc(s.note || '—')}</p><p class="hint">Il dettaglio di ciascuna parte si stampa dalla rispettiva scheda (${TIPI[r.tipoNP]} ed Enterale).</p>`);
    }
    return intest + corpo + firma;
  }
  views.stampa = {
    title: 'Foglio per la farmacia',
    render() {
      const p = cur(), tipo = tipoStampa(p);
      return `<div class="no-print">${pageHead('Foglio per la farmacia', 'Prescrizione pronta da stampare o salvare in PDF, con la sequenza di preparazione come nella stampa di Ayrton.', `<button class="btn primary" data-act="print">Stampa o salva PDF</button>`)}
        <div class="toolbar">${segUi('stampaTipo', 'Prescrizione da stampare', Object.entries(TIPI), tipo)}</div></div>
        <article class="sheet">${foglio(p, tipo)}</article>`;
    },
  };

  /* ---------- Relazione ---------- */
  function testoRelazione() {
    const p = cur(), c = C.contesto(p), v = p.valutazione || {};
    if (!c.valido) return 'Dati insufficienti: completa altezza e peso del paziente.';
    const pl = state.plans.filter((x) => x.patientId === p.id);
    const last = pl[pl.length - 1];
    const L = [];
    L.push('RELAZIONE NUTRIZIONALE');
    L.push(`Paziente: ${p.cognome} ${p.nome} (cod. ${p.codice}), ${p.sesso === 'F' ? 'F' : 'M'}, ${c.anni} anni`);
    L.push(`Reparto: ${p.reparto || '—'}   Scheda n. ${v.nScheda || '—'}   Cartella n. ${v.nCartella || '—'}   Data scheda: ${dataIt(v.dataInizio)}`);
    L.push(`Diagnosi: ${p.patologia || '—'}${p.patologieConcomitanti ? '; ' + p.patologieConcomitanti : ''}`);
    L.push('');
    L.push('VALUTAZIONE');
    L.push(`Altezza ${fmt(num(p.altezza), 0)} cm, peso ${fmt(num(p.pesoAttuale), 1)} kg (abituale ${fmt(num(p.pesoAbituale), 1)} kg), BMI ${fmt(c.an.bmi, 1)} (${c.an.bmiClasse}).`);
    if (c.an.caloPerc != null) L.push(`Calo ponderale ${fmt(c.an.caloPerc, 1)}% in ${v.caloMesi || '—'} mesi.`);
    L.push(`Peso di riferimento per i calcoli: ${fmt(c.peso, 1)} kg (${c.an.pesoRifScelta}).`);
    if (c.az.disponibile) L.push(`Azoto escreto ${fmt(c.az.nEscreto, 2)} g/die (UUN ${fmt(c.az.uun, 2)} g, TUN ${fmt(c.az.tun, 2)} g${c.az.perditeExtra ? `, ulteriori perdite ${fmt(c.az.perditeExtra, 2)} g` : ''}), perdita stimata di massa magra ${fmt(c.az.massaMagra, 0)} g/die.`);
    if (c.ren.clearance) L.push(`Clearance della creatinina (Cockcroft-Gault) ${fmt(c.ren.clearance, 0)} ml/min (${fmt(c.ren.clearanceBsa, 0)} ml/min/1,73 m²).`);
    if (v.esameObiettivo) L.push(`Esame obiettivo: ${v.esameObiettivo}`);
    L.push('');
    L.push('FABBISOGNI');
    const fonte = { calcolato: `calcolato (${c.en.formula === 'mifflin' ? 'Mifflin-St Jeor' : 'Harris-Benedict × 1,10'} × attività ${fmt(c.en.fa, 2)} × patologia ${fmt(c.en.fp, 2)})`, calorimetria: 'calorimetria indiretta', impedenza: 'impedenziometria', arbitrario: 'valore arbitrario' }[c.en.fonte];
    L.push(`Energia ${fmt(c.kcal, 0)} kcal/die (${fmt(c.en.kcalKg, 1)} kcal/kg), ${fonte}.`);
    L.push(`Azoto ${fmt(c.nRichiesto, 2)} g/die (${c.nOrigine}), pari a ${fmt(c.nRichiesto * 6.25, 0)} g di proteine.`);
    const alt = c.allarmi.filter((a) => a[0] !== 'info');
    if (alt.length) { L.push(''); L.push('SEGNALAZIONI'); alt.forEach((a) => L.push('- ' + a[1])); }
    if (TIPI[v.supporto]) {
      const r = risultato(v.supporto, p, c), s = (p.drafts && p.drafts[v.supporto]) || {};
      L.push(''); L.push(`SUPPORTO NUTRIZIONALE: ${SUPPORTI[v.supporto].toUpperCase()}`);
      if (v.supporto === 'commerciale') L.push(`${r.bag.nome}, ${fmt(r.vol, 0)} ml in ${fmt(r.ore, 0)} ore (${fmt(r.mlh, 0)} ml/ora): ${fmt(r.kcalTot, 0)} kcal, ${fmt(r.n, 2)} g N, lipidi ${fmt(r.lipKg, 2)} g/kg, glucosio ${fmt(r.ossG, 2)} mg/kg/min.`);
      if (v.supporto === 'standard') L.push(`${r.st.nome}, ${fmt(r.vol, 0)} ml in ${fmt(r.ore, 0)} ore: ${fmt(r.kcalTot, 0)} kcal, ${fmt(r.n, 2)} g N, osmolarità ${fmt(r.osm, 0)} mOsm/L.`);
      if (v.supporto === 'personalizzata') L.push(`Galenica personalizzata, ${fmt(r.vol, 0)} ml in ${fmt(r.ore, 0)} ore (${fmt(r.mlh, 0)} ml/ora), vena ${viaTxt(s.venaInfusione || r.via).toLowerCase()}: ${fmt(r.kcalTot, 0)} kcal (${fmt(r.kcalKg, 1)} kcal/kg), N ${fmt(r.nCorr, 2)} g, glucosio ${fmt(r.glu, 0)} g, lipidi ${fmt(r.lipEm, 1)} g (${r.percLip}% delle kcal NP), osmolarità ${fmt(r.osm, 0)} mOsm/L.`);
      if (v.supporto === 'enterale') L.push(`${r.pr.nome} ${fmt(r.vol, 0)} ml${r.agg ? ` + acqua ${fmt(r.agg, 0)} ml` : ''}, ${fmt(r.mlh, 0)} ml/ora per ${fmt(r.ore, 0)} ore: ${fmt(r.kcalTot, 0)} kcal, ${fmt(r.prot, 1)} g di proteine.`);
      if (v.supporto === 'mista') L.push(`${r.np.label} + ${r.ne ? r.ne.pr.nome : 'nessuna NE'}: ${fmt(r.tot.kcal, 0)} kcal, ${fmt(r.tot.n, 2)} g N, ${fmt(r.tot.vol, 0)} ml/die.`);
      const fx = farmaciTesto(s); if (fx.length) L.push(`Farmaci extra sacca: ${fx.join('; ')}.`);
    } else if (last) {
      L.push(''); L.push('ULTIMA PRESCRIZIONE');
      L.push(`${TIPI[last.tipo]} del ${dataIt(last.data)}${last.titolo ? ' — ' + last.titolo : ''}: ${fmt(last.riepilogo.kcal, 0)} kcal, ${fmt(last.riepilogo.n, 1)} g N, ${fmt(last.riepilogo.volume, 0)} ml/die, per ${last.giorni} giorni.`);
    }
    if (v.dataFine) L.push(`Data prevista di fine terapia: ${dataIt(v.dataFine)}.`);
    L.push(''); L.push(`Data ${dataIt(OGGI)}                                   Il medico${v.medicoRichiedente ? ' — ' + v.medicoRichiedente : ''}`);
    return L.join('\n');
  }
  views.relazione = {
    title: 'Relazione',
    render() {
      return pageHead('Relazione nutrizionale', 'Generata dai dati della scheda e dal supporto nutrizionale scelto. Copiala nella lettera di dimissione o nel diario clinico.', '<button class="btn primary" data-act="copy-rel">Copia testo</button>') +
        panel('', `<pre class="report" id="rel" tabindex="0">${esc(testoRelazione())}</pre>`);
    },
  };

  /* ---------- Statistiche ---------- */
  views.statistiche = {
    title: 'Statistiche', noPatient: true,
    render() {
      const anni = [...new Set(state.plans.map((x) => x.data.slice(0, 4)))].sort();
      const anno = state.statAnno && anni.includes(state.statAnno) ? state.statAnno : anni[anni.length - 1] || OGGI.slice(0, 4);
      const pl = state.plans.filter((x) => x.data.startsWith(anno));
      const giornate = pl.reduce((a, x) => a + (x.giorni || 0), 0);
      const pazienti = new Set(pl.map((x) => x.patientId)).size;
      const kcalMed = pl.length ? pl.reduce((a, x) => a + x.riepilogo.kcal, 0) / pl.length : 0;
      const perTipo = Object.keys(TIPI).map((t) => ({ l: TIPI[t], v: pl.filter((x) => x.tipo === t).length }));
      const mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
      const perMese = mesi.map((m, i) => ({ l: m, full: `${m} ${anno}`, v: pl.filter((x) => +x.data.slice(5, 7) === i + 1).length }));
      const perReparto = {};
      pl.forEach((x) => { const p = state.patients.find((q) => q.id === x.patientId); const r = p ? p.reparto || '—' : 'Paziente eliminato'; perReparto[r] = (perReparto[r] || 0) + 1; });
      const rep = Object.entries(perReparto).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v }));
      const cons = anni.map((a) => `<tr><th>${a}</th>${Object.keys(TIPI).map((t) => `<td class="num">${state.plans.filter((x) => x.data.startsWith(a) && x.tipo === t).length}</td>`).join('')}<td class="num strong">${state.plans.filter((x) => x.data.startsWith(a)).length}</td><td class="num">${state.plans.filter((x) => x.data.startsWith(a)).reduce((s, x) => s + (x.giorni || 0), 0)}</td></tr>`).join('');
      const farm = ['commerciale', 'standard', 'personalizzata', 'mista'];
      const rich = pl.filter((x) => farm.includes(x.tipo));
      const galeniche = rich.filter((x) => x.tipo === 'personalizzata' || x.tipo === 'standard').length;
      const invii = state.patients.filter((p) => p.valutazione && p.valutazione.invioFarmacia).sort((a, b) => b.valutazione.invioFarmacia.localeCompare(a.valutazione.invioFarmacia));
      return pageHead('Statistiche e consuntivi', 'Prescrizioni archiviate per anno, tipo di nutrizione e reparto; richieste alla farmacia.', `<div class="field inline"><div class="lbl"><label for="statAnno">Anno</label></div><div class="ctrl"><select id="statAnno">${anni.map((a) => `<option${a === anno ? ' selected' : ''}>${a}</option>`).join('')}</select></div></div>`) +
      `<div class="kpis">
        <div class="kpi"><span>Prescrizioni</span><b class="num">${pl.length}</b><i>nel ${anno}</i></div>
        <div class="kpi"><span>Giornate di NA</span><b class="num">${fmt(giornate, 0)}</b><i>somma delle durate</i></div>
        <div class="kpi"><span>Pazienti trattati</span><b class="num">${pazienti}</b><i>su ${state.patients.length} in archivio</i></div>
        <div class="kpi"><span>Kcal medie</span><b class="num">${fmt(kcalMed, 0)}</b><i>per prescrizione</i></div>
      </div>
      <div class="cols-2">
        ${panel(`Prescrizioni per tipo · ${anno}`, barsH(perTipo, { unit: 'prescrizioni' }))}
        ${panel(`Prescrizioni per reparto · ${anno}`, barsH(rep, { unit: 'prescrizioni' }))}
      </div>
      ${panel(`Prescrizioni per mese · ${anno}`, columns(perMese, { unit: 'prescrizioni', label: 'Prescrizioni per mese' }))}
      ${panel(`Richieste alla farmacia · ${anno}`, `<div class="ro-grid">${roV('Prescrizioni parenterali (anche miste)', rich.length)}${roV('Di cui galeniche (standard e personalizzate)', galeniche)}${roV('Sacche commerciali', rich.filter((x) => x.tipo === 'commerciale').length)}${roV('Giornate di NP', rich.reduce((a, x) => a + (x.giorni || 0), 0))}</div>
        <h4 class="sub">Invii alla farmacia registrati nelle schede</h4>
        ${invii.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Data invio</th><th>Paziente</th><th>Reparto</th><th>Supporto</th><th>Fine terapia</th></tr></thead><tbody>${invii.map((p) => `<tr><td>${dataIt(p.valutazione.invioFarmacia)}</td><td>${esc(p.cognome)} ${esc(p.nome)}</td><td>${esc(p.reparto || '—')}</td><td>${esc(SUPPORTI[p.valutazione.supporto] || '—')}</td><td>${dataIt(p.valutazione.dataFine)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Nessun invio registrato: si inserisce nella scheda paziente, sotto la quota calorica.</p>'}`)}
      ${panel('Consuntivo annuale', `<div class="table-wrap"><table class="tbl"><thead><tr><th>Anno</th>${Object.values(TIPI).map((t) => `<th class="num">${t}</th>`).join('')}<th class="num">Totale</th><th class="num">Giornate</th></tr></thead><tbody>${cons}</tbody></table></div>`)}
      <p class="fine">Lo storico contiene prescrizioni di esempio generate per la dimostrazione, più quelle salvate da te.</p>`;
    },
  };

  /* ---------- Prontuario ---------- */
  views.prontuario = {
    title: 'Prontuario', noPatient: true,
    render() {
      const t = (head, rows, cls = '') => `<div class="table-wrap"><table class="tbl compact ${cls}"><thead><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td class="num">${x}</td>` : `<th>${x}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
      const f = (x, d = 1) => (x == null ? '—' : fmt(x, d));
      const formule = [
        ['Età', 'Anni, mesi e giorni alla data della scheda (età relativa); nelle formule energetiche si usa l’età decimale (giorni / 365,25).'],
        ['BMI', 'Peso / altezza² (m).'],
        ['Superficie corporea', 'Takahira: 0,007241 × P<sup>0,425</sup> × H<sup>0,725</sup> (come Ayrton).'],
        ['Peso ideale', 'Lorentz. Uomo: H − 100 − (H − 150)/4; donna: H − 100 − (H − 150)/2. Peso desiderabile = Lorentz × fattore della taglia.'],
        ['Massa magra (LBW)', 'James. Uomo: 1,10 P − 128 (P/H)²; donna: 1,07 P − 148 (P/H)².'],
        ['Azoto escreto', 'UUN = urea (mg/dL) × diuresi (ml) × 28/60 / 100.000; TUN = UUN + 2,62 g; N escreto = TUN + 0,015 g/kg + azoto dei liquidi persi. Massa magra persa = N × 31,25.'],
        ['Clearance creatinina', 'Cockcroft-Gault: (140 − età) × peso / (72 × creatinina), × 0,85 nella donna; normalizzata × 1,73 / superficie corporea.'],
        ['Dispendio energetico', 'Harris-Benedict originale × 1,10 (uomo 66,473 + 13,7516 P + 5,0033 H − 6,755 E; donna 655,0955 + 9,5634 P + 1,8496 H − 4,6756 E) × fattore di attività × fattore di patologia (+13% per °C sopra 37). Alternativa: Mifflin-St Jeor. Calorimetria: Weir (3,941 VO₂ + 1,106 VCO₂) × 1,44.'],
        ['Apporto teorico di azoto', 'Kcal / 125 / peso (rapporto kcal NP/g N = 100).'],
        ['NP personalizzata', 'N = g/kg × peso; AA = N × FC; glutamina = % × AA; BCAA = resto × (% voluta − % base) / (100 − % base); N corretto = Σ g / FC; kcal NP = kcal − N corretto × 25; lipidi = % × kcal NP (meno propofol); glucosio = (kcal NP − kcal lipidiche) / 3,75.'],
        ['Glucosio e lipidi', 'Ossidazione glucosio = mg / (peso × 1.440). Lipidi g/kg con il propofol (0,1 g e 1,1 kcal per ml). Rapporto G/L = kcal glucidiche / kcal lipidiche.'],
        ['QR della soluzione', '(kcal G × 1,0 + kcal L × 0,7) / (kcal G + kcal L).'],
        ['Elettroliti', 'Personalizzata e standard: Na 1,5 e Ca 0,2 mEq/kg; Mg 1,5, K 3, K fosfato 4 mEq/g N; F 1-6 DP 4 mEq/g N corretto. Commerciale: Na 1,5 e Ca 0,2 mEq/kg; K 7, Mg 2, P 4 mEq/g N della sacca. Integrazione AA: K 7, P 4, Mg 1,5 mEq/g N.'],
        ['SID', 'Na + K + Ca + Mg − Cl (mEq): > 0 alcalinizzante, ≤ 0 acidificante.'],
        ['Osmolarità', 'Glucosio 5,55 mOsm/g + Σ volume × mOsm/L delle soluzioni + mOsm dei sali, diviso il volume in litri. Oltre 850 mOsm/L vena centrale.'],
        ['Ca + P', 'Calcio (mEq/L) + fosfato inorganico (mmol/L): > 30 rischio, > 45 alto rischio di precipitazione.'],
        ['Infusione', 'ml/ora = volume / ore; gocce/min = ml/ora × 20 / 60. Acqua endogena = 13 ml / 100 kcal.'],
        ['Enterale', 'N = volume × proteine/100 / 6,25; AA = N × 7; kcal NP/g N = (kcal − N × 25) / N; osmolarità finale = osm × volume / (volume + acqua aggiunta).'],
        ['Indici prognostici', 'NRI (Buzby) = 1,519 × albumina g/L + 41,7 × peso/peso abituale; PNI (Onodera) = 10 × albumina g/dL + 0,005 × linfociti.'],
      ];
      const bib = ['Harris JA, Benedict FG. A biometric study of basal metabolism in man. Carnegie Institution, 1919.', 'Mifflin MD et al. Am J Clin Nutr 1990;51:241-7.', 'Cockcroft DW, Gault MH. Nephron 1976;16:31-41.', 'Weir JB. J Physiol 1949;109:1-9.', 'James WPT. Research on obesity. DHSS/MRC, 1976 (LBW).', 'Buzby GP et al. Am J Clin Nutr 1988;47:366-81 (NRI).', 'Onodera T et al. Nihon Geka Gakkai Zasshi 1984;85:1001-5 (PNI).', 'Singer P et al. ESPEN guideline on clinical nutrition in the ICU. Clin Nutr 2019;38:48-79.', 'Mihatsch W et al. ESPGHAN/ESPEN/ESPR/CSPEN guidelines on pediatric parenteral nutrition. Clin Nutr 2018;37:2303-429.', 'NICE CG32. Nutrition support for adults, 2006 (refeeding).', 'Boullata JI et al. ASPEN parenteral nutrition safety consensus. JPEN 2014;38:334-77.'];
      return pageHead('Prontuario', 'Prodotti, tabelle e costanti usati dai calcoli. Catalogo generico a scopo dimostrativo: i valori non sono di prodotti reali.') +
      panel('Sacche commerciali', t(['Sacca', 'Camere', 'ml', 'kcal', 'kcal NP', 'Gluc. g', 'Lip. g', 'AA g', 'N g', 'Na', 'K', 'Mg', 'Ca', 'P', 'mOsm/L', 'Max Na/K/Mg/Ca/P'], D.saccheCommerciali.map((b) => [esc(b.nome), b.camere, b.vol, b.kcal, b.kcalNP, b.glu, b.lip, f(b.aa, 1), f(b.n, 1), f(b.el.Na, 1), f(b.el.K, 1), f(b.el.Mg, 1), f(b.el.Ca, 1), f(b.el.P, 1), b.osm, ['Na', 'K', 'Mg', 'Ca', 'P'].map((i) => b.maxAdd[i]).join(' / ')])) + '<p class="hint">Elettroliti in mmol per sacca; massimo aggiungibile in mEq (P in mmol).</p>') +
      panel('Sacche standard della farmacia', t(['Sacca', 'Tipo', 'Glucosio g', 'Lipidi g', 'AA g', 'N g', 'Kcal NP', 'Kcal', 'Acqua ml', 'Volume ml'], D.saccheStandard.map((s) => { const k = C.composizioneStandard(s); return [esc(s.nome), esc((D.tipiSaccaStandard.find((x) => x.id === s.tipo) || {}).label), `${s.glu}${s.gluConc ? ` (${s.gluConc}%)` : ''}`, `${s.lip}${s.lipConc ? ` (${s.lipConc}%)` : ''}`, f(s.aa, 2), f(k.n, 2), f(k.kcalNP, 0), f(k.kcal, 0), s.acqua, f(k.volComp + s.acqua, 0)]; }))) +
      `<div class="cols-2">
        ${panel('Soluzioni di aminoacidi', t(['Soluzione', 'Conc. %', 'FC', 'BCAA %', 'mOsm/L'], D.soluzioniAA.map((x) => [esc(x.label), f(x.conc, 1), f(x.fc, 3), f(x.bcaa, 1), x.osmL])) + '<p class="hint">FC = grammi di aminoacidi per grammo di azoto.</p>')}
        ${panel('Emulsioni lipidiche', t(['Emulsione', 'Conc. %', 'kcal/ml', 'kcal/g', 'P mmol/L', 'mOsm/L'], [...D.emulsioni, D.emulsioneOmega3].map((x) => [esc(x.label), x.conc, f(x.kcalMl, 3), f(x.kcalG || x.kcalMl / (x.conc / 100), 2), x.pMmolL, x.osmL])))}
      </div>
      <div class="cols-2">
        ${panel('Sali per la galenica', t(['Sale', 'mEq/ml', 'mmol per mEq', 'mOsm per mEq'], D.sali.map((x) => [esc(x.label), f(x.mEqMl, 3), f(x.mmolPerMEq, 3), f(x.osmPerMEq, 2)])))}
        ${panel('Formule enterali', t(['Formula', 'kcal/ml', 'Prot.', 'Carbo', 'Lip.', 'mOsm/L', 'Acqua %'], D.enterali.map((e) => [esc(e.nome), f(e.kcalMl, 2), f(e.prot, 2), f(e.carbo, 1), f(e.lip, 1), e.osm, e.acqua])) + '<p class="hint">Grammi per 100 ml.</p>')}
      </div>
      <div class="cols-2">
        ${panel('Fattori di correzione', t(['Attività', 'Fattore'], D.attivita.map((a) => [a.label, f(a.f, 2)])) + t(['Patologia', 'Fattore'], D.patologie.map((a) => [a.label, f(a.f, 2)])) + t(['Taglia', 'Fattore su Lorentz'], D.taglie.map((a) => [a.label, f(a.fattore, 3)])))}
        ${panel('Elettroliti e azoto', t(['Fabbisogno teorico (personalizzata)', 'Valore'], D.elettrolitiTeorici.map((e) => [e.label, `${f(e.f, 1)} mEq/${e.base === 'kg' ? 'kg' : 'g N'}`]).concat([['Fosforo da F 1-6 DP', '4 mEq/g N corretto']])) +
          t(['Fabbisogno per le sacche commerciali', 'Valore'], Object.values(D.fabbisognoSacca).map((e) => [e.label, `${f(e.perKg || e.perN, 1)} ${e.unita}/${e.perKg ? 'kg' : 'g N'}`])) +
          t(['Azoto nei liquidi persi', 'g/ml'], D.perditeN.filter((x) => x.gMl).map((x) => [x.label, f(x.gMl, 4)])) + '<p class="hint">Solo il succo gastrico viene da Ayrton; gli altri valori sono indicativi.</p>')}
      </div>
      ${panel('Costanti di calcolo', t(['Costante', 'Valore'], [
        ['Glucosio', '3,75 kcal/g · 5,55 mOsm/g'], ['Lipidi infusi a parte', '10 kcal/g'], ['Lipidi delle sacche nel rapporto G/L', '9 kcal/g'], ['Emulsione LCT/MCT 20%', '9,676 kcal/g · 1,908 kcal/ml (Ayrton)'],
        ['Azoto', '25 kcal/g · × 6,25 = proteine · × 31,25 = massa magra'], ['Azoto urinario non ureico', '2,62 g/die'], ['Perdite cutanee e fecali', '15 mg/kg/die'],
        ['REE', 'Harris-Benedict × 1,10'], ['Acqua endogena', '13 ml/100 kcal'], ['Propofol 1%', '0,1 g lipidi · 1,1 kcal per ml'], ['Glutamina dipeptide', 'FC 5,59'],
        ['Fosfato', '1 mmol = 1,8 mEq'], ['Gocce', '20 gtt/ml'], ['Limite vena periferica', '850 mOsm/L'], ['Lipidi in fase iniziale', '≤ 1,1 g/kg/die'], ['Lipidi minimi in sacca senza lipidi', '8% del fabbisogno'], ['Omega-3', '≤ 20% dei lipidi'],
      ]))}
      ${panel('Formule e bibliografia', `<dl class="formule">${formule.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><h4 class="sub">Bibliografia essenziale</h4><ol class="bib">${bib.map((x) => `<li>${x}</li>`).join('')}</ol>`)}`;
    },
  };

  /* =====================================================================
     NAVIGAZIONE E EVENTI
     ===================================================================== */
  const NAV = [
    ['Archivio', [['inizio', 'Inizio'], ['pazienti', 'Pazienti']]],
    ['Paziente', [['anagrafica', 'Scheda anagrafica'], ['valutazione', 'Scheda paziente'], ['andamento', 'Esami e andamento']]],
    ['Prescrizione', [['commerciale', 'NP commerciale'], ['standard', 'NP standard'], ['personalizzata', 'NP personalizzata'], ['enterale', 'Enterale'], ['mista', 'NA mista']]],
    ['Documenti', [['stampa', 'Foglio farmacia'], ['relazione', 'Relazione'], ['statistiche', 'Statistiche'], ['prontuario', 'Prontuario']]],
  ];
  const $view = document.getElementById('view'), $bar = document.getElementById('pbar'), $nav = document.getElementById('nav');
  const $esp = document.getElementById('espanso');
  let route = 'inizio';

  function renderNav() {
    const sup = (cur().valutazione || {}).supporto;
    $nav.innerHTML = NAV.map(([g, items]) => `<div class="nav-g"><span class="nav-gl">${g}</span>${items.map(([r, l]) => `<a href="#${r}" class="${r === route ? 'is-active' : ''}"${r === route ? ' aria-current="page"' : ''}>${l}${r === sup ? '<span class="nav-dot" title="Supporto scelto nella scheda paziente"></span>' : ''}</a>`).join('')}</div>`).join('');
  }

  function renderBar() {
    const v = views[route];
    if (v.noPatient) { $bar.hidden = true; return; }
    $bar.hidden = false;
    const p = cur(), c = C.contesto(p), va = p.valutazione || {}, e = C.eta(p.dataNascita, va.dataInizio);
    const item = (l, val, u, cls = '') => `<div class="pb-i ${cls}"><span>${l}</span><b class="num">${val}</b>${u ? `<i>${u}</i>` : ''}</div>`;
    $bar.innerHTML = `<div class="pb-inner">
      <div class="pb-who"><label class="sr" for="pb-sel">Paziente</label><select id="pb-sel">${state.patients.map((x) => `<option value="${x.id}"${x.id === p.id ? ' selected' : ''}>${esc(x.cognome)} ${esc(x.nome)}</option>`).join('')}</select>
        <span class="pb-meta">${esc(p.codice)}${va.nScheda ? ` · scheda ${esc(va.nScheda)}` : ''} · ${esc(p.sesso)} · ${e ? e.anni + ' anni' : '—'} · ${esc(p.reparto || '')}</span></div>
      <div class="pb-items">
        ${item('Altezza', fmt(num(p.altezza), 0), 'cm')}${item('Peso', fmt(num(p.pesoAttuale), 1), 'kg')}${item('Peso rif.', fmt(c.peso, 1), 'kg')}
        ${item('BMI', fmt(c.an?.bmi, 1), '')}${item('Quota calorica', fmt(c.kcal, 0), 'kcal', 'hl')}${item(c.nEscreto != null ? 'N escreto' : 'N richiesto', fmt(c.nRichiesto, 2), 'g/die', 'hl')}
        ${item('Supporto', va.supporto ? esc(SUPPORTI[va.supporto] || va.supporto) : '<span class="bad">da scegliere</span>', '', 'sup')}
      </div></div>`;
  }

  function render() {
    const name = (location.hash || '#inizio').slice(1);
    route = views[name] ? name : 'inizio';
    const v = views[route];
    document.title = route === 'inizio' ? 'NutriNA' : `${v.title} · NutriNA`;
    renderNav(); renderBar();
    $view.innerHTML = v.render();
    if (v.update) v.update($view);
    document.body.dataset.route = route;
    if ($esp) $esp.checked = !!state.ui.espanso;
  }
  function refresh() { renderNav(); renderBar(); const v = views[route]; if (v.update) v.update($view); }
  function rerender() { const y = window.scrollY; render(); window.scrollTo(0, y); }

  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); $view.focus({ preventScroll: true }); });

  const isTesto = (t) => (t.tagName === 'INPUT' && !['radio', 'checkbox'].includes(t.type)) || t.tagName === 'TEXTAREA';
  $view.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'q') { filtro = t.value; views.pazienti.update($view); return; }
    if (t.dataset.ui) { state.ui[t.dataset.ui] = t.value; save(); rerender(); return; }
    const k = t.dataset.k; if (!k) return;
    if (t.type === 'radio' && !t.checked) return;
    setPath(cur(), k, t.type === 'checkbox' ? t.checked : t.value);
    save();
    const f = t.closest('.field[data-req]'); if (f) f.classList.toggle('is-missing', vuoto(t.value));
    // i risultati si aggiornano senza ridisegnare i campi: il fuoco resta dove si sta scrivendo
    if (t.hasAttribute('data-rerender') && !isTesto(t)) rerender();
    else refresh();
  });
  $view.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'statAnno') { state.statAnno = t.value; save(); render(); return; }
    if (t.dataset.k && t.hasAttribute('data-rerender') && isTesto(t)) rerender();
  });
  $bar.addEventListener('change', (e) => { if (e.target.id === 'pb-sel') { state.currentId = e.target.value; save(); render(); } });
  /* altezza della barra che resta fissa in alto: quella del paziente; sotto i 960 px (come in styles.css) il menu */
  function sopraFissa() {
    const f = matchMedia('(max-width: 960px)').matches ? document.querySelector('.side-nav') : $bar;
    return f && !f.hidden ? f.getBoundingClientRect().height : 0;
  }
  /* porta un elemento in cima allo schermo, appena sotto la barra fissa; restituisce dove arriva la pagina */
  function portaA(el, liscio) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const top = Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - sopraFissa() - 12));
    window.scrollTo({ top, behavior: liscio && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
    return top;
  }
  let salto = null;   // ultima sezione raggiunta con i pulsanti "Vai a" della Vista completa
  /* in Vista completa, la sezione che si sta guardando: quella raggiunta con "Vai a" se poi non si è scorso
     (le ultime sezioni possono non arrivare in cima), altrimenti l'ultima che comincia nel primo terzo dello schermo */
  function sezioneInVista(box) {
    const panes = [...box.querySelectorAll(':scope > .tabpane')];
    if (salto && panes.includes(salto.pane) && Math.abs(window.scrollY - salto.y) < 40) return salto.pane;
    const linea = sopraFissa() + (window.innerHeight - sopraFissa()) / 3;
    return panes.filter((p, i) => i === 0 || p.getBoundingClientRect().top <= linea).pop();
  }

  /* "Vista completa": tutte le sezioni delle schede in una pagina e i riquadri per esperti aperti.
     Passando da una vista all'altra, la sezione che si stava guardando resta in cima allo schermo. */
  if ($esp) $esp.addEventListener('change', () => {
    const prima = $view.querySelector('.tabbed');
    let sez = null, primaSez = true, fuori = false;
    if (prima) {
      if (prima.classList.contains('is-full')) {             // verso la vista essenziale: la sezione in vista diventa la tab attiva
        sez = sezioneInVista(prima);
        state.ui.tab[prima.dataset.route] = sez.dataset.pane;
      } else sez = prima.querySelector(':scope > .tabpane:not([hidden])');
      primaSez = sez === prima.querySelector(':scope > .tabpane');
      fuori = prima.getBoundingClientRect().top < sopraFissa();
    }
    state.ui.espanso = $esp.checked; save(); rerender();
    const box = $view.querySelector('.tabbed');
    if (box && sez) {
      if ($esp.checked && (!primaSez || fuori)) portaA(document.getElementById('pane_' + sez.dataset.pane));
      else if (!$esp.checked && box.getBoundingClientRect().top < sopraFissa()) portaA(box);
    }
    toast($esp.checked
      ? ($view.querySelector('.tabbed, details.more') ? 'Vista completa: tutte le sezioni della scheda in una pagina, con i dettagli per esperti aperti.'
        : 'Vista completa attiva. In questa schermata non c\'è niente da aprire: si vede nelle schede divise in sezioni.')
      : 'Vista essenziale: una sezione alla volta, dettagli per esperti chiusi.');
  });

  let toastT;
  function toast(msg) {
    const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function attivaTab(b) {
    state.ui.tab[b.dataset.route] = b.dataset.tab; save();
    const box = b.closest('.tabbed');
    box.querySelectorAll(':scope > .tabs > .tab').forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
    box.querySelectorAll(':scope > .tabpane').forEach((pn) => { pn.hidden = pn.dataset.pane !== b.dataset.tab; });
  }
  /* frecce sinistra/destra tra le tab */
  $view.addEventListener('keydown', (e) => {
    const t = e.target; if (!t.classList || !t.classList.contains('tab') || t.dataset.act !== 'tab' || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const all = [...t.parentElement.querySelectorAll('.tab')]; let i = all.indexOf(t);
    i = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length;
    e.preventDefault(); all[i].focus(); attivaTab(all[i]);
  });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, id = b.dataset.id;
    if (act === 'tab') { attivaTab(b); return; }
    if (act === 'jump') {                                   // Vista completa: porta alla sezione
      const el = document.getElementById(b.dataset.pane);
      if (el) salto = { pane: el, y: portaA(el, true) };
      return;
    }
    if (act === 'open-patient') { state.currentId = id; save(); }
    if (act === 'new-patient') {
      const n = Math.max(0, ...state.patients.map((p) => parseInt(p.codice, 10) || 0)) + 1;
      const p = { id: 'p' + Date.now(), codice: String(n).padStart(5, '0'), cognome: '', nome: '', sesso: '', dataNascita: '', altezza: '', pesoAttuale: '', pesoAbituale: '', taglia: '',
        luogoNascita: '', codiceFiscale: '', indirizzo: '', comune: '', telefono: '', email: '', caregiver: '', asl: '', codSanitario: '', medicoBase: '', emogruppo: '', allergie: '',
        presidio: '', reparto: '', patologia: '', patologieConcomitanti: '', radioterapia: 'nessuna', chemioterapia: 'nessuna', immunoterapia: 'nessuna', intervento: 'nessuno',
        descrizioneIntervento: '', annotazioni: '', esami: [], documenti: [], drafts: {}, valutazione: nuovaValutazione() };
      state.patients.push(p); state.currentId = p.id; state.ui.tab.anagrafica = 'scheda'; save();
      if (location.hash === '#anagrafica') render(); else location.hash = 'anagrafica';
      toast('Nuova scheda creata: compila i campi con l’asterisco rosso.');
    }
    if (act === 'dup-patient') {
      const src = state.patients.find((p) => p.id === id); const n = Math.max(0, ...state.patients.map((p) => parseInt(p.codice, 10) || 0)) + 1;
      const p = JSON.parse(JSON.stringify(src)); p.id = 'p' + Date.now(); p.codice = String(n).padStart(5, '0'); p.cognome += ' (copia)';
      state.patients.push(p); save(); render(); toast('Scheda duplicata.');
    }
    if (act === 'del-ask') { confermaElimina = id; views.pazienti.update($view); }
    if (act === 'del-cancel') { confermaElimina = null; views.pazienti.update($view); }
    if (act === 'del-patient') {
      if (state.patients.length <= 1) { toast('Deve restare almeno una scheda.'); return; }
      state.patients = state.patients.filter((p) => p.id !== id); if (state.currentId === id) state.currentId = state.patients[0].id;
      confermaElimina = null; save(); render(); toast('Scheda eliminata.');
    }
    if (act === 'save-plan') {
      const tipo = b.dataset.tipo, r = views[tipo].last; if (!r) return;
      const p = cur(), dr = draft(tipo);
      let ri, titolo;
      if (tipo === 'mista') { ri = { kcal: r.tot.kcal, n: r.tot.n, volume: r.tot.vol }; titolo = `${r.np.label} + ${r.ne ? r.ne.pr.nome : 'nessuna NE'}`; }
      else if (tipo === 'enterale') { ri = { kcal: r.kcalTot, n: r.n, volume: r.volTot }; titolo = r.pr.nome; }
      else if (tipo === 'commerciale') { ri = { kcal: r.kcalTot, n: r.n, volume: r.volTot }; titolo = r.bag.nome; }
      else if (tipo === 'standard') { ri = { kcal: r.kcalTot, n: r.n, volume: r.vol }; titolo = r.st.nome; }
      else { ri = { kcal: r.kcalTot, n: r.nCorr, volume: r.vol }; titolo = 'Galenica personalizzata'; }
      state.plans.push({ id: 'x' + Date.now(), patientId: p.id, tipo, data: OGGI, giorni: num(dr.giorni) || 7, titolo, riepilogo: { kcal: Math.round(ri.kcal), n: +ri.n.toFixed(2), volume: Math.round(ri.volume) }, dettaglio: JSON.parse(JSON.stringify(dr)) });
      save(); toast(`Prescrizione salvata: ${TIPI[tipo]}, ${fmt(ri.kcal, 0)} kcal.`);
    }
    if (act === 'reset-draft') { const p = cur(); (p.drafts = p.drafts || {})[b.dataset.tipo] = {}; save(); render(); toast('Valori proposti ripristinati.'); }
    if (act === 'print-tipo') { state.ui.stampaTipo = b.dataset.tipo; save(); location.hash = 'stampa'; }
    if (act === 'print') window.print();
    if (act === 'usa') { if (b.dataset.v) { setPath(cur(), b.dataset.k, b.dataset.v); save(); rerender(); } }
    if (act === 'integra-ne') { draft(b.dataset.tipo).integraNE = true; save(); rerender(); toast('La parenterale ora copre solo il debito della NE.'); }
    if (act === 'use-bag') { const dc = draft('commerciale'); dc.saccaId = id; dc.integraNE = true; delete dc.volume; draft('mista').tipoNP = 'commerciale'; save(); rerender(); toast('Sacca impostata nella NP commerciale.'); }
    if (act === 'add-doc') {
      const desc = document.getElementById('doc_desc').value.trim();
      if (!desc) { toast('Scrivi una descrizione del documento.'); return; }
      const p = cur(); p.documenti = p.documenti || [];
      p.documenti.push({ id: 'd' + Date.now(), data: document.getElementById('doc_data').value || OGGI, tipo: document.getElementById('doc_tipo').value, descrizione: desc });
      save(); rerender(); toast('Documento aggiunto.');
    }
    if (act === 'del-doc') { const p = cur(); p.documenti = (p.documenti || []).filter((d) => d.id !== id); save(); rerender(); }
    if (act === 'add-esame') {
      const p = cur(); const x = { data: document.getElementById('nx_data').value || OGGI };
      let any = false;
      D.esami.forEach((ex) => { const val = num(document.getElementById('nx_' + ex.id).value); if (val != null) { x[ex.id] = val; any = true; } });
      if (!any) { toast('Inserisci almeno un valore.'); return; }
      p.esami = (p.esami || []).filter((y) => y.data !== x.data).concat(x); save(); render(); toast('Esame aggiunto.');
    }
    if (act === 'del-esame') { const p = cur(); p.esami = p.esami.filter((y) => y.data !== id); save(); render(); }
    if (act === 'copy-rel') {
      const txt = testoRelazione();
      const sel = () => { const r = document.createRange(); r.selectNodeContents(document.getElementById('rel')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };
      try { navigator.clipboard.writeText(txt).then(() => toast('Relazione copiata negli appunti.'), () => { sel(); toast('Testo selezionato: premi Ctrl+C / ⌘C.'); }); }
      catch (err) { sel(); toast('Testo selezionato: premi Ctrl+C / ⌘C.'); }
    }
    if (act === 'reset-all') { const esp = state.ui.espanso; state = NA.seed(); state.ui = { tab: {}, espanso: esp }; save(); render(); toast('Dati di esempio ripristinati.'); }
  });

  /* tooltip per grafici */
  const tip = document.getElementById('tip');
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-tip]'); if (!t) { tip.hidden = true; return; }
    tip.textContent = t.getAttribute('data-tip'); tip.hidden = false;
    const r = t.getBoundingClientRect();
    const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2));
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  });

  /* spiegazioni "?": una sola aperta alla volta, si chiudono cliccando fuori */
  document.addEventListener('toggle', (e) => {
    if (e.target.classList && e.target.classList.contains('help') && e.target.open) document.querySelectorAll('details.help[open]').forEach((d) => { if (d !== e.target) d.open = false; });
  }, true);
  document.addEventListener('click', (e) => { if (!e.target.closest('details.help')) document.querySelectorAll('details.help[open]').forEach((d) => { d.open = false; }); });

  render();
})();
