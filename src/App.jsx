import React, { useState, useEffect, useRef } from "react";
import styled, { keyframes } from "styled-components";

const TICKERS = [
  // US Markets
  { symbol: "^GSPC", name: "S&P 500", unit: "pts", prefix: "", emoji: "🇺🇸" },
  { symbol: "^DJI", name: "Dow Jones", unit: "pts", prefix: "", emoji: "📊" },
  { symbol: "^IXIC", name: "Nasdaq", unit: "pts", prefix: "", emoji: "💻" },
  { symbol: "^RUT", name: "Russell 2000", unit: "pts", prefix: "", emoji: "📈" },
  { symbol: "^VIX", name: "VIX", unit: "pts", prefix: "", emoji: "😰" },

  // Forex
  { symbol: "EURUSD=X", name: "EUR/USD", unit: "", prefix: "", emoji: "🇪🇺" },
  { symbol: "GBPUSD=X", name: "GBP/USD", unit: "", prefix: "", emoji: "🇬🇧" },
  { symbol: "JPY=X", name: "USD/JPY", unit: "", prefix: "", emoji: "🇯🇵" },
  { symbol: "AUDUSD=X", name: "AUD/USD", unit: "", prefix: "", emoji: "🇦🇺" },
  { symbol: "CADUSD=X", name: "CAD/USD", unit: "", prefix: "", emoji: "🇨🇦" },
  { symbol: "CHF=X", name: "USD/CHF", unit: "", prefix: "", emoji: "🇨🇭" },

  // Commodities
  { symbol: "GC=F", name: "Gold", unit: "oz", emoji: "🥇" },
  { symbol: "SI=F", name: "Silver", unit: "oz", emoji: "🥈" },
  { symbol: "CL=F", name: "Crude Oil", unit: "bbl", emoji: "🛢️" },
  { symbol: "BZ=F", name: "Brent Crude", unit: "bbl", emoji: "🛢️" },
  { symbol: "NG=F", name: "Natural Gas", unit: "MMBtu", emoji: "🔥" },
  { symbol: "HG=F", name: "Copper", unit: "lb", emoji: "🔶" },
  { symbol: "PL=F", name: "Platinum", unit: "oz", emoji: "✨" },
  { symbol: "PA=F", name: "Palladium", unit: "oz", emoji: "💎" },
  { symbol: "ZC=F", name: "Corn", unit: "bu", emoji: "🌽" },
  { symbol: "ZW=F", name: "Wheat", unit: "bu", emoji: "🌾" },
  { symbol: "ZS=F", name: "Soybeans", unit: "bu", emoji: "🫘" },
  { symbol: "KC=F", name: "Coffee", unit: "lb", emoji: "☕" },

  // Crypto
  { symbol: "BTC-USD", name: "Bitcoin", unit: "USD", emoji: "₿" },
  { symbol: "ETH-USD", name: "Ethereum", unit: "USD", emoji: "💠" },
  { symbol: "SOL-USD", name: "Solana", unit: "USD", emoji: "☀️" },
  { symbol: "XRP-USD", name: "XRP", unit: "USD", emoji: "💧" },

  // Global
  { symbol: "^FTSE", name: "FTSE 100", unit: "pts", prefix: "", emoji: "🇬🇧" },
  { symbol: "^N225", name: "Nikkei 225", unit: "pts", prefix: "", emoji: "🇯🇵" },
  { symbol: "^GDAXI", name: "DAX", unit: "pts", prefix: "", emoji: "🇩🇪" },
  { symbol: "^HSI", name: "Hang Seng", unit: "pts", prefix: "", emoji: "🇭🇰" },
  { symbol: "^STOXX50E", name: "Euro Stoxx 50", unit: "pts", prefix: "", emoji: "🇪🇺" },

  // Bonds
  { symbol: "^TNX", name: "10Y Treasury", unit: "%", prefix: "", emoji: "🏛️" },
  { symbol: "^TYX", name: "30Y Treasury", unit: "%", prefix: "", emoji: "🏛️" },
  { symbol: "^FVX", name: "5Y Treasury", unit: "%", prefix: "", emoji: "🏛️" },
  { symbol: "^IRX", name: "3M T-Bill", unit: "%", prefix: "", emoji: "🏛️" },

];

const REFRESH_INTERVAL = 15000;
const CACHE_KEY = "commodities_cache";
const CACHE_MAX_AGE = 5 * 60 * 1000;

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (Date.now() - cached.timestamp > CACHE_MAX_AGE) return null;
    return cached;
  } catch {
    return null;
  }
}

function saveCache(prices) {
  localStorage.setItem(CACHE_KEY, JSON.stringify({ prices, timestamp: Date.now() }));
}

async function fetchBatch(symbols) {
  const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/spark?symbols=${encodeURIComponent(symbols.join(","))}&range=1d&interval=1d`;
  const proxyUrl = `https://corsproxy.io/?url=${encodeURIComponent(yahooUrl)}`;
  const res = await fetch(proxyUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchPrices() {
  const batchSize = 8;
  const symbols = TICKERS.map((c) => c.symbol);
  const batches = [];
  for (let i = 0; i < symbols.length; i += batchSize) {
    batches.push(symbols.slice(i, i + batchSize));
  }

  const results = await Promise.all(batches.map(fetchBatch));
  const data = Object.assign({}, ...results);

  const prices = {};
  for (const ticker of TICKERS) {
    const quote = data[ticker.symbol];
    if (quote) {
      const price = quote.close?.[quote.close.length - 1];
      const prevClose = quote.chartPreviousClose;
      const change =
        price != null && prevClose != null ? price - prevClose : null;
      const changePercent =
        change != null && prevClose ? (change / prevClose) * 100 : null;
      prices[ticker.symbol] = { price, prevClose, change, changePercent };
    }
  }
  return prices;
}

function formatPrice(price) {
  if (price == null) return "--";
  return price.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: price < 10 ? 4 : 2,
  });
}

function formatChange(percent) {
  if (percent == null) return "--";
  const sign = percent >= 0 ? "+" : "";
  return `${sign}${percent.toFixed(2)}%`;
}

const pulse = keyframes`
  0%, 100% { opacity: 0.4; }
  50% { opacity: 0.15; }
`;

const flashGreen = keyframes`
  0% { background: rgba(74, 222, 128, 0.15); }
  100% { background: transparent; }
`;

const flashRed = keyframes`
  0% { background: rgba(248, 113, 113, 0.15); }
  100% { background: transparent; }
`;

const Page = styled.div`
  min-height: 100vh;
  background: #000;
  color: #e0e0e0;
  padding: 20px 0 0;
`;

const Header = styled.header`
  margin: 0 0 36px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
`;

const Title = styled.h1`
  font-size: 24px;
  font-weight: 600;
  color: #fff;
  margin: 0;
  letter-spacing: -0.5px;
`;

const Status = styled.span`
  font-size: 12px;
  color: ${(p) => (p.$error ? "#f87171" : "#444")};
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0;
`;

const Card = styled.div`
  animation: ${(p) =>
      p.$flash === "up"
        ? flashGreen
        : p.$flash === "down"
        ? flashRed
        : "none"}
    0.8s ease-out;
`;

const CardInner = styled.a`
  display: block;
  text-decoration: none;
  color: inherit;
  cursor: pointer;
  margin: -4px 16px;
  padding: 22px 24px 22px;
  border-radius: 20px;
  transition: background 0.2s, transform 0.15s ease;

  &:active {
    transform: scale(0.94);
  }

  &:hover {
    background: #111;
  }
`;

const Emoji = styled.span`
  filter: grayscale(1);
  transition: filter 0.2s;

  ${CardInner}:hover & {
    filter: grayscale(0);
  }
`;

const CommodityName = styled.div`
  font-size: 16px;
  color: #666;
  margin-bottom: 14px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
`;

const Symbol = styled.span`
  font-size: 10px;
  color: #444;
  font-family: "SF Mono", "Fira Code", monospace;
`;

const Price = styled.div`
  font-size: 28px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 14px;
  font-family: "SF Mono", "Fira Code", monospace;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.5px;
`;

const UnitRow = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
`;

const Unit = styled.span`
  font-size: 16px;
  color: #2a2a2a;
  font-weight: 400;
`;

const Change = styled.div`
  font-size: 15px;
  font-weight: 500;
  color: ${(p) => (p.$positive ? "#4ade80" : p.$negative ? "#f87171" : "#555")};
  font-family: "SF Mono", "Fira Code", monospace;
  font-variant-numeric: tabular-nums;
`;

const LoadingCard = styled.div`
  background: #000;
  border: none;
  border-radius: 0;
  padding: 0 40px 40px;
  height: 100px;

  & > div:first-child {
    width: 60%;
    height: 12px;
    background: #1a1a28;
    border-radius: 4px;
    margin-bottom: 14px;
    animation: ${pulse} 1.5s ease-in-out infinite;
  }

  & > div:nth-child(2) {
    width: 45%;
    height: 24px;
    background: #1a1a28;
    border-radius: 4px;
    margin-bottom: 10px;
    animation: ${pulse} 1.5s ease-in-out infinite;
    animation-delay: 0.1s;
  }

  & > div:last-child {
    width: 55%;
    height: 12px;
    background: #1a1a28;
    border-radius: 4px;
    animation: ${pulse} 1.5s ease-in-out infinite;
    animation-delay: 0.2s;
  }
`;

function App() {
  const cached = useRef(loadCache());
  const [prices, setPrices] = useState(cached.current?.prices || {});
  const [loading, setLoading] = useState(!cached.current);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [flashes, setFlashes] = useState({});
  const prevPricesRef = useRef({});

  useEffect(() => {
    document.title = "Markets";
    if (cached.current) {
      prevPricesRef.current = cached.current.prices;
      setLastUpdate(new Date(cached.current.timestamp));
    }
  }, []);

  useEffect(() => {
    if (lastUpdate) {
      const time = lastUpdate.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).toLowerCase().replace(/\s*(am|pm)/, "$1");
      const tz = lastUpdate.toLocaleTimeString("en-US", {
        timeZoneName: "shortGeneric",
      }).split(" ").pop();
      document.title = `Markets · ${time} ${tz}`;
    }
  }, [lastUpdate]);


  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const data = await fetchPrices();
        if (!active) return;

        const newFlashes = {};
        const prev = prevPricesRef.current;
        for (const symbol of Object.keys(data)) {
          if (prev[symbol] && data[symbol].price !== prev[symbol].price) {
            newFlashes[symbol] =
              data[symbol].price > prev[symbol].price ? "up" : "down";
          }
        }

        prevPricesRef.current = data;
        setPrices(data);
        saveCache(data);
        setFlashes(newFlashes);
        setLastUpdate(new Date());
        setError(null);
        setLoading(false);

        if (Object.keys(newFlashes).length > 0) {
          setTimeout(() => {
            if (active) setFlashes({});
          }, 900);
        }
      } catch (err) {
        if (!active) return;
        setError(err.message);
        setLoading(false);
      }
    }

    refresh();
    const interval = setInterval(refresh, REFRESH_INTERVAL);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <Page>
      <Grid>
        {TICKERS.map((ticker) => {
          if (loading) {
            return (
              <LoadingCard key={ticker.symbol}>
                <div />
                <div />
                <div />
              </LoadingCard>
            );
          }

          const data = prices[ticker.symbol];
          return (
            <Card
              key={ticker.symbol}
              $flash={flashes[ticker.symbol] || null}
            >
              <CardInner
                href={`https://finance.yahoo.com/quote/${encodeURIComponent(ticker.symbol)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <CommodityName>
                  <Emoji>{ticker.emoji}</Emoji> {ticker.name} <Unit>{ticker.unit}</Unit>
                </CommodityName>
                <Price>
                  {ticker.prefix !== undefined ? ticker.prefix : "$"}{formatPrice(data?.price)}
                </Price>
                <UnitRow>
                  <Change
                    $positive={data?.change > 0}
                    $negative={data?.change < 0}
                  >
                    {formatChange(data?.changePercent)}
                  </Change>
                </UnitRow>
              </CardInner>
            </Card>
          );
        })}
      </Grid>
    </Page>
  );
}

export default App;
