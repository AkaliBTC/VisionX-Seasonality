import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { apiFetch } from "./access";
import { MARKETS, hasMarket, marketSectors, marketMembers, buildComposite, compositeId, SECTOR_LABELS } from "./markets";
import { C, F, panel, overline, displayTitle, btnGhost, btnPrimary, badge, tableHead, GLOBAL_CSS, Ambient, Dropdown } from "./ui";
import { createPortal } from "react-dom";
import { SPX_BY_SECTOR } from "./constituents";
import { CRYPTO_SECTORS, SECTOR_BY_KEY, cryptoSectorsOf } from "./cryptoSectors";

// ═════════════════════════════════════════════════════════════════════════════
//  VISIONX ANALYTICS · RELATIVE ROTATION GRAPH v4
//  StockCharts-Aufbau: Benchmark-Preischart oben · Animate/History-Scrub ·
//  RRG breit · Ranking rechts · Detail-Tabelle unten. Packs für Sektoren,
//  Crypto & Countries (Pack Manager, localStorage). Volle Breite, sauber skaliert.
// ═════════════════════════════════════════════════════════════════════════════

const GOLD = "#d4af37";
export const PACK_STORAGE_KEY = "vsx_rrg_pack_v2";

// ── SEKTOR-KONFIG ────────────────────────────────────────────────────────────
const SECTOR_META = [
  { etf: "XLK",  name: "Technology" },
  { etf: "XLF",  name: "Financials" },
  { etf: "XLV",  name: "Health Care" },
  { etf: "XLY",  name: "Cons. Discr." },
  { etf: "XLP",  name: "Cons. Staples" },
  { etf: "XLE",  name: "Energy" },
  { etf: "XLI",  name: "Industrials" },
  { etf: "XLB",  name: "Materials" },
  { etf: "XLRE", name: "Real Estate" },
  { etf: "XLU",  name: "Utilities" },
  { etf: "XLC",  name: "Comm. Serv." },
];
// Holdings kommen aus der zentralen Konstituenten-Liste (voller S&P 500)
const SECTORS = SECTOR_META.map(s => ({ ...s, holdings: SPX_BY_SECTOR[s.etf] || [] }));

// Stabile Referenz für leere Listen — verhindert, dass ein neues [] bei jedem
// Render die Memo-Ketten und damit den Datenabruf neu auslöst.
const EMPTY_ARR = [];


// ── PRESETS ──────────────────────────────────────────────────────────────────
const PRESETS = [
  {
    id: "sectors", label: "SPDR SECTORS", bench: "SPY", drillable: true,
    members: SECTORS.map(s => ({ symbol: s.etf, label: s.etf })),
  },
  {
    id: "countries", label: "COUNTRIES", bench: "SPY", drillable: true, country: true, packKey: "COUNTRIES",
    // Die 30 wirtschaftlich relevantesten Märkte mit liquidem USD-ETF
    members: [
      // Europa
      ["EWG","GER"],["EWQ","FRA"],["EWU","UK"],["EWL","SUI"],["EWI","ITA"],["EWP","ESP"],
      ["EWN","NED"],["EWD","SWE"],["NORW","NOR"],["EWK","BEL"],["EIRL","IRL"],["EPOL","POL"],
      // Asien-Pazifik
      ["EWJ","JPN"],["MCHI","CHN"],["INDA","IND"],["EWY","KOR"],["EWT","TWN"],["EWS","SGP"],
      ["EWH","HK"],["EWA","AUS"],["EIDO","IDN"],["THD","THA"],["EWM","MYS"],
      // Amerika
      ["EWC","CAN"],["EWZ","BRA"],["EWW","MEX"],
      // Naher Osten & Afrika
      ["KSA","SAU"],["UAE","UAE"],["EIS","ISR"],["EZA","ZAF"],["TUR","TUR"],
    ].map(([s, l]) => ({ symbol: s, label: l })),
  },
  {
    id: "cmc25", label: "CMC TOP 25", bench: "BTC-USD", drillable: false, cryptoSuffix: true,
    packKey: "CRYPTO", cmcLimit: 25, members: [],
  },
  {
    id: "cmc100", label: "CMC TOP 100", bench: "BTC-USD", drillable: false, cryptoSuffix: true,
    packKey: "CRYPTO", cmcLimit: 100, members: [],
  },
  {
    id: "cmc200", label: "CMC TOP 200", bench: "BTC-USD", drillable: false, cryptoSuffix: true,
    packKey: "CRYPTO", cmcLimit: 200, members: [],
  },
  {
    id: "crypto", label: "CRYPTO", bench: "BTC-USD", drillable: false, cryptoSuffix: true, packKey: "CRYPTO",
    members: ["ETH","SOL","LINK","TRX","XRP","XLM","DOGE"].map(c => ({ symbol: `${c}-USD`, label: c })),
  },
];

// ── VSX PACK DEFAULTS · im Pack Manager editierbar (Sektoren + Crypto + Countries)
export const VSX_PACK_DEFAULTS = {
  XLK:  ["ADBE","AMD","AAPL","INTC","MSFT","NVDA","PLTR","QBTS","RGTI","SNDK","WDAY","TSM","1810.HK"],
  XLF:  ["AXP","BRK-B","CRCL","COIN","FIS","FI","GS","JPM"],
  XLV:  ["BAYN.DE","HIMS","ILMN","JNJ","MRNA","MOH","NOVO-B.CO","UNH"],
  XLY:  ["ADS.DE","BABA","AMZN","BMW.DE","RACE.MI","LULU","MC.PA","MBG.DE","P911.DE","PHM","TSLA","TSCO","VSCO"],
  XLP:  ["EL","LISN.SW","OR.PA","NESN.SW","RI.PA"],
  XLE:  ["CVX","OXY","MPC","PSX"],
  XLI:  ["GE","RHM.DE"],
  XLB:  ["AEM","ALB","B","BAS.DE","DOW","AG","FRES.L","LAC","NEM","PAAS","SCCO"],
  XLRE: ["IRM"],
  XLU:  [],
  XLC:  ["ASTS","GOOGL","META","NFLX","RDDT","TMUS","0700.HK","TME"],
  CRYPTO:    ["SUI-USD","TAO-USD","HYPE-USD","FET-USD","PEPE-USD","AKT-USD","ZEC-USD"],
  COUNTRIES: [],
};

const PACK_TABS = [
  ...SECTORS.map(s => ({ key: s.etf, label: s.etf, name: s.name })),
  { key: "CRYPTO", label: "CRYPTO", name: "Crypto vs BTC" },
  { key: "COUNTRIES", label: "CTRY", name: "Countries vs SPY" },
];

const loadPack = () => {
  try {
    const raw = localStorage.getItem(PACK_STORAGE_KEY);
    if (raw) return { ...VSX_PACK_DEFAULTS, ...JSON.parse(raw) };
  } catch { /* defaults */ }
  return { ...VSX_PACK_DEFAULTS };
};

// ── VOLLE NAMEN (Defaults · via Pack Manager überschreib-/ergänzbar) ─────────
const NAMES_STORAGE_KEY = "vsx_rrg_names_v1";
const NAME_DEFAULTS = {
  SPY: "SPDR S&P 500 ETF",
  XLK: "Technology Select Sector", XLF: "Financial Select Sector", XLV: "Health Care Select Sector",
  XLY: "Consumer Discretionary Select", XLP: "Consumer Staples Select", XLE: "Energy Select Sector",
  XLI: "Industrial Select Sector", XLB: "Materials Select Sector", XLRE: "Real Estate Select Sector",
  XLU: "Utilities Select Sector", XLC: "Communication Services Select",
  // Holdings
  MSFT: "Microsoft", AAPL: "Apple", NVDA: "NVIDIA", AVGO: "Broadcom", CRM: "Salesforce", ORCL: "Oracle",
  AMD: "Advanced Micro Devices", ADBE: "Adobe", CSCO: "Cisco Systems", ACN: "Accenture",
  "BRK-B": "Berkshire Hathaway", JPM: "JPMorgan Chase", V: "Visa", MA: "Mastercard", BAC: "Bank of America",
  WFC: "Wells Fargo", GS: "Goldman Sachs", MS: "Morgan Stanley", SPGI: "S&P Global", AXP: "American Express",
  LLY: "Eli Lilly & Co.", UNH: "UnitedHealth Group", JNJ: "Johnson & Johnson", ABBV: "AbbVie", MRK: "Merck & Co.",
  TMO: "Thermo Fisher Scientific", ABT: "Abbott Laboratories", AMGN: "Amgen", ISRG: "Intuitive Surgical", PFE: "Pfizer",
  AMZN: "Amazon", TSLA: "Tesla", HD: "Home Depot", MCD: "McDonald's", BKNG: "Booking Holdings", LOW: "Lowe's",
  TJX: "TJX Companies", NKE: "Nike", SBUX: "Starbucks", CMG: "Chipotle Mexican Grill",
  PG: "Procter & Gamble", COST: "Costco Wholesale", WMT: "Walmart", KO: "Coca-Cola", PEP: "PepsiCo",
  PM: "Philip Morris Intl.", MDLZ: "Mondelez Intl.", MO: "Altria Group", CL: "Colgate-Palmolive", TGT: "Target",
  XOM: "Exxon Mobil", CVX: "Chevron", COP: "ConocoPhillips", WMB: "Williams Companies", EOG: "EOG Resources",
  SLB: "Schlumberger", PSX: "Phillips 66", MPC: "Marathon Petroleum", KMI: "Kinder Morgan", OKE: "ONEOK",
  GE: "GE Aerospace", CAT: "Caterpillar", UBER: "Uber Technologies", RTX: "RTX Corp.", HON: "Honeywell",
  UNP: "Union Pacific", ETN: "Eaton", BA: "Boeing", DE: "Deere & Co.", LMT: "Lockheed Martin",
  LIN: "Linde", SHW: "Sherwin-Williams", APD: "Air Products", ECL: "Ecolab", FCX: "Freeport-McMoRan",
  NEM: "Newmont", CTVA: "Corteva", DD: "DuPont", DOW: "Dow Inc.", PPG: "PPG Industries",
  PLD: "Prologis", AMT: "American Tower", EQIX: "Equinix", WELL: "Welltower", SPG: "Simon Property Group",
  PSA: "Public Storage", O: "Realty Income", CCI: "Crown Castle", DLR: "Digital Realty", VICI: "VICI Properties",
  NEE: "NextEra Energy", SO: "Southern Company", DUK: "Duke Energy", CEG: "Constellation Energy", SRE: "Sempra",
  AEP: "American Electric Power", D: "Dominion Energy", PCG: "PG&E", EXC: "Exelon", XEL: "Xcel Energy",
  META: "Meta Platforms", GOOGL: "Alphabet", NFLX: "Netflix", DIS: "Walt Disney", CMCSA: "Comcast",
  T: "AT&T", VZ: "Verizon", TMUS: "T-Mobile US", EA: "Electronic Arts", WBD: "Warner Bros. Discovery",
  // VSX Pack
  "ADS.DE": "Adidas", INTC: "Intel", PLTR: "Palantir Technologies", QBTS: "D-Wave Quantum", RGTI: "Rigetti Computing",
  SNDK: "Sandisk", WDAY: "Workday", "1810.HK": "Xiaomi", CRCL: "Circle Internet Group", COIN: "Coinbase",
  FIS: "Fidelity National Info.", FI: "Fiserv", "BAYN.DE": "Bayer", HIMS: "Hims & Hers Health", ILMN: "Illumina",
  MRNA: "Moderna", MOH: "Molina Healthcare", "NOVO-B.CO": "Novo Nordisk", REGN: "Regeneron Pharmaceuticals",
  BABA: "Alibaba Group", "BMW.DE": "BMW", "RACE.MI": "Ferrari", LULU: "Lululemon Athletica", "MC.PA": "LVMH",
  "MBG.DE": "Mercedes-Benz Group", "P911.DE": "Porsche AG", PHM: "PulteGroup", TSCO: "Tractor Supply",
  VSCO: "Victoria's Secret", EL: "Estée Lauder", "LISN.SW": "Lindt & Sprüngli", "OR.PA": "L'Oréal",
  "NESN.SW": "Nestlé", "RI.PA": "Pernod Ricard", OXY: "Occidental Petroleum", "RHM.DE": "Rheinmetall",
  AEM: "Agnico Eagle Mines", ALB: "Albemarle", B: "Barrick Mining", "BAS.DE": "BASF", AG: "First Majestic Silver",
  "FRES.L": "Fresnillo", LAC: "Lithium Americas", PAAS: "Pan American Silver", SCCO: "Southern Copper",
  IRM: "Iron Mountain", ASTS: "AST SpaceMobile", RDDT: "Reddit", "0700.HK": "Tencent Holdings", TME: "Tencent Music",
  // Crypto
  "BTC-USD": "Bitcoin", "ETH-USD": "Ethereum", "SOL-USD": "Solana", "LINK-USD": "Chainlink", "TRX-USD": "Tron",
  "XRP-USD": "XRP", "XLM-USD": "Stellar", "DOGE-USD": "Dogecoin", "SUI-USD": "Sui", "TAO-USD": "Bittensor",
  "HYPE-USD": "Hyperliquid", "FET-USD": "Fetch.ai / ASI", "PEPE-USD": "Pepe", "AKT-USD": "Akash Network", "ZEC-USD": "Zcash",
  // Countries
  EWG: "Germany (MSCI)", EWQ: "France (MSCI)", EWU: "United Kingdom (MSCI)", EWL: "Switzerland (MSCI)",
  EWI: "Italy (MSCI)", EWP: "Spain (MSCI)", EWJ: "Japan (MSCI)", EWY: "South Korea (MSCI)", EWT: "Taiwan (MSCI)",
  MCHI: "China (MSCI)", EWH: "Hong Kong (MSCI)", INDA: "India (MSCI)", EWZ: "Brazil (MSCI)", EWW: "Mexico (MSCI)",
  EWC: "Canada (MSCI)", EWA: "Australia (MSCI)",
  EWS: "Singapore (MSCI)", EWN: "Netherlands (MSCI)", EWD: "Sweden (MSCI)", NORW: "Norway (Global X)",
  EWK: "Belgium (MSCI)", EIRL: "Ireland (MSCI)", EPOL: "Poland (MSCI)", EIDO: "Indonesia (MSCI)",
  THD: "Thailand (MSCI)", EWM: "Malaysia (MSCI)", KSA: "Saudi Arabia (MSCI)", UAE: "United Arab Emirates (MSCI)",
  EIS: "Israel (MSCI)", EZA: "South Africa (MSCI)", TUR: "Turkey (MSCI)",
  VNM: "Vietnam (VanEck)", EPHE: "Philippines (MSCI)", ENZL: "New Zealand (MSCI)", EDEN: "Denmark (MSCI)",
  EFNL: "Finland (MSCI)", EWO: "Austria (MSCI)", PGAL: "Portugal (Global X)", GREK: "Greece (Global X)",
  QAT: "Qatar (MSCI)", ECH: "Chile (MSCI)", EPU: "Peru (MSCI)", GXG: "Colombia (Global X)",
  ARGT: "Argentina (Global X)", NGE: "Nigeria (VanEck)",
};

const loadNames = () => {
  try {
    const raw = localStorage.getItem(NAMES_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* empty */ }
  return {};
};

const SECTOR_COLORS = {
  XLK: "#63b6ff", XLF: "#22c55e", XLV: "#f472b6", XLY: "#a855f7",
  XLP: "#facc15", XLE: "#fb923c", XLI: "#94a3b8", XLB: "#2dd4bf",
  XLRE: "#e879f9", XLU: "#38bdf8", XLC: "#fb7185",
};
const PALETTE = ["#63b6ff","#22c55e","#f472b6","#a855f7","#facc15","#fb923c","#94a3b8","#2dd4bf","#e879f9","#38bdf8","#fb7185","#c084fc","#4ade80","#fbbf24","#f87171","#7dd3fc"];

// ── MATH ─────────────────────────────────────────────────────────────────────
const meanStd = (arr) => {
  const m = arr.reduce((a, b) => a + b, 0) / arr.length;
  const v = arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length;
  return [m, Math.sqrt(v)];
};

const toWeekly = (series) => {
  const out = [];
  let curKey = null;
  for (const [t, c] of series) {
    const d = new Date(t);
    const day = (d.getUTCDay() + 6) % 7;
    const monday = new Date(d); monday.setUTCDate(d.getUTCDate() - day);
    const key = monday.toISOString().slice(0, 10);
    if (key !== curKey) { out.push([t, c]); curKey = key; }
    else out[out.length - 1] = [t, c];
  }
  return out;
};

// Volle RS-Ratio/-Momentum-Serien (für Animate/History-Scrub)
const computeFull = (series, bench, { window: W, momWindow: M }) => {
  // AS-OF-ABGLEICH: Zu jedem Basis-Datum gilt der letzte Kurs des Titels an
  // oder vor diesem Tag. Vorher musste das Datum exakt übereinstimmen — bei
  // Märkten mit anderem Kalender als die Basis (Saudi-Arabien handelt So–Do,
  // der Ersatz-ETF Mo–Fr) traf wöchentlich kein einziger Tag, das Land war leer.
  // Älter als 10 Tage zählt nicht: ein eingestellter Titel wird nicht ewig
  // fortgeschrieben.
  const day = t => new Date(t).toISOString().slice(0, 10);
  const sDays = series.map(([t, c]) => [day(t), c]);
  const MAX_GAP = 10 * 864e5;
  const rs = []; const ts = []; const px = [];
  let j = -1;
  for (const [t, b] of bench) {
    const key = day(t);
    while (j + 1 < sDays.length && sDays[j + 1][0] <= key) j++;
    if (j < 0 || b == null) continue;
    const [sKey, s] = sDays[j];
    if (s == null || Date.parse(key) - Date.parse(sKey) > MAX_GAP) continue;
    rs.push(100 * s / b); ts.push(t); px.push(s);
  }
  if (rs.length < W + 4) return null;

  // ── DIREKTE RELATIVE STÄRKE ──────────────────────────────────────────────
  // RS = Preis / Benchmark. Beide Achsen sind reine RS-Performance, nichts sonst:
  //
  //   X = 100 · RS(t) / RS(t−W)   → relative Performance über das lange Fenster
  //   Y = 100 · RS(t) / RS(t−M)   → relative Performance über das kurze Fenster
  //
  // Lesart: >100 heißt Outperformance gegenüber der Basis über den Zeitraum.
  //   LEADING   = langfristig UND kurzfristig besser als die Basis
  //   IMPROVING = langfristig schlechter, kurzfristig bereits besser
  //   WEAKENING = langfristig besser, kurzfristig schon schlechter
  //   LAGGING   = in beiden Zeiträumen schlechter
  const ratio = new Array(rs.length).fill(null);
  const mom = new Array(rs.length).fill(null);
  for (let i = W; i < rs.length; i++) {
    if (rs[i - W] > 1e-9) ratio[i] = (100 * rs[i]) / rs[i - W];
  }
  for (let i = M; i < rs.length; i++) {
    if (rs[i - M] > 1e-9) mom[i] = (100 * rs[i]) / rs[i - M];
  }

  // Auf valide Punkte trimmen
  const xs = [], ys = [], tts = [], pxs = [];
  for (let i = 0; i < rs.length; i++) {
    if (ratio[i] != null && mom[i] != null) { xs.push(ratio[i]); ys.push(mom[i]); tts.push(ts[i]); pxs.push(px[i]); }
  }
  return xs.length >= 4 ? { xs, ys, ts: tts, px: pxs } : null;
};

const tailOf = (full, offset, tailLen) => {
  const end = full.xs.length - 1 - offset;
  const start = end - tailLen + 1;
  if (start < 0 || end < 1) return null;
  const tail = [];
  for (let i = Math.max(0, start); i <= end; i++) tail.push({ x: full.xs[i], y: full.ys[i], t: full.ts[i] });
  return tail.length >= 2 ? tail : null;
};

// Interpolierter Tail für fließende Animation (offset darf float sein)
const tailAtFloat = (full, offsetF, tailLen) => {
  const k = Math.floor(offsetF), f = offsetF - k;
  const a = tailOf(full, k, tailLen);
  if (f < 1e-4) return a;
  const b = tailOf(full, k + 1, tailLen);
  if (!a || !b || a.length !== b.length) return a || b;
  return a.map((p, i) => ({ x: p.x * (1 - f) + b[i].x * f, y: p.y * (1 - f) + b[i].y * f, t: p.t }));
};

const quadrantOf = (x, y) =>
  x >= 100 && y >= 100 ? "LEADING" : x >= 100 ? "WEAKENING" : y >= 100 ? "IMPROVING" : "LAGGING";
const QUAD_COLOR = { LEADING: "#22c55e", WEAKENING: "#facc15", LAGGING: "#ef4444", IMPROVING: "#63b6ff" };
const QUAD_ORDER = { LEADING: 0, IMPROVING: 1, WEAKENING: 2, LAGGING: 3 };

// ── DATA LAYER ───────────────────────────────────────────────────────────────
const sleep = ms => new Promise(r => setTimeout(r, ms));

const CHUNK = 30;        // /api/history cappt selbst bei 30 Symbolen
const MAX_RETRY = 4;     // Versuche pro Chunk bei 429

// Robuster Loader: ein rate-limitierter Chunk bricht NICHT mehr den ganzen Lauf
// ab. Jeder Chunk wird bis zu MAX_RETRY-mal versucht (Wartezeit aus Retry-After),
// erfolgreiche Chunks werden über onPartial sofort nach oben gemeldet, damit sich
// der Chart progressiv füllt statt alles-oder-nichts zu sein.
const fetchHistories = async (symbols, onPartial) => {
  const out = {}; const failed = []; const names = {}; const limited = [];
  let hardError = null;

  for (let i = 0; i < symbols.length; i += CHUNK) {
    const chunk = symbols.slice(i, i + CHUNK);
    let json = null;

    for (let attempt = 0; attempt < MAX_RETRY && !json; attempt++) {
      try {
        const res = await apiFetch(`/api/history?symbols=${chunk.join(",")}&interval=1d&range=10y`);
        if (!res.ok) throw new Error(`API ${res.status} — läuft die Seite auf Vercel / \`vercel dev\`?`);
        json = await res.json();
      } catch (e) {
        const msg = String(e?.message || e);
        const m = /^RATE_LIMITED:(\d+)/.exec(msg);
        if (m) {
          if (attempt === MAX_RETRY - 1) { limited.push(...chunk); break; }
          await sleep((Number(m[1]) + 1) * 1000);      // Retry-After abwarten
          continue;
        }
        if (msg === "ACCESS_REQUIRED") throw e;        // Auth: sofort raus
        hardError = msg;                              // sonst: Chunk aufgeben
        limited.push(...chunk);
        break;
      }
    }

    if (!json) continue;                              // weiter mit dem nächsten Chunk
    Object.assign(out, json.data);
    Object.assign(names, json.names || {});
    failed.push(...(json.failed || []));
    onPartial?.(json.data, json.names || {});
  }

  // Nur meckern, wenn wirklich nichts ankam
  if (!Object.keys(out).length && hardError) throw new Error(hardError);
  return { data: out, failed, names, limited };
};

// ── SMOOTH TAIL ──────────────────────────────────────────────────────────────
const smoothSegs = (pts) => {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    segs.push(`M ${p1.x} ${p1.y} C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6}, ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6}, ${p2.x} ${p2.y}`);
  }
  return segs;
};

const fmtDate = t => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// ── BENCHMARK-PREISCHART (nur scrubbare Range · Fenster direkt verschiebbar) ─
function BenchChart({ series, label, offset, tailLen, onScrub, maxOffset }) {
  const W = 1480, H = 110, PADL = 52, PADR = 18, PADT = 8, PADB = 4;
  const plotW = W - PADL - PADR, plotH = H - PADT - PADB;
  const svgRef = useRef(null);
  const draggingRef = useRef(false);
  const n = series.length;
  if (n < 10) return null;
  let min = Infinity, max = -Infinity;
  series.forEach(([, c]) => { if (c < min) min = c; if (c > max) max = c; });
  const X = i => PADL + (i / (n - 1)) * plotW;
  const Y = c => PADT + (1 - (c - min) / (max - min || 1)) * plotH;
  const path = series.map(([, c], i) => `${i ? "L" : "M"} ${X(i).toFixed(1)} ${Y(c).toFixed(1)}`).join(" ");
  const area = `${path} L ${X(n - 1)} ${H - PADB} L ${X(0)} ${H - PADB} Z`;
  const off = Math.round(offset);
  const end = n - 1 - off, start = Math.max(0, end - tailLen + 1);
  const last = series[end] || series[n - 1];

  const scrubTo = (clientX) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    const idx = Math.round(((px - PADL) / plotW) * (n - 1));
    const endIdx = Math.min(n - 1, Math.max(tailLen - 1, idx));
    onScrub(Math.min(maxOffset, Math.max(0, (n - 1) - endIdx)));
  };
  const onPointerDown = (e) => {
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubTo(e.clientX);
  };
  const onPointerMove = (e) => { if (draggingRef.current) scrubTo(e.clientX); };
  const onPointerUp = () => { draggingRef.current = false; };

  return (
    <svg ref={svgRef} className="vsx-chart" viewBox={`0 0 ${W} ${H}`}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
      style={{ width: "100%", display: "block", cursor: "ew-resize", touchAction: "none",
        userSelect: "none", WebkitUserSelect: "none", MozUserSelect: "none" }}>
      <defs>
        <linearGradient id="bench-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(212,175,55,0.16)" /><stop offset="100%" stopColor="rgba(212,175,55,0)" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#bench-fill)" />
      <path d={path} fill="none" stroke="rgba(212,175,55,0.55)" strokeWidth="1.4" />
      {/* Aktives Tail-Fenster — direkt verschiebbar */}
      <rect x={X(start)} y={PADT} width={Math.max(2, X(end) - X(start))} height={plotH}
        fill="rgba(212,175,55,0.13)" stroke="rgba(212,175,55,0.6)" strokeWidth="1" rx="2" />
      <line x1={X(end)} y1={PADT} x2={X(end)} y2={PADT + plotH} stroke="#f8e49b" strokeWidth="1.5" />
      <text x={PADL} y={PADT + 11} fill="#f8e49b" style={{ font: "700 11px 'Bebas Neue', sans-serif", letterSpacing: "0.15em", pointerEvents: "none" }}>
        {label}
      </text>
      <text x={PADL + 52} y={PADT + 11} fill="#555" style={{ font: "500 8.5px 'DM Mono', monospace", letterSpacing: "0.08em", pointerEvents: "none" }}>
        {last ? `${last[1].toFixed(2)} · ${tailLen} PERIODS ENDING ${fmtDate(series[end]?.[0] || series[n - 1][0]).toUpperCase()} · DRAG WINDOW` : ""}
      </text>
    </svg>
  );
}

// ── RRG-CHART (breites Rechteck · zoombar) ───────────────────────────────────
const MIN_Z = 0.3;   // bis ~3,3× weiter raus als die Auto-Extents
const MAX_Z = 8;

function RRGChart({ items, hovered, setHovered, onNodeClick, tailLen, ext, showTails, xLabel, yLabel, T }) {
  const W = 1480, H = 560, PADL = 52, PADR = 18, PADT = 14, PADB = 38;
  const plotW = W - PADL - PADR, plotH = H - PADT - PADB;
  const svgRef = useRef(null);
  const dragRef = useRef(null);
  const [view, setView] = useState({ cx: 100, cy: 100, z: 1 });

  // Feste, getrennte Extents je Achse über die gesamte scrubbare Historie
  const halfX = ext.x / view.z;
  const halfY = ext.y / view.z;
  const X = v => PADL + ((v - (view.cx - halfX)) / (2 * halfX)) * plotW;
  const Y = v => PADT + (1 - (v - (view.cy - halfY)) / (2 * halfY)) * plotH;

  const zoomAt = useCallback((factor, px, py) => {
    setView(v => {
      // z < 1 = weiter raus als die Auto-Extents. Nötig, seit chartExt auf dem
      // 96. Perzentil basiert: geclippte Ausreißer liegen sonst außerhalb des Bildes.
      const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z * factor));
      if (Math.abs(z - 1) < 1e-9) return { cx: 100, cy: 100, z: 1 };
      const hx0 = ext.x / v.z, hx1 = ext.x / z;
      const hy0 = ext.y / v.z, hy1 = ext.y / z;
      const dx = px != null ? (v.cx - hx0 + ((px - PADL) / plotW) * 2 * hx0) : v.cx;
      const dy = py != null ? (v.cy - hy0 + (1 - (py - PADT) / plotH) * 2 * hy0) : v.cy;
      return { z, cx: dx - (dx - v.cx) * (hx1 / hx0), cy: dy - (dy - v.cy) * (hy1 / hy0) };
    });
  }, [ext.x, ext.y, plotW, plotH]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * W;
      const py = ((e.clientY - r.top) / r.height) * H;
      zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, px, py);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (e) => {
    e.preventDefault();
    if (Math.abs(view.z - 1) < 1e-9) return;
    dragRef.current = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const r = svgRef.current.getBoundingClientRect();
    const sx = (2 * halfX) / (plotW * (r.width / W));
    const sy = (2 * halfY) / (plotH * (r.height / H));
    setView(v => ({ ...v, cx: d.cx - (e.clientX - d.x) * sx, cy: d.cy + (e.clientY - d.y) * sy }));
  };
  const onPointerUp = () => { dragRef.current = null; };

  const zoomBtn = {
    width: 30, height: 30, borderRadius: 9, cursor: "pointer",
    background: "rgba(18,18,18,0.75)", border: "1px solid rgba(255,255,255,0.1)",
    color: "#c9c9c9", fontSize: 13, fontFamily: "'DM Mono', monospace",
    backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
    display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s",
  };

  const stepFor = h => h >= 8 ? 4 : h >= 4 ? 2 : h >= 2 ? 1 : 0.5;
  const gsX = stepFor(halfX), gsY = stepFor(halfY);
  const gridLines = [];
  for (let g = Math.ceil((view.cx - halfX) / gsX) * gsX; g <= view.cx + halfX; g += gsX) {
    if (Math.abs(g - 100) > 1e-9) gridLines.push({ o: "v", v: g });
  }
  for (let g = Math.ceil((view.cy - halfY) / gsY) * gsY; g <= view.cy + halfY; g += gsY) {
    if (Math.abs(g - 100) > 1e-9) gridLines.push({ o: "h", v: g });
  }

  const cxP = X(100), cyP = Y(100);
  const R = W - PADR, B = H - PADB;

  return (
    <div style={{ position: "relative" }}>
      <svg ref={svgRef} className="vsx-chart" viewBox={`0 0 ${W} ${H}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        style={{ width: "100%", display: "block", touchAction: "none",
          userSelect: "none", WebkitUserSelect: "none", MozUserSelect: "none",
          cursor: dragRef.current ? "grabbing" : view.z > 1 ? "grab" : "default" }}>
        <defs>
          <clipPath id="rrg-clip"><rect x={PADL} y={PADT} width={plotW} height={plotH} rx="4" /></clipPath>
          <linearGradient id="q-lead" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(34,197,94,0.03)" /><stop offset="100%" stopColor="rgba(34,197,94,0.14)" />
          </linearGradient>
          <linearGradient id="q-weak" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(250,204,21,0.025)" /><stop offset="100%" stopColor="rgba(250,204,21,0.11)" />
          </linearGradient>
          <linearGradient id="q-lag" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(239,68,68,0.03)" /><stop offset="100%" stopColor="rgba(239,68,68,0.13)" />
          </linearGradient>
          <linearGradient id="q-imp" x1="1" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="rgba(99,182,255,0.03)" /><stop offset="100%" stopColor="rgba(99,182,255,0.12)" />
          </linearGradient>
        </defs>

        <rect x={PADL} y={PADT} width={plotW} height={plotH} rx="4" fill="rgba(255,255,255,0.012)" />
        <g clipPath="url(#rrg-clip)">
          <rect x={cxP} y={PADT} width={Math.max(0, R - cxP)} height={Math.max(0, cyP - PADT)} fill="url(#q-lead)" />
          <rect x={cxP} y={cyP} width={Math.max(0, R - cxP)} height={Math.max(0, B - cyP)} fill="url(#q-weak)" />
          <rect x={PADL} y={cyP} width={Math.max(0, cxP - PADL)} height={Math.max(0, B - cyP)} fill="url(#q-lag)" />
          <rect x={PADL} y={PADT} width={Math.max(0, cxP - PADL)} height={Math.max(0, cyP - PADT)} fill="url(#q-imp)" />

          {gridLines.map((g, i) => g.o === "v"
            ? <line key={i} x1={X(g.v)} y1={PADT} x2={X(g.v)} y2={B} stroke="rgba(255,255,255,0.03)" />
            : <line key={i} x1={PADL} y1={Y(g.v)} x2={R} y2={Y(g.v)} stroke="rgba(255,255,255,0.03)" />)}

          <line x1={cxP} y1={PADT} x2={cxP} y2={B} stroke="rgba(255,255,255,0.18)" strokeDasharray="2 6" />
          <line x1={PADL} y1={cyP} x2={R} y2={cyP} stroke="rgba(255,255,255,0.18)" strokeDasharray="2 6" />

          {items.map(it => {
            const dim = hovered && hovered !== it.symbol;
            const head = it.tail[it.tail.length - 1];
            const pts = it.tail.map(p => ({ x: X(p.x), y: Y(p.y) }));
            const segs = smoothSegs(pts);
            return (
              <g key={it.symbol} opacity={dim ? 0.1 : 1} style={{ transition: "opacity 0.25s", cursor: onNodeClick ? "pointer" : undefined }}
                onMouseEnter={() => setHovered(it.symbol)} onMouseLeave={() => setHovered(null)}
                onClick={() => onNodeClick && onNodeClick(it)}>
                {showTails && segs.map((d, i) => (
                  <path key={i} d={d} fill="none" stroke={it.color}
                    strokeWidth={it.vsx ? 1.8 : 1.45}
                    opacity={0.08 + 0.5 * (i / Math.max(1, segs.length - 1))}
                    strokeLinecap="round" />
                ))}
                {showTails && pts.slice(0, -1).map((p, i) => (
                  <circle key={"d" + i} cx={p.x} cy={p.y} r={1.4} fill={it.color} opacity={0.12 + 0.42 * (i / Math.max(1, tailLen - 1))} />
                ))}
                {it.vsx && <circle cx={X(head.x)} cy={Y(head.y)} r={9} fill="none" stroke={GOLD} strokeWidth={0.75} opacity={0.45} />}
                <circle cx={X(head.x)} cy={Y(head.y)} r={5.2} fill={it.color}
                  stroke={it.vsx ? GOLD : "#0a0a0a"} strokeWidth={it.vsx ? 1.2 : 1.4}
                  style={it.vsx ? { filter: "drop-shadow(0 0 5px rgba(212,175,55,0.55))" } : {}} />
                <text x={X(head.x)} y={Y(head.y) - 10.5} textAnchor="middle"
                  fill={it.vsx ? "#f8e49b" : "#eaeaea"}
                  style={{ font: `700 ${it.vsx ? 11 : 10.5}px Montserrat, sans-serif`, letterSpacing: "0.06em", paintOrder: "stroke", stroke: "#0a0a0add", strokeWidth: 3.5, userSelect: "none" }}>
                  {it.label}
                </text>
              </g>
            );
          })}
        </g>

        <rect x={PADL} y={PADT} width={plotW} height={plotH} rx="4" fill="none" stroke="rgba(255,255,255,0.09)" />
        {[["LEADING", R - 12, PADT + 20, "end", "#22c55e"], ["WEAKENING", R - 12, B - 12, "end", "#facc15"],
          ["LAGGING", PADL + 12, B - 12, "start", "#ef4444"], ["IMPROVING", PADL + 12, PADT + 20, "start", "#63b6ff"]]
          .map(([label, x, y, anchor, col]) => (
            <text key={label} x={x} y={y} textAnchor={anchor} fill={col} opacity={0.6}
              style={{ font: "700 11px Montserrat, sans-serif", letterSpacing: "0.26em" }}>{label}</text>
          ))}
        <text x={PADL + plotW / 2} y={H - 9} textAnchor="middle" fill="#4a4a4a" style={{ font: "500 9.5px 'DM Mono', monospace", letterSpacing: "0.18em" }}>{xLabel}</text>
        <text x={16} y={PADT + plotH / 2} textAnchor="middle" fill="#4a4a4a" transform={`rotate(-90 16 ${PADT + plotH / 2})`} style={{ font: "500 9.5px 'DM Mono', monospace", letterSpacing: "0.18em" }}>{yLabel}</text>
      </svg>

      <div style={{ position: "absolute", top: 10, right: 10, display: "flex", gap: 7 }}>
        <button style={zoomBtn} onClick={() => zoomAt(1.35)} title={T.tipZoomIn}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(212,175,55,0.5)"; e.currentTarget.style.color = "#f8e49b"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "#c9c9c9"; }}>＋</button>
        <button style={zoomBtn} onClick={() => zoomAt(1 / 1.35)} title={T.tipZoomOut}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(212,175,55,0.5)"; e.currentTarget.style.color = "#f8e49b"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "#c9c9c9"; }}>−</button>
        {Math.abs(view.z - 1) > 1e-9 && (
          <button style={{ ...zoomBtn, color: GOLD, borderColor: "rgba(212,175,55,0.4)" }}
            onClick={() => setView({ cx: 100, cy: 100, z: 1 })} title={T.tipZoomReset}>⟲</button>
        )}
      </div>
      {Math.abs(view.z - 1) > 1e-9 && (
        <div style={{ position: "absolute", bottom: 12, right: 12, fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#666", letterSpacing: "0.14em", background: "rgba(18,18,18,0.7)", padding: "4px 9px", borderRadius: 7, backdropFilter: "blur(10px)" }}>
          {view.z.toFixed(1)}× · {T.dragPan}
        </div>
      )}
    </div>
  );
}

// ── PACK MANAGER MODAL ───────────────────────────────────────────────────────
function PackManager({ pack, setPack, names, setNames, onClose, T }) {
  const [sel, setSel] = useState("XLK");
  const [inp, setInp] = useState("");
  const [nameInp, setNameInp] = useState("");
  const titles = pack[sel] || [];
  const selTab = PACK_TABS.find(t => t.key === sel);

  const add = () => {
    let sym = inp.trim().toUpperCase();
    if (!sym) return;
    if (sel === "CRYPTO" && !sym.includes("-") && !sym.includes(".")) sym = `${sym}-USD`;
    setPack(p => ({ ...p, [sel]: [...new Set([...(p[sel] || []), sym])] }));
    const nm = nameInp.trim();
    if (nm) setNames(n => ({ ...n, [sym]: nm }));
    setInp(""); setNameInp("");
  };
  const remove = (sym) => setPack(p => ({ ...p, [sel]: (p[sel] || []).filter(s => s !== sym) }));
  const clearSector = () => setPack(p => ({ ...p, [sel]: [] }));
  const resetAll = () => setPack({ ...VSX_PACK_DEFAULTS });

  return createPortal(
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.82)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
      onClick={onClose}>
      <div onClick={e => e.stopPropagation()}
        style={{ background: "rgba(17,17,17,0.97)", border: "1px solid rgba(255,255,255,0.09)", borderRadius: 20, width: 680, maxWidth: "94vw", maxHeight: "90vh", overflowY: "auto", padding: "26px 28px 24px", fontFamily: "'Montserrat', sans-serif", color: "#e8e8e8", boxShadow: "0 24px 80px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)" }}>

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 6 }}>
          <div>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 24, letterSpacing: "0.2em", color: "#fdfdfd" }}>
              <span style={{ color: GOLD }}>◆</span> {T.packTitle}
            </div>
            <div style={{ fontSize: 8, letterSpacing: "0.3em", color: "#b99c64", textTransform: "uppercase", marginTop: 4 }}>{T.packSub}</div>
          </div>
          <button onClick={onClose}
            onMouseEnter={e => { e.currentTarget.style.color = GOLD; e.currentTarget.style.transform = "rotate(90deg)"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "#444"; e.currentTarget.style.transform = "none"; }}
            style={{ background: "none", border: "none", color: "#444", cursor: "pointer", fontSize: 18, padding: "4px 8px", transition: "all 0.35s cubic-bezier(0.22,1,0.36,1)" }}>✕</button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "18px 0 20px" }}>
          {PACK_TABS.map(t => (
            <button key={t.key} onClick={() => setSel(t.key)} title={t.name}
              style={{
                padding: "7px 13px", borderRadius: 9, cursor: "pointer",
                fontFamily: "'Montserrat', sans-serif", fontSize: 9.5, fontWeight: 700, letterSpacing: "0.12em",
                background: sel === t.key ? "rgba(212,175,55,0.13)" : "rgba(255,255,255,0.03)",
                border: `1px solid ${sel === t.key ? "rgba(212,175,55,0.5)" : "rgba(255,255,255,0.07)"}`,
                color: sel === t.key ? "#f8e49b" : (SECTOR_COLORS[t.key] ? `${SECTOR_COLORS[t.key]}99` : "#b99c64"),
                transition: "all 0.2s",
              }}>
              {t.label}<span style={{ marginLeft: 6, fontSize: 8, color: "#666" }}>{(pack[t.key] || []).length}</span>
            </button>
          ))}
        </div>

        <div style={{ fontSize: 9, letterSpacing: "0.22em", color: "#888", textTransform: "uppercase", marginBottom: 10 }}>
          {selTab?.name} · {titles.length} Titel
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 20, minHeight: 36 }}>
          {titles.length === 0 && (
            <span style={{ fontSize: 10, color: "#3a3a3a", fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", padding: "8px 0" }}>{T.packEmpty}</span>
          )}
          {titles.map(t => (
            <span key={t} title={names[t] || NAME_DEFAULTS[t] || ""} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 12px", borderRadius: 9, background: "rgba(212,175,55,0.07)", border: "1px solid rgba(212,175,55,0.25)", fontFamily: "'DM Mono', monospace", fontSize: 10.5, color: "#f8e49b", letterSpacing: "0.06em" }}>
              {t}
              {(names[t] || NAME_DEFAULTS[t]) && (
                <span style={{ fontSize: 8.5, color: "#8a7440", fontFamily: "'Montserrat', sans-serif", letterSpacing: "0.02em", maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{names[t] || NAME_DEFAULTS[t]}</span>
              )}
              <button onClick={() => remove(t)}
                style={{ background: "none", border: "none", color: "#7a6a3d", cursor: "pointer", fontSize: 10, padding: 0, transition: "color 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                onMouseLeave={e => e.currentTarget.style.color = "#7a6a3d"}>✕</button>
            </span>
          ))}
        </div>

        <div style={{ display: "flex", gap: 9, marginBottom: 22, flexWrap: "wrap" }}>
          <input value={inp} onChange={e => setInp(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && add()}
            placeholder={sel === "CRYPTO" ? "TICKER · z.B. PEPE" : "TICKER · z.B. NVDA, BAS.DE"}
            style={{ flex: "1 1 180px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)", color: "#f8e49b", fontFamily: "'Bebas Neue', sans-serif", fontSize: 17, letterSpacing: "0.1em", padding: "10px 15px", borderRadius: 11, outline: "none", textTransform: "uppercase" }}
            onFocus={e => e.currentTarget.style.borderColor = "rgba(212,175,55,0.5)"}
            onBlur={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.09)"} />
          <input value={nameInp} onChange={e => setNameInp(e.target.value)}
            onKeyDown={e => e.key === "Enter" && add()}
            placeholder={T.packName}
            style={{ flex: "2 1 240px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)", color: "#c9c9c9", fontFamily: "'Montserrat', sans-serif", fontSize: 12, padding: "10px 15px", borderRadius: 11, outline: "none" }}
            onFocus={e => e.currentTarget.style.borderColor = "rgba(212,175,55,0.5)"}
            onBlur={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.09)"} />
          <button onClick={add}
            style={{ padding: "10px 20px", borderRadius: 11, cursor: "pointer", background: "linear-gradient(135deg, rgba(212,175,55,0.18), rgba(212,175,55,0.08))", border: "1px solid rgba(212,175,55,0.5)", color: "#f8e49b", fontFamily: "'Montserrat', sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.16em" }}>{T.add}</button>
        </div>

        <div style={{ display: "flex", gap: 9, justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 18 }}>
          <div style={{ display: "flex", gap: 9 }}>
            <button onClick={clearSector}
              style={{ padding: "9px 16px", borderRadius: 9, cursor: "pointer", background: "transparent", border: "1px solid rgba(239,68,68,0.25)", color: "#b06060", fontFamily: "'Montserrat', sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.14em" }}>{T.packClear}</button>
            <button onClick={resetAll}
              style={{ padding: "9px 16px", borderRadius: 9, cursor: "pointer", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: "#777", fontFamily: "'Montserrat', sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.14em" }}>{T.packDefaults}</button>
          </div>
          <button onClick={onClose}
            style={{ padding: "9px 24px", borderRadius: 9, cursor: "pointer", background: "linear-gradient(135deg, #d4af37, #b8963c)", border: "none", color: "#0a0a0a", fontFamily: "'Montserrat', sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.16em" }}>{T.packDone}</button>
        </div>
      </div>
    </div>
  , document.body);
}

// ── HAUPT-MODUL ──────────────────────────────────────────────────────────────
const RRG_T = {
  de: {
    title: "RELATIVE ROTATION", basis: "BASIS", noData: "KEINE DATEN", fetching: "LADE",
    symbols: "SYMBOLE", ranking: "ROTATION RANKING", titles: "TITEL",
    daily: "Täglich", weekly: "Wöchentlich", tails: "Tails", relative: "Relativ", absolute: "Absolut",
    packManager: "PACK MANAGER", reset: "Zurücksetzen", add: "+ HINZU",
    drillHint: "Sektor anklicken → Drilldown mit Holdings +", scrollZoom: "Scrollen = Zoom",
    market: "MARKT", allCountries: "ALLE LÄNDER",
    universe: "UNIVERSUM WÄHLEN", grpCore: "Basis", grpCountry: "Ländermärkte",
    drillHintCountry: "Land anklicken → Sektoren gegen den lokalen Leitindex",
    drillHintSector: "Sektor anklicken → Einzeltitel",
    tipTails: "Tails ein-/ausblenden", tipPack: "VisionX-Pack-Titel ein-/ausblenden",
    tipRemove: "Titel entfernen", tipZoomIn: "Vergrößern", tipZoomOut: "Verkleinern", tipZoomReset: "Zoom zurücksetzen",
    tipNorm: "Querschnitts-Normierung: jeder Titel gegen seine Peer-Group, spreizt das Feld über alle Quadranten",
    tipAbs: "Rohe RS-Performance gegen den Basiswert, 100 = Basis geschlagen, nachrechenbar",
    dragPan: "ZIEHEN ZUM VERSCHIEBEN", noDataFor: "Keine Daten",
    rateLimited: "Rate-Limit erreicht · nicht geladen",
    loadedOf: "geladen",
    history: "HISTORIE", animate: "▶ ABSPIELEN", pause: "⏸ PAUSE",
    memberDetail: "MEMBER DETAIL", tail: "Tail", quadrant: "Quadrant", price: "Kurs", chg: "Änderung",
    packTitle: "VSX PACK MANAGER", packSub: "Watchlist-Titel je Paket · lokal gespeichert",
    packEmpty: "— leer —", packClear: "PAKET LEEREN", packDefaults: "↺ STANDARD", packDone: "FERTIG",
    packName: "Voller Name · z.B. NVIDIA Corp. (optional)", periodsEnding: "PERIODEN BIS",
  },
  en: {
    title: "RELATIVE ROTATION", basis: "BASIS", noData: "NO DATA", fetching: "FETCHING",
    symbols: "SYMBOLS", ranking: "ROTATION RANKING", titles: "NAMES",
    daily: "Daily", weekly: "Weekly", tails: "Tails", relative: "Relative", absolute: "Absolute",
    packManager: "PACK MANAGER", reset: "Reset", add: "+ ADD",
    drillHint: "Click a sector → drilldown with holdings +", scrollZoom: "Scroll = zoom",
    market: "MARKET", allCountries: "ALL COUNTRIES",
    universe: "SELECT UNIVERSE", grpCore: "Core", grpCountry: "Country markets",
    drillHintCountry: "Click a country → sectors vs the local index",
    drillHintSector: "Click a sector → single names",
    tipTails: "Show/hide tails", tipPack: "Show/hide VisionX pack names",
    tipRemove: "Remove name", tipZoomIn: "Zoom in", tipZoomOut: "Zoom out", tipZoomReset: "Reset zoom",
    tipNorm: "Cross-sectional normalisation: each name against its peer group, spreads the field across all quadrants",
    tipAbs: "Raw RS performance vs the benchmark, 100 = matched the benchmark, directly verifiable",
    dragPan: "DRAG TO PAN", noDataFor: "No data",
    rateLimited: "Rate limit hit · not loaded",
    loadedOf: "loaded",
    history: "HISTORY", animate: "▶ ANIMATE", pause: "⏸ PAUSE",
    memberDetail: "MEMBER DETAIL", tail: "Tail", quadrant: "Quadrant", price: "Price", chg: "% Chg",
    packTitle: "VSX PACK MANAGER", packSub: "Watchlist names per pack · stored locally",
    packEmpty: "— empty —", packClear: "CLEAR PACK", packDefaults: "↺ DEFAULTS", packDone: "DONE",
    packName: "Full name · e.g. NVIDIA Corp. (optional)", periodsEnding: "PERIODS ENDING",
  },
};

export default function RRG({ lang = "de" }) {
  const T = RRG_T[lang] || RRG_T.de;
  const [presetId, setPresetId] = useState("sectors");
  const [drill, setDrill] = useState(null);
  const [country, setCountry] = useState(null);   // Ebene 2/3: EWG, INDA, …
  const [interval_, setInterval_] = useState("1d");
  const [tailLen, setTailLen] = useState(5);
  const [showTails, setShowTails] = useState(true);
  const [scaleMode, setScaleMode] = useState("norm");   // "norm" = gruppen-normiert, "abs" = rohe RS
  const [benchMode, setBenchMode] = useState("SECTOR");
  const [vsxPack, setVsxPack] = useState(true);
  const [pack, setPack] = useState(loadPack);
  const [names, setNames] = useState(loadNames);
  const [showManager, setShowManager] = useState(false);
  const [customAdd, setCustomAdd] = useState({});
  const [removed, setRemoved] = useState({});
  const [addInput, setAddInput] = useState("");
  const [sort, setSort] = useState({ key: "quad", dir: "asc" });
  const [raw, setRaw] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState([]);
  const [limited, setLimited] = useState([]);   // Chunks, die am Rate-Limit hängen blieben
  const [reloadKey, setReloadKey] = useState(0); // manueller Retry-Trigger
  const [hovered, setHovered] = useState(null);
  const [offset, setOffset] = useState(0);          // History-Scrub: 0 = aktuell
  const [playing, setPlaying] = useState(false);
  const [cmcUniverse, setCmcUniverse] = useState({});   // presetId → [{symbol,label,rank}]
  const [cmcMeta, setCmcMeta] = useState({});           // SYMBOL → CMC-Kennzahlen
  const [cmcError, setCmcError] = useState("");
  const [cryptoSector, setCryptoSector] = useState(null); // Krypto-Sektorfilter (null = alle)
  const [cryptoView, setCryptoView] = useState("sectors"); // "sectors" = Sektor-RRG, "coins" = Einzelcoins
  const cacheRef = useRef({});
  const retriedRef = useRef(new Set());   // Symbole, die schon einen 2. Versuch hatten

  // Universum von CoinMarketCap laden, sobald ein CMC-Preset gewählt wird
  useEffect(() => {
    const p = PRESETS.find(x => x.id === presetId);
    if (!p?.cmcLimit || cmcUniverse[presetId]) return;
    let alive = true;
    apiFetch(`/api/cmc?action=listings&limit=${p.cmcLimit}`)
      .then(r => r.json())
      .then(json => {
        if (!alive) return;
        if (json.error) { setCmcError(json.error); return; }
        setCmcError("");
        const meta = {};
        const members = (json.data || []).map(c => {
          meta[`${c.symbol}-USD`] = c;
          return { symbol: `${c.symbol}-USD`, label: c.symbol, rank: c.rank };
        });
        setCmcMeta(m => ({ ...m, ...meta }));
        setCmcUniverse(u => ({ ...u, [presetId]: members }));
      })
      .catch(e => alive && setCmcError(String(e.message)));
    return () => { alive = false; };
  }, [presetId]);

  const MAX_OFFSET = 60;

  useEffect(() => {
    try { localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify(pack)); } catch { /* private mode */ }
  }, [pack]);
  useEffect(() => {
    try { localStorage.setItem(NAMES_STORAGE_KEY, JSON.stringify(names)); } catch { /* private mode */ }
  }, [names]);

  // Animate: fließend via requestAnimationFrame (interpolierte Frames)
  useEffect(() => {
    if (!playing) return;
    let raf; let lastT = performance.now();
    const SPEED = 4; // Perioden pro Sekunde (−20%)
    const step = (now) => {
      const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
      setOffset(o => Math.max(0, o - dt * SPEED));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  useEffect(() => { if (playing && offset <= 0) setPlaying(false); }, [playing, offset]);

  const preset = PRESETS.find(p => p.id === presetId);

  // Länder-Drill: Ebene 1 Länder-ETFs → Ebene 2 Sektor-Composites → Ebene 3 Aktien
  const market = country ? MARKETS[country] : null;
  const countrySectors = useMemo(() => (country ? marketSectors(country) : EMPTY_ARR), [country]);
  const countryMembers = useMemo(() => (country ? marketMembers(country) : EMPTY_ARR), [country]);
  const countrySector = useMemo(
    () => (market && drill ? countrySectors.find(x => x.key === drill) || null : null),
    [market, drill, countrySectors]
  );

  // US-Pfad bleibt wie gehabt: drill ist dort direkt der SPDR-ETF
  const drillSector = (!market && drill) ? SECTORS.find(s => s.etf === drill) : null;

  const viewKey = [presetId, country, drill].filter(Boolean).join(":");

  // Lokaler Leitindex, sobald ein Land gewählt ist. Sonst Preset-Benchmark.
  // Ohne das misst man bei ausländischen Titeln zur Hälfte den Wechselkurs.
  // Liefert Yahoo den lokalen Leitindex nicht (falsches/abgeschaltetes Kürzel,
  // Drosselung), war bisher das GANZE Land leer: ohne Basis keine Punkte.
  // Dann misst das Land gegen seinen eigenen Länder-ETF (USD) — der kommt
  // zuverlässig und ist aus Ebene 1 meist schon im Cache.
  const benchMissing = Boolean(market && failed.includes(market.bench) && !raw[market.bench]);
  const benchSym = market
    ? (benchMissing ? country : market.bench)
    : (drill ? (benchMode === "SECTOR" ? drill : preset.bench) : preset.bench);
  const benchLabel = market
    ? (benchMissing ? `${country} · ETF (USD)` : market.benchLabel)
    : benchSym.replace("-USD", "");

  const universe = useMemo(() => {
    const rm = new Set(removed[viewKey] || []);
    const custom = customAdd[viewKey] || [];
    let base;
    if (market && drill) {
      // Ebene 3: Einzeltitel des gewählten Landessektors
      base = (countrySector?.members || []).map(h => {
        // Bei numerischen Tickern (Japan, Korea, Taiwan) sagt das Symbol nichts.
        // Sobald die API einen Klarnamen geliefert hat, steht der im Chart.
        const nm = names[h];
        const short = nm ? nm.replace(/\s+(Co|Corp|Corporation|Inc|Ltd|Limited|Holdings?|Group|AG|SA|SE|NV|PLC)\.?,?$/i, "").trim() : null;
        return { symbol: h, label: short ? short.slice(0, 18) : h.replace(/\.[A-Z]+$/, ""), name: nm || null, vsx: false };
      });
    } else if (market) {
      // Ebene 2: Sektor-Composites des Landes. Pseudo-Symbole wie "EWG#XLK",
      // die Reihen dazu entstehen weiter unten aus den Mitgliedskursen.
      base = countrySectors.map(sec => ({
        symbol: compositeId(country, sec.key), label: sec.key, name: sec.name, composite: true, vsx: false,
      }));
    } else if (drill) {
      const packTitles = vsxPack ? (pack[drill] || []) : [];
      base = [
        ...drillSector.holdings.filter(h => !packTitles.includes(h)).map(h => ({ symbol: h, label: h, vsx: false })),
        ...packTitles.map(w => ({ symbol: w, label: w.replace(/\.[A-Z]+$|-USD$/, ""), vsx: true })),
      ];
    } else if (preset.cmcLimit) {
      const packKey = preset.packKey;
      const packTitles = packKey && vsxPack ? (pack[packKey] || []) : [];
      const cmcMembers = cmcUniverse[preset.id] || [];
      const known = new Set(cmcMembers.map(m => m.symbol));
      base = [
        ...cmcMembers.map(m => ({ ...m, vsx: false })),
        ...packTitles.filter(w => !known.has(w)).map(w => ({ symbol: w, label: w.replace(/-USD$/, ""), vsx: true })),
      ];
    } else {
      const packKey = preset.packKey;
      const packTitles = packKey && vsxPack ? (pack[packKey] || []) : [];
      const memberSyms = new Set(preset.members.map(m => m.symbol));
      base = [
        ...preset.members.map(m => ({ ...m, vsx: false })),
        ...packTitles.filter(w => !memberSyms.has(w)).map(w => ({ symbol: w, label: w.replace(/\.[A-Z]+$|-USD$/, ""), vsx: true })),
      ];
    }
    const known = new Set(base.map(b => b.symbol));
    custom.forEach(c => { if (!known.has(c)) base.push({ symbol: c, label: c.replace("-USD", ""), vsx: false, custom: true }); });
    return base.filter(b => !rm.has(b.symbol) && b.symbol !== benchSym);
  }, [preset, drill, drillSector, market, country, countrySector, countrySectors, viewKey, customAdd, removed, benchSym, vsxPack, pack, cmcUniverse, names]);

  const neededSymbols = useMemo(() => {
    // Ein Composite ist kein abrufbares Symbol — statt seiner müssen die
    // Mitglieder geladen werden. Alles andere geht direkt an die API.
    const out = new Set([benchSym]);
    for (const u of universe) {
      if (u.composite) countryMembers.forEach(m => out.add(m));
      else out.add(u.symbol);
    }
    return [...out].filter(sym => !sym.includes("#"));
  }, [benchSym, universe, countryMembers]);

  const failedShown = useMemo(() => {
    const need = new Set([...neededSymbols, market?.bench].filter(Boolean));
    return failed.filter(s => need.has(s) && !raw[s]);
  }, [failed, neededSymbols, market, raw]);

  useEffect(() => {
    let alive = true;
    const missing = neededSymbols.filter(s => !cacheRef.current[s]);
    if (!missing.length) { setRaw({ ...cacheRef.current }); return; }
    setLoading(true); setError(""); setLimited([]);

    const mergeNames = n => {
      if (!n || !Object.keys(n).length) return;
      setNames(prev => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(n)) if (!next[k]) next[k] = v;
        return next;
      });
    };

    // onPartial: jeder erfolgreiche Chunk landet sofort im Cache und im Chart
    fetchHistories(missing, (partial, partialNames) => {
      if (!alive) return;
      Object.assign(cacheRef.current, partial);
      setRaw({ ...cacheRef.current });
      mergeNames(partialNames);
    })
      .then(async ({ data, failed: f, names: n, limited: l }) => {
        if (!alive) return;
        Object.assign(cacheRef.current, data);
        setRaw({ ...cacheRef.current });
        mergeNames(n);
        setLimited(l || []);

        // Zweiter Versuch für Fehlschläge: Yahoo drosselt Cloud-IPs zeitweise.
        // Die neue Symbolkombination ist auch ein neuer CDN-Schlüssel, der
        // Server holt also frisch statt eine gecachte Lücke auszuliefern.
        const again = f.filter(s => !retriedRef.current.has(s));
        let still = f.filter(s => retriedRef.current.has(s));
        if (again.length) {
          again.forEach(s => retriedRef.current.add(s));
          await sleep(2500);
          if (!alive) return;
          try {
            const r = await fetchHistories(again, (partial, pn) => {
              if (!alive) return;
              Object.assign(cacheRef.current, partial);
              setRaw({ ...cacheRef.current });
              mergeNames(pn);
            });
            if (!alive) return;
            Object.assign(cacheRef.current, r.data);
            setRaw({ ...cacheRef.current });
            mergeNames(r.names);
            still = still.concat(r.failed, r.limited || []);
          } catch { still = still.concat(again); }
        }
        // Fehlschläge sammeln statt überschreiben: sonst würde ein späterer
        // Lauf den fehlenden Leitindex "vergessen" und die Ersatz-Basis kippen
        setFailed(prev => [...new Set([...prev.filter(s => !cacheRef.current[s]), ...still])]);
      })
      .catch(e => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [neededSymbols, reloadKey]);

  const params = interval_ === "1wk"
    ? { window: 52,  momWindow: 13 }   // RS über 1 Jahr (X) vs. 1 Quartal (Y)
    : { window: 252, momWindow: 63 };  // dito auf Tagesbasis

  const benchSeries = useMemo(() => {
    const s = raw[benchSym];
    if (!s) return null;
    return interval_ === "1wk" ? toWeekly(s) : s;
  }, [raw, benchSym, interval_]);

  // Volle Serien je Symbol
  // Composites aus den geladenen Mitgliedskursen rechnen und wie normale
  // Reihen behandeln. Ab hier weiß der Rest des Moduls nichts mehr davon.
  const isCrypto = !!preset.cryptoSuffix && !drill && !market;
  const sectorsOf = useCallback(sym => cryptoSectorsOf(sym, cmcMeta[sym]?.tags), [cmcMeta]);
  const sectorView = isCrypto && cryptoView === "sectors";

  // ── KRYPTO-SEKTOREN ALS RRG-PUNKTE ──────────────────────────────────────
  // Jeder Sektor ist ein gleichgewichteter Index seiner Coins (tägliche
  // Durchschnittsrendite, wie bei den Länder-Sektoren) und läuft gegen BTC.
  // Mind. 2 Coins je Sektor, sonst ist es kein Sektor, sondern ein Einzelwert.
  const sectorUniverse = useMemo(() => {
    if (!sectorView) return null;
    const rm = new Set(removed[viewKey] || []);
    return CRYPTO_SECTORS.map(sec => {
      const members = universe.filter(u => sectorsOf(u.symbol).includes(sec.key)).map(u => u.symbol);
      if (members.length < 2) return null;
      return {
        symbol: compositeId("CRYPTO", sec.key), label: sec.label.toUpperCase(), sectorKey: sec.key,
        name: `${sec.label} · ${members.length} Coins, gleichgewichtet`, composite: true, members, color: sec.color, vsx: false,
      };
    }).filter(u => u && !rm.has(u.symbol));
  }, [sectorView, universe, sectorsOf, removed, viewKey]);

  const rawPlus = useMemo(() => {
    if (sectorUniverse) {
      const out = { ...raw };
      for (const u of sectorUniverse) {
        const series = buildComposite(u.members, raw);
        if (series) out[u.symbol] = series;
      }
      return out;
    }
    if (!market) return raw;
    const out = { ...raw };
    for (const sec of countrySectors) {
      const series = buildComposite(sec.members, raw);
      if (series) out[compositeId(country, sec.key)] = series;
    }
    return out;
  }, [raw, market, country, countrySectors, sectorUniverse]);

  const allFullItems = useMemo(() => {
    if (!benchSeries) return [];
    const prep = s => interval_ === "1wk" ? toWeekly(s) : s;
    return (sectorUniverse || universe).map((u, i) => {
      if (!rawPlus[u.symbol]) return null;
      const full = computeFull(prep(rawPlus[u.symbol]), benchSeries, params);
      if (!full) return null;
      const color = u.color || (u.vsx ? GOLD : (SECTOR_COLORS[u.symbol] || PALETTE[i % PALETTE.length]));
      return { ...u, color, full };
    }).filter(Boolean);
  }, [rawPlus, universe, sectorUniverse, interval_, benchSeries, params.window, params.momWindow]);

  // Sektorfilter: die Normierung ("Relativ") misst dann innerhalb des Sektors
  const fullItems = useMemo(
    () => (isCrypto && !sectorView && cryptoSector ? allFullItems.filter(it => sectorsOf(it.symbol).includes(cryptoSector)) : allFullItems),
    [allFullItems, isCrypto, sectorView, cryptoSector, sectorsOf]
  );

  // Sektor-Zählung über das geladene Universum (für die Filter-Pills)
  const sectorCounts = useMemo(() => {
    if (!isCrypto) return {};
    const out = {};
    for (const u of universe) for (const k of sectorsOf(u.symbol)) out[k] = (out[k] || 0) + 1;
    return out;
  }, [isCrypto, universe, sectorsOf]);


  // ── SKALIERUNG ───────────────────────────────────────────────────────────
  // "abs":  rohe RS-Performance (100 = Basiswert geschlagen) — nachrechenbar,
  //         aber schwankungsarme Defensivsektoren kleben am Mittelpunkt.
  // "norm": Querschnitts-Normierung je Zeitpunkt über alle Titel der Ansicht
  //         (z-Score × 3). Jeder Titel wird an seiner Peer-Group gemessen,
  //         dadurch spreizt sich das Feld und alle vier Quadranten werden
  //         bespielt. 100 = Gruppendurchschnitt.
  const scaledItems = useMemo(() => {
    if (scaleMode !== "norm" || fullItems.length < 3) return fullItems;
    const out = fullItems.map(it => ({
      ...it,
      full: { ...it.full, xs: it.full.xs.slice(), ys: it.full.ys.slice() },
    }));
    const buckets = new Map();
    fullItems.forEach((it, k) => it.full.ts.forEach((t, i) => {
      if (!buckets.has(t)) buckets.set(t, []);
      buckets.get(t).push([k, i]);
    }));

    // Log-Raum: RS-Performance ist multiplikativ und rechtsschief (ein Coin macht
    // +2000 %, der Rest bewegt sich um 100). ln() macht die Verteilung symmetrisch,
    // damit ein Ausreißer den Mittelwert nicht mehr wegzieht.
    const L = v => Math.log(Math.max(Number(v) || 1e-9, 1e-9) / 100);

    // Median + MAD statt Mittelwert + Stdev: beide sind gegen einzelne Extremwerte
    // immun. Ohne das frisst ein Titel wie ZEC die komplette Querschnitts-Varianz
    // und alle anderen kleben bei z≈0, also exakt auf der Mittellinie.
    const median = a => {
      const s = [...a].sort((p, q) => p - q);
      const h = s.length >> 1;
      return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
    };
    const robust = a => {
      const med = median(a);
      let scale = 1.4826 * median(a.map(v => Math.abs(v - med)));
      if (!(scale > 1e-9)) {                       // Fallback: Stdev, falls MAD = 0
        const m = a.reduce((p, q) => p + q, 0) / a.length;
        scale = Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length);
      }
      return [med, scale > 1e-9 ? scale : 1e-9];
    };

    // Clipping bei ±CLIP_Z: Extremwerte parken am Rand, statt die Skala zu sprengen
    const CLIP_Z = 3;
    const SPREAD = 3;                              // Skalenfaktor → 1σ = 3 Punkte
    const clip = z => Math.max(-CLIP_Z, Math.min(CLIP_Z, z));

    buckets.forEach(arr => {
      if (arr.length < 3) return;
      const xs = arr.map(([k, i]) => L(fullItems[k].full.xs[i]));
      const ys = arr.map(([k, i]) => L(fullItems[k].full.ys[i]));
      const [mx, sx] = robust(xs), [my, sy] = robust(ys);
      arr.forEach(([k, i], j) => {
        out[k].full.xs[i] = 100 + clip((xs[j] - mx) / sx) * SPREAD;
        out[k].full.ys[i] = 100 + clip((ys[j] - my) / sy) * SPREAD;
      });
    });
    return out;
  }, [fullItems, scaleMode]);

  // Anzeige-Tails am aktuellen (float-)Offset — interpoliert für smooth Animation
  const items = useMemo(() =>
    scaledItems.map(it => {
      const tail = tailAtFloat(it.full, offset, tailLen);
      return tail ? { ...it, tail } : null;
    }).filter(Boolean),
  [scaledItems, offset, tailLen]);

  // Feste, getrennte X/Y-Extents über die komplette scrubbare Range (kein Jiggle)
  const chartExt = useMemo(() => {
    // Extents über das 96. Perzentil statt über das Maximum: ein einzelner
    // Ausreißer soll nicht den ganzen Rest in einen Punkt zusammenquetschen.
    const dx = [], dy = [];
    scaledItems.forEach(it => {
      const len = it.full.xs.length;
      const start = Math.max(0, len - MAX_OFFSET - tailLen);
      for (let i = start; i < len; i++) {
        dx.push(Math.abs(it.full.xs[i] - 100));
        dy.push(Math.abs(it.full.ys[i] - 100));
      }
    });
    const pct = (a, p) => {
      if (!a.length) return 1.5;
      const s = [...a].sort((u, v) => u - v);
      return s[Math.min(s.length - 1, Math.floor(p * s.length))];
    };
    // Bei wenigen Punkten (z. B. Krypto-Sektoren) ist jeder einzelne wichtig —
    // dann das volle Maximum, sonst klebt ein Sektor am Rand
    const q = scaledItems.length < 15 ? 1 : 0.96;
    return {
      x: Math.max(1.5, pct(dx, q)) * 1.15,
      y: Math.max(1.5, pct(dy, q)) * 1.15,
    };
  }, [scaledItems, tailLen]);

  const sorted = useMemo(() => {
    const arr = [...items];
    const head = it => it.tail[it.tail.length - 1];
    const dist = it => { const h = head(it); return Math.hypot(h.x - 100, h.y - 100); };
    const cmp = {
      alpha: (a, b) => a.label.localeCompare(b.label),
      quad:  (a, b) => (QUAD_ORDER[quadrantOf(head(a).x, head(a).y)] - QUAD_ORDER[quadrantOf(head(b).x, head(b).y)]) || (dist(b) - dist(a)),
      rsr:   (a, b) => head(a).x - head(b).x,
      rsm:   (a, b) => head(a).y - head(b).y,
    }[sort.key];
    arr.sort(cmp);
    if (sort.dir === "desc" && sort.key !== "quad") arr.reverse();
    return arr;
  }, [items, sort]);

  const setSortKey = key => setSort(s => s.key === key
    ? { key, dir: s.dir === "desc" ? "asc" : "desc" }
    : { key, dir: key === "alpha" || key === "quad" ? "asc" : "desc" });

  const addSymbol = () => {
    let sym = addInput.trim().toUpperCase();
    if (!sym) return;
    if (preset.cryptoSuffix && !drill && !sym.includes("-")) sym = `${sym}-USD`;
    setCustomAdd(p => ({ ...p, [viewKey]: [...new Set([...(p[viewKey] || []), sym])] }));
    setRemoved(p => ({ ...p, [viewKey]: (p[viewKey] || []).filter(s => s !== sym) }));
    setAddInput("");
  };
  const removeSymbol = sym =>
    setRemoved(p => ({ ...p, [viewKey]: [...new Set([...(p[viewKey] || []), sym])] }));
  const resetView = () => {
    setRemoved(p => ({ ...p, [viewKey]: [] }));
    setCustomAdd(p => ({ ...p, [viewKey]: [] }));
  };
  const hasEdits = (removed[viewKey] || []).length > 0 || (customAdd[viewKey] || []).length > 0;

  const headDate = items[0]?.tail?.[items[0].tail.length - 1]?.t;

  // ── STYLES ─────────────────────────────────────────────────────────────────
  const glass = panel();
  const pill = (active) => btnGhost(active);
  const divider = { width: 1, height: 24, background: "linear-gradient(180deg, transparent, rgba(212,175,55,0.35), transparent)" };
  const th = (key, label, align = "left") => (
    <th onClick={() => setSortKey(key)}
      style={{ padding: "6px 9px", textAlign: align, cursor: "pointer", userSelect: "none", color: sort.key === key ? "#f8e49b" : "#555", transition: "color 0.2s" }}>
      {label}{sort.key === key ? (sort.dir === "desc" ? " ▾" : " ▴") : ""}
    </th>
  );

  return (
    <div style={{ position: "relative", overflow: "hidden", minHeight: "calc(100vh - 76px)" }}>
      {/* AMBIENT */}
      <Ambient tint="rgba(99,182,255,0.03)" />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1840, margin: "0 auto", padding: "20px 30px 50px" }}>
        {/* TITELZEILE */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 16, marginBottom: 12 }}>
          <div>
            <div style={{ ...overline(C.goldDim), marginBottom: 7 }}>VisionX Analytics</div>
            <div style={{ ...displayTitle(31) }}>{T.title}</div>
          </div>
          <div style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.28em", color: "#b99c64", textTransform: "uppercase" }}>
            {market
              ? `${market.code} · ${drill ? `${drill} · ${SECTOR_LABELS[drill]}` : (lang === "en" ? market.nameEn : market.name)}`
              : drill ? `${drill} · ${drillSector.name}`
              : sectorView ? `${preset.label} · SEKTOREN`
              : isCrypto && cryptoSector ? `${preset.label} · ${SECTOR_BY_KEY[cryptoSector]?.label || cryptoSector}`
              : preset.label}
          </div>
          {headDate && (
            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9.5, color: "#555", letterSpacing: "0.1em" }}>
              {tailLen} {interval_ === "1wk" ? "WEEKS" : "DAYS"} ENDING {fmtDate(headDate).toUpperCase()}
            </div>
          )}
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#555", letterSpacing: "0.1em" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: GOLD, boxShadow: `0 0 8px ${GOLD}` }} />
            {T.basis} <span style={{ color: "#f8e49b" }}>{benchLabel}</span>
          </div>
        </div>

        {/* UNIVERSUM — ein Auswahlfeld statt Buttonreihe plus Dropdown */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 9, marginBottom: 8 }}>
          <Dropdown value={country ? `c:${country}` : presetId} placeholder={T.universe} width={252} search
            options={[
              ...PRESETS.map(p => ({ value: p.id, label: p.label, group: T.grpCore })),
              ...Object.entries(MARKETS).map(([etf, m]) => ({
                value: `c:${etf}`, code: m.code,
                label: lang === "en" ? m.nameEn : m.name,
                hint: m.benchLabel, group: T.grpCountry,
                tag: m.coverage === "core" ? "CORE" : null, tagColor: "#7a6a3a",
              })),
            ]}
            onChange={v => {
              setDrill(null); setHovered(null); setOffset(0); setPlaying(false); setCryptoSector(null); setCryptoView("sectors");
              if (v && v.startsWith("c:")) { setPresetId("countries"); setCountry(v.slice(2)); }
              else { setPresetId(v); setCountry(null); }
            }} />
          <div style={{ flex: 1 }} />
          <button onClick={() => setShowManager(true)}
            style={{ ...pill(false), display: "flex", alignItems: "center", gap: 7, color: "#b99c64", borderColor: "rgba(212,175,55,0.25)" }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(212,175,55,0.55)"; e.currentTarget.style.color = "#f8e49b"; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(212,175,55,0.25)"; e.currentTarget.style.color = "#b99c64"; }}>
            <span style={{ fontSize: 8 }}>◆</span> {T.packManager}
          </button>
        </div>
        {/* SEKTOREN DES LANDES */}
        {country && (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 10 }}>
            {countrySectors.map(sec => (
              <button key={sec.key} title={`${sec.name} · ${sec.members.length}`}
                style={{ ...pill(drill === sec.key), padding: "6.5px 12px", fontSize: 9, letterSpacing: "0.12em",
                  color: drill === sec.key ? "#f8e49b" : (SECTOR_COLORS[sec.key] ? `${SECTOR_COLORS[sec.key]}aa` : "#777") }}
                onClick={() => { setDrill(d => d === sec.key ? null : sec.key); setHovered(null); setOffset(0); setPlaying(false); }}>
                {sec.key}
              </button>
            ))}
            <div style={divider} />
            <button className="vsx-btn" style={{ ...pill(false), fontSize: 9 }}
              onClick={() => { setCountry(null); setDrill(null); setOffset(0); setPlaying(false); }}>
              ← {T.allCountries}
            </button>
          </div>
        )}

        {isCrypto && Object.keys(sectorCounts).length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 10 }}>
            <button className="vsx-btn" style={{ ...pill(sectorView), padding: "6.5px 12px", fontSize: 9, letterSpacing: "0.12em", display: "flex", alignItems: "center", gap: 6 }}
              title="Sektoren als gleichgewichtete Indizes gegen BTC"
              onClick={() => { setCryptoView("sectors"); setCryptoSector(null); setHovered(null); }}>
              <span style={{ fontSize: 8 }}>◆</span> SEKTOREN
            </button>
            <div style={divider} />
            <button className="vsx-btn" style={{ ...pill(!sectorView && !cryptoSector), padding: "6.5px 12px", fontSize: 9, letterSpacing: "0.12em" }}
              onClick={() => { setCryptoView("coins"); setCryptoSector(null); setHovered(null); }}>
              ALLE COINS <span style={{ fontFamily: F.mono, fontSize: 8, color: "#666", marginLeft: 4 }}>{universe.length}</span>
            </button>
            {CRYPTO_SECTORS.filter(sec => sectorCounts[sec.key]).map(sec => (
              <button key={sec.key} className="vsx-btn" title={`${sec.label}: Coins des Sektors`}
                style={{ ...pill(!sectorView && cryptoSector === sec.key), padding: "6.5px 12px", fontSize: 9, letterSpacing: "0.12em",
                  color: !sectorView && cryptoSector === sec.key ? "#f8e49b" : `${sec.color}cc` }}
                onClick={() => { setCryptoView("coins"); setCryptoSector(c => (!sectorView && c === sec.key ? null : sec.key)); setHovered(null); }}>
                {sec.label}
                <span style={{ fontFamily: F.mono, fontSize: 8, color: "#666", marginLeft: 5 }}>{sectorCounts[sec.key]}</span>
              </button>
            ))}
          </div>
        )}

        {presetId === "sectors" && (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginBottom: 10 }}>
            {SECTORS.map(s => (
              <button key={s.etf} title={s.name}
                style={{ ...pill(drill === s.etf), padding: "6.5px 12px", fontSize: 9, letterSpacing: "0.12em",
                  color: drill === s.etf ? "#f8e49b" : (SECTOR_COLORS[s.etf] ? `${SECTOR_COLORS[s.etf]}aa` : "#777") }}
                onClick={() => { setDrill(d => d === s.etf ? null : s.etf); setBenchMode("SECTOR"); setHovered(null); setOffset(0); setPlaying(false); }}>
                {s.etf}
              </button>
            ))}
          </div>
        )}

        {/* CONTROLS */}
        <div className="vsx-lift" style={{ ...glass, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 11, padding: "11px 16px", marginBottom: 14 }}>
          <button onClick={() => { if (playing) { setPlaying(false); } else { setOffset(o => o > 0 ? o : MAX_OFFSET); setPlaying(true); } }}
            style={{ ...pill(playing), display: "flex", alignItems: "center", gap: 8, background: playing ? "linear-gradient(135deg, rgba(212,175,55,0.2), rgba(212,175,55,0.09))" : "linear-gradient(135deg, #d4af37, #b8963c)", color: playing ? "#f8e49b" : "#0a0a0a", border: "1px solid rgba(212,175,55,0.6)" }}>
            {playing ? T.pause : T.animate}
          </button>
          <span style={{ fontSize: 9, letterSpacing: "0.18em", color: "#888", fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}>{T.history}</span>
          <input type="range" min={0} max={MAX_OFFSET} value={MAX_OFFSET - Math.round(offset)}
            onChange={e => { setPlaying(false); setOffset(MAX_OFFSET - +e.target.value); }}
            style={{ width: 150, accentColor: GOLD }} />
          {offset > 0 && (
            <span style={{ fontSize: 9.5, color: "#f8e49b", fontFamily: "'DM Mono', monospace", letterSpacing: "0.08em" }}>−{Math.round(offset)}{interval_ === "1wk" ? "W" : "D"}</span>
          )}
          <div style={divider} />
          <button className="vsx-btn" style={pill(interval_ === "1d")} onClick={() => { setInterval_("1d"); setOffset(0); setPlaying(false); }}>{T.daily}</button>
          <button className="vsx-btn" style={pill(interval_ === "1wk")} onClick={() => { setInterval_("1wk"); setOffset(0); setPlaying(false); }}>{T.weekly}</button>
          <div style={divider} />
          <span style={{ fontSize: 9, letterSpacing: "0.2em", color: "#888", fontFamily: "'Montserrat', sans-serif", fontWeight: 700 }}>
            TAIL <span style={{ color: "#f8e49b" }}>{tailLen}</span>{interval_ === "1wk" ? "W" : "D"}
          </span>
          <input type="range" min={3} max={10} value={tailLen} onChange={e => setTailLen(+e.target.value)}
            style={{ width: 100, accentColor: GOLD }} />
          <button className="vsx-btn" style={pill(showTails)} onClick={() => setShowTails(v => !v)} title={T.tipTails}>{T.tails}</button>
          <div style={divider} />
          <button className="vsx-btn" style={pill(scaleMode === "norm")} onClick={() => setScaleMode("norm")}
            title={T.tipNorm}>{T.relative}</button>
          <button className="vsx-btn" style={pill(scaleMode === "abs")} onClick={() => setScaleMode("abs")}
            title={T.tipAbs}>{T.absolute}</button>
          {drill && !market && (
            <>
              <div style={divider} />
              <button className="vsx-btn" style={pill(benchMode === "SECTOR")} onClick={() => setBenchMode("SECTOR")}>vs {drill}</button>
              <button className="vsx-btn" style={pill(benchMode === "TOP")} onClick={() => setBenchMode("TOP")}>vs {preset.bench}</button>
            </>
          )}
          {(drill || preset.packKey) && (
            <>
              <div style={divider} />
              <button onClick={() => setVsxPack(v => !v)} title={T.tipPack}
                style={{ ...pill(vsxPack), display: "flex", alignItems: "center", gap: 7,
                  color: vsxPack ? GOLD : "#777",
                  textShadow: vsxPack ? "0 0 10px rgba(212,175,55,0.5)" : "none" }}>
                <span style={{ fontSize: 8 }}>◆</span> VSX PACK
                {vsxPack && (pack[drill || preset.packKey] || []).length > 0 && (
                  <span style={{ fontSize: 8, color: "#b99c64" }}>{(pack[drill || preset.packKey] || []).length}</span>
                )}
              </button>
            </>
          )}
          <div style={divider} />
          <input value={addInput} onChange={e => setAddInput(e.target.value.toUpperCase())}
            onKeyDown={e => e.key === "Enter" && addSymbol()}
            placeholder={preset.cryptoSuffix && !drill ? "z.B. PEPE" : "z.B. NVDA"}
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)", color: "#f8e49b", fontFamily: "'Bebas Neue', sans-serif", fontSize: 16, letterSpacing: "0.12em", padding: "8px 14px", borderRadius: 10, outline: "none", width: 105, textTransform: "uppercase" }}
            onFocus={e => e.currentTarget.style.borderColor = "rgba(212,175,55,0.5)"}
            onBlur={e => e.currentTarget.style.borderColor = "rgba(255,255,255,0.09)"} />
          <button className="vsx-btn" style={{ ...pill(true), padding: "9px 15px" }} onClick={addSymbol}>{T.add}</button>
          {hasEdits && (
            <button className="vsx-btn" style={{ ...pill(false), color: "#777" }} onClick={resetView}>↺ {T.reset}</button>
          )}
          {loading && <span style={{ marginLeft: "auto", fontSize: 10, color: GOLD, fontFamily: "'DM Mono', monospace", letterSpacing: "0.14em" }}>LOADING…</span>}
        </div>

        {error && (
          <div className="vsx-lift" style={{ ...glass, borderColor: "rgba(239,68,68,0.35)", padding: "14px 18px", marginBottom: 14, fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#f87171" }}>
            {error}
          </div>
        )}
        {cmcError && (
          <div className="vsx-lift" style={{ ...glass, borderColor: "rgba(250,204,21,0.25)", padding: "10px 16px", marginBottom: 12,
            display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <span style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 8, fontWeight: 700, letterSpacing: "0.18em", color: "#facc15" }}>COINMARKETCAP</span>
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#8f8f8f" }}>{cmcError}</span>
            <span style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 9, color: "#5a5a5a" }}>
              CMC_KEY in den Vercel Environment Variables setzen
            </span>
          </div>
        )}
        {limited.length > 0 && !error && (
          <div className="vsx-lift" style={{ ...glass, borderColor: "rgba(250,204,21,0.30)", padding: "10px 16px", marginBottom: 12,
            display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <span style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 8, fontWeight: 700, letterSpacing: "0.18em", color: "#facc15" }}>
              {T.rateLimited}
            </span>
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#8f8f8f" }}>
              {items.length}/{universe.length} {T.loadedOf} · {limited.length}× 429
            </span>
            <button className="vsx-btn" style={{ ...pill(false), fontSize: 9 }} onClick={() => { cacheRef.current = {}; retriedRef.current = new Set(); setFailed([]); setRaw({}); setLimited([]); setReloadKey(k => k + 1); }}>
              ↻ RETRY
            </button>
          </div>
        )}
        {(failedShown.length > 0 || benchMissing) && !error && (
          <div style={{ fontSize: 10, color: "#666", fontFamily: "'DM Mono', monospace", marginBottom: 10 }}>
            {benchMissing && <span style={{ color: "#b08d3a" }}>{market.bench} {lang === "en" ? "returned no data → base" : "ohne Daten → Basis"}: {country} ETF (USD) · </span>}
            {T.noDataFor}: {failedShown.join(", ")}
          </div>
        )}

        {/* BENCH-CHART + RRG + RANKING */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "stretch", marginBottom: 16 }}>
          <div className="vsx-lift" style={{ ...glass, padding: "12px 14px 4px", flex: "1 1 760px", minWidth: 360 }}>
            {benchSeries && benchSeries.length > 10 && (
              <div style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", marginBottom: 6 }}>
                <BenchChart series={benchSeries.slice(-Math.min(benchSeries.length, MAX_OFFSET + tailLen))}
                  label={benchLabel} offset={offset} tailLen={tailLen} maxOffset={MAX_OFFSET}
                  onScrub={(o) => { setPlaying(false); setOffset(o); }} />
              </div>
            )}
            {items.length > 0 ? (
              <RRGChart key={viewKey + interval_} items={items} hovered={hovered} setHovered={setHovered} tailLen={tailLen} ext={chartExt} showTails={showTails} T={T}
                xLabel={scaleMode === "norm" ? "RELATIVE STRENGTH · 1 YEAR (PEER-NORMALISED) →" : "RS vs BASIS · 1 YEAR →"}
                yLabel={scaleMode === "norm" ? "RELATIVE STRENGTH · 1 QUARTER (PEER-NORMALISED) →" : "RS vs BASIS · 1 QUARTER →"}
                onNodeClick={
                  sectorView
                    ? (it) => { setCryptoView("coins"); setCryptoSector(it.sectorKey); setHovered(null); setOffset(0); setPlaying(false); }
                  // Länderpfad: erst ins Land, dann in den Sektor
                  : preset.country && !country
                    ? (it) => { if (!hasMarket(it.symbol)) return;
                        setCountry(it.symbol); setDrill(null); setHovered(null); setOffset(0); setPlaying(false); }
                  : preset.country && country && !drill
                    ? (it) => { const sec = it.symbol.split("#")[1];
                        if (sec) { setDrill(sec); setHovered(null); setOffset(0); setPlaying(false); } }
                  : preset.drillable && !preset.country && !drill
                    ? (it) => { setDrill(it.symbol); setBenchMode("SECTOR"); setHovered(null); setOffset(0); setPlaying(false); }
                  : null} />
            ) : !loading && !error ? (
              <div style={{ padding: 110, textAlign: "center", fontFamily: "'Bebas Neue', sans-serif", fontSize: 17, letterSpacing: "0.3em", color: "#262626" }}>{T.noData}</div>
            ) : (
              <div style={{ padding: 110, textAlign: "center", fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: "0.22em", color: "#3d3d3d" }}>{T.fetching} {neededSymbols.length} {T.symbols}…</div>
            )}
            {items.length > 0 && sectorView && (
              <div style={{ textAlign: "center", fontSize: 8.5, color: "#4d4d4d", letterSpacing: "0.2em", fontFamily: "'Montserrat', sans-serif", fontWeight: 600, textTransform: "uppercase", padding: "4px 0 8px" }}>
                Klick auf einen Sektor → seine Coins · Sektor = gleichgewichteter Index vs {benchLabel} · {T.scrollZoom}
              </div>
            )}
            {items.length > 0 && !sectorView && (preset.country ? (country ? !drill : true) : (preset.drillable && !drill)) && (
              <div style={{ textAlign: "center", fontSize: 8.5, color: "#4d4d4d", letterSpacing: "0.2em", fontFamily: "'Montserrat', sans-serif", fontWeight: 600, textTransform: "uppercase", padding: "4px 0 8px" }}>
                {preset.country ? (country ? T.drillHintSector : T.drillHintCountry) : T.drillHint}
                {!preset.country && <> <span style={{ color: GOLD }}>VSX Pack</span></>} · {T.scrollZoom}
              </div>
            )}
          </div>

          {/* RANKING rechts */}
          <div className="vsx-lift" style={{ ...glass, padding: "16px 16px 12px", flex: "1 1 360px", minWidth: 320, maxWidth: 480, maxHeight: 760, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 11 }}>
              <span style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 15, letterSpacing: "0.2em", color: "#fdfdfd" }}>{T.ranking}</span>
              <span style={{ fontSize: 8, color: "#4a4a4a", letterSpacing: "0.16em", fontFamily: "'Montserrat', sans-serif", fontWeight: 600 }}>{items.length} {T.titles}</span>
            </div>
            <div style={{ overflowY: "auto", flex: 1, marginRight: -6, paddingRight: 6 }}>
              <table className="vsx-table" style={{ width: "100%", borderCollapse: "collapse", fontFamily: "'DM Mono', monospace", fontSize: 10.5 }}>
                <thead style={{ position: "sticky", top: 0, background: "rgba(20,20,20,0.96)", backdropFilter: "blur(8px)", zIndex: 2 }}>
                  <tr style={{ ...tableHead }}>
                    {th("alpha", "Symbol")}
                    {th("quad", "Quad")}
                    {th("rsr", "RS-L", "right")}
                    {th("rsm", "RS-S", "right")}
                    <th style={{ width: 22 }} />
                  </tr>
                </thead>
                <tbody>
                  {sorted.map(it => {
                    const h = it.tail[it.tail.length - 1];
                    const q = quadrantOf(h.x, h.y);
                    return (
                      <tr key={it.symbol}
                        onMouseEnter={() => setHovered(it.symbol)} onMouseLeave={() => setHovered(null)}
                        style={{ borderTop: "1px solid rgba(255,255,255,0.05)", background: hovered === it.symbol ? "rgba(212,175,55,0.07)" : "transparent", transition: "background 0.15s" }}>
                        <td style={{ padding: "7px 8px", color: it.vsx ? "#f8e49b" : "#e8e8e8", fontWeight: it.vsx ? 700 : 400, whiteSpace: "nowrap" }}>
                          <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: it.color, marginRight: 8, boxShadow: it.vsx ? `0 0 6px ${GOLD}` : "none" }} />
                          {it.label}
                          {it.vsx && <span style={{ marginLeft: 6, fontSize: 6.5, color: "#8a7440", letterSpacing: "0.12em" }}>◆</span>}
                          {it.custom && <span style={{ marginLeft: 6, fontSize: 6.5, color: "#666", letterSpacing: "0.1em" }}>ADD</span>}
                        </td>
                        <td style={{ padding: "7px 7px" }}>
                          <span title={q} style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, background: `${QUAD_COLOR[q]}cc`, boxShadow: `0 0 6px ${QUAD_COLOR[q]}55` }} />
                        </td>
                        <td style={{ padding: "7px 8px", textAlign: "right", color: h.x >= 100 ? "#22c55e" : "#ef4444" }}>{h.x.toFixed(2)}</td>
                        <td style={{ padding: "7px 8px", textAlign: "right", color: h.y >= 100 ? "#22c55e" : "#ef4444" }}>{h.y.toFixed(2)}</td>
                        <td style={{ padding: "7px 3px", textAlign: "center" }}>
                          <button onClick={() => removeSymbol(it.symbol)} title={T.tipRemove}
                            style={{ background: "none", border: "none", color: "#3a3a3a", cursor: "pointer", fontSize: 10, padding: 2, transition: "color 0.15s" }}
                            onMouseEnter={e => e.currentTarget.style.color = "#ef4444"}
                            onMouseLeave={e => e.currentTarget.style.color = "#3a3a3a"}>✕</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* DETAIL-TABELLE (StockCharts-Style) */}
        {items.length > 0 && (
          <div className="vsx-lift" style={{ ...glass, padding: "18px 20px 14px" }}>
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 15, letterSpacing: "0.2em", color: "#fdfdfd", marginBottom: 12 }}>
              {T.memberDetail}
            </div>
            <table className="vsx-table" style={{ width: "100%", borderCollapse: "collapse", fontFamily: "'DM Mono', monospace", fontSize: 11 }}>
              <thead>
                <tr style={{ ...tableHead }}>
                  <th style={{ padding: "6px 9px", textAlign: "left", color: "#555" }}>Tail</th>
                  {th("alpha", "Symbol")}
                  <th style={{ padding: "6px 9px", textAlign: "left", color: "#555" }}>Name</th>
                  {th("quad", "Quadrant")}
                  {th("rsr", "RS long", "right")}
                  {th("rsm", "RS short", "right")}
                  <th style={{ padding: "6px 9px", textAlign: "right", color: "#555" }}>Price</th>
                  <th style={{ padding: "6px 9px", textAlign: "right", color: "#555" }}>% Chg ({tailLen}{interval_ === "1wk" ? "W" : "D"})</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(it => {
                  const h = it.tail[it.tail.length - 1];
                  const q = quadrantOf(h.x, h.y);
                  const dist = Math.hypot(h.x - 100, h.y - 100);
                  const end = it.full.xs.length - 1 - Math.round(offset);
                  const start = Math.max(0, end - tailLen + 1);
                  const price = it.full.px[end];
                  const chg = it.full.px[start] ? (price / it.full.px[start] - 1) * 100 : null;
                  return (
                    <tr key={it.symbol}
                      onMouseEnter={() => setHovered(it.symbol)} onMouseLeave={() => setHovered(null)}
                      style={{ borderTop: "1px solid rgba(255,255,255,0.05)", background: hovered === it.symbol ? "rgba(212,175,55,0.07)" : `${QUAD_COLOR[q]}08`, transition: "background 0.15s" }}>
                      <td style={{ padding: "8px 9px", width: 90 }}>
                        <div style={{ width: Math.min(80, 10 + dist * 16), height: 8, borderRadius: 3, background: `linear-gradient(90deg, ${QUAD_COLOR[q]}44, ${QUAD_COLOR[q]}cc)` }} />
                      </td>
                      <td style={{ padding: "8px 9px", color: it.vsx ? "#f8e49b" : "#e8e8e8", fontWeight: it.vsx ? 700 : 400, whiteSpace: "nowrap" }}>
                        <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", background: it.color, marginRight: 8, boxShadow: it.vsx ? `0 0 6px ${GOLD}` : "none" }} />
                        {it.label}
                        {it.vsx && <span style={{ marginLeft: 6, fontSize: 6.5, color: "#8a7440", letterSpacing: "0.12em" }}>◆ VSX</span>}
                      </td>
                      <td style={{ padding: "8px 9px", color: "#8f8f8f", fontFamily: "'Montserrat', sans-serif", fontSize: 10.5, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {names[it.symbol] || NAME_DEFAULTS[it.symbol] || it.name || "—"}
                      </td>
                      <td style={{ padding: "8px 9px" }}>
                        <span style={{ fontSize: 8, letterSpacing: "0.12em", fontFamily: "'Montserrat', sans-serif", fontWeight: 700, color: QUAD_COLOR[q], background: `${QUAD_COLOR[q]}14`, border: `1px solid ${QUAD_COLOR[q]}30`, padding: "2.5px 9px", borderRadius: 20 }}>{q}</span>
                      </td>
                      <td style={{ padding: "8px 9px", textAlign: "right", color: h.x >= 100 ? "#22c55e" : "#ef4444" }}>{h.x.toFixed(2)}</td>
                      <td style={{ padding: "8px 9px", textAlign: "right", color: h.y >= 100 ? "#22c55e" : "#ef4444" }}>{h.y.toFixed(2)}</td>
                      <td style={{ padding: "8px 9px", textAlign: "right", color: "#c9c9c9" }}>{price != null ? price.toLocaleString("en-US", { maximumFractionDigits: price < 1 ? 6 : 2 }) : "—"}</td>
                      <td style={{ padding: "8px 9px", textAlign: "right", color: chg == null ? "#555" : chg >= 0 ? "#22c55e" : "#ef4444" }}>
                        {chg == null ? "—" : `${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: 16, fontSize: 8.5, color: "#3a3a3a", fontFamily: "'Montserrat', sans-serif", letterSpacing: "0.06em", lineHeight: 1.9 }}>
          Direct relative strength vs benchmark · X = RS performance over {params.window} periods, Y = over {params.momWindow} periods. {scaleMode === "norm" ? "Relative mode: cross-sectionally normalised against the peer group each period (100 = group average), so low-volatility sectors stay readable." : "Absolute mode: 100 = matched the benchmark over that period — values are directly verifiable."} Not investment advice.
        </div>
      </div>

      {showManager && <PackManager pack={pack} setPack={setPack} names={names} setNames={setNames} onClose={() => setShowManager(false)} T={T} />}
    </div>
  );
}
