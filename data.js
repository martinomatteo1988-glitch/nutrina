/* =========================================================================
   NutriNA — dati di riferimento (prontuario dimostrativo)
   Tutti i prodotti sono GENERICI e i valori sono indicativi: servono solo
   a mostrare il funzionamento del software. Non usare per scopi clinici.
   Dove un valore è stato ricavato dagli screenshot di Ayrton 2.11.26 è
   indicato nel commento ("Ayrton").
   ========================================================================= */
window.NA = window.NA || {};

NA.data = {
  /* ---------------- Costanti di calcolo ---------------- */
  KCAL: {
    glucosio: 3.75,      // kcal/g di glucosio (come Ayrton)
    lipidi: 10,          // kcal/g dei lipidi infusi a parte (emulsione 20% = 2 kcal/ml)
    lipidiSacca: 9,      // kcal/g dei lipidi delle sacche commerciali nel rapporto G/L (Ayrton)
    aminoacidi: 4,       // kcal/g di aminoacidi (solo per le formule standard composte)
  },
  KCAL_N: 25,                  // kcal per g di azoto: 6,25 g di proteine × 4 kcal (Ayrton)
  N_NON_UREICO: 2.6184,        // g/die aggiunti all'UUN per avere il TUN (Ayrton, ricavato da 4 schermate)
  N_INSENSIBILI_KG: 0.015,     // g/kg/die di azoto perso con cute e feci
  MASSA_MAGRA_N: 31.25,        // g di tessuto magro per g di azoto (6,25 × 5)
  REE_FATTORE: 1.10,           // Ayrton: REE = Harris-Benedict × 1,10
  NP_GN_TEORICO: 100,          // kcal NP per g N usate per l'"apporto teorico di azoto"
  ACQUA_ENDOGENA: 13,          // ml di acqua di ossidazione ogni 100 kcal (Ayrton)
  LIPIDI_MIN_PERC: 8,          // % del fabbisogno come lipidi minimi se la sacca non ne contiene (Ayrton)
  LIPIDI_KG_INIZIALE: 1.1,     // g/kg/die da non superare in fase iniziale (Ayrton)
  OMEGA3_MAX_PERC: 20,         // % massima di omega-3 sui lipidi totali (Ayrton "<= 20")
  QR: { glucosio: 1.0, lipidi: 0.7 },
  PROPOFOL: { lipidi_g_ml: 0.1, kcal_ml: 1.1 },        // propofol 1%
  GLUTAMINA_FC: 5.59,          // g di alanil-glutamina per g di N (Ayrton: 24 g → 4,29 g N)
  GOCCE_ML: 20,                // gocce per ml dei deflussori
  OSM_GLUCOSIO_G: 5.55,        // mOsm per g di glucosio
  P_MEQ_MMOL: 1.8,             // fosfato: 1 mmol ≈ 1,8 mEq (valenza media a pH 7,4)
  OSM_LIMITE_PERIFERICA: 850,  // mOsm/L oltre i quali serve una vena centrale
  BSA_RIF: 1.73,               // m² per la normalizzazione del filtrato

  taglie: [
    /* "Peso desiderabile (ALIC, mod.)": Ayrton usa una tabella non documentata.
       Fattori sul peso di Lorentz ricavati dagli screenshot: media 66,8 e 69,0 kg,
       robusta 72,9 kg. L'esile è stimato con le proporzioni delle tabelle assicurative. */
    { id: 'esile', label: 'Esile', fattore: 0.918 },
    { id: 'media', label: 'Media', fattore: 0.972 },
    { id: 'robusta', label: 'Robusta', fattore: 1.049 },
  ],

  attivita: [
    { id: 'letto', label: 'Riposo a letto', f: 1.0 },
    { id: 'poltrona', label: 'Mobilità ridotta (letto-poltrona)', f: 1.1 },
    { id: 'deambulante', label: 'Deambulante', f: 1.2 },
    { id: 'attivo', label: 'Attivo', f: 1.3 },
  ],

  patologie: [
    { id: 'nessuna', label: 'Nessun fattore di stress', f: 1.0 },
    { id: 'chirurgia', label: 'Chirurgia', f: 1.15 },
    { id: 'chir_min', label: 'Chirurgia minore', f: 1.1 },
    { id: 'chir_mag', label: 'Chirurgia maggiore', f: 1.2 },
    { id: 'neoplasia', label: 'Neoplasia', f: 1.15 },
    { id: 'infezione', label: 'Infezione lieve-moderata', f: 1.2 },
    { id: 'fratture', label: 'Fratture ossa lunghe', f: 1.25 },
    { id: 'pancreatite', label: 'Pancreatite acuta', f: 1.3 },
    { id: 'politrauma', label: 'Politrauma', f: 1.3 },
    { id: 'politrauma_tce', label: 'Politrauma + TCE', f: 1.35 },
    { id: 'sepsi', label: 'Sepsi', f: 1.5 },
    { id: 'ustioni40', label: 'Ustioni < 40% SC', f: 1.5 },
    { id: 'ustioni100', label: 'Ustioni > 40% SC', f: 1.9 },
  ],

  /* "Ulteriori perdite N g/ml": azoto contenuto nei liquidi persi.
     Solo il succo gastrico è preso da Ayrton; gli altri sono valori INDICATIVI da verificare. */
  perditeN: [
    { id: '', label: 'Nessuna', gMl: 0 },
    { id: 'gastrico', label: 'Succo gastrico', gMl: 0.001 },
    { id: 'bile', label: 'Bile', gMl: 0.001 },
    { id: 'pancreatico', label: 'Succo pancreatico', gMl: 0.0015 },
    { id: 'ileo', label: 'Ileostomia / secrezioni intestinali', gMl: 0.0015 },
    { id: 'fistola', label: 'Fistola enterocutanea', gMl: 0.002 },
    { id: 'diarrea', label: 'Diarrea', gMl: 0.001 },
    { id: 'ascite', label: 'Liquido ascitico / drenaggio addominale', gMl: 0.004 },
    { id: 'pleurico', label: 'Versamento pleurico / drenaggio toracico', gMl: 0.005 },
    { id: 'ustione', label: 'Essudato da ustione', gMl: 0.005 },
    { id: 'altro', label: 'Altro liquido (inserire il valore)', gMl: 0 },
  ],

  supporti: [
    ['', '— da scegliere —'], ['commerciale', 'NP commerciale'], ['standard', 'NP standard'],
    ['personalizzata', 'NP personalizzata'], ['enterale', 'Nutrizione enterale'], ['mista', 'NA mista (NE + NP)'],
    ['os', 'Dieta e integratori per os'], ['nessuno', 'Nessun supporto (solo monitoraggio)'],
  ],

  /* Fabbisogno teorico medio degli elettroliti (Ayrton, scheda NP personalizzata).
     base 'kg' = per kg di peso di riferimento, 'N' = per g di azoto. */
  elettrolitiTeorici: [
    { id: 'Na', label: 'Sodio cloruro', sale: 'NaCl', base: 'kg', f: 1.5 },
    { id: 'Ca', label: 'Calcio gluconato', sale: 'CaGlu', base: 'kg', f: 0.2 },
    { id: 'Mg', label: 'Magnesio solfato', sale: 'MgSO4', base: 'N', f: 1.5 },
    { id: 'K', label: 'Potassio (aspartato, cloruro, acetato)', sale: 'KAsp', base: 'N', f: 3 },
    { id: 'KPO4', label: 'Potassio fosfato', sale: 'KPO4', base: 'N', f: 4 },
  ],
  F16DP_PER_N: 4,              // "Fosforo da F 1-6 DP (in alternativa)": 4 mEq per g di N corretto (Ayrton)

  /* Fabbisogno per le sacche commerciali (Ayrton, schermata NP commerciale della versione
     precedente): Na e Ca per kg, K, Mg e P per g di azoto della sacca. P in mEq. */
  fabbisognoSacca: {
    Na: { label: 'Sodio', perKg: 1.5, unita: 'mEq' },
    K: { label: 'Potassio', perN: 7, unita: 'mEq' },
    Mg: { label: 'Magnesio', perN: 2, unita: 'mEq' },
    Ca: { label: 'Calcio', perKg: 0.2, unita: 'mEq' },
    P: { label: 'Fosforo inorg.', perN: 4, unita: 'mEq' },
  },
  /* Elettroliti da aggiungere quando si integra azoto fuori sacca (Ayrton): mEq per g di N */
  elettrolitiIncrementoN: { K: 7, P: 4, Mg: 1.5 },

  /* Sali per la galenica, nell'ordine della scheda Ayrton.
     mEqMl modificabile nella prescrizione; mmolPerMEq: mmol mostrate per ogni mEq
     (per il potassio fosfato sono le mmol di fosforo). */
  sali: [
    { id: 'NaCl', label: 'Sodio cloruro', ione: 'Na', anione: 'Cl', mEqMl: 3, mmolPerMEq: 1, osmPerMEq: 2 },
    { id: 'CaGlu', label: 'Calcio gluconato 10%', ione: 'Ca', anione: 'Glu', mEqMl: 0.446, mmolPerMEq: 0.5, osmPerMEq: 1.5 },
    { id: 'MgSO4', label: 'Magnesio solfato', ione: 'Mg', anione: 'SO4', mEqMl: 2, mmolPerMEq: 0.5, osmPerMEq: 1 },
    { id: 'KAsp', label: 'Potassio aspartato', ione: 'K', anione: 'Asp', mEqMl: 3, mmolPerMEq: 1, osmPerMEq: 2 },
    { id: 'KPO4', label: 'Potassio fosfato', ione: 'K', anione: 'HPO4', mEqMl: 2, mmolPerMEq: 1 / 1.8, osmPerMEq: 1.56, fosfato: true },
    { id: 'KCl', label: 'Potassio cloruro', ione: 'K', anione: 'Cl', mEqMl: 3, mmolPerMEq: 1, osmPerMEq: 2 },
    { id: 'KAc', label: 'Potassio acetato', ione: 'K', anione: 'Ac', mEqMl: 3, mmolPerMEq: 1, osmPerMEq: 2 },
    { id: 'NaAc', label: 'Sodio acetato', ione: 'Na', anione: 'Ac', mEqMl: 3, mmolPerMEq: 1, osmPerMEq: 2 },
    /* Fruttosio 1,6-difosfato 10%: fonte organica di fosforo. Concentrazione 0,47 come in Ayrton;
       sodio stimato dal sale trisodico (1,5 mEq di Na per mmol di P). */
    { id: 'F16DP', label: 'Fruttosio 1,6-difosfato 10%', ione: 'P', anione: 'FDP', mEqMl: 0.47, mmolPerMEq: 1 / 1.8, osmPerMEq: 1.1, fosfato: true, organico: true, naPerMmolP: 1.5 },
  ],

  /* Soluzioni di aminoacidi. FC = g di aminoacidi per g di azoto; bcaa = % di ramificati;
     osmL = mOsm/L. tipo: base, bcaa (ramificati), gln (glutamina), altro. */
  soluzioniAA: [
    { id: 'aa10', label: 'Aminoacidi 10% standard', tipo: 'base', conc: 10, fc: 6.17, bcaa: 18.6, osmL: 990 },
    { id: 'aa15', label: 'Aminoacidi 15% standard', tipo: 'base', conc: 15, fc: 6.25, bcaa: 18.0, osmL: 1505 },
    { id: 'aa85', label: 'Aminoacidi 8,5% standard', tipo: 'base', conc: 8.5, fc: 6.4, bcaa: 19.0, osmL: 810 },
    { id: 'aa5', label: 'Aminoacidi 5,3% periferica', tipo: 'base', conc: 5.3, fc: 6.4, bcaa: 19.0, osmL: 500 },
    { id: 'aa3', label: 'Aminoacidi 3% con elettroliti', tipo: 'base', conc: 3, fc: 6.4, bcaa: 19.0, osmL: 405 },
    { id: 'aa7ren', label: 'Aminoacidi 7% per insufficienza renale', tipo: 'base', conc: 7, fc: 6.0, bcaa: 22.0, osmL: 540 },
    { id: 'aa8epa', label: 'Aminoacidi 8% per insufficienza epatica', tipo: 'base', conc: 8, fc: 6.4, bcaa: 36.0, osmL: 770 },
    { id: 'aa10ped', label: 'Aminoacidi 10% pediatrica', tipo: 'base', conc: 10, fc: 6.6, bcaa: 24.0, osmL: 780 },
    { id: 'aa13gln', label: 'Aminoacidi 13,4% con glutamina', tipo: 'base', conc: 13.4, fc: 6.1, bcaa: 15.0, osmL: 1040 },
    /* ramificati 4%: FC ricavato da Ayrton (N corretto 16,07); osmolarità ricavata dalla somma
       delle osmolarità della schermata "Consuntivi" (2.915,61 mOsm) */
    { id: 'bcaa4', label: 'Aminoacidi ramificati 4% (BCAA)', tipo: 'bcaa', conc: 4, fc: 9.028, bcaa: 100, osmL: 258 },
    { id: 'gln20', label: 'Alanil-glutamina 20%', tipo: 'gln', conc: 20, fc: 5.59, bcaa: 0, osmL: 921 },
    { id: 'arg4', label: 'Arginina 4%', tipo: 'altro', conc: 4, fc: 3.11, bcaa: 0, osmL: 230 },
  ],

  /* Emulsioni lipidiche. kcalMl = kcal per ml (dà il volume); kcalG = kcal per g di lipidi
     (dà i grammi). Per la LCT/MCT 20% Ayrton calcola 70,20 g da 679,30 kcal: 9,676 kcal/g. */
  emulsioni: [
    { id: 'lctmct20', label: 'Emulsione LCT/MCT 20%', tipo: 'LCT/MCT', conc: 20, kcalMl: 1.908, kcalG: 9.676, pMmolL: 15, osmL: 380 },
    { id: 'lctmct10', label: 'Emulsione LCT/MCT 10%', tipo: 'LCT/MCT', conc: 10, kcalMl: 1.058, pMmolL: 15, osmL: 345 },
    { id: 'strutt20', label: 'Lipidi strutturati 20%', tipo: 'Strutturati', conc: 20, kcalMl: 1.96, pMmolL: 15, osmL: 350 },
    { id: 'olio20', label: 'Olio d’oliva/soia 20%', tipo: 'LCT', conc: 20, kcalMl: 2.0, pMmolL: 15, osmL: 270 },
    { id: 'misti20', label: 'Miscela soia/MCT/oliva/pesce 20%', tipo: 'Misti', conc: 20, kcalMl: 2.0, pMmolL: 15, osmL: 380 },
  ],
  /* Integrazione di omega-3 (olio di pesce 10%): % dei grammi di lipidi */
  emulsioneOmega3: { id: 'omega10', label: 'Olio di pesce 10% (omega-3)', conc: 10, kcalMl: 1.12, pMmolL: 15, osmL: 310 },

  concGlucosio: [5, 10, 20, 33, 40, 50, 70],

  /* Sacche commerciali "all in one" (catalogo GENERICO). Composizione per l'intera sacca,
     kcal e kcalNP come da etichetta, elettroliti in mmol, maxAdd in mEq (P in mmol). */
  saccheCommerciali: [
    { id: 'c1', nome: 'Tricamerale periferica 1440', camere: 3, vol: 1440, kcal: 1000, kcalNP: 810, glu: 97, lip: 51, aa: 48, n: 7.6, en: 2.5, bcaa: 19,
      el: { Na: 32, K: 24, Mg: 4, Ca: 2, P: 10.4, Cl: 47, Ac: 39 }, osm: 750, maxAdd: { Na: 120, K: 120, Mg: 10, Ca: 6, P: 15 } },
    { id: 'c2', nome: 'Tricamerale periferica 1875', camere: 3, vol: 1875, kcal: 1435, kcalNP: 1195, glu: 120, lip: 75, aa: 60, n: 8.6, en: 2.4, bcaa: 20,
      el: { Na: 75, K: 56, Mg: 5.6, Ca: 4.5, P: 15, Cl: 72, Ac: 75 }, osm: 840, maxAdd: { Na: 150, K: 150, Mg: 12, Ca: 8, P: 15 } },
    { id: 'c3', nome: 'Tricamerale periferica 1920', camere: 3, vol: 1920, kcal: 1400, kcalNP: 1220, glu: 130, lip: 68, aa: 45, n: 7.2, en: 2.6, bcaa: 19,
      el: { Na: 43, K: 32, Mg: 5.3, Ca: 2.7, P: 14, Cl: 63, Ac: 52 }, osm: 750, maxAdd: { Na: 160, K: 150, Mg: 12, Ca: 8, P: 20 } },
    { id: 'c4', nome: 'Tricamerale centrale 2000 E', camere: 3, vol: 2000, kcal: 2100, kcalNP: 1735, glu: 250, lip: 75, aa: 100, n: 16, en: 2.56, bcaa: 19,
      el: { Na: 80, K: 60, Mg: 10, Ca: 5, P: 25, Cl: 70, Ac: 209, Zn: 0.1 }, osm: 1310, maxAdd: { Na: 220, K: 240, Mg: 20, Ca: 10, P: 9 } },
    { id: 'c5', nome: 'Tricamerale centrale 2000 N18', camere: 3, vol: 2000, kcal: 2140, kcalNP: 1690, glu: 220, lip: 80, aa: 113.9, n: 18, en: 2.4, bcaa: 18,
      el: { Na: 70, K: 60, Mg: 8.8, Ca: 7, P: 30, Cl: 98, Ac: 154 }, osm: 1310, maxAdd: { Na: 150, K: 150, Mg: 11, Ca: 7, P: 10 } },
    { id: 'c6', nome: 'Tricamerale centrale 1540', camere: 3, vol: 1540, kcal: 1400, kcalNP: 1200, glu: 150, lip: 60, aa: 51, n: 8.1, en: 2.6, bcaa: 19,
      el: { Na: 48, K: 36, Mg: 6, Ca: 3, P: 15, Cl: 70, Ac: 59 }, osm: 1060, maxAdd: { Na: 150, K: 150, Mg: 12, Ca: 8, P: 12 } },
    { id: 'c7', nome: 'Tricamerale iperproteica 1500 N18', camere: 3, vol: 1500, kcal: 1420, kcalNP: 960, glu: 110, lip: 53, aa: 114, n: 18, en: 2.4, bcaa: 18,
      el: { Na: 52, K: 45, Mg: 6, Ca: 5.3, P: 22, Cl: 74, Ac: 120 }, osm: 1270, maxAdd: { Na: 150, K: 150, Mg: 12, Ca: 7, P: 8 } },
    { id: 'c8', nome: 'Bicamerale senza lipidi 1500 G35', camere: 2, vol: 1500, kcal: 1350, kcalNP: 1050, glu: 263, lip: 0, aa: 75, n: 12.4, en: 2.83, bcaa: 19,
      el: { Na: 52, K: 45, Mg: 3.8, Ca: 3.4, P: 22, Cl: 59, Ac: 104 }, osm: 1450, maxAdd: { Na: 150, K: 150, Mg: 12, Ca: 8, P: 10 } },
    { id: 'c9', nome: 'Bicamerale senza lipidi 2000 AA 12%', camere: 2, vol: 2000, kcal: 1360, kcalNP: 960, glu: 240, lip: 0, aa: 100, n: 16.4, en: 2.5, bcaa: 20,
      el: { Na: 80, K: 60, Mg: 6, Ca: 5, P: 20, Cl: 90, Ac: 120 }, osm: 1500, maxAdd: { Na: 150, K: 150, Mg: 15, Ca: 10, P: 10 } },
    { id: 'c10', nome: 'Bicamerale senza lipidi 2000 AA 12% senza elettroliti', camere: 2, vol: 2000, kcal: 1360, kcalNP: 960, glu: 240, lip: 0, aa: 100, n: 16.4, en: 2.5, bcaa: 20,
      el: {}, osm: 1300, maxAdd: { Na: 200, K: 200, Mg: 20, Ca: 12, P: 15 } },
    { id: 'c11', nome: 'Tricamerale omega-3 1970 E', camere: 3, vol: 1970, kcal: 2100, kcalNP: 1700, glu: 250, lip: 76, aa: 100, n: 16, en: 2.5, bcaa: 19,
      el: { Na: 80, K: 60, Mg: 10, Ca: 5, P: 25, Cl: 70, Ac: 209 }, osm: 1300, maxAdd: { Na: 220, K: 240, Mg: 20, Ca: 10, P: 9 } },
    { id: 'c12', nome: 'Tricamerale centrale 2500', camere: 3, vol: 2500, kcal: 2700, kcalNP: 2200, glu: 300, lip: 100, aa: 125, n: 19.8, en: 2.5, bcaa: 19,
      el: { Na: 100, K: 75, Mg: 12.5, Ca: 6.3, P: 31, Cl: 88, Ac: 260 }, osm: 1310, maxAdd: { Na: 250, K: 250, Mg: 22, Ca: 12, P: 10 } },
  ],

  /* Sacche standard della farmacia, per tipo (Ayrton: "Tipo sacca" + "Cod. sacca").
     Due forme: composizione dichiarata (kcal, N, acqua, volume, osmolarità: come la PO3 di Ayrton)
     oppure composta da soluzioni (gluConc, lipConc, aaId): volume e osmolarità sono calcolati. */
  tipiSaccaStandard: [
    { id: 'postop', label: 'Post operatorie' },
    { id: 'galeniche', label: 'Galeniche standard' },
    { id: 'periferiche', label: 'Periferiche' },
  ],
  saccheStandard: [
    { id: 'PO1', tipo: 'postop', nome: 'PO1', glu: 150, lip: 0, aa: 50, n: 8, kcalNP: 600, kcal: 800, acqua: 900, vol: 1800, osm: 860 },
    { id: 'PO2', tipo: 'postop', nome: 'PO2', glu: 200, lip: 50, aa: 62.5, n: 10, kcalNP: 1300, kcal: 1550, acqua: 870, vol: 2200, osm: 1010 },
    { id: 'PO3', tipo: 'postop', nome: 'PO3', glu: 300, lip: 0, aa: 75, n: 12, kcalNP: 1200, kcal: 1500, acqua: 1037, vol: 2500, osm: 1153 },
    { id: '5', tipo: 'galeniche', nome: 'Standard 5', gluConc: 50, glu: 250, lipConc: 20, lip: 50, aaId: 'aa10', aa: 70, acqua: 600 },
    { id: '7bis', tipo: 'galeniche', nome: 'Standard 7 bis', gluConc: 50, glu: 330, lipConc: 20, lip: 50, aaId: 'aa10', aa: 93.75, acqua: 700 },
    { id: '9', tipo: 'galeniche', nome: 'Standard 9 iperproteica', gluConc: 50, glu: 300, lipConc: 20, lip: 60, aaId: 'aa15', aa: 120, acqua: 500 },
    { id: 'P1', tipo: 'periferiche', nome: 'Periferica P1', gluConc: 10, glu: 150, lipConc: 20, lip: 50, aaId: 'aa10', aa: 60, acqua: 0 },
    { id: 'P2', tipo: 'periferiche', nome: 'Periferica P2', gluConc: 10, glu: 120, lipConc: 20, lip: 60, aaId: 'aa5', aa: 53, acqua: 0 },
  ],

  /* Nutrizione enterale (prodotti GENERICI). Per 100 ml: prot, carbo, lip in g; acqua in %.
     e1 riproduce i valori della formula usata negli screenshot di Ayrton (1 kcal/ml, 319 mOsm/L). */
  enterali: [
    { id: 'e1', nome: 'Polimerica standard 1.0', kcalMl: 1.0, prot: 3.925, carbo: 16.0, lip: 2.3, osm: 319, acqua: 84, fibre: 0 },
    { id: 'e2', nome: 'Polimerica con fibre 1.0', kcalMl: 1.03, prot: 4.0, carbo: 13.0, lip: 3.5, osm: 315, acqua: 83, fibre: 1.5 },
    { id: 'e3', nome: 'Ipercalorica 1.5', kcalMl: 1.5, prot: 6.0, carbo: 18.5, lip: 5.8, osm: 600, acqua: 77, fibre: 0 },
    { id: 'e4', nome: 'Iperproteica 1.3', kcalMl: 1.28, prot: 7.5, carbo: 14.1, lip: 4.2, osm: 380, acqua: 79, fibre: 0 },
    { id: 'e5', nome: 'Semielementare peptidica 1.0', kcalMl: 1.0, prot: 4.0, carbo: 17.6, lip: 1.7, osm: 380, acqua: 85, fibre: 0 },
    { id: 'e6', nome: 'Specifica per diabete 1.0', kcalMl: 1.0, prot: 4.3, carbo: 11.3, lip: 4.2, osm: 300, acqua: 85, fibre: 1.5 },
    { id: 'e7', nome: 'Immunonutrizione 1.0', kcalMl: 1.01, prot: 5.6, carbo: 13.4, lip: 2.8, osm: 298, acqua: 84, fibre: 0 },
    { id: 'e8', nome: 'Renale ipoproteica 2.0', kcalMl: 2.0, prot: 3.0, carbo: 25.5, lip: 9.6, osm: 600, acqua: 70, fibre: 0 },
    { id: 'e9', nome: 'Integratore orale ipercalorico 2.4', kcalMl: 2.4, prot: 9.6, carbo: 26.8, lip: 10.6, osm: 840, acqua: 58, fibre: 0 },
  ],
  vieEnterali: [
    ['sng', 'Sondino naso-gastrico'], ['snd', 'Sondino naso-digiunale'], ['peg', 'PEG'], ['pej', 'PEJ / digiunostomia'],
    ['gastrostomia', 'Gastrostomia chirurgica'], ['os', 'Per os'],
  ],
  modalitaEnterali: [['continua', 'Continua con pompa'], ['ciclica', 'Ciclica (notturna)'], ['boli', 'A boli'], ['gravita', 'A caduta']],

  /* Vitamine e oligoelementi (prodotti generici): [id, nome, ml della confezione] */
  vitamine: [
    ['', '—'], ['idro', 'Vitamine idrosolubili (flacone, 10 ml)', 10], ['lipo', 'Vitamine liposolubili adulti (fiala 10 ml)', 10],
    ['multi', 'Multivitaminico idro + liposolubile (flacone 5 ml)', 5],
  ],
  oligoelementi: [['', '—'], ['oligo', 'Oligoelementi adulti (fiala 10 ml)', 10], ['zinco', 'Zinco (fiala 10 ml)', 10], ['selenio', 'Selenio (fiala 10 ml)', 10]],

  /* Farmaci extra sacca (Ayrton) */
  farmaciExtra: [
    ['f16dp', 'Fruttosio 1-6 DP'], ['vitC', 'Vitamina C'], ['folico', 'Acido folico'], ['fitomenadione', 'Fitomenadione'],
    ['ferro', 'Ferro'], ['anabolizzanti', 'Anabolizzanti'], ['carnitina', 'Carnitina'], ['insulina', 'Insulina'], ['albumina', 'Albumina'],
  ],

  /* Legenda del quoziente respiratorio calcolato della soluzione (Ayrton) */
  legendaQR: [
    [0.7, 0.745, 'Solo lipidi'], [0.745, 0.805, 'Lipidi elevati'], [0.805, 0.855, 'Prevalenza lipidica'],
    [0.855, 0.905, 'Range ottimale'], [0.905, 0.955, 'Glucidi elevati'], [0.955, 1.01, 'Rischio ipercapnia'],
  ],

  /* Riferimenti pediatrici indicativi (ESPGHAN/ESPEN 2018), per kg/die */
  pediatrici: [
    ['Sodio', '2–3 mmol (lattanti), 1–3 mmol (1–18 anni)'], ['Potassio', '1–3 mmol'],
    ['Calcio', '0,8–1,5 mmol (0–6 mesi), 0,5 (7–12 mesi), 0,25–0,4 (1–18 anni)'],
    ['Fosforo', '0,7–1,3 mmol (0–6 mesi), 0,5 (7–12 mesi), 0,2–0,7 (1–18 anni)'],
    ['Magnesio', '0,1–0,2 mmol (0–6 mesi), 0,15 (7–12 mesi), 0,1 (1–18 anni)'],
  ],

  /* Esami di laboratorio monitorati, con intervalli di riferimento indicativi */
  esami: [
    { id: 'albumina', label: 'Albumina', unita: 'g/dL', min: 3.5, max: 5.0 },
    { id: 'prealbumina', label: 'Prealbumina', unita: 'mg/dL', min: 20, max: 40 },
    { id: 'transferrina', label: 'Transferrina', unita: 'mg/dL', min: 200, max: 360 },
    { id: 'rbp', label: 'RBP', unita: 'mg/dL', min: 3, max: 6 },
    { id: 'linfociti', label: 'Linfociti', unita: '/mm³', min: 1500, max: 4000 },
    { id: 'glicemia', label: 'Glicemia', unita: 'mg/dL', min: 70, max: 180 },
    { id: 'trigliceridi', label: 'Trigliceridi', unita: 'mg/dL', min: null, max: 400 },
    { id: 'azotemia', label: 'Azotemia', unita: 'mg/dL', min: 10, max: 50 },
    { id: 'creatinina', label: 'Creatinina', unita: 'mg/dL', min: 0.6, max: 1.2 },
    { id: 'sodio', label: 'Sodio', unita: 'mEq/L', min: 135, max: 145 },
    { id: 'potassio', label: 'Potassio', unita: 'mEq/L', min: 3.5, max: 5.0 },
    { id: 'fosforo', label: 'Fosforo', unita: 'mg/dL', min: 2.5, max: 4.5 },
    { id: 'magnesio', label: 'Magnesio', unita: 'mg/dL', min: 1.7, max: 2.4 },
    { id: 'pcr', label: 'PCR', unita: 'mg/dL', min: null, max: 0.5 },
    { id: 'bilancioN', label: 'Bilancio azotato', unita: 'g/die', min: 0, max: 4 },
    { id: 'peso', label: 'Peso', unita: 'kg', min: null, max: null },
  ],
};

/* ---------- Dati di esempio (pazienti fittizi) ---------- */
NA.seed = function () {
  const P = (o) => Object.assign({
    luogoNascita: '', codiceFiscale: '', indirizzo: '', comune: '', telefono: '', email: '', caregiver: '',
    asl: '', codSanitario: '', medicoBase: '', emogruppo: '', allergie: 'nessuna nota',
    presidio: 'P.O. Centrale', patologieConcomitanti: '', radioterapia: 'nessuna',
    chemioterapia: 'nessuna', immunoterapia: 'nessuna', intervento: 'nessuno',
    descrizioneIntervento: '', annotazioni: '', esami: [], documenti: [], drafts: {},
  }, o);

  const v = (o) => Object.assign({
    dataInizio: '2026-11-02', nScheda: '', nCartella: '', inTrattamento: 'si', telefono: '', stanza: '', letto: '',
    medicoRichiedente: '', recapitoMedico: '', pesoRifScelta: 'attuale', pesoManuale: '',
    caloMesi: 3, tsf: '', pb: '', esameObiettivo: '',
    ureaG: '', urea: '', diuresi: '', nLab: '', perditeTipo: '', perditeNgMl: '', perditeMl: '',
    creatinina: '', calorimetriaKcal: '', vo2: '', vco2: '', impedenzaKcal: '', temperatura: 37,
    formulaREE: 'harris', attivita: 'letto', faArb: '', patologia: 'nessuna', fpArb: '', kcalKg: '', kcalArbTot: '',
    fonte: 'auto', azotoMetodo: 'auto', nKg: 0.2, supporto: '', invioFarmacia: '', dataFine: '',
  }, o);

  const patients = [
    /* Il paziente degli screenshot di Ayrton 2.11.26 (scheda 7467) */
    P({ id: 'p1', codice: '00001', cognome: 'Test', nome: 'One', sesso: 'M', dataNascita: '1985-12-12',
      altezza: 175, pesoAttuale: 70, pesoAbituale: 72, taglia: 'media', reparto: 'Broncopneumologia',
      patologia: 'Aderenze peritoneali (uomo)', medicoBase: 'Dr. A. Martino', telefono: '3222',
      valutazione: v({ dataInizio: '2026-11-30', nScheda: '7467', nCartella: '2026/1180', telefono: '3222',
        medicoRichiedente: 'Dr. A. Martino', urea: 1300, diuresi: 2000, perditeTipo: 'gastrico', perditeMl: 500,
        creatinina: 0.9, attivita: 'letto', patologia: 'chirurgia', kcalKg: 30, fonte: 'arbitrario', supporto: 'personalizzata',
        esameObiettivo: 'Discrete condizioni generali. Addome trattabile, alvo chiuso a feci da 48 ore per sub-occlusione da aderenze.' }),
      drafts: {
        personalizzata: { aaId: 'aa10', bcaaId: 'bcaa4', bcaaPerc: '30', glnId: 'gln20', glnPerc: '20', percLip: '40', emId: 'lctmct20',
          omega3: '20', gluConc: '70', insulinaG: '20', sale_NaCl: '100', sale_CaGlu: '13', sale_MgSO4: '22', sale_KAsp: '60', sale_KPO4: '0',
          sale_KCl: '30', sale_KAc: '0', sale_NaAc: '0', sale_F16DP: '0', volumeFinale: '2000', ore: '24', venaInfusione: 'centrale',
          fx: { f16dp: 'no', vitC: '1 g x 12 i.v.' } },
        commerciale: { saccaId: 'c5' },
        enterale: { prodottoId: 'e1', volume: '750' },
        standard: { tipo: 'postop', saccaId: 'PO3' },
        mista: { tipoNP: 'personalizzata' },
      },
      esami: [
        { data: '2026-11-23', albumina: 3.3, prealbumina: 17, transferrina: 205, linfociti: 1450, glicemia: 104, trigliceridi: 120, azotemia: 38, creatinina: 0.9, sodio: 138, potassio: 3.9, fosforo: 3.1, magnesio: 1.9, pcr: 2.1, peso: 72 },
        { data: '2026-11-30', albumina: 3.2, prealbumina: 16, transferrina: 198, linfociti: 1400, glicemia: 112, trigliceridi: 135, azotemia: 41, creatinina: 0.9, sodio: 137, potassio: 3.8, fosforo: 2.9, magnesio: 1.8, pcr: 1.6, bilancioN: -0.2, peso: 70 },
      ] }),
    P({ id: 'p2', codice: '00002', cognome: 'Test', nome: 'Two', sesso: 'M', dataNascita: '1988-01-01',
      altezza: 178, pesoAttuale: 70, pesoAbituale: 74, taglia: 'media', reparto: 'Chirurgia generale', patologia: 'Occlusione intestinale',
      valutazione: v({ dataInizio: '2026-11-30', nScheda: '7468', urea: 1300, diuresi: 1800, creatinina: 1.0,
        attivita: 'letto', patologia: 'chir_mag', supporto: 'commerciale' }),
      drafts: { commerciale: { saccaId: 'c3' } } }),
    P({ id: 'p3', codice: '00003', cognome: 'Rossi', nome: 'Mario', sesso: 'M', dataNascita: '1963-01-19',
      altezza: 176, pesoAttuale: 70, pesoAbituale: 78, taglia: 'robusta', asl: 'ASL NA 4',
      medicoBase: 'Dr. G. Piscopo', emogruppo: '0+', reparto: 'Rianimazione', patologia: 'Politrauma + TCE',
      patologieConcomitanti: 'Insufficienza respiratoria', intervento: 'effettuato',
      descrizioneIntervento: 'Laparotomia esplorativa, splenectomia',
      valutazione: v({ dataInizio: '2026-11-20', nScheda: '7440', nCartella: '999', tsf: 10.5, pb: 25, urea: 1200, diuresi: 2000, creatinina: 0.98,
        vo2: 260, vco2: 210, attivita: 'letto', patologia: 'politrauma_tce', fonte: 'calcolato', caloMesi: 1, supporto: 'mista',
        esameObiettivo: 'Ben conservato, ipermetabolico. Tratto gastroenterico scarsamente agibile per quadro contusivo addominale. Si avvia NA mista.' }),
      drafts: { mista: { tipoNP: 'commerciale' }, commerciale: { saccaId: 'c4' }, enterale: { prodottoId: 'e7', volume: '500' } },
      esami: [
        { data: '2026-10-20', albumina: 2.9, prealbumina: 12, transferrina: 170, rbp: 2.1, linfociti: 700, glicemia: 168, trigliceridi: 210, pcr: 14.2, bilancioN: -6.2, peso: 72 },
        { data: '2026-10-27', albumina: 3.0, prealbumina: 13, transferrina: 180, rbp: 2.6, linfociti: 900, glicemia: 151, trigliceridi: 190, pcr: 9.8, bilancioN: -3.1, peso: 71 },
        { data: '2026-11-03', albumina: 3.2, prealbumina: 16, transferrina: 195, rbp: 3.2, linfociti: 1300, glicemia: 139, trigliceridi: 160, pcr: 5.1, bilancioN: -0.8, peso: 70 },
        { data: '2026-11-07', albumina: 3.4, prealbumina: 19, transferrina: 210, rbp: 3.6, linfociti: 1600, glicemia: 128, trigliceridi: 150, pcr: 2.3, bilancioN: 0.9, peso: 70 },
      ] }),
    P({ id: 'p4', codice: '00004', cognome: 'Bianchi', nome: 'Anna', sesso: 'F', dataNascita: '1955-06-03',
      altezza: 162, pesoAttuale: 41, pesoAbituale: 50, taglia: 'esile', reparto: 'Oncologia', patologia: 'Neoplasia gastrica',
      chemioterapia: 'in corso', intervento: 'da effettuarsi',
      valutazione: v({ nScheda: '7301', nCartella: '1024', tsf: 7, pb: 19.5, creatinina: 0.7, caloMesi: 3,
        attivita: 'poltrona', patologia: 'neoplasia', azotoMetodo: 'arbitrario', nKg: 0.2, supporto: 'enterale',
        esameObiettivo: 'Cachessia neoplastica, intake orale < 50% da 3 settimane.' }),
      drafts: { enterale: { prodottoId: 'e4' } },
      esami: [
        { data: '2026-10-28', albumina: 2.8, prealbumina: 11, transferrina: 160, rbp: 2.0, linfociti: 1100, glicemia: 92, fosforo: 2.4, peso: 42 },
        { data: '2026-11-04', albumina: 2.9, prealbumina: 13, transferrina: 168, rbp: 2.3, linfociti: 1150, glicemia: 98, fosforo: 2.2, peso: 41 },
      ] }),
    P({ id: 'p5', codice: '00005', cognome: 'Esposito', nome: 'Giuseppe', sesso: 'M', dataNascita: '1951-09-14',
      altezza: 170, pesoAttuale: 104, pesoAbituale: 106, taglia: 'robusta', reparto: 'Chirurgia d’urgenza', patologia: 'Pancreatite acuta necrotico-emorragica',
      patologieConcomitanti: 'Diabete tipo 2, obesità',
      valutazione: v({ nScheda: '7350', nCartella: '1107', pesoRifScelta: 'aggiustato', urea: 1500, diuresi: 1800, creatinina: 1.3,
        attivita: 'letto', patologia: 'pancreatite', temperatura: 38.2, supporto: 'personalizzata' }),
      esami: [
        { data: '2026-11-01', albumina: 3.1, prealbumina: 15, transferrina: 190, rbp: 3.0, linfociti: 1200, glicemia: 210, trigliceridi: 320, bilancioN: -9.4, peso: 104 },
        { data: '2026-11-06', albumina: 3.0, prealbumina: 14, transferrina: 185, rbp: 2.9, linfociti: 1250, glicemia: 186, trigliceridi: 290, bilancioN: -5.1, peso: 104 },
      ] }),
    P({ id: 'p6', codice: '00006', cognome: 'Romano', nome: 'Carlo', sesso: 'M', dataNascita: '1980-12-01',
      altezza: 180, pesoAttuale: 63, pesoAbituale: 74, taglia: 'media', reparto: 'Gastroenterologia', patologia: 'Morbo di Crohn con fistola enterocutanea',
      intervento: 'effettuato', descrizioneIntervento: 'Resezione ileo-cecale',
      valutazione: v({ nScheda: '7388', nCartella: '1210', urea: 1100, diuresi: 1500, perditeTipo: 'fistola', perditeMl: 800, creatinina: 0.8,
        attivita: 'deambulante', patologia: 'infezione', caloMesi: 2, supporto: 'standard' }),
      drafts: { standard: { tipo: 'galeniche', saccaId: '7bis' } } }),
    P({ id: 'p7', codice: '00007', cognome: 'De Luca', nome: 'Teresa', sesso: 'F', dataNascita: '1941-04-22',
      altezza: 155, pesoAttuale: 52, pesoAbituale: 55, taglia: 'media', reparto: 'Geriatria', patologia: 'Ictus ischemico con disfagia',
      valutazione: v({ nScheda: '7402', nCartella: '1233', creatinina: 1.1, attivita: 'letto', patologia: 'nessuna', fonte: 'arbitrario', kcalKg: 25,
        azotoMetodo: 'arbitrario', nKg: 0.18, supporto: 'enterale' }),
      drafts: { enterale: { prodottoId: 'e2', via: 'peg' } } }),
  ];

  /* Storico prescrizioni (per statistiche e consuntivi) */
  const tipi = ['commerciale', 'standard', 'personalizzata', 'enterale', 'mista'];
  const plans = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const start = new Date('2025-01-10');
  for (let i = 0; i < 64; i++) {
    const d = new Date(start.getTime() + Math.floor(rnd() * 665) * 86400000);
    const pat = patients[Math.floor(rnd() * patients.length)];
    const t = tipi[Math.floor(Math.pow(rnd(), 0.8) * tipi.length)];
    const kcal = Math.round(1400 + rnd() * 900);
    plans.push({
      id: 'h' + i, patientId: pat.id, tipo: t, data: d.toISOString().slice(0, 10),
      giorni: 3 + Math.floor(rnd() * 12), titolo: 'Prescrizione archiviata',
      riepilogo: { kcal, n: +(kcal / 140).toFixed(1), volume: Math.round(kcal * 0.95) },
    });
  }
  plans.sort((a, b) => a.data.localeCompare(b.data));
  return { patients, plans, currentId: 'p1', ui: {} };
};
