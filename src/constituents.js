// ═════════════════════════════════════════════════════════════════════════════
//  VISIONX ANALYTICS · INDEX-KONSTITUENTEN
//  S&P 500 nach GICS-Sektoren (SPDR-Zuordnung), DAX 40 und MDAX.
//  Stand: 2. Dezember 2026 — Indexänderungen hier pflegen, alle Module ziehen daraus.
//
//  Quellen: S&P 500 = S&P DJI-Mitgliedschaft laut github.com/datasets/
//  s-and-p-500-companies (5.11.2026) plus SharkNinja für AES (2.12.2026).
//  DAX/MDAX = STOXX-Reviews März/Juni/September 2026 + ao. Anpassungen.
// ═════════════════════════════════════════════════════════════════════════════

export const SPX_BY_SECTOR = {
  XLK: [
    "AAPL","MSFT","NVDA","AVGO","ORCL","CRM","AMD","ADBE","ACN","CSCO","IBM","TXN","QCOM","NOW","INTU",
    "AMAT","MU","LRCX","ADI","KLAC","PANW","SNPS","CDNS","ANET","APH","MSI","ROP","ADSK","FTNT","NXPI",
    "MCHP","TEL","IT","GLW","HPQ","DELL","WDC","STX","HPE","KEYS","ON","TDY","TER","ZBRA","NTAP",
    "JBL","FSLR","TYL","PTC","CDW","GDDY","AKAM","SWKS","MPWR","TRMB","SMCI","VRSN","FICO","CTSH","GEN",
    "INTC","CIEN","COHR","CRWD","DDOG","P","FFIV","FLEX","LITE","MRVL","OKTA","PLTR","Q","SNDK","TWLO",
    "WDAY",
  ],
  XLF: [
    "BRK-B","JPM","V","MA","BAC","WFC","GS","MS","SPGI","AXP","BLK","C","SCHW","CB","PGR",
    "ICE","CME","AON","USB","PNC","AJG","COF","TFC","AFL","TRV","ALL","MET","PRU","AMP","FIS",
    "STT","NTRS","RJF","WTW","HIG","CINF","BRO","MTB","FITB","HBAN","RF","CFG","KEY","SYF","NDAQ",
    "MCO","MSCI","CBOE","ACGL","GL","AIZ","L","PFG","IVZ","BEN","TROW","WRB","EG","JKHY","ERIE",
    "AIG","APO","ARES","BX","XYZ","BNY","COIN","CPAY","FDS","FISV","GPN","IBKR","KKR","MRSH","PYPL",
    "HOOD",
  ],
  XLV: [
    "LLY","UNH","JNJ","ABBV","MRK","TMO","ABT","AMGN","ISRG","PFE","DHR","BMY","GILD","CVS","MDT",
    "VRTX","REGN","ZTS","BSX","SYK","CI","ELV","HCA","MCK","COR","CAH","BDX","A","EW","IQV",
    "RMD","MTD","WST","ZBH","BAX","DXCM","IDXX","STE","CNC","VTRS","TECH","CRL","PODD","GEHC","SOLV",
    "RVTY","LH","DGX","UHS","HSIC","BIIB","INCY","ALGN","COO","DVA","HUM","ILMN","MRNA","VEEV","WAT",
  ],
  XLY: [
    "AMZN","TSLA","HD","MCD","BKNG","LOW","TJX","NKE","SBUX","CMG","ORLY","MAR","GM","F","DHI",
    "ROST","AZO","YUM","LEN","ABNB","HLT","RCL","CCL","NCLH","LVS","WYNN","MGM","DRI","DPZ","EBAY",
    "EXPE","GRMN","GPC","APTV","TSCO","ULTA","NVR","PHM","TPR","RL","DECK","BBY","WSM","CVNA","DASH",
    "HAS","LULU","SN",
  ],
  XLP: [
    "PG","COST","WMT","KO","PEP","PM","MDLZ","MO","CL","TGT","KMB","GIS","STZ","SYY","KHC",
    "HSY","ADM","DG","DLTR","KR","CHD","MKC","CLX","SJM","HRL","TSN","BG","EL","MNST","KDP",
    "BF-B","CASY","VYLR",
  ],
  XLE: [
    "XOM","CVX","COP","WMB","EOG","SLB","PSX","MPC","KMI","OKE","VLO","HAL","BKR","OXY","DVN",
    "FANG","TRGP","EQT","APA","EXE","TPL",
  ],
  XLI: [
    "GE","CAT","UBER","RTX","HON","UNP","ETN","BA","DE","LMT","ADP","UPS","CSX","NOC","EMR",
    "GD","FDX","NSC","WM","ITW","PH","MMM","TT","CARR","JCI","CMI","PCAR","ROK","AME","OTIS",
    "IR","FAST","GWW","VRSK","EFX","URI","PAYX","CPRT","ODFL","LHX","TDG","AXON","HWM","DAL","UAL",
    "LUV","DOV","SWK","PNR","XYL","IEX","SNA","TXT","J","PWR","MAS","ALLE","NDSN","ROL","CHRW",
    "EXPD","JBHT","LDOS","HII","GNRC","AOS","CTAS","RSG","WAB","BE","BR","FIX","DD","EME","FDXF",
    "FERG","FTV","GEV","HONA","HUBB","LII","VLTO","VRT",
  ],
  XLB: [
    "LIN","SHW","APD","ECL","FCX","NEM","DOW","PPG","NUE","VMC","MLM","ALB","IFF","STLD","PKG",
    "AMCR","CF","MOS","LYB","IP","SW","AVY","BALL","CRH",
  ],
  XLRE: [
    "PLD","AMT","EQIX","WELL","SPG","PSA","O","CCI","DLR","VICI","EXR","IRM","SBAC","INVH","MAA",
    "ESS","ARE","KIM","UDR","HST","REG","CPT","BXP","DOC","FRT","WY","CSGP","CBRE","VTR","VMRK",
  ],
  XLU: [
    "NEE","SO","DUK","CEG","SRE","AEP","D","PCG","EXC","XEL","ED","PEG","WEC","ES","AWK",
    "DTE","PPL","FE","AEE","CMS","CNP","ATO","NI","LNT","EVRG","NRG","VST","PNW","EIX","ETR",
  ],
  XLC: [
    "META","GOOGL","GOOG","NFLX","DIS","CMCSA","T","VZ","TMUS","OMC","TTWO","LYV","NWSA","CHTR","FOXA",
    "NWS","FOX","APP","ECHO","RDDT","SKYD","TKO",
  ],
};

// Dubletten entfernen (GOOGL/GOOG, NOW etc.)
Object.keys(SPX_BY_SECTOR).forEach(k => { SPX_BY_SECTOR[k] = [...new Set(SPX_BY_SECTOR[k])]; });

export const SPX_ALL = [...new Set(Object.values(SPX_BY_SECTOR).flat())];

export const SPX_SECTOR_OF = {};
Object.entries(SPX_BY_SECTOR).forEach(([sec, arr]) => arr.forEach(t => { if (!SPX_SECTOR_OF[t]) SPX_SECTOR_OF[t] = sec; }));

// ── DAX 40 (seit 22.06.2026: Hochtief für Porsche SE) ───────────────────────
export const DAX40 = [
  "ADS.DE","AIR.DE","ALV.DE","BAS.DE","BAYN.DE","BEI.DE","BMW.DE","BNR.DE","CBK.DE","CON.DE",
  "DB1.DE","DBK.DE","DHL.DE","DTE.DE","DTG.DE","ENR.DE","EOAN.DE","FME.DE","FRE.DE","G1A.DE",
  "G24.DE","HEI.DE","HEN3.DE","HNR1.DE","HOT.DE","IFX.DE","MBG.DE","MRK.DE","MTX.DE","MUV2.DE",
  "QIA.DE","RHM.DE","RWE.DE","SAP.DE","SHL.DE","SIE.DE","SY1.DE","VNA.DE","VOW3.DE","ZAL.DE",
];

// ── MDAX (vollständig, 50 Werte, Stand nach Review 21.09.2026) ──────────────
export const MDAX = [
  "P911.DE","TLX.DE","SRT3.DE","8TRA.DE","KBX.DE","DWS.DE","DHER.DE","LHA.DE","HAG.DE","EVK.DE",
  "NDX1.DE","PAH3.DE","HLE.DE","RAA.DE","TKA.DE","NEM.DE","EVD.DE","FRA.DE","FPE3.DE","NDA.DE",
  "TKMS.DE","SHA0.DE","IOS.DE","UTDI.DE","RRTL.DE","BC8.DE","KGX.DE","LEG.DE","WCH.DE","R3NK.DE",
  "TUI1.DE","AG1.DE","PUM.DE","KRN.DE","AMV0.DE","AIXA.DE","FNTN.DE","FTK.DE","SZG.DE","TEG.DE",
  "SDF.DE","SAX.DE","GBF.DE","AT1.DE","JEN.DE","ELG.DE","WAF.DE","DEZ.DE","LXS.DE","SMHN.DE",
];

// Deutsche Titel den SPDR-Sektoren zuordnen (für Filter)
export const DE_SECTOR_OF = {
  // Technologie
  "SAP.DE":"XLK","IFX.DE":"XLK","NEM.DE":"XLK","BC8.DE":"XLK","IOS.DE":"XLK","AIXA.DE":"XLK",
  "JEN.DE":"XLK","ELG.DE":"XLK","WAF.DE":"XLK","SMHN.DE":"XLK",
  // Finanzen
  "ALV.DE":"XLF","MUV2.DE":"XLF","DBK.DE":"XLF","CBK.DE":"XLF","DB1.DE":"XLF","HNR1.DE":"XLF",
  "TLX.DE":"XLF","DWS.DE":"XLF","FTK.DE":"XLF",
  // Gesundheit
  "BAYN.DE":"XLV","FRE.DE":"XLV","FME.DE":"XLV","SHL.DE":"XLV","MRK.DE":"XLV","QIA.DE":"XLV","SRT3.DE":"XLV",
  // Zyklischer Konsum
  "ADS.DE":"XLY","BMW.DE":"XLY","MBG.DE":"XLY","VOW3.DE":"XLY","CON.DE":"XLY","ZAL.DE":"XLY",
  "P911.DE":"XLY","PAH3.DE":"XLY","DHER.DE":"XLY","HLE.DE":"XLY","SHA0.DE":"XLY","TUI1.DE":"XLY",
  "AG1.DE":"XLY","PUM.DE":"XLY","AMV0.DE":"XLY",
  // Basiskonsum
  "BEI.DE":"XLP","HEN3.DE":"XLP",
  // Industrie
  "SIE.DE":"XLI","AIR.DE":"XLI","MTX.DE":"XLI","RHM.DE":"XLI","DHL.DE":"XLI","DTG.DE":"XLI",
  "ENR.DE":"XLI","BNR.DE":"XLI","G1A.DE":"XLI","HOT.DE":"XLI","8TRA.DE":"XLI","KBX.DE":"XLI",
  "LHA.DE":"XLI","HAG.DE":"XLI","NDX1.DE":"XLI","RAA.DE":"XLI","FRA.DE":"XLI","TKMS.DE":"XLI",
  "KGX.DE":"XLI","R3NK.DE":"XLI","KRN.DE":"XLI","GBF.DE":"XLI","DEZ.DE":"XLI",
  // Grundstoffe
  "BAS.DE":"XLB","HEI.DE":"XLB","SY1.DE":"XLB","EVK.DE":"XLB","TKA.DE":"XLB","FPE3.DE":"XLB",
  "NDA.DE":"XLB","WCH.DE":"XLB","SZG.DE":"XLB","SDF.DE":"XLB","LXS.DE":"XLB",
  // Versorger
  "EOAN.DE":"XLU","RWE.DE":"XLU",
  // Kommunikation
  "DTE.DE":"XLC","G24.DE":"XLC","EVD.DE":"XLC","UTDI.DE":"XLC","RRTL.DE":"XLC","FNTN.DE":"XLC","SAX.DE":"XLC",
  // Immobilien
  "VNA.DE":"XLRE","LEG.DE":"XLRE","TEG.DE":"XLRE","AT1.DE":"XLRE",
};

export const DE_ALL = [...new Set([...DAX40, ...MDAX])];
