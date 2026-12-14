// Cash-like assets the scanner recognises. Mints verified 2026-12-12 (docs/research/asset-universe.md).
export type IssuerRoute = {
  who: string; // who may redeem with the issuer
  time: string; // how long it takes
  verified: boolean; // false = not yet checked against a primary source
  source?: string;
};

export type Asset = {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  pegType: "usd" | "nav"; // nav = yield-bearing, not pegged to $1
  issuer: IssuerRoute;
};

const UNVERIFIED: IssuerRoute = {
  who: "Issuer account holders (terms not yet verified)",
  time: "Not yet verified",
  verified: false,
};

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export const ASSETS: Asset[] = [
  { symbol: "USDC", name: "Circle USD Coin", mint: USDC_MINT, decimals: 6, pegType: "usd", issuer: UNVERIFIED },
  { symbol: "USDT", name: "Tether", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", decimals: 6, pegType: "usd", issuer: UNVERIFIED },
  { symbol: "PYUSD", name: "PayPal USD (Paxos)", mint: "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", decimals: 6, pegType: "usd", issuer: UNVERIFIED },
  { symbol: "USDG", name: "Global Dollar (Paxos)", mint: "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH", decimals: 6, pegType: "usd", issuer: UNVERIFIED },
  { symbol: "JupUSD", name: "Jupiter USD", mint: "JuprjznTrTSp2UFa3ZBUFgwdAmtZCq4MQCwysN55USD", decimals: 6, pegType: "usd", issuer: UNVERIFIED },
  { symbol: "USDS", name: "Sky Dollar", mint: "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", decimals: 6, pegType: "usd", issuer: UNVERIFIED },
  { symbol: "USDe", name: "Ethena USDe", mint: "DEkqHyPN7GMRJ5cArtQFAWefqbZb33Hyf6s5iCwjEonT", decimals: 9, pegType: "usd", issuer: UNVERIFIED },
  {
    symbol: "USDY", name: "Ondo US Dollar Yield", mint: "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6", decimals: 6, pegType: "nav",
    issuer: { who: "Non-US holders onboarded with Ondo (KYC); US persons excluded", time: "Business days", verified: true, source: "docs/research/tokenized-access-rules.md" },
  },
  {
    symbol: "USYC", name: "Circle USYC", mint: "7LWanZteUKtvFjv4MHYgKXXdAuCQYFPJysL9pxxdRQGn", decimals: 6, pegType: "nav",
    issuer: { who: "Non-US institutions, KYC, $100K minimum", time: "Instant within limit, else T+0/T+1 (USDC)", verified: true, source: "docs/research/tokenized-access-rules.md" },
  },
  {
    symbol: "BUIDL", name: "BlackRock BUIDL", mint: "GyWgeqpy5GueU2YbkE8xqUeVEokCMMCEeUrfbtMw6phr", decimals: 6, pegType: "usd",
    issuer: { who: "Allowlisted qualified purchasers only", time: "Business days, 3pm ET cut-off", verified: true, source: "docs/research/tokenized-access-rules.md" },
  },
];

export const ASSET_BY_MINT = new Map(ASSETS.map((a) => [a.mint, a]));
