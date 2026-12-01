/* =========================================================================
   NutriNA — motore di calcolo
   Funzioni pure: ricevono dati, restituiscono numeri e allarmi.
   Nessuna dipendenza dall'interfaccia: si possono testare da sole (node test.js).
   Le formule riproducono quelle di Ayrton 2.11.26 ricavate dagli screenshot;
   dove Ayrton non è verificabile o contiene un errore evidente è scritto nel commento.
   ========================================================================= */
window.NA = window.NA || {};

(function () {
  const D = NA.data;
  /* numeri scritti all'italiana: "1,5" → 1.5; con punto e virgola insieme il punto è il separatore delle migliaia ("1.300,5") */
  const num = (x) => {
    if (typeof x === 'number') return isFinite(x) ? x : null;
    let s = String(x ?? '').trim().replace(/\s/g, '');
    s = s.includes(',') && s.includes('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
    const n = parseFloat(s);
    return isFinite(n) ? n : null;
  };
  const has = (x) => num(x) !== null;
  const sum = (arr) => arr.reduce((a, b) => a + (b || 0), 0);
  const trova = (lista, id) => lista.find((x) => x.id === id);

  /* ---------------- Età ---------------- */
  function eta(dataNascita, rif) {
    if (!dataNascita) return null;
    // le date ISO (aaaa-mm-gg) sono lette in UTC: si confrontano i componenti UTC, così il fuso orario non sposta il giorno
    const oggi = new Date();
    const b = new Date(dataNascita), r = rif ? new Date(rif) : new Date(Date.UTC(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()));
    if (isNaN(b) || isNaN(r)) return null;
    let y = r.getUTCFullYear() - b.getUTCFullYear(), m = r.getUTCMonth() - b.getUTCMonth(), d = r.getUTCDate() - b.getUTCDate();
    if (d < 0) { m--; d += new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth(), 0)).getUTCDate(); }
    if (m < 0) { y--; m += 12; }
    return { anni: y, mesi: m, giorni: d, decimale: (r - b) / (365.25 * 86400000) };
  }

  /* ---------------- Antropometria ---------------- */
  function antropometria(p) {
    const H = num(p.altezza), W = num(p.pesoAttuale), Wab = num(p.pesoAbituale), F = p.sesso === 'F';
    const v = p.valutazione || {};
    const out = {};
    if (!H || !W) return out;
    const Hm = H / 100;
    out.bmi = W / (Hm * Hm);
    out.bsa = 0.007241 * Math.pow(W, 0.425) * Math.pow(H, 0.725);          // Takahira, come Ayrton (1,87 m² per 176 cm e 70 kg)
    out.bsaDuBois = 0.007184 * Math.pow(W, 0.425) * Math.pow(H, 0.725);
    out.pesoIdeale = F ? H - 100 - (H - 150) / 2 : H - 100 - (H - 150) / 4;    // Lorentz
    const t = trova(D.taglie, p.taglia) || D.taglie[1];
    out.fattoreTaglia = t.fattore;
    out.pesoDesiderabile = out.pesoIdeale * t.fattore;                      // "ALIC, mod." stimato
    out.lbw = F ? 1.07 * W - 148 * Math.pow(W / H, 2) : 1.10 * W - 128 * Math.pow(W / H, 2); // James
    out.pesoAggiustato = W > out.pesoIdeale ? out.pesoIdeale + 0.25 * (W - out.pesoIdeale) : W;
    if (Wab) {
      out.caloKg = Wab - W;
      out.caloPerc = (Wab - W) / Wab * 100;
      out.pesoAbitualePerc = W / Wab * 100;
    }
    if (has(v.tsf) && has(v.pb)) out.cmb = num(v.pb) - Math.PI * num(v.tsf) / 10;   // circonferenza muscolare del braccio

    const scelta = v.pesoRifScelta || 'attuale';
    const mappa = { attuale: W, ideale: out.pesoIdeale, desiderabile: out.pesoDesiderabile, aggiustato: out.pesoAggiustato, manuale: num(v.pesoManuale) || W };
    out.pesoRif = mappa[scelta] || W;
    out.pesoRifScelta = scelta;
    out.bmiClasse = out.bmi < 16 ? 'Magrezza grave' : out.bmi < 18.5 ? 'Sottopeso' : out.bmi < 25 ? 'Normopeso'
      : out.bmi < 30 ? 'Sovrappeso' : out.bmi < 35 ? 'Obesità I' : out.bmi < 40 ? 'Obesità II' : 'Obesità III';
    return out;
  }

  /* ---------------- Azoto escreto (scheda "Azoto") ---------------- */
  function azoto(p, pesoRif) {
    const v = p.valutazione || {};
    const out = { disponibile: false };
    const ureaG = num(v.ureaG), urea = num(v.urea), diu = num(v.diuresi), nLab = num(v.nLab);
    if (ureaG) { out.uun = ureaG * 28 / 60; out.origine = 'urea g/24 h'; }          // 28/60 = quota di N nell'urea
    else if (urea && diu) { out.uun = urea * diu * (28 / 60) / 100000; out.origine = 'urea mg/dL × diuresi'; }
    if (out.uun) out.tun = out.uun + D.N_NON_UREICO;                                // Ayrton: TUN = UUN + 2,62 g
    if (nLab) { out.tun = nLab; out.daLab = true; }
    const fl = trova(D.perditeN, v.perditeTipo || '');
    out.perditeGMl = has(v.perditeNgMl) ? num(v.perditeNgMl) : (fl ? fl.gMl : 0);
    out.perditeMl = num(v.perditeMl) || 0;
    out.perditeExtra = out.perditeGMl * out.perditeMl;
    if (out.tun) {
      out.insensibili = D.N_INSENSIBILI_KG * pesoRif;                               // cute + feci 15 mg/kg/die
      out.nEscreto = out.tun + out.insensibili + out.perditeExtra;
      out.nKg = out.nEscreto / pesoRif;
      out.eqProteico = out.nEscreto * 6.25;
      out.massaMagra = out.nEscreto * D.MASSA_MAGRA_N;                               // 1 g di N ≈ 31,25 g di tessuto magro
      out.disponibile = true;
    }
    return out;
  }

  /* ---------------- Funzione renale ---------------- */
  function renale(p, an, anni) {
    const cr = num((p.valutazione || {}).creatinina);
    if (!cr || !an.pesoRif) return {};
    let cg = (140 - anni) * an.pesoRif / (72 * cr);                                  // Cockcroft-Gault sul peso di riferimento
    if (p.sesso === 'F') cg *= 0.85;
    return { clearance: cg, clearanceBsa: cg * D.BSA_RIF / an.bsa };               // normalizzata a 1,73 m²
  }

  /* ---------------- Fabbisogno energetico (scheda "Fabbisogno calorico") ---------------- */
  function energia(p, an, e) {
    const v = p.valutazione || {};
    const H = num(p.altezza), W = an.pesoRif, F = p.sesso === 'F';
    const A = e ? e.decimale : 50;
    const out = { A };
    out.hb = F ? 655.0955 + 9.5634 * W + 1.8496 * H - 4.6756 * A : 66.473 + 13.7516 * W + 5.0033 * H - 6.755 * A;
    out.mifflin = 10 * W + 6.25 * H - 5 * A + (F ? -161 : 5);
    out.formula = v.formulaREE === 'mifflin' ? 'mifflin' : 'harris';
    out.ree = out.formula === 'mifflin' ? out.mifflin : out.hb * D.REE_FATTORE;        // Ayrton: Harris-Benedict × 1,10
    const att = trova(D.attivita, v.attivita) || D.attivita[0];
    const pat = trova(D.patologie, v.patologia) || D.patologie[0];
    out.fa = has(v.faArb) ? num(v.faArb) : att.f;                                     // "Valore arbitrario"
    out.fp = has(v.fpArb) ? num(v.fpArb) : pat.f;
    out.faLabel = att.label; out.fpLabel = pat.label;
    const T = num(v.temperatura) || 37;
    out.ft = T > 37 ? 1 + 0.13 * (T - 37) : 1;                                         // +13% per °C sopra 37
    out.kcalAttivita = out.ree * out.fa;
    out.calcolato = out.ree * out.fa * out.fp * out.ft;
    // fabbisogno misurato
    const vo2 = num(v.vo2), vco2 = num(v.vco2);
    if (vo2 && vco2) { out.qr = vco2 / vo2; out.weir = (3.941 * vo2 + 1.106 * vco2) * 1.44; }   // Weir abbreviata
    out.calorimetria = has(v.calorimetriaKcal) ? num(v.calorimetriaKcal) : out.weir || null;
    out.impedenza = has(v.impedenzaKcal) ? num(v.impedenzaKcal) : null;
    // fabbisogno arbitrario
    out.arbitrario = has(v.kcalArbTot) ? num(v.kcalArbTot) : has(v.kcalKg) ? num(v.kcalKg) * W : null;
    // quale valore diventa la "quota calorica richiesta"
    const vecchio = { harris: 'calcolato', mifflin: 'calcolato', arbitrario: 'arbitrario', calorimetria: 'calorimetria', impedenza: 'impedenza' };
    let fonte = v.fonte || vecchio[v.metodo] || 'auto';
    if (fonte === 'auto') fonte = out.arbitrario ? 'arbitrario' : out.calorimetria ? 'calorimetria' : out.impedenza ? 'impedenza' : 'calcolato';
    out.fonte = fonte;
    out.kcal = { calcolato: out.calcolato, calorimetria: out.calorimetria, impedenza: out.impedenza, arbitrario: out.arbitrario }[fonte] || null;
    out.kcalKg = out.kcal ? out.kcal / W : null;
    out.nTeoricoKg = out.kcal ? out.kcal / (D.NP_GN_TEORICO + D.KCAL_N) / W : null;   // "Apporto teorico N g/kg/die"
    return out;
  }

  /* ---------------- Contesto paziente (usato da tutte le schede) ---------------- */
  function contesto(p) {
    const v = p.valutazione || {};
    const e = eta(p.dataNascita, v.dataInizio || undefined);
    const anni = e ? e.anni : 50;
    const an = antropometria(p);
    if (!an.pesoRif) return { valido: false, eta: e, an };
    const az = azoto(p, an.pesoRif);
    const en = energia(p, an, e);
    const ren = renale(p, an, anni);
    const W = an.pesoRif;
    const metodo = v.azotoMetodo || 'auto';
    let nRichiesto, nOrigine;
    if (metodo === 'auto' && az.disponibile) { nRichiesto = az.nEscreto; nOrigine = 'pari all’azoto escreto'; }
    else if ((metodo === 'teorico' || metodo === 'auto') && en.nTeoricoKg) { nRichiesto = en.nTeoricoKg * W; nOrigine = `apporto teorico ${fmt(en.nTeoricoKg, 3)} g/kg (kcal NP/g N = 100)`; }
    else { const k = num(v.nKg) || 0.2; nRichiesto = k * W; nOrigine = `${fmt(k, 2)} g/kg/die`; }
    const ctx = {
      valido: true, eta: e, anni, an, az, en, ren, sesso: p.sesso, altezza: num(p.altezza),
      pesoAttuale: num(p.pesoAttuale), peso: W, kcal: en.kcal || 0, nRichiesto, nOrigine,
      nEscreto: az.disponibile ? az.nEscreto : null,
    };
    ctx.nBilancio = ctx.nEscreto != null ? ctx.nEscreto : nRichiesto;
    ctx.allarmi = allarmiValutazione(p, ctx);
    return ctx;
  }

  function allarmiValutazione(p, c) {
    const A = [], an = c.an, v = p.valutazione || {};
    const mesi = num(v.caloMesi) || 3;
    if (an.caloPerc >= 10 || (an.caloPerc >= 5 && mesi <= 1)) A.push(['alto', `Calo ponderale ${fmt(an.caloPerc, 1)}% in ${mesi} mes${mesi === 1 ? 'e' : 'i'}: malnutrizione severa secondo i criteri ESPEN.`]);
    else if (an.caloPerc >= 5) A.push(['medio', `Calo ponderale ${fmt(an.caloPerc, 1)}%: rischio nutrizionale.`]);
    const refeeding = an.bmi < 16 || an.caloPerc > 15 || (an.bmi < 18.5 && an.caloPerc > 10);
    if (refeeding) A.push(['alto', 'Rischio di refeeding syndrome (criteri NICE): iniziare con 10 kcal/kg/die e aumentare in 4–7 giorni; monitorare P, K, Mg; tiamina prima di iniziare.']);
    if (an.bmi >= 30 && an.pesoRifScelta === 'attuale') A.push(['medio', `BMI ${fmt(an.bmi, 1)}: con l'obesità conviene calcolare sul peso aggiustato (${fmt(an.pesoAggiustato, 1)} kg).`]);
    if (c.en.qr && (c.en.qr < 0.67 || c.en.qr > 1.3)) A.push(['alto', `QR ${fmt(c.en.qr, 2)} fuori dal range fisiologico (0,67–1,3): ricontrollare la calorimetria.`]);
    else if (c.en.qr > 1.0) A.push(['medio', `QR ${fmt(c.en.qr, 2)} > 1: lipogenesi netta, possibile eccesso di glucidi.`]);
    else if (c.en.qr && c.en.qr < 0.7) A.push(['medio', `QR ${fmt(c.en.qr, 2)} < 0,7: ossidazione lipidica prevalente o chetosi.`]);
    if (c.ren.clearance && c.ren.clearance < 30) A.push(['alto', `Clearance creatinina ${fmt(c.ren.clearance, 0)} ml/min: adeguare l'apporto proteico e gli elettroliti.`]);
    if (!c.az.disponibile) A.push(['info', 'Urea urinaria e diuresi non inserite: il bilancio azotato non è calcolabile. Si usa l’apporto teorico di azoto.']);
    if (c.en.fonte === 'calorimetria' && !c.en.calorimetria) A.push(['alto', 'Scelta la calorimetria ma mancano le kcal misurate (o VO₂ e VCO₂).']);
    if (c.en.fonte === 'impedenza' && !c.en.impedenza) A.push(['alto', 'Scelta l’impedenziometria ma manca il valore misurato.']);
    if (c.en.fonte === 'arbitrario' && !c.en.arbitrario) A.push(['alto', 'Scelto il fabbisogno arbitrario ma mancano kcal/kg o kcal totali.']);
    if (c.en.kcalKg > 35) A.push(['medio', `Fabbisogno ${fmt(c.en.kcalKg, 1)} kcal/kg/die: valore elevato, valutare il rischio di iperalimentazione.`]);
    if (!v.supporto) A.push(['medio', 'È indispensabile scegliere un supporto nutrizionale (in fondo alla scheda).']);
    return A;
  }

  /* ---------------- Utility comuni alle prescrizioni ---------------- */
  function propofol(mlOra) {
    const mlh = num(mlOra) || 0, ml = mlh * 24;
    return { mlh, ml, lip: ml * D.PROPOFOL.lipidi_g_ml, kcal: ml * D.PROPOFOL.kcal_ml };
  }
  function infusione(vol, ore) {
    const h = num(ore) || 24;
    const mlh = vol / h;
    return { ore: h, mlh, gtt: mlh * D.GOCCE_ML / 60 };                                  // 20 gocce/ml
  }
  /* vitamine e oligoelementi aggiunti in sacca: contano nel volume */
  function vitamine(vit) {
    const x = vit || {};
    // ml scritti a mano oppure, se vuoti, il volume della confezione scelta
    const ml = (lista, id, v) => { if (!id) return 0; if (has(v)) return num(v); const e = lista.find((r) => r[0] === id); return (e && e[2]) || 0; };
    const o = { oligoMl: ml(D.oligoelementi, x.oligo, x.oligoMl), p1Ml: ml(D.vitamine, x.p1, x.p1Ml), p2Ml: ml(D.vitamine, x.p2, x.p2Ml) };
    o.ml = o.oligoMl + o.p1Ml + o.p2Ml;
    return o;
  }
  /* fabbisogno teorico medio degli elettroliti (scheda NP personalizzata) */
  function elettrolitiTeorici(W, n, nCorr) {
    const o = {};
    D.elettrolitiTeorici.forEach((e) => { o[e.id] = e.f * (e.base === 'kg' ? W : n); });
    o.F16DP = D.F16DP_PER_N * (nCorr ?? n);
    return o;
  }
  function propostaSali(teor) {
    return { NaCl: teor.Na, CaGlu: teor.Ca, MgSO4: teor.Mg, KAsp: teor.K, KPO4: teor.KPO4, KCl: 0, KAc: 0, NaAc: 0, F16DP: 0 };
  }
  /* sali: mEq → ml, mmol, mOsm. conc permette di cambiare i mEq/ml della fiala */
  function sali(righe, conc) {
    return D.sali.map((sl) => {
      const mEq = num(righe[sl.id]) || 0;
      const c = num(conc && conc[sl.id]) || sl.mEqMl;
      const pMmol = sl.fosfato ? mEq / D.P_MEQ_MMOL : 0;
      return { ...sl, conc: c, mEq, ml: c ? mEq / c : 0, mmol: mEq * sl.mmolPerMEq, pMmol, naMEq: sl.naPerMmolP ? pMmol * sl.naPerMmolP : 0, mOsm: mEq * sl.osmPerMEq };
    });
  }
  /* "Conversioni ioni" e SID */
  function ioni(righe) {
    const by = (f) => sum(righe.filter(f).map((x) => x.mEq));
    const o = {
      Na: by((x) => x.ione === 'Na') + sum(righe.map((x) => x.naMEq)),
      K: by((x) => x.ione === 'K'), Ca: by((x) => x.ione === 'Ca'), Mg: by((x) => x.ione === 'Mg'),
      HPO4: sum(righe.filter((x) => x.fosfato && !x.organico).map((x) => x.pMmol)),
      Porg: sum(righe.filter((x) => x.organico).map((x) => x.pMmol)),
      Cl: by((x) => x.anione === 'Cl'), Ac: by((x) => x.anione === 'Ac'),
    };
    o.sid = o.Na + o.K + o.Ca + o.Mg - o.Cl;                                              // Strong Ion Difference
    o.effetto = o.sid > 0 ? 'alcalinizzante' : 'acidificante';
    return o;
  }
  function righeSali(s, proposta) {
    const righe = {}, conc = {};
    D.sali.forEach((x) => {
      righe[x.id] = has(s['sale_' + x.id]) ? num(s['sale_' + x.id]) : +(proposta[x.id] || 0).toFixed(2);
      if (has(s['conc_' + x.id])) conc[x.id] = num(s['conc_' + x.id]);
    });
    return sali(righe, conc);
  }
  function qrLegenda(qr) {
    const x = D.legendaQR.find(([a, b]) => qr >= a && qr < b);
    return x ? x[2] : qr < 0.7 ? 'Solo lipidi' : 'Rischio ipercapnia';
  }

  /* Allarmi comuni a tutte le nutrizioni parenterali.
     t = { kcal, n } obiettivi con cui confrontare (fabbisogno o debito lasciato dalla NE) */
  function allarmiNP(r, ctx, t, extra = {}) {
    const A = [];
    const target = t.kcal || 1;
    const dk = r.kcalTot - target, dkp = dk / target * 100;
    if (dkp < -10) A.push([dkp < -20 ? 'alto' : 'medio', `Fabbisogno calorico NON soddisfatto: mancano ${fmt(-dk, 0)} kcal (${fmt(dkp, 0)}%).`]);
    else if (dkp > 20) A.push(['alto', `Iperalimentazione: +${fmt(dk, 0)} kcal (+${fmt(dkp, 0)}%).`]);
    else if (dkp > 10) A.push(['medio', `Apporto calorico superiore del ${fmt(dkp, 0)}% al fabbisogno.`]);
    if (r.kcalKg > 35) A.push(['medio', `${fmt(r.kcalKg, 1)} kcal/kg/die: oltre 35, valore elevato.`]);
    if (r.ossG > 5) A.push(['alto', `Ossidazione glucosio ${fmt(r.ossG, 2)} mg/kg/min > 5: rischio iperglicemia e steatosi.`]);
    else if (r.ossG > 4) A.push(['medio', `Ossidazione glucosio ${fmt(r.ossG, 2)} mg/kg/min: limite consigliato nel paziente critico è 4.`]);
    if (r.lipKg > 2) A.push(['alto', `Lipidi ${fmt(r.lipKg, 2)} g/kg/die > 2: superato il massimo raccomandato.`]);
    else if (r.lipKg > D.LIPIDI_KG_INIZIALE) A.push(['medio', `Lipidi ${fmt(r.lipKg, 2)} g/kg/die: valore elevato. È sconsigliabile, in fase iniziale, superare 1,1 g/kg/die.`]);
    if (r.nKg > 0.35) A.push(['medio', `Azoto ${fmt(r.nKg, 2)} g/kg/die > 0,35 (proteine ${fmt(r.nKg * 6.25, 1)} g/kg): controllare funzione renale e urea.`]);
    if (r.n > 0 && r.kcalNPn < 100) A.push(['medio', `Rapporto kcal NP/g N = ${fmt(r.kcalNPn, 0)}: sotto 100 l'azoto rischia di essere usato a scopo energetico.`]);
    else if (r.n > 0 && r.kcalNPn > 200) A.push(['info', `Rapporto kcal NP/g N = ${fmt(r.kcalNPn, 0)}: apporto proteico relativamente basso.`]);
    if (r.rapportoGL != null && r.rapportoGL < 1) A.push(['info', `Rapporto kcal G/L ${fmt(r.rapportoGL, 2)} : 1 — prevalgono le calorie lipidiche.`]);
    if (ctx.nEscreto != null && r.bilN < -2) A.push(['medio', `Bilancio azotato negativo (${fmt(r.bilN, 2)} g/die).`]);
    if (r.osm > D.OSM_LIMITE_PERIFERICA && extra.via === 'periferica') A.push(['alto', `Osmolarità ${fmt(r.osm, 0)} mOsm/L: non infondibile in vena periferica (limite 850).`]);
    else if (r.osm > D.OSM_LIMITE_PERIFERICA) A.push(['info', `Osmolarità ${fmt(r.osm, 0)} mOsm/L: si consiglia l’infusione in vena centrale.`]);
    if (r.mlKg > 40) A.push(['medio', `Volume ${fmt(r.mlKg, 1)} ml/kg/die: attenzione al sovraccarico idrico.`]);
    if (r.caP > 45) A.push(['alto', `Ca (mEq/L) + P (mmol/L) = ${fmt(r.caP, 1)} > 45: alto rischio di precipitazione del fosfato di calcio. Valutare il fosfato organico.`]);
    else if (r.caP > 30) A.push(['medio', `Ca (mEq/L) + P (mmol/L) = ${fmt(r.caP, 1)}: vicino al limite di solubilità del fosfato di calcio.`]);
    if (r.propofolKcal > 0) A.push(['info', `Propofol: ${fmt(r.propofolKcal, 0)} kcal e ${fmt(r.propofolLip, 1)} g di lipidi inclusi nel bilancio.`]);
    if (r.glu > 0 && ctx.an.bmi >= 30) A.push(['info', 'Paziente obeso: valutare una strategia ipocalorica-iperproteica.']);
    return A;
  }

  /* ---------------- NP commerciale ---------------- */
  /* Elenco delle sacche ordinate per vicinanza alle kcal cercate ("Ricerca Kcal") */
  function ricercaSacche(kcal, peso) {
    const k = kcal || 1;
    return D.saccheCommerciali.map((b) => ({ b, kcal: b.kcal, scarto: (b.kcal - k) / k * 100, nKg: b.n / peso }))
      .sort((x, y) => Math.abs(x.scarto) - Math.abs(y.scarto));
  }

  /* "Integrazioni extra sacca": glutamina, soluzione aminoacidica, glucosio, lipidi, propofol */
  function integrazioniExtra(ex, propofolMlh, W) {
    const x = ex || {};
    const ore = (v) => num(v) || 24;
    const riga = (mlh, h) => { const m = num(mlh) || 0, o = ore(h); return { mlh: m, ore: o, ml: m * o }; };
    const gln = riga(x.glnMlh, x.glnOre);
    gln.conc = 20; gln.g = gln.ml * 0.2; gln.n = gln.g / D.GLUTAMINA_FC; gln.kcal = gln.n * D.KCAL_N;
    const sol = trova(D.soluzioniAA, x.aaId || 'aa10') || D.soluzioniAA[0];
    const aa = riga(x.aaMlh, x.aaOre);
    aa.sol = sol; aa.conc = sol.conc; aa.g = aa.ml * sol.conc / 100;
    aa.n = aa.g * (sol.nG || 1 / sol.fc); aa.kcal = aa.n * D.KCAL_N;
    const glu = riga(x.gluMlh, x.gluOre);
    glu.conc = num(x.gluConc) || 10; glu.g = glu.ml * glu.conc / 100; glu.kcal = glu.g * D.KCAL.glucosio; glu.n = 0;
    const lip = riga(x.lipMlh, x.lipOre);
    lip.conc = num(x.lipConc) || 20; lip.g = lip.ml * lip.conc / 100; lip.kcal = lip.g * D.KCAL.lipidi; lip.n = 0;
    const prop = propofol(propofolMlh);
    [gln, aa, glu, lip].forEach((r) => { r.gKg = r.g / W; r.kcalKg = r.kcal / W; });
    const el = {}; for (const k in D.elettrolitiIncrementoN) el[k] = D.elettrolitiIncrementoN[k] * aa.n;   // dall'incremento di N della soluzione AA
    return {
      gln, aa, glu, lip, prop, el,
      kcal: gln.kcal + aa.kcal + glu.kcal + lip.kcal + prop.kcal,
      kcalNP: glu.kcal + lip.kcal + prop.kcal,                                              // glutamina e AA non sono kcal NP
      n: gln.n + aa.n, vol: gln.ml + aa.ml + glu.ml + lip.ml + prop.ml,
      attive: [gln, aa, glu, lip].filter((r) => r.ml > 0).length + (prop.ml ? 1 : 0),
    };
  }

  function npCommerciale(ctx, s, opt = {}) {
    const W = ctx.peso, k = D.KCAL;
    const kcalRicerca = has(s.ricercaKcal) ? num(s.ricercaKcal) : (opt.kcalRicerca ?? ctx.kcal);
    const lista = ricercaSacche(kcalRicerca, W);
    const bag = trova(D.saccheCommerciali, s.saccaId) || lista[0].b;
    const volCorretto = Math.floor(Math.min(bag.vol, bag.vol * ctx.kcal / bag.kcal) / 10) * 10;   // Ayrton: "Volume corretto"
    const vol = has(s.volume) ? num(s.volume) : bag.vol;                                   // "Volume arbitrario desiderato"
    const f = vol / bag.vol;
    const r = { bag, lista, kcalRicerca, volBase: bag.vol, volCorretto, vol, f };
    const sc = r.sacca = { kcal: bag.kcal * f, kcalNP: bag.kcalNP * f, glu: bag.glu * f, lip: bag.lip * f, aa: bag.aa * f, n: bag.n * f };
    sc.kcalKg = sc.kcal / W; sc.ossG = sc.glu * 1000 / (W * 1440); sc.kcalGKg = sc.glu * k.glucosio / W;
    sc.lipKg = sc.lip / W; sc.nKg = sc.n / W; sc.kcalNPn = sc.n ? sc.kcalNP / sc.n : 0;
    sc.eqProt = sc.n * 6.25; sc.eqProtKg = sc.eqProt / W; sc.mlKg = vol / W;
    sc.rapportoGL = sc.lip ? (sc.glu * k.glucosio) / (sc.lip * k.lipidiSacca) : null;
    if (!bag.lip) {                                                                         // sacca senza lipidi: lipidi minimi
      const g = Math.round(ctx.kcal * D.LIPIDI_MIN_PERC / 100 / 9);
      r.lipidiMinimi = { g, gKg: g / W, ml: g / 0.2, mlh: g / 0.2 / 24, gtt: g / 0.2 / 24 * D.GOCCE_ML / 60 };
    }
    // integrazioni
    const ig = r.integ = integrazioniExtra(s.ex, s.propofol, W);
    r.vit = vitamine(s.vit);
    // consuntivi (sacca + integrazioni)
    r.kcalTot = sc.kcal + ig.kcal;
    r.kcalNP = sc.kcalNP + ig.kcalNP;
    r.n = sc.n + ig.n;
    r.glu = sc.glu + ig.glu.g;
    r.lip = sc.lip + ig.lip.g + ig.prop.lip;
    r.kcalG = r.glu * k.glucosio;
    r.kcalL = sc.lip * k.lipidiSacca + ig.lip.kcal + ig.prop.kcal;
    r.rapportoGL = r.kcalL ? r.kcalG / r.kcalL : null;
    r.volTot = vol + ig.vol + r.vit.ml;
    r.kcalKg = r.kcalTot / W; r.ossG = r.glu * 1000 / (W * 1440); r.lipKg = r.lip / W; r.nKg = r.n / W;
    r.kcalNPn = r.n ? r.kcalNP / r.n : 0; r.mlKg = r.volTot / W;
    r.bilKcal = r.kcalTot - ctx.kcal; r.bilN = r.n - ctx.nBilancio;
    r.propofolKcal = ig.prop.kcal; r.propofolLip = ig.prop.lip;
    // elettroliti: fabbisogno sull'azoto della sacca, confronto con il contenuto e con il massimo aggiungibile
    const fab = D.fabbisognoSacca, toMEq = { Na: 1, K: 1, Mg: 2, Ca: 2, P: D.P_MEQ_MMOL };
    r.elettroliti = Object.keys(fab).map((ion) => {
      const e = fab[ion];
      const fabbisogno = e.perKg ? e.perKg * W : e.perN * sc.n;
      const mmol = (bag.el[ion] || 0) * f;
      const inSacca = mmol * toMEq[ion];
      const suggerita = Math.max(0, fabbisogno - inSacca);
      const max = (bag.maxAdd[ion] || 0) * f;                                               // in mEq (il P in mmol), come nell'originale
      const imp = has(s['add_' + ion]) ? num(s['add_' + ion]) : Math.min(Math.round(suggerita), Math.floor(max));
      return { ion, label: e.label, unita: e.unita, mmol, inSacca, fabbisogno, suggerita, max, impostato: imp, inSaccaAgg: Math.min(imp, max), extra: Math.max(0, imp - max) };
    });
    const P = r.elettroliti.find((e) => e.ion === 'P'), Ca = r.elettroliti.find((e) => e.ion === 'Ca');
    r.f16dp = { mmol: P.suggerita / D.P_MEQ_MMOL, ml: P.suggerita / D.P_MEQ_MMOL / trova(D.sali, 'F16DP').mEqMl };   // alternativa organica al fosfato
    r.altriIoni = { Cl: (bag.el.Cl || 0) * f, Ac: (bag.el.Ac || 0) * f, Zn: (bag.el.Zn || 0) * f };
    const addMOsm = sum(r.elettroliti.map((e) => e.inSaccaAgg * (e.ion === 'Mg' ? 1 : e.ion === 'Ca' ? 1.5 : 2)));
    r.osm = (bag.osm * vol / 1000 + addMOsm) / (vol / 1000);                                // "Osmolarità sacca"
    // Ca (mEq/L) + P (mmol/L): il fosforo aggiunto è espresso in mEq come nella scheda, qui torna in mmol
    r.caP = (Ca.inSacca + Ca.inSaccaAgg) / (vol / 1000) + (P.mmol + P.inSaccaAgg / D.P_MEQ_MMOL) / (vol / 1000);
    Object.assign(r, infusione(vol, s.ore));
    r.via = r.osm > D.OSM_LIMITE_PERIFERICA ? 'centrale' : 'periferica';
    r.allarmi = allarmiNP(r, ctx, { kcal: ctx.kcal, n: ctx.nBilancio }, { via: s.via });
    if (r.lipidiMinimi) r.allarmi.push(['medio', `Sacca senza lipidi: valutare un'integrazione di almeno ${r.lipidiMinimi.g} g di lipidi (${fmt(r.lipidiMinimi.gKg, 1)} g/kg), pari a ${fmt(r.lipidiMinimi.ml, 0)} ml al 20% (extra sacca: ${fmt(r.lipidiMinimi.mlh, 2)} ml/ora, ${fmt(r.lipidiMinimi.gtt, 2)} gtt/min).`]);
    r.elettroliti.filter((e) => e.extra > 0).forEach((e) => r.allarmi.push(['medio', `${e.label}: ${fmt(e.extra, 1)} ${e.unita} oltre il massimo aggiungibile in sacca, da somministrare a parte.`]));
    if (r.elettroliti.some((e) => e.inSaccaAgg > 0)) r.allarmi.push(['info', 'L’aggiunta di elettroliti aumenta l’osmolarità finale.']);
    if (ig.aa.n > 0) r.allarmi.push(['info', `Integrazione aminoacidica: aggiungere in teoria K ${fmt(ig.el.K, 2)}, P ${fmt(ig.el.P, 2)}, Mg ${fmt(ig.el.Mg, 2)} mEq.`]);
    return r;
  }

  /* ---------------- NP standard ---------------- */
  /* composizione di una sacca standard: dichiarata (kcal, N, acqua, volume, osmolarità)
     oppure composta da soluzioni (glucosio, emulsione, aminoacidi + acqua) */
  function composizioneStandard(st) {
    const k = D.KCAL;
    if (st.gluConc) {
      const aaSol = trova(D.soluzioniAA, st.aaId) || D.soluzioniAA[0], em = D.emulsioni[0];
      const c = { composta: true, aaSol, glu: st.glu, lip: st.lip, aa: st.aa, n: st.aa / aaSol.fc, acqua: st.acqua };
      c.volGlu = st.glu / (st.gluConc / 100); c.volLip = st.lip / (st.lipConc / 100); c.volAA = st.aa / (aaSol.conc / 100);
      c.kcalG = st.glu * k.glucosio; c.kcalL = st.lip * k.lipidi; c.kcalNP = c.kcalG + c.kcalL; c.kcal = c.kcalNP + st.aa * k.aminoacidi;
      c.volComp = c.volGlu + c.volLip + c.volAA;
      c.mOsmComp = st.glu * D.OSM_GLUCOSIO_G + c.volAA / 1000 * aaSol.osmL + c.volLip / 1000 * em.osmL;
      c.pFosfolipidi = c.volLip / 1000 * em.pMmolL;
      return c;
    }
    const c = { composta: false, glu: st.glu, lip: st.lip, aa: st.aa, n: st.n, acqua: st.acqua, kcal: st.kcal, kcalNP: st.kcalNP };
    c.kcalL = st.lip * k.lipidi; c.kcalG = st.kcalNP - c.kcalL;
    c.volComp = st.vol - st.acqua; c.mOsmComp = st.osm * st.vol / 1000;
    c.pFosfolipidi = st.lip / 0.2 / 1000 * 15;
    return c;
  }

  function npStandard(ctx, s, opt = {}) {
    const W = ctx.peso;
    const scelta0 = trova(D.saccheStandard, s.saccaId);
    const tipo = s.tipo || (scelta0 && scelta0.tipo) || D.tipiSaccaStandard[0].id;
    const scelta = scelta0 && scelta0.tipo === tipo ? scelta0 : null;                       // cambiando tipo, la sacca scelta prima non vale più
    const kcalRicerca = has(s.ricercaKcal) ? num(s.ricercaKcal) : (opt.kcalRicerca ?? ctx.kcal);
    const lista = D.saccheStandard.filter((x) => x.tipo === tipo).map((st) => {
      const c = composizioneStandard(st);
      return { st, kcal: c.kcal, n: c.n, scarto: (c.kcal - kcalRicerca) / (kcalRicerca || 1) * 100 };
    }).sort((a, b) => Math.abs(a.scarto) - Math.abs(b.scarto));
    const st = scelta || (lista[0] && lista[0].st) || D.saccheStandard[0];
    const c = composizioneStandard(st);
    const pr = propofol(s.propofol);
    const teor = elettrolitiTeorici(W, c.n, c.n);
    const r = { st, tipo, lista, kcalRicerca, comp: c, saliTeorici: propostaSali(teor), teorici: teor };
    r.saliRighe = righeSali(s, r.saliTeorici);
    r.ioni = ioni(r.saliRighe);
    r.vit = vitamine(s.vit);
    r.acqua = has(s.acqua) ? num(s.acqua) : c.acqua;
    r.volSali = sum(r.saliRighe.map((x) => x.ml));
    r.vol = c.volComp + r.acqua + r.volSali + r.vit.ml;
    r.glu = c.glu; r.lipSacca = c.lip; r.lip = c.lip + pr.lip; r.aa = c.aa; r.n = c.n;
    r.kcalG = c.kcalG; r.kcalL = c.kcalL + pr.kcal;
    r.kcalNP = c.kcalNP + pr.kcal; r.kcalTot = c.kcal + pr.kcal;
    r.prop = pr; r.propofolKcal = pr.kcal; r.propofolLip = pr.lip;
    r.kcalKg = r.kcalTot / W; r.ossG = r.glu * 1000 / (W * 1440); r.lipKg = r.lip / W; r.nKg = r.n / W;
    r.eqProt = r.n * 6.25; r.kcalNPn = r.n ? r.kcalNP / r.n : 0; r.rapportoGL = r.kcalL ? r.kcalG / r.kcalL : null;
    r.mlKg = r.vol / W; r.bilKcal = r.kcalTot - ctx.kcal; r.bilN = r.n - ctx.nBilancio;
    r.mOsm = c.mOsmComp + sum(r.saliRighe.map((x) => x.mOsm));
    r.osm = r.mOsm / (r.vol / 1000);
    r.pFosfolipidi = c.pFosfolipidi;
    r.pTotale = r.ioni.HPO4 + r.ioni.Porg + c.pFosfolipidi;
    r.caP = (r.ioni.Ca + r.ioni.HPO4) / (r.vol / 1000);                                       // solo il fosfato inorganico precipita
    r.insulinaG = num(s.insulinaG) || 0;
    r.insulina = r.insulinaG ? r.glu / r.insulinaG : 0;
    Object.assign(r, infusione(r.vol, s.ore));
    r.via = r.osm > D.OSM_LIMITE_PERIFERICA ? 'centrale' : 'periferica';
    r.allarmi = allarmiNP(r, ctx, { kcal: ctx.kcal, n: ctx.nBilancio }, { via: s.via });
    if (!r.lipSacca && !pr.lip) r.allarmi.push(['info', 'Sacca senza lipidi: per periodi superiori a una settimana aggiungere una fonte di acidi grassi essenziali.']);
    return r;
  }

  /* ---------------- NP personalizzata ---------------- */
  function npPersonalizzata(ctx, s, neDeficit) {
    const W = ctx.peso, k = D.KCAL;
    const kcalBase = neDeficit ? neDeficit.kcal : ctx.kcal;
    const variazione = num(s.variazioneKcalKg) || 0;                                       // "Variazione kcal/kg/die"
    const kcalTarget = Math.max(0, kcalBase + variazione * W);
    const nDebito = neDeficit ? neDeficit.n : ctx.nRichiesto;                              // azoto da somministrare
    const nRif = neDeficit ? neDeficit.n : ctx.nBilancio;                                  // azoto con cui fare il bilancio (escreto)
    const nKgSuggerito = +(nDebito / W).toFixed(3);                                        // "Debito di azoto (N g/kg)"
    const nKg = has(s.nKg) ? num(s.nKg) : nKgSuggerito;
    const r = { kcalBase, variazione, kcalTarget, nDebito, nRif, nKgSuggerito, nKg };

    /* --- Azoto e soluzioni aminoacidiche --- */
    const base = trova(D.soluzioniAA, s.aaId) || D.soluzioniAA[0];
    const bcaaSol = s.bcaaId ? trova(D.soluzioniAA, s.bcaaId) : null;
    const glnSol = s.glnId ? trova(D.soluzioniAA, s.glnId) : null;
    const bcaaPerc = num(s.bcaaPerc) || 0, glnPerc = num(s.glnPerc) || 0;
    Object.assign(r, { base, bcaaSol, glnSol, bcaaPerc, glnPerc });
    r.n = nKg * W;                                                                          // N totale
    r.aa = r.n * base.fc;                                                                    // AA = N × FC della soluzione base
    r.glnG = glnSol && glnPerc > 0 ? r.aa * glnPerc / 100 : 0;                               // glutamina: % degli AA totali
    r.resto = r.aa - r.glnG;
    r.bcaaG = bcaaSol && bcaaPerc > base.bcaa ? r.resto * (bcaaPerc - base.bcaa) / (bcaaSol.bcaa - base.bcaa) : 0;  // porta i BCAA alla % voluta
    r.baseG = r.resto - r.bcaaG;
    r.restoVol = r.resto / (base.conc / 100);
    r.baseVol = r.baseG / (base.conc / 100);
    r.bcaaVol = bcaaSol ? r.bcaaG / (bcaaSol.conc / 100) : 0;
    r.glnVol = glnSol ? r.glnG / (glnSol.conc / 100) : 0;
    r.aaVol = r.baseVol + r.bcaaVol + r.glnVol;
    r.nCorr = r.baseG / base.fc + (bcaaSol ? r.bcaaG / bcaaSol.fc : 0) + (glnSol ? r.glnG / glnSol.fc : 0);   // "N g corretto"
    r.aaKg = r.aa / W; r.glnKg = r.glnG / W;
    r.eqProt = r.nCorr * 6.25; r.eqProtKg = r.eqProt / W; r.nCorrKg = r.nCorr / W;
    r.kcalNP = Math.max(0, kcalTarget - r.nCorr * D.KCAL_N);                               // kcal non proteiche
    r.kcalNPn = r.nCorr ? r.kcalNP / r.nCorr : 0;

    /* --- Lipidi, omega-3, sedazione --- */
    const em = trova(D.emulsioni, s.emId) || D.emulsioni[0];
    const kcalG = em.kcalG || em.kcalMl / (em.conc / 100);
    const pr = propofol(s.propofol);
    r.em = em; r.percLip = has(s.percLip) ? num(s.percLip) : 40;
    r.kcalLipTarget = r.kcalNP * r.percLip / 100;
    r.kcalLEm = Math.max(0, r.kcalLipTarget - pr.kcal);                                     // il propofol sostituisce parte dell'emulsione
    r.lipEm = r.kcalLEm / kcalG;                                                             // "g Lipidi"
    r.volEm = r.kcalLEm / em.kcalMl;                                                          // "Volume ml"
    const om = D.emulsioneOmega3;
    r.omegaPerc = num(s.omega3) || 0;
    r.omegaG = r.lipEm * r.omegaPerc / 100;
    r.omegaVol = r.omegaG / (om.conc / 100);
    r.lipBaseG = r.lipEm - r.omegaG;
    r.lipBaseVol = r.omegaPerc ? r.lipBaseG / (em.conc / 100) : r.volEm;
    r.volLip = r.lipBaseVol + r.omegaVol;
    r.omegaKg = r.omegaG / W;
    r.lipSacca = r.lipEm; r.lip = r.lipEm + pr.lip;
    r.kcalL = r.kcalLEm + pr.kcal;
    r.prop = pr; r.propofolKcal = pr.kcal; r.propofolLip = pr.lip;

    /* --- Glucidi e insulina --- */
    r.kcalG = r.kcalNP - r.kcalLipTarget;
    r.glu = r.kcalG / k.glucosio;
    r.kcalGKg = r.kcalG / W;
    r.gluConc = num(s.gluConc) || 50;
    r.volGlu = r.glu / (r.gluConc / 100);
    r.insulinaG = num(s.insulinaG) || 0;
    r.insulina = r.insulinaG ? r.glu / r.insulinaG : 0;
    r.rapportoGL = r.kcalL ? r.kcalG / r.kcalL : null;
    r.qr = (r.kcalG + r.kcalL) ? (r.kcalG * D.QR.glucosio + r.kcalL * D.QR.lipidi) / (r.kcalG + r.kcalL) : null;   // QR della soluzione
    r.qrLegenda = r.qr ? qrLegenda(r.qr) : '';
    r.kcalTot = r.kcalG + r.kcalL + r.nCorr * D.KCAL_N;

    /* --- Elettroliti --- */
    r.teorici = elettrolitiTeorici(W, r.n, r.nCorr);
    r.saliTeorici = propostaSali(r.teorici);
    r.saliRighe = righeSali(s, r.saliTeorici);
    r.ioni = ioni(r.saliRighe);
    r.volSali = sum(r.saliRighe.map((x) => x.ml));
    r.pFosfolipidi = r.lipBaseVol / 1000 * em.pMmolL + r.omegaVol / 1000 * om.pMmolL;

    /* --- Consuntivi e infusione --- */
    r.vit = vitamine(s.vit);
    r.volBase = r.aaVol + r.volGlu + r.volLip + r.volSali + r.vit.ml;
    r.volFinale = has(s.volumeFinale) ? num(s.volumeFinale) : Math.ceil(r.volBase / 50) * 50;
    r.acqua = Math.max(0, r.volFinale - r.volBase);                                          // "Volume aggiunto" (acqua bidistillata)
    r.vol = r.volBase + r.acqua;
    r.mOsm = r.glu * D.OSM_GLUCOSIO_G + r.baseVol / 1000 * base.osmL + (bcaaSol ? r.bcaaVol / 1000 * bcaaSol.osmL : 0)
      + (glnSol ? r.glnVol / 1000 * glnSol.osmL : 0) + r.lipBaseVol / 1000 * em.osmL + r.omegaVol / 1000 * om.osmL
      + sum(r.saliRighe.map((x) => x.mOsm));                                                  // "Somma osmolarità"
    r.osmBase = r.mOsm / (r.volBase / 1000);                                                 // "Osm. finale" sul volume base
    r.osm = r.mOsm / (r.vol / 1000);                                                          // "Osmolarità corretta"
    r.acquaEndogena = r.kcalTot * D.ACQUA_ENDOGENA / 100;                                    // acqua da ossidazione endogena
    r.pTotale = r.ioni.HPO4 + r.ioni.Porg + r.pFosfolipidi;
    r.caP = (r.ioni.Ca + r.ioni.HPO4) / (r.vol / 1000);                                       // solo il fosfato inorganico precipita
    Object.assign(r, infusione(r.vol, s.ore));
    r.via = r.osm > D.OSM_LIMITE_PERIFERICA ? 'centrale' : 'periferica';
    r.kcalKg = r.kcalTot / W; r.ossG = r.glu * 1000 / (W * 1440); r.lipKg = r.lip / W; r.nKg = r.nCorr / W; r.mlKg = r.vol / W;
    r.bilKcal = r.kcalTot - kcalTarget;
    r.bilN = r.nCorr - nRif;

    /* --- Allarmi --- */
    r.allarmi = allarmiNP({ ...r, n: r.nCorr }, ctx, { kcal: kcalTarget, n: nDebito }, { via: s.venaInfusione || s.via });
    if (r.percLip > 60) r.allarmi.push(['alto', `Quota lipidica ${r.percLip}% delle kcal non proteiche: oltre il 60% raccomandato.`]);
    else if (r.percLip < 20 && r.percLip > 0) r.allarmi.push(['medio', `Quota lipidica ${r.percLip}%: sotto il 20% aumenta il carico glucidico.`]);
    if (r.omegaPerc > D.OMEGA3_MAX_PERC) r.allarmi.push(['medio', `Omega-3 al ${fmt(r.omegaPerc, 0)}% dei lipidi: il massimo indicato è il 20% (circa 0,2 g/kg/die).`]);
    if (pr.kcal > r.kcalLipTarget) r.allarmi.push(['medio', 'Le kcal del propofol superano la quota lipidica prevista: emulsione azzerata.']);
    if (r.gluConc >= 20 && r.via === 'periferica') r.allarmi.push(['medio', 'Glucosio ≥ 20%: soluzione destinata a vena centrale.']);
    if (r.qr > 0.95) r.allarmi.push(['medio', `QR calcolato della soluzione ${fmt(r.qr, 2)}: rischio di ipercapnia.`]);
    if (s.insuffRenEp) r.allarmi.push(['info', 'Insufficienza renale o epatica segnalata: rivedere a mano K, P, Mg (renale), sodio e liquidi (epatica) e la soluzione aminoacidica.']);
    if (bcaaSol && bcaaPerc && bcaaPerc <= base.bcaa) r.allarmi.push(['info', `La soluzione base contiene già il ${fmt(base.bcaa, 1)}% di BCAA: nessuna aggiunta di ramificati.`]);
    if (r.volFinale < r.volBase - 0.5) r.allarmi.push(['medio', `Volume finale inferiore alla somma dei componenti (${fmt(r.volBase, 0)} ml).`]);

    /* --- Sequenza di preparazione (come la stampa di Ayrton) --- */
    const ml = (id) => r.saliRighe.find((x) => x.id === id).ml;
    const saliPrima = r.saliRighe.filter((x) => x.mEq > 0 && x.id !== 'CaGlu').map((x) => `${x.label} ${fmt(x.ml, 1)} ml`).join(', ');
    r.sequenza = [
      `Glucosio ${r.gluConc}% — ${fmt(r.volGlu, 1)} ml (${fmt(r.glu, 2)} g)`,
      saliPrima ? `Elettroliti (escluso il calcio): ${saliPrima}` : null,
      r.acqua ? `Acqua bidistillata — ${fmt(r.acqua, 0)} ml` : null,
      `Aminoacidi: ${base.label} ${fmt(r.baseVol, 1)} ml${r.bcaaVol ? `, ${bcaaSol.label} ${fmt(r.bcaaVol, 1)} ml` : ''}${r.glnVol ? `, ${glnSol.label} ${fmt(r.glnVol, 1)} ml` : ''}`,
      ml('CaGlu') ? `Calcio gluconato — ${fmt(ml('CaGlu'), 1)} ml (lontano dai fosfati)` : null,
      (s.vit && s.vit.oligo) ? 'Oligoelementi' : null,
      'Agitazione e ispezione visiva: assenza di precipitati',
      `Lipidi: ${em.label} ${fmt(r.lipBaseVol, 1)} ml${r.omegaVol ? `, ${om.label} ${fmt(r.omegaVol, 1)} ml` : ''} (sempre per ultimi)`,
      r.insulina ? `Insulina — ${fmt(Math.round(r.insulina), 0)} UI (1 UI ogni ${fmt(r.insulinaG, 1)} g di glucosio)` : null,
      (s.vit && (s.vit.p1 || s.vit.p2 || s.vit.altre)) ? 'Vitamine' : null,
    ].filter(Boolean);
    return r;
  }

  /* ---------------- Nutrizione enterale ---------------- */
  function enterale(ctx, s) {
    const W = ctx.peso;
    const pr = trova(D.enterali, s.prodottoId) || D.enterali[0];
    const dietaKcal = num(s.dietaKcal) || 0, dietaProt = num(s.dietaProt) || 0;
    const ons = s.onsId ? trova(D.enterali, s.onsId) : null, onsMl = ons ? num(s.onsMl) || 0 : 0;
    const modulo = num(s.moduloProt) || 0, gln = num(s.glutamina) || 0;
    const prop = propofol(s.propofol);
    const onsKcal = ons ? onsMl * ons.kcalMl : 0, onsProt = ons ? onsMl * ons.prot / 100 : 0;
    const altreKcal = dietaKcal + onsKcal + modulo * 4 + gln * 4 + prop.kcal;
    const volTeorico = Math.max(0, (ctx.kcal - altreKcal) / pr.kcalMl);
    const vol = has(s.volume) ? num(s.volume) : Math.round(volTeorico / 50) * 50;
    const agg = num(s.volumeAggiunto) || 0, lav = num(s.lavaggio) || 0;
    const r = { pr, vol, agg, lav, volTeorico, prop, ons, onsMl };
    // apporti della sola soluzione enterale
    r.kcalNE = vol * pr.kcalMl;
    r.protNE = vol * pr.prot / 100;
    r.nNE = r.protNE / 6.25;
    r.aaNE = r.nNE * 7;                                                                       // Ayrton: AA g = N × 7
    r.kcalNPNE = r.kcalNE - r.nNE * D.KCAL_N;
    r.kcalNPnNE = r.nNE ? r.kcalNPNE / r.nNE : 0;
    r.rapportoGL = pr.lip ? (pr.carbo * 4) / (pr.lip * 9) : null;
    r.osm = vol + agg > 0 ? pr.osm * vol / (vol + agg) : 0;                                   // "Osmolarità finale"
    r.volTot = vol + agg + lav;
    r.mlKg = r.volTot / W;
    // totali con dieta per os e integrazioni
    r.onsKcal = onsKcal; r.onsProt = onsProt;
    r.prot = r.protNE + dietaProt + onsProt + modulo + gln;
    r.n = r.prot / 6.25;
    r.kcalTot = r.kcalNE + altreKcal;
    r.kcalNP = r.kcalTot - r.n * D.KCAL_N;
    r.kcalNPn = r.n ? r.kcalNP / r.n : 0;
    r.kcalKg = r.kcalTot / W;
    r.nKg = r.n / W;
    r.eqProt = r.n * 6.25;
    r.bilKcal = r.kcalTot - ctx.kcal;
    r.bilKcalKg = r.bilKcal / W;
    r.debitoKcal = Math.max(0, -r.bilKcal);
    r.bilN = r.n - ctx.nBilancio;
    r.debitoN = Math.max(0, -r.bilN);
    r.acquaLibera = vol * pr.acqua / 100 + agg + lav;
    r.propofolKcal = prop.kcal;
    r.glutamina = gln;
    const ore = num(s.ore) || 24;
    r.ore = ore; r.mlh = (vol + agg) / ore;
    // induzione progressiva: 20 → velocità piena
    const target = Math.round(r.mlh);
    const passi = [20, 20, 30, 40, 60, 80, 100, 120];
    r.induzione = [];
    for (const p of passi) { if (p >= target) break; r.induzione.push(p); }
    r.induzione.push(target);
    r.induzione = r.induzione.map((mlh, i) => ({ giorno: i + 1, ore, mlh, vol: mlh * ore }));
    const A = [];
    const def = r.debitoKcal / (ctx.kcal || 1);
    if (def > 0.2) A.push(['alto', `Fabbisogno calorico NON soddisfatto: debito ${fmt(r.debitoKcal, 0)} kcal/die (${fmt(r.bilKcalKg, 2)} kcal/kg). Valutare una NP integrativa (scheda NA mista).`]);
    else if (def > 0.1) A.push(['medio', `Debito calorico ${fmt(r.debitoKcal, 0)} kcal/die.`]);
    else if (r.bilKcal / (ctx.kcal || 1) > 0.15) A.push(['medio', `Apporto superiore al fabbisogno di ${fmt(r.bilKcal, 0)} kcal.`]);
    if (r.bilN < -2) A.push(['medio', `Bilancio azotato ${fmt(r.bilN, 2)} g/die: considerare una formula iperproteica o un modulo proteico.`]);
    if ((s.via === 'snd' || s.via === 'pej') && r.osm > 400) A.push(['alto', `Osmolarità ${fmt(r.osm, 0)} mOsm/L con via digiunale: rischio di diarrea osmotica, diluire o scegliere una formula isotonica.`]);
    if ((s.via === 'snd' || s.via === 'pej') && s.modalita === 'boli') A.push(['alto', 'Somministrazione a boli non indicata per via digiunale: usare l’infusione continua.']);
    if (r.mlh > 125) A.push(['medio', `Velocità ${fmt(r.mlh, 0)} ml/ora elevata: valutare la tolleranza (ristagno gastrico).`]);
    if (r.mlKg > 40) A.push(['medio', `Liquidi ${fmt(r.mlKg, 1)} ml/kg/die: attenzione al sovraccarico.`]);
    else if (r.mlKg < 25 && vol) A.push(['info', `Liquidi ${fmt(r.mlKg, 1)} ml/kg/die: verificare l’idratazione complessiva.`]);
    if (prop.kcal) A.push(['info', `Propofol: ${fmt(prop.kcal, 0)} kcal incluse nel bilancio.`]);
    if (gln) A.push(['info', 'L’eventuale glutamina va calcolata in entrambe le prescrizioni: NE e NP.']);
    r.allarmi = A;
    return r;
  }

  /* ---------------- NA mista (NP + NE) ---------------- */
  /* riassunto di una qualunque prescrizione parenterale, per la tabella della NA mista */
  function riassuntoNP(tipo, r) {
    if (!r) return null;
    if (tipo === 'commerciale') return { tipo, label: r.bag.nome, kcal: r.kcalTot, n: r.n, vol: r.volTot, glu: r.glu, lip: r.lip, glnG: r.integ.gln.g, glnMl: r.integ.gln.ml, propMl: r.integ.prop.ml };
    if (tipo === 'standard') return { tipo, label: r.st.nome, kcal: r.kcalTot, n: r.n, vol: r.vol, glu: r.glu, lip: r.lip, glnG: 0, glnMl: 0, propMl: r.prop.ml };
    return { tipo, label: 'Personalizzata', kcal: r.kcalTot, n: r.nCorr, vol: r.vol, glu: r.glu, lip: r.lip, glnG: r.glnG, glnMl: r.glnVol, propMl: r.prop.ml };
  }

  function mista(ctx, np, ne) {
    const W = ctx.peso;
    const r = { np, ne };
    const neK = ne ? ne.kcalTot : 0, neN = ne ? ne.n : 0, neV = ne ? ne.volTot : 0;
    r.tot = { kcal: np.kcal + neK, n: np.n + neN, vol: np.vol + neV };
    r.perKg = { np: { kcal: np.kcal / W, n: np.n / W, vol: np.vol / W }, ne: { kcal: neK / W, n: neN / W, vol: neV / W }, tot: { kcal: r.tot.kcal / W, n: r.tot.n / W, vol: r.tot.vol / W } };
    r.gln = { npMl: np.glnMl, npG: np.glnG, neG: ne ? ne.glutamina : 0 };
    r.gln.totG = r.gln.npG + r.gln.neG; r.gln.kg = r.gln.totG / W; r.gln.mlh = np.glnMl / 24;
    r.propMl = (np.propMl || 0) + (ne ? ne.prop.ml : 0);
    r.bilKcal = r.tot.kcal - ctx.kcal;
    r.bilN = r.tot.n - ctx.nBilancio;
    r.deficitKcal = Math.max(0, ctx.kcal - neK);
    // proposta: la sacca commerciale più piccola che copre il debito lasciato dalla NE (escluse le bicamerali)
    r.proposta = ricercaSacche(r.deficitKcal || 1, W).map((x) => {
      const d = (x.kcal - r.deficitKcal) / (r.deficitKcal || 1) * 100;
      return { ...x, punteggio: (d >= 0 ? d : -2 * d) + (x.b.camere === 2 ? 30 : 0) };
    }).sort((a, b) => a.punteggio - b.punteggio)[0];
    const A = [];
    const bk = r.bilKcal / (ctx.kcal || 1);
    if (Math.abs(bk) > 0.1) A.push([Math.abs(bk) > 0.2 ? 'alto' : 'medio', `Bilancio calorico ${r.bilKcal > 0 ? '+' : ''}${fmt(r.bilKcal, 0)} kcal/die.`]);
    if (r.perKg.tot.kcal > 35) A.push(['medio', `Totale ${fmt(r.perKg.tot.kcal, 2)} kcal/kg/die: oltre 35.`]);
    if (r.perKg.tot.n > 0.35) A.push(['medio', `Totale ${fmt(r.perKg.tot.n, 2)} g/kg/die di azoto: oltre 0,35.`]);
    if (r.bilN < -2) A.push(['medio', `Bilancio azotato ${fmt(r.bilN, 2)} g/die.`]);
    const ossG = np.glu * 1000 / (W * 1440), lipKg = np.lip / W;
    if (ossG > 4) A.push(['medio', `Ossidazione glucosio della quota parenterale ${fmt(ossG, 2)} mg/kg/min.`]);
    if (lipKg > D.LIPIDI_KG_INIZIALE) A.push(['medio', `Lipidi parenterali ${fmt(lipKg, 2)} g/kg/die.`]);
    if (r.perKg.tot.vol > 40) A.push(['medio', `Volume totale ${fmt(r.perKg.tot.vol, 1)} ml/kg/die: attenzione al sovraccarico idrico.`]);
    if (!ne || !ne.vol) A.push(['info', 'La scheda enterale non ha volume: la NA mista coincide con la sola parenterale.']);
    A.push(['info', 'L’eventuale integrazione di glutamina va calcolata in entrambe le prescrizioni: NE e NP.']);
    r.allarmi = A;
    return r;
  }

  /* ---------------- Indici prognostici dagli esami ---------------- */
  function indici(p, esame) {
    const out = {};
    if (!esame) return out;
    const alb = num(esame.albumina), lin = num(esame.linfociti), W = num(esame.peso) || num(p.pesoAttuale), Wab = num(p.pesoAbituale);
    if (alb && W && Wab) out.nri = 1.519 * alb * 10 + 41.7 * (W / Wab);           // Nutritional Risk Index (Buzby)
    if (alb && lin) out.pni = 10 * alb + 0.005 * lin;                              // Prognostic Nutritional Index (Onodera)
    return out;
  }

  /* ---------------- Formattazione italiana ---------------- */
  function fmt(x, dec = 2) {
    if (x === null || x === undefined || !isFinite(x)) return '—';
    return Number(x).toLocaleString('it-IT', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  NA.calc = { num, has, eta, antropometria, azoto, energia, renale, contesto, npCommerciale, ricercaSacche, integrazioniExtra,
    npStandard, composizioneStandard, npPersonalizzata, enterale, mista, riassuntoNP, indici, elettrolitiTeorici, propostaSali,
    sali, ioni, vitamine, propofol, infusione, qrLegenda, fmt };
})();
