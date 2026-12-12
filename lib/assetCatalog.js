const stockLogo = (symbol) => {
  if (symbol.endsWith(".JK")) {
    return `https://assets.stockbit.com/logos/companies/${symbol.replace(".JK", "")}.png`;
  }
  return `https://assets.parqet.com/logos/symbol/${encodeURIComponent(symbol)}?format=png`;
};

const IDX_POPULAR = [
  ["BBCA.JK", "Bank Central Asia Tbk"],
  ["BBRI.JK", "Bank Rakyat Indonesia (Persero) Tbk"],
  ["BMRI.JK", "Bank Mandiri (Persero) Tbk"],
  ["BBNI.JK", "Bank Negara Indonesia (Persero) Tbk"],
  ["BRIS.JK", "Bank Syariah Indonesia Tbk"],
  ["BBTN.JK", "Bank Tabungan Negara (Persero) Tbk"],
  ["TLKM.JK", "Telkom Indonesia (Persero) Tbk"],
  ["ASII.JK", "Astra International Tbk"],
  ["UNTR.JK", "United Tractors Tbk"],
  ["ICBP.JK", "Indofood CBP Sukses Makmur Tbk"],
  ["INDF.JK", "Indofood Sukses Makmur Tbk"],
  ["KLBF.JK", "Kalbe Farma Tbk"],
  ["AMRT.JK", "Sumber Alfaria Trijaya Tbk (Alfamart)"],
  ["ADRO.JK", "Alamtri Resources Indonesia Tbk"],
  ["PTBA.JK", "Bukit Asam Tbk"],
  ["ITMG.JK", "Indo Tambangraya Megah Tbk"],
  ["ANTM.JK", "Aneka Tambang Tbk"],
  ["MDKA.JK", "Merdeka Copper Gold Tbk"],
  ["INCO.JK", "Vale Indonesia Tbk"],
  ["BREN.JK", "Barito Renewables Energy Tbk"],
  ["TPIA.JK", "Chandra Asri Pacific Tbk"],
  ["AMMN.JK", "Amman Mineral Internasional Tbk"],
  ["CUAN.JK", "Petrindo Jaya Kreasi Tbk"],
  ["PANI.JK", "Pantai Indah Kapuk Dua Tbk"],
  ["GOTO.JK", "GoTo Gojek Tokopedia Tbk"],
  ["BUKA.JK", "Bukalapak.com Tbk"],
  ["PGAS.JK", "Perusahaan Gas Negara Tbk"],
  ["MEDC.JK", "Medco Energi Internasional Tbk"],
  ["AKRA.JK", "AKR Corporindo Tbk"],
  ["SMGR.JK", "Semen Indonesia (Persero) Tbk"],
  ["INTP.JK", "Indocement Tunggal Prakarsa Tbk"],
  ["UNVR.JK", "Unilever Indonesia Tbk"],
  ["CPIN.JK", "Charoen Pokphand Indonesia Tbk"],
  ["JPFA.JK", "Japfa Comfeed Indonesia Tbk"],
  ["EXCL.JK", "XL Axiata Tbk"],
  ["ISAT.JK", "Indosat Tbk"],
  ["JSMR.JK", "Jasa Marga (Persero) Tbk"],
  ["MAPI.JK", "Mitra Adiperkasa Tbk"],
  ["ACES.JK", "Aspirasi Hidup Indonesia Tbk"],
  ["MYOR.JK", "Mayora Indah Tbk"],
  ["SIDO.JK", "Industri Jamu Dan Farmasi Sido Muncul Tbk"],
  ["HRUM.JK", "Harum Energy Tbk"],
  ["INKP.JK", "Indah Kiat Pulp & Paper Tbk"],
  ["TKIM.JK", "Pabrik Kertas Tjiwi Kimia Tbk"],
  ["BSDE.JK", "Bumi Serpong Damai Tbk"],
  ["CTRA.JK", "Ciputra Development Tbk"],
  ["PWON.JK", "Pakuwon Jati Tbk"],
  ["SMRA.JK", "Summarecon Agung Tbk"],
  ["MBMA.JK", "Merdeka Battery Materials Tbk"],
  ["NCKL.JK", "Trimegah Bangun Persada Tbk"],
  ["BUMI.JK", "Bumi Resources Tbk"],
  ["EMTK.JK", "Elang Mahkota Teknologi Tbk"],
  ["SRTG.JK", "Saratoga Investama Sedaya Tbk"],
  ["ARTO.JK", "Bank Jago Tbk"],
  ["BNGA.JK", "Bank CIMB Niaga Tbk"],
  ["NISP.JK", "Bank OCBC NISP Tbk"],
  ["^JKSE", "IHSG / IDX Composite Index"],
];

const US_POPULAR = [
  ["AAPL", "Apple Inc.", "NASDAQ"],
  ["MSFT", "Microsoft Corporation", "NASDAQ"],
  ["NVDA", "NVIDIA Corporation", "NASDAQ"],
  ["GOOGL", "Alphabet Inc. (Class A)", "NASDAQ"],
  ["GOOG", "Alphabet Inc. (Class C)", "NASDAQ"],
  ["AMZN", "Amazon.com Inc.", "NASDAQ"],
  ["META", "Meta Platforms Inc.", "NASDAQ"],
  ["TSLA", "Tesla Inc.", "NASDAQ"],
  ["NFLX", "Netflix Inc.", "NASDAQ"],
  ["AMD", "Advanced Micro Devices Inc.", "NASDAQ"],
  ["AVGO", "Broadcom Inc.", "NASDAQ"],
  ["INTC", "Intel Corporation", "NASDAQ"],
  ["QCOM", "Qualcomm Inc.", "NASDAQ"],
  ["ARM", "Arm Holdings plc", "NASDAQ"],
  ["TSM", "Taiwan Semiconductor Manufacturing", "NYSE"],
  ["ASML", "ASML Holding NV", "NASDAQ"],
  ["PLTR", "Palantir Technologies Inc.", "NASDAQ"],
  ["COIN", "Coinbase Global Inc.", "NASDAQ"],
  ["MSTR", "Strategy (MicroStrategy) Inc.", "NASDAQ"],
  ["HOOD", "Robinhood Markets Inc.", "NASDAQ"],
  ["SOFI", "SoFi Technologies Inc.", "NASDAQ"],
  ["UBER", "Uber Technologies Inc.", "NYSE"],
  ["ABNB", "Airbnb Inc.", "NASDAQ"],
  ["SHOP", "Shopify Inc.", "NYSE"],
  ["SNOW", "Snowflake Inc.", "NYSE"],
  ["CRM", "Salesforce Inc.", "NYSE"],
  ["ORCL", "Oracle Corporation", "NYSE"],
  ["BRK-B", "Berkshire Hathaway Inc.", "NYSE"],
  ["JPM", "JPMorgan Chase & Co.", "NYSE"],
  ["BAC", "Bank of America Corp.", "NYSE"],
  ["V", "Visa Inc.", "NYSE"],
  ["MA", "Mastercard Inc.", "NYSE"],
  ["WMT", "Walmart Inc.", "NYSE"],
  ["COST", "Costco Wholesale Corp.", "NASDAQ"],
  ["KO", "Coca-Cola Company", "NYSE"],
  ["PEP", "PepsiCo Inc.", "NASDAQ"],
  ["MCD", "McDonald's Corp.", "NYSE"],
  ["NKE", "NIKE Inc.", "NYSE"],
  ["DIS", "Walt Disney Co.", "NYSE"],
  ["XOM", "Exxon Mobil Corp.", "NYSE"],
  ["LLY", "Eli Lilly and Co.", "NYSE"],
  ["UNH", "UnitedHealth Group Inc.", "NYSE"],
  ["JNJ", "Johnson & Johnson", "NYSE"],
  ["BA", "Boeing Co.", "NYSE"],
  ["QQQ", "Invesco QQQ Trust (Nasdaq 100)", "NASDAQ"],
  ["SPY", "SPDR S&P 500 ETF Trust", "NYSE Arca"],
  ["VOO", "Vanguard S&P 500 ETF", "NYSE Arca"],
  ["VTI", "Vanguard Total Stock Market ETF", "NYSE Arca"],
  ["IVV", "iShares Core S&P 500 ETF", "NYSE Arca"],
  ["DIA", "SPDR Dow Jones Industrial Average ETF", "NYSE Arca"],
  ["IWM", "iShares Russell 2000 ETF", "NYSE Arca"],
  ["SMH", "VanEck Semiconductor ETF", "NASDAQ"],
  ["SCHD", "Schwab U.S. Dividend Equity ETF", "NYSE Arca"],
  ["GLD", "SPDR Gold Shares ETF", "NYSE Arca"],
  ["SLV", "iShares Silver Trust", "NYSE Arca"],
  ["TLT", "iShares 20+ Year Treasury Bond ETF", "NASDAQ"],
  ["TQQQ", "ProShares UltraPro QQQ", "NASDAQ"],
  ["GC=F", "Gold Futures (XAU/USD)", "COMEX"],
  ["SI=F", "Silver Futures (XAG/USD)", "COMEX"],
];

const CRYPTO_POPULAR = [
  ["bitcoin", "BTC", "Bitcoin", "https://assets.coingecko.com/coins/images/1/small/bitcoin.png"],
  ["ethereum", "ETH", "Ethereum", "https://assets.coingecko.com/coins/images/279/small/ethereum.png"],
  ["solana", "SOL", "Solana", "https://assets.coingecko.com/coins/images/4128/small/solana.png"],
  ["binancecoin", "BNB", "BNB", "https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png"],
  ["ripple", "XRP", "XRP", "https://assets.coingecko.com/coins/images/44/small/xrp-symbol-white-128.png"],
  ["cardano", "ADA", "Cardano", "https://assets.coingecko.com/coins/images/975/small/cardano.png"],
  ["dogecoin", "DOGE", "Dogecoin", "https://assets.coingecko.com/coins/images/5/small/dogecoin.png"],
  ["avalanche-2", "AVAX", "Avalanche", "https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png"],
  ["the-open-network", "TON", "Toncoin", "https://assets.coingecko.com/coins/images/17980/small/ton_symbol.png"],
  ["chainlink", "LINK", "Chainlink", "https://assets.coingecko.com/coins/images/877/small/chainlink-new-logo.png"],
  ["polkadot", "DOT", "Polkadot", "https://assets.coingecko.com/coins/images/12171/small/polkadot.png"],
  ["matic-network", "POL", "Polygon (POL)", "https://assets.coingecko.com/coins/images/4713/small/polygon.png"],
  ["sui", "SUI", "Sui", "https://assets.coingecko.com/coins/images/26375/small/sui_asset.jpeg"],
  ["arbitrum", "ARB", "Arbitrum", "https://assets.coingecko.com/coins/images/16547/small/photo_2023-03-29_21.47.00.jpeg"],
  ["optimism", "OP", "Optimism", "https://assets.coingecko.com/coins/images/25244/small/Optimism.png"],
  ["near", "NEAR", "NEAR Protocol", "https://assets.coingecko.com/coins/images/10365/small/near.jpg"],
  ["aptos", "APT", "Aptos", "https://assets.coingecko.com/coins/images/26455/small/aptos_round.png"],
  ["uniswap", "UNI", "Uniswap", "https://assets.coingecko.com/coins/images/12504/small/uni.jpg"],
  ["aave", "AAVE", "Aave", "https://assets.coingecko.com/coins/images/12645/small/AAVE.png"],
  ["litecoin", "LTC", "Litecoin", "https://assets.coingecko.com/coins/images/2/small/litecoin.png"],
  ["bitcoin-cash", "BCH", "Bitcoin Cash", "https://assets.coingecko.com/coins/images/780/small/bitcoin-cash-circle.png"],
  ["cosmos", "ATOM", "Cosmos Hub", "https://assets.coingecko.com/coins/images/1481/small/cosmos_hub.png"],
  ["filecoin", "FIL", "Filecoin", "https://assets.coingecko.com/coins/images/12817/small/filecoin.png"],
  ["injective-protocol", "INJ", "Injective", "https://assets.coingecko.com/coins/images/12882/small/Secondary_Symbol.png"],
  ["render-token", "RENDER", "Render", "https://assets.coingecko.com/coins/images/11636/small/rndr.png"],
  ["fetch-ai", "FET", "Artificial Superintelligence Alliance", "https://assets.coingecko.com/coins/images/5681/small/Fetch.jpg"],
  ["bittensor", "TAO", "Bittensor", "https://assets.coingecko.com/coins/images/28452/small/ARUsPeNQ_400x400.jpeg"],
  ["pepe", "PEPE", "Pepe", "https://assets.coingecko.com/coins/images/29850/small/pepe-token.jpeg"],
  ["shiba-inu", "SHIB", "Shiba Inu", "https://assets.coingecko.com/coins/images/11939/small/shiba.png"],
  ["tron", "TRX", "TRON", "https://assets.coingecko.com/coins/images/1094/small/tron-logo.png"],
  ["stellar", "XLM", "Stellar", "https://assets.coingecko.com/coins/images/100/small/Stellar_symbol_black_RGB.png"],
  ["hedera-hashgraph", "HBAR", "Hedera", "https://assets.coingecko.com/coins/images/3688/small/hbar.png"],
  ["tether", "USDT", "Tether", "https://assets.coingecko.com/coins/images/325/small/Tether.png"],
  ["usd-coin", "USDC", "USDC", "https://assets.coingecko.com/coins/images/6319/small/usdc.png"],
];

export const POPULAR_CATALOG = [
  ...IDX_POPULAR.map(([symbol, name]) => ({
    id: symbol,
    symbol,
    shortSymbol: symbol.replace(".JK", ""),
    name,
    display: `${name} (${symbol})`,
    exchange: symbol === "^JKSE" ? "IDX Index" : "IDX",
    market: "IDX",
    type: "stock",
    yahooSymbol: symbol,
    image: stockLogo(symbol),
    source: "catalog",
  })),
  ...US_POPULAR.map(([symbol, name, exchange]) => ({
    id: symbol,
    symbol,
    shortSymbol: symbol,
    name,
    display: `${name} (${symbol})`,
    exchange,
    market: "US",
    type: "stock",
    yahooSymbol: symbol,
    image: stockLogo(symbol),
    source: "catalog",
  })),
  ...CRYPTO_POPULAR.map(([coingeckoId, symbol, name, image]) => ({
    id: coingeckoId,
    symbol,
    shortSymbol: symbol,
    name,
    display: `${name} (${symbol})`,
    exchange: "Crypto",
    market: "CRYPTO",
    type: "crypto",
    coingeckoId,
    yahooSymbol: `${symbol}-USD`,
    image,
    source: "catalog",
  })),
];

export function getQuickPopularAssets(mode = "all") {
  const picks = [
    "BBCA.JK",
    "BBRI.JK",
    "TLKM.JK",
    "NVDA",
    "AAPL",
    "QQQ",
    "bitcoin",
    "ethereum",
    "solana",
  ];
  return POPULAR_CATALOG.filter((item) => {
    if (!picks.includes(item.id)) return false;
    if (mode === "stock") return item.type === "stock";
    if (mode === "crypto") return item.type === "crypto";
    return true;
  });
}

export function searchLocalCatalog(query, mode = "all", limit = 12) {
  const raw = String(query || "").trim().toLowerCase();
  if (!raw) return getQuickPopularAssets(mode).slice(0, limit);

  const clean = raw.replace(/\.jk$/i, "").replace(/-usd$/i, "");

  const scored = [];
  for (const item of POPULAR_CATALOG) {
    if (mode === "stock" && item.type !== "stock") continue;
    if (mode === "crypto" && item.type !== "crypto") continue;

    const sym = item.symbol.toLowerCase();
    const shortSym = item.shortSymbol.toLowerCase();
    const name = item.name.toLowerCase();

    let score = 0;
    if (sym === raw || shortSym === clean) score = 1000;
    else if (shortSym.startsWith(clean)) score = 750 - shortSym.length;
    else if (sym.startsWith(raw)) score = 700 - sym.length;
    else if (name.startsWith(clean)) score = 500;
    else if (name.includes(clean) || sym.includes(clean)) score = 300;

    if (score > 0) {
      // Slight tie-breaker for Indonesian market when exact 4-char code matches
      if (item.market === "IDX" && clean.length === 4 && shortSym === clean) score += 20;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}
