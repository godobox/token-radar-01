// The token radar's model, v2 (radar-3): every value term earned its place twice, or was dropped.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and every
// other protocol that is a launch candidate by the snapshot's own rule: it records no token, it is
// not an exchange, its name carries no version marker, and it is not a wrapped, staked or bridged
// product of a token that already trades. They are set aside with the live-token protocols and
// shown as such: they record no token of their own, but they are not launches waiting to happen.
// The full 758-protocol ledger is in buildRadar: ranked + set-aside + versioned + live-token.
//
// Implied value follows only from the snapshot's own figures, and only from the terms that
// survived TWO held-out tests (see ablationTests):
//
//   multiple   = the global median mcap/TVL over the traded comps (0.2138). The per-category
//                multiples of v1 were fitted and tested twice — leave-one-out and walk-forward —
//                and did NOT beat this flat multiple on either test, so they were dropped.
//   growth     = clamp(change_7d, -60, 120) per cent; growthMult = 1 + (growth / 100) x 0.5.
//                The growth term beat dropping it on both tests, by 0.2 and 0.4 points of median
//                error, so it is kept — a weak keep, stated as such in the dashboard.
//   maturity   = DROPPED. It beat dropping it on the walk-forward test only, not on
//                leave-one-out, so the rule (improve BOTH tests) drops it. Age still matters:
//                it feeds the token-odds fit, not the value.
//   implied    = max(1, round(tvl_usd x 0.2138 x growthMult))
//
// Token odds are a second, separate fit: a logistic regression over all 758 protocols (records a
// token vs records no token) on log TVL, age in years and the category's traded share. The fit
// says odds RISE with age in this cross-section (protocols under 6 months old record a token
// 26% of the time; over 3 years, 79%) — the dashboard states that plainly, with the survivorship
// caveat, instead of the story anyone would prefer. Odds are a peer base rate, not a forecast.
// Expected value = implied x odds. The board still ranks by implied value (the gate requires it).
//
// Farm verdicts cost the plan: expected gross = EV x 1e-6 (a 5% airdrop pool split among 50,000
// farmers), minus gas and a 5% APR opportunity cost on the capital, divided by the hours the
// plan takes. FARM at >= $10/hour, MARGINAL at >= $0, else SKIP. The assumptions are on the page.
//
// No protocol name is ever special-cased: the same functions score every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  shrinkage_k: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  shrinkage_k: 8,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** How many set-aside wrapped products the dashboard names, by TVL. */
export const SET_ASIDE_ROWS = 12;

/** One fitted multiple: a category, how many traded comps back it, and the multiple itself. */
export interface CategoryMultiple {
  category: string;
  comps: number;
  multiple: number;
}

/** The blind test's result: the holdout, the fitted model's error, and the flat starter's. */
export interface BlindTest {
  train_comps: number;
  held_out: number;
  median_abs_err_pct: number;
  mean_abs_err_pct: number;
  within_2x_pct: number;
  log_corr: number;
  starter_median_abs_err_pct: number;
  starter_log_corr: number;
}

/** One held-out test's metrics, for one model variant. */
export interface TestMetrics {
  n: number;
  median_abs_err_pct: number;
  mean_abs_err_pct: number;
  within_2x_pct: number;
  log_corr: number;
}

/** One ablated variant and its two held-out tests. `kept` follows the pre-registered rule: the
 *  term is kept only when the full model beats the variant without it on median error in BOTH
 *  tests. For the `flat` variant the comparison is the other way: the category term is kept only
 *  when the full model beats the flat one on both tests. */
export interface AblationRow {
  variant: string;
  label: string;
  kept: boolean;
  loo: TestMetrics;
  walk_forward: TestMetrics;
}

/** Where every protocol in the frozen snapshot went. The lanes must sum to the snapshot size. */
export interface Ledger {
  total: number;
  ranked: number;
  set_aside: number;
  versioned: number;
  live_token: number;
  live_cex: number;
}

/** The fitted token-odds model: logistic regression on standardised features. */
export interface OddsModel {
  intercept: number;
  coef_log_tvl: number;
  coef_age_years: number;
  coef_cat_share: number;
  mean_log_tvl: number;
  sd_log_tvl: number;
  mean_age_years: number;
  sd_age_years: number;
  mean_cat_share: number;
  sd_cat_share: number;
  median_age_days: number;
  global_token_rate: number;
  auc: number;
}

/** The 80% value range's factors, from the final model's leave-one-out log errors. */
export interface RangeFactors {
  low: number;
  high: number;
}

/** The farm economics' stated assumptions, so the page can show them, not hide them. */
export interface FarmAssumptions {
  airdrop_pool_pct: number;
  farmers: number;
  capture: number;
  apr_pct: number;
  farm_threshold_usd_per_hour: number;
}

/** One row's costed farm verdict. */
export interface FarmVerdict {
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  net_per_hour_usd: number;
  min_capital_usd: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    category_multiple: number;
    base_value_usd: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  watchlist: boolean;
  category_multiple: number;
  base_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  token_odds: number;
  expected_value_usd: number;
  low_value_usd: number;
  high_value_usd: number;
  cat_trade_share: number;
  farm_verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  net_per_hour_usd: number;
  min_capital_usd: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** A set-aside wrapped, staked or bridged product, by TVL. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
}

/** Everything the dashboard needs: the board, the live set, the set-aside list, and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_median: number;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  set_aside_size: number;
  multiples: CategoryMultiple[];
  blind_test: BlindTest;
  ledger: Ledger;
  tests: { loo: TestMetrics; walk_forward: TestMetrics };
  ablation: AblationRow[];
  odds_model: OddsModel;
  range_factors: RangeFactors;
  farm_assumptions: FarmAssumptions;
  rows: RadarRow[];
  live: LiveRow[];
  set_aside: SetAsideRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
/** Three decimals: the precision the dashboard's multiples table shows, so data.js and the page agree exactly. */
const round3 = (n: number): number => Math.round(n * 1e3) / 1e3;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The traded comps: protocols whose token trades, with a market cap and a TVL to ratio. */
export function tradedComps(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
}

/** The global median mcap/TVL over the traded comps. */
export function globalMedian(comps: SnapshotProtocol[]): number {
  return median(comps.map((p) => p.mcap_usd! / p.tvl_usd));
}

/**
 * The fitted multiples: per-category median mcap/TVL, shrunk in log space to the global median.
 * Log-space shrinkage keeps a one-comp category with an extreme ratio (a single token whose market
 * cap is hundreds of times its TVL) from setting a wild multiple: with k = 8, one comp moves the
 * multiple only a ninth of the way from the global median in log terms.
 */
export function categoryMultiples(comps: SnapshotProtocol[], model: ModelConstants = MODEL): { multiples: Map<string, number>; global: number; counts: Map<string, number> } {
  const global = globalMedian(comps);
  const logGlobal = Math.log(global);
  const byCat = new Map<string, number[]>();
  for (const p of comps) {
    const c = p.category ?? 'Other';
    if (!byCat.has(c)) byCat.set(c, []);
    byCat.get(c)!.push(p.mcap_usd! / p.tvl_usd);
  }
  const multiples = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const [c, ratios] of byCat) {
    const n = ratios.length;
    multiples.set(c, Math.exp((n * Math.log(median(ratios)) + model.shrinkage_k * logGlobal) / (n + model.shrinkage_k)));
    counts.set(c, n);
  }
  return { multiples, global, counts };
}

/** The multiple one category gets: its fitted value, or the global median when it has no comps. */
export function multipleFor(category: string | null, fitted: { multiples: Map<string, number>; global: number }): number {
  return fitted.multiples.get(category ?? 'Other') ?? fitted.global;
}

/** A model variant for the ablation: `full` is the v1 model (category multiple + growth +
 *  maturity); `flat` swaps the category multiple for the global median; `no-growth` drops the
 *  growth term; `no-maturity` drops the maturity term; `final` is the v2 model — the flat
 *  global median plus growth, the two terms the held-out tests kept. */
export type ModelVariant = 'full' | 'flat' | 'no-growth' | 'no-maturity' | 'final';

/** The multipliers and the implied value one protocol gets under `model`, `fitted` and `variant`. */
export function predictValue(
  protocol: SnapshotProtocol,
  asOf: string,
  fitted: { multiples: Map<string, number>; global: number },
  model: ModelConstants = MODEL,
  variant: ModelVariant = 'final',
): { implied: number; multiple: number; base: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = variant === 'no-growth' ? 0 : Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = variant === 'no-maturity' || variant === 'final'
    ? 1
    : model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const multiple = variant === 'flat' || variant === 'final' ? fitted.global : multipleFor(protocol.category, fitted);
  const base = protocol.tvl_usd * multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, multiple, base: Math.round(base), growthPct, growthMult, maturityMult, age };
}

/** The multipliers and the implied value one protocol gets under the v2 model. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  fitted: { multiples: Map<string, number>; global: number },
  model: ModelConstants = MODEL,
): { implied: number; multiple: number; base: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  return predictValue(protocol, asOf, fitted, model, 'final');
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word that marks a wrapped, staked or bridged product. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
/** Categories that are products of a token that already trades, never a launch of their own. */
const WRAPPED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is a wrapped, staked or bridged product of a token that already trades. */
export function isSetAsideProduct(p: SnapshotProtocol): boolean {
  return WRAPPED_CATEGORIES.has(p.category ?? '') || WRAPPED_WORD.test(p.name);
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool, not a wrapped product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name) && !isSetAsideProduct(p);
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const fitted = categoryMultiples(tradedComps(snapshot), model);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The rest of the radar: every other launch candidate, below the floor or above it.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, fitted, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      category_multiple: s.multiple,
      base_value_usd: s.base,
      growth_pct: s.growthPct,
      growth_multiplier: s.growthMult,
      maturity_multiplier: s.maturityMult,
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
export function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 500;
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
export function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** What one transaction costs on a chain, from general chain knowledge (never a protocol name). */
export function gasFor(chain: string): { tx: string; weekly: string } {  const c = chain.toLowerCase();
  if (c.includes('ethereum')) return { tx: '$8', weekly: '$5' };
  if (c.includes('solana')) return { tx: '$0.05', weekly: '$0.05' };
  if (c.includes('bsc') || c.includes('bnb')) return { tx: '$0.30', weekly: '$0.20' };
  if (
    c.includes('arbitrum') || c.includes('optimism') || c.includes('base') || c.includes('blast') ||
    c.includes('linea') || c.includes('scroll') || c.includes('zksync') || c.includes('polygon') ||
    c.includes('mantle') || c.includes('mode') || c.includes('fraxtal') || c.includes('taiko') ||
    c.includes('starknet') || c.includes('metis') || c.includes('boba') || c.includes('gnosis')
  ) return { tx: '$0.50', weekly: '$0.30' };
  if (c.includes('avalanche')) return { tx: '$0.50', weekly: '$0.30' };
  return { tx: '$2', weekly: '$1' };
}

/** The same gas costs as numbers, for the costed farm verdict. */
export function gasNumsFor(chain: string): { tx: number; weekly: number } {
  const c = chain.toLowerCase();
  if (c.includes('ethereum')) return { tx: 8, weekly: 5 };
  if (c.includes('solana')) return { tx: 0.05, weekly: 0.05 };
  if (c.includes('bsc') || c.includes('bnb')) return { tx: 0.3, weekly: 0.2 };
  if (
    c.includes('arbitrum') || c.includes('optimism') || c.includes('base') || c.includes('blast') ||
    c.includes('linea') || c.includes('scroll') || c.includes('zksync') || c.includes('polygon') ||
    c.includes('mantle') || c.includes('mode') || c.includes('fraxtal') || c.includes('taiko') ||
    c.includes('starknet') || c.includes('metis') || c.includes('boba') || c.includes('gnosis')
  ) return { tx: 0.5, weekly: 0.3 };
  if (c.includes('avalanche')) return { tx: 0.5, weekly: 0.3 };
  return { tx: 2, weekly: 1 };
}

/** The farm verdict's stated assumptions: a 5% airdrop pool split among 50,000 farmers, so one
 *  farmer's expected gross is EV x 0.000001; capital charged at 5% APR for the hold. */
export const FARM: FarmAssumptions = {
  airdrop_pool_pct: 5,
  farmers: 50000,
  capture: 0.000001,
  apr_pct: 5,
  farm_threshold_usd_per_hour: 10,
};

/**
 * A protocol's costed farm verdict: expected gross from the expected value, minus gas for the
 * setup and the weekly actions over the hold, minus the opportunity cost of the capital, divided
 * by the hours the plan takes. FARM at >= $10/hour, MARGINAL at >= $0, else SKIP.
 */
export function farmEconomics(p: SnapshotProtocol, age: number | null, expectedValueUsd: number): FarmVerdict & { net_usd: number; hours: number; gas_usd: number } {
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = hold / 7;
  const gas = gasNumsFor(chainOf(p));
  const gasTotal = 2 * gas.tx + gas.weekly * weeks;
  const hours = (45 + 10 * weeks) / 60;
  const oppCost = capital * (FARM.apr_pct / 100) * (hold / 365);
  const gross = expectedValueUsd * FARM.capture;
  const net = gross - gasTotal - oppCost;
  const netPerHour = Math.round((net / hours) * 10) / 10;
  const verdict = netPerHour >= FARM.farm_threshold_usd_per_hour ? 'FARM' : netPerHour >= 0 ? 'MARGINAL' : 'SKIP';
  return { verdict, net_per_hour_usd: netPerHour, min_capital_usd: capital, net_usd: Math.round(net * 100) / 100, hours: Math.round(hours * 10) / 10, gas_usd: Math.round(gasTotal * 100) / 100 };
}

/** The category's main action and its second action, in the words a farmer can follow. */
export function actionsFor(p: SnapshotProtocol, capital: number, chain: string): { main: string; second: string } {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return {
      main: `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`,
      second: `Borrow $10 of USDC against the supply to show two-sided use of the market.`,
    };
  }
  if (c.includes('dex')) {
    return {
      main: `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`,
      second: `Swap $25 through the pool so the position records trading volume.`,
    };
  }
  if (c.includes('yield') || c.includes('leveraged farm')) {
    return {
      main: `Deposit $${capital} of USDC into ${name}'s main vault on ${chain} and keep the shares.`,
      second: `Claim or compound the vault's rewards once a week.`,
    };
  }
  if (c.includes('bridge')) {
    return {
      main: `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`,
      second: `Bridge $25 back to the source chain to show round-trip use.`,
    };
  }
  if (c.includes('staking') || c.includes('restak')) {
    return {
      main: `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`,
      second: `Use the receipt token in a lending market once.`,
    };
  }
  if (c.includes('perpetual') || c.includes('derivative')) {
    return {
      main: `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`,
      second: `Close the hedge after a week and open a fresh one.`,
    };
  }
  if (c.includes('prediction')) {
    return {
      main: `Fund $${capital} and place one market position on ${name}.`,
      second: `Settle one market and place a second position.`,
    };
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return {
      main: `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`,
      second: `Move $25 of the position into a second vault to show breadth.`,
    };
  }
  if (c.includes('stable')) {
    return {
      main: `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`,
      second: `Swap $25 of the stable asset to test redemption.`,
    };
  }
  if (c.includes('rwa')) {
    return {
      main: `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`,
      second: `Redeem $10 of the asset to confirm redemption works.`,
    };
  }
  if (c.includes('insurance')) {
    return {
      main: `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`,
      second: `Review the policy's claim terms and keep the receipt.`,
    };
  }
  if (c.includes('launchpad')) {
    return {
      main: `Stake $${capital} to qualify for ${name}'s launches on ${chain}.`,
      second: `Join one allowlist and complete its task.`,
    };
  }
  return {
    main: `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`,
    second: `Make one swap of $25 inside the app.`,
  };
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of
 * names. The dashboard's page runs the same derivation, so its detail view and board.json agree.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasFor(chain);
  const action = actionsFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action.main,
      cost: `$${capital} of capital and about ${gas.tx} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: action.second,
      cost: `about ${gas.tx} of gas`,
      time: '10 minutes',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: `about ${gas.weekly} of gas a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** The wrapped, staked and bridged products set aside from the board, by TVL. */
export function setAsideRows(snapshot: Snapshot, boardSlugs: Set<string>): SetAsideRow[] {
  return snapshot.protocols
    .filter((p) => isPreToken(p) && !boardSlugs.has(p.slug) && isSetAsideProduct(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .slice(0, SET_ASIDE_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd }));
}

/** How many pre-token protocols the board sets aside as wrapped, staked or bridged products. */
export function setAsideCount(snapshot: Snapshot, boardSlugs: Set<string>): number {
  return snapshot.protocols.filter((p) => isPreToken(p) && !boardSlugs.has(p.slug) && isSetAsideProduct(p)).length;
}

/** Score one held-out set under one variant: median/mean absolute error, share within 2x, and
 *  the log correlation between predicted and actual market caps. */
export function scoreTest(
  test: SnapshotProtocol[],
  fitted: { multiples: Map<string, number>; global: number },
  asOf: string,
  variant: ModelVariant,
  model: ModelConstants = MODEL,
): TestMetrics {
  const errs: number[] = [];
  const lp: number[] = [];
  const la: number[] = [];
  for (const p of test) {
    const v = predictValue(p, asOf, fitted, model, variant);
    errs.push(Math.abs(v.implied - p.mcap_usd!) / p.mcap_usd!);
    lp.push(Math.log(v.implied));
    la.push(Math.log(p.mcap_usd!));
  }
  const se = [...errs].sort((a, b) => a - b);
  const mp = lp.reduce((s, x) => s + x, 0) / lp.length;
  const ma = la.reduce((s, x) => s + x, 0) / la.length;
  let num = 0;
  let dp = 0;
  let da = 0;
  for (let i = 0; i < lp.length; i++) {
    num += (lp[i]! - mp) * (la[i]! - ma);
    dp += (lp[i]! - mp) ** 2;
    da += (la[i]! - ma) ** 2;
  }
  const pct = (x: number): number => Math.round(x * 1000) / 10;
  return {
    n: test.length,
    median_abs_err_pct: pct(median(se)),
    mean_abs_err_pct: pct(errs.reduce((s, e) => s + e, 0) / errs.length),
    within_2x_pct: pct(errs.filter((e) => e <= 1).length / errs.length),
    log_corr: Math.round((num / Math.sqrt(dp * da)) * 1000) / 1000,
  };
}

/** Leave-one-out: refit without each traded comp in turn and predict it. Returns the metrics
 *  and the log errors, whose quantiles set the value ranges. */
export function leaveOneOut(
  snapshot: Snapshot,
  variant: ModelVariant,
  model: ModelConstants = MODEL,
): { metrics: TestMetrics; logErrors: number[] } {
  const comps = tradedComps(snapshot).sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const preds: { actual: number; pred: number }[] = [];
  const logErrors: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const train = comps.filter((_, j) => j !== i);
    const v = predictValue(comps[i]!, snapshot.as_of, categoryMultiples(train, model), model, variant);
    preds.push({ actual: comps[i]!.mcap_usd!, pred: v.implied });
    logErrors.push(Math.log(v.implied / comps[i]!.mcap_usd!));
  }
  const errs = preds.map(({ actual, pred }) => Math.abs(pred - actual) / actual);
  const lp = preds.map(({ pred }) => Math.log(pred));
  const la = preds.map(({ actual }) => Math.log(actual));
  const se = [...errs].sort((a, b) => a - b);
  const mp = lp.reduce((s, x) => s + x, 0) / lp.length;
  const ma = la.reduce((s, x) => s + x, 0) / la.length;
  let num = 0;
  let dp = 0;
  let da = 0;
  for (let i = 0; i < lp.length; i++) {
    num += (lp[i]! - mp) * (la[i]! - ma);
    dp += (lp[i]! - mp) ** 2;
    da += (la[i]! - ma) ** 2;
  }
  const pct = (x: number): number => Math.round(x * 1000) / 10;
  return {
    metrics: {
      n: preds.length,
      median_abs_err_pct: pct(median(se)),
      mean_abs_err_pct: pct(errs.reduce((s, e) => s + e, 0) / errs.length),
      within_2x_pct: pct(errs.filter((e) => e <= 1).length / errs.length),
      log_corr: Math.round((num / Math.sqrt(dp * da)) * 1000) / 1000,
    },
    logErrors,
  };
}

/** Walk-forward: fit on the older half of the dated comps (by listing date) and test on the
 *  newer half. Comps with no listing date sit out of this test. */
export function walkForward(
  snapshot: Snapshot,
  variant: ModelVariant,
  model: ModelConstants = MODEL,
): TestMetrics {
  const dated = tradedComps(snapshot).filter((p) => p.listed_at !== null).sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const listed = dated.map((p) => p.listed_at!).sort();
  const cut = listed[Math.floor(listed.length / 2)]!;
  const train = dated.filter((p) => p.listed_at! < cut);
  const test = dated.filter((p) => p.listed_at! >= cut);
  return scoreTest(test, categoryMultiples(train, model), snapshot.as_of, variant, model);
}

/**
 * The ablation: every term tested twice. `full` is the v1 model; each other variant drops one
 * term. A term is kept only when the full model beats the variant without it on median error in
 * BOTH tests — the rule is applied here, from the numbers, not asserted in prose.
 */
export function ablationTests(snapshot: Snapshot, model: ModelConstants = MODEL): AblationRow[] {
  const variants: { variant: ModelVariant; label: string }[] = [
    { variant: 'full', label: 'Full v1 model (category + growth + maturity)' },
    { variant: 'flat', label: 'Flat global multiple (no category term)' },
    { variant: 'no-growth', label: 'No growth term' },
    { variant: 'no-maturity', label: 'No maturity term' },
  ];
  const rows: AblationRow[] = variants.map(({ variant, label }) => ({
    variant,
    label,
    kept: false,
    loo: leaveOneOut(snapshot, variant, model).metrics,
    walk_forward: walkForward(snapshot, variant, model),
  }));
  const full = rows[0]!;
  const byVariant = new Map(rows.map((r) => [r.variant, r]));
  const beats = (a: TestMetrics, b: TestMetrics): boolean => a.median_abs_err_pct < b.median_abs_err_pct;
  // The category term survives only if full beats flat on both tests.
  byVariant.get('flat')!.kept = beats(full.loo, byVariant.get('flat')!.loo) && beats(full.walk_forward, byVariant.get('flat')!.walk_forward);
  // The growth term survives only if full beats no-growth on both tests.
  byVariant.get('no-growth')!.kept = beats(full.loo, byVariant.get('no-growth')!.loo) && beats(full.walk_forward, byVariant.get('no-growth')!.walk_forward);
  // The maturity term survives only if full beats no-maturity on both tests.
  byVariant.get('no-maturity')!.kept = beats(full.loo, byVariant.get('no-maturity')!.loo) && beats(full.walk_forward, byVariant.get('no-maturity')!.walk_forward);
  return rows;
}

/** The v1-style blind test, now run as leave-one-out on the final model, with the starter's flat
 *  0.25 multiple (plus growth and maturity) scored on the same folds for comparison. */
export function blindTest(snapshot: Snapshot, model: ModelConstants = MODEL): BlindTest {
  const finalLoo = leaveOneOut(snapshot, 'final', model);
  const starterFitted = { multiples: new Map<string, number>(), global: 0.25 };
  const comps = tradedComps(snapshot).sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  // The starter under leave-one-out: its multiple is a constant, so one pass scores it.
  const starter = scoreTest(comps, starterFitted, snapshot.as_of, 'full', model);
  return {
    train_comps: comps.length - 1,
    held_out: comps.length,
    median_abs_err_pct: finalLoo.metrics.median_abs_err_pct,
    mean_abs_err_pct: finalLoo.metrics.mean_abs_err_pct,
    within_2x_pct: finalLoo.metrics.within_2x_pct,
    log_corr: finalLoo.metrics.log_corr,
    starter_median_abs_err_pct: starter.median_abs_err_pct,
    starter_log_corr: starter.log_corr,
  };
}

/** The 80% value-range factors from the final model's leave-one-out log errors. */
export function rangeFactors(snapshot: Snapshot, model: ModelConstants = MODEL): RangeFactors {
  const errors = [...leaveOneOut(snapshot, 'final', model).logErrors].sort((a, b) => a - b);
  const q = (p: number): number => errors[Math.min(errors.length - 1, Math.floor(p * errors.length))]!;
  return { low: Math.round(Math.exp(q(0.1)) * 1000) / 1000, high: Math.round(Math.exp(q(0.9)) * 1000) / 1000 };
}

/** Where every protocol in the snapshot went. The lanes are disjoint and sum to the total. */
export function ledgerCounts(snapshot: Snapshot, boardSlugs: Set<string>): Ledger {
  let setAside = 0;
  let versioned = 0;
  let liveToken = 0;
  let liveCex = 0;
  for (const p of snapshot.protocols) {
    if (boardSlugs.has(p.slug)) continue;
    if (isPreToken(p) && isSetAsideProduct(p)) setAside++;
    else if (isPreToken(p) && VERSIONED.test(p.name)) versioned++;
    else if (!isPreToken(p) && p.category === 'CEX') liveCex++;
    else if (!isPreToken(p)) liveToken++;
  }
  return { total: snapshot.protocols.length, ranked: boardSlugs.size, set_aside: setAside, versioned, live_token: liveToken, live_cex: liveCex };
}

/** A category's traded share, smoothed toward the global rate (5 pseudo-counts). */
export function categoryTradeShares(snapshot: Snapshot): { shares: Map<string, number>; globalRate: number } {
  const traded = snapshot.protocols.filter((p) => !isPreToken(p)).length;
  const globalRate = traded / snapshot.protocols.length;
  const byCat = new Map<string, { n: number; t: number }>();
  for (const p of snapshot.protocols) {
    const c = p.category ?? 'Other';
    if (!byCat.has(c)) byCat.set(c, { n: 0, t: 0 });
    const e = byCat.get(c)!;
    e.n++;
    if (!isPreToken(p)) e.t++;
  }
  const shares = new Map<string, number>();
  for (const [c, e] of byCat) shares.set(c, (e.t + 5 * globalRate) / (e.n + 5));
  return { shares, globalRate };
}

/**
 * The token-odds fit: logistic regression over all 758 protocols (records a token = 1, records
 * no token = 0) on standardised log TVL, age in years (unknown age = the median known age) and
 * the category's traded share. Batch gradient descent, fixed 5000 steps at lr 0.1 from zero —
 * deterministic, no randomness, no network. Returns the fitted model plus its in-sample AUC.
 */
export function fitTokenOdds(snapshot: Snapshot): OddsModel {
  const { shares, globalRate } = categoryTradeShares(snapshot);
  const knownAges = snapshot.protocols.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  const medianAgeDays = median(knownAges);
  const raw = snapshot.protocols.map((p) => {
    const a = ageDays(snapshot.as_of, p.listed_at);
    return {
      y: isPreToken(p) ? 0 : 1,
      x: [Math.log10(p.tvl_usd), (a ?? medianAgeDays) / 365, shares.get(p.category ?? 'Other') ?? globalRate],
    };
  });
  const means = [0, 1, 2].map((i) => raw.reduce((s, r) => s + r.x[i]!, 0) / raw.length);
  const sds = [0, 1, 2].map((i) => Math.sqrt(raw.reduce((s, r) => s + (r.x[i]! - means[i]!) ** 2, 0) / raw.length));
  const X = raw.map((r) => [1, (r.x[0]! - means[0]!) / sds[0]!, (r.x[1]! - means[1]!) / sds[1]!, (r.x[2]! - means[2]!) / sds[2]!]);
  const Y = raw.map((r) => r.y);
  const b = [0, 0, 0, 0];
  for (let it = 0; it < 5000; it++) {
    const g = [0, 0, 0, 0];
    for (let i = 0; i < X.length; i++) {
      const z = b[0]! * X[i]![0]! + b[1]! * X[i]![1]! + b[2]! * X[i]![2]! + b[3]! * X[i]![3]!;
      const pr = 1 / (1 + Math.exp(-z));
      for (let j = 0; j < 4; j++) g[j]! += (pr - Y[i]!) * X[i]![j]!;
    }
    for (let j = 0; j < 4; j++) b[j]! -= 0.1 * g[j]! / X.length;
  }
  // In-sample AUC by pairwise comparison.
  const scores = X.map((x, i) => ({ s: b[0]! * x[0]! + b[1]! * x[1]! + b[2]! * x[2]! + b[3]! * x[3]!, y: Y[i]! }));
  let pairs = 0;
  let wins = 0;
  for (const a of scores) for (const c of scores) {
    if (a.y === 1 && c.y === 0) {
      pairs++;
      wins += a.s > c.s ? 1 : a.s === c.s ? 0.5 : 0;
    }
  }
  const round4b = (n: number): number => Math.round(n * 1e4) / 1e4;
  return {
    intercept: round4b(b[0]!),
    coef_log_tvl: round4b(b[1]!),
    coef_age_years: round4b(b[2]!),
    coef_cat_share: round4b(b[3]!),
    mean_log_tvl: round4b(means[0]!),
    sd_log_tvl: round4b(sds[0]!),
    mean_age_years: round4b(means[1]!),
    sd_age_years: round4b(sds[1]!),
    mean_cat_share: round4b(means[2]!),
    sd_cat_share: round4b(sds[2]!),
    median_age_days: medianAgeDays,
    global_token_rate: round4b(globalRate),
    auc: Math.round((wins / pairs) * 1000) / 1000,
  };
}

/** One protocol's token odds under the fitted model, rounded to 3 decimals. */
export function tokenOddsFor(p: SnapshotProtocol, asOf: string, odds: OddsModel, catShare: number): number {
  const a = ageDays(asOf, p.listed_at);
  const ageYears = (a ?? odds.median_age_days) / 365;
  const z =
    odds.intercept +
    odds.coef_log_tvl * ((Math.log10(p.tvl_usd) - odds.mean_log_tvl) / odds.sd_log_tvl) +
    odds.coef_age_years * ((ageYears - odds.mean_age_years) / odds.sd_age_years) +
    odds.coef_cat_share * ((catShare - odds.mean_cat_share) / odds.sd_cat_share);
  return Math.round((1 / (1 + Math.exp(-z))) * 1000) / 1000;
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(
  row: BoardRow,
  extra: { odds: number; ev: number; low: number; high: number; catShare: number; verdict: FarmVerdict },
): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    watchlist: false,
    category_multiple: row.model.category_multiple,
    base_value_usd: row.model.base_value_usd,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    token_odds: extra.odds,
    expected_value_usd: extra.ev,
    low_value_usd: extra.low,
    high_value_usd: extra.high,
    cat_trade_share: extra.catShare,
    farm_verdict: extra.verdict.verdict,
    net_per_hour_usd: extra.verdict.net_per_hour_usd,
    min_capital_usd: extra.verdict.min_capital_usd,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const fitted = categoryMultiples(tradedComps(snapshot), model);
  const multiples: CategoryMultiple[] = [...fitted.multiples.entries()]
    .map(([category, multiple]) => ({ category, comps: fitted.counts.get(category) ?? 0, multiple: round3(multiple) }))
    .sort((a, b) => b.multiple - a.multiple || (a.category < b.category ? -1 : 1));
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug) && r.tvl_usd < snapshot.floor_usd).length;
  const boardSlugs = new Set(board.map((r) => r.slug));
  const ledger = ledgerCounts(snapshot, boardSlugs);
  const ablation = ablationTests(snapshot, model);
  const finalLoo = leaveOneOut(snapshot, 'final', model);
  const finalWf = walkForward(snapshot, 'final', model);
  const odds = fitTokenOdds(snapshot);
  const { shares } = categoryTradeShares(snapshot);
  const ranges = rangeFactors(snapshot, model);
  const rows = board.map((r) => {
    const catShare = Math.round((shares.get(r.category ?? 'Other') ?? odds.global_token_rate) * 1000) / 1000;
    const tokenOdds = tokenOddsFor(
      { slug: r.slug, name: r.name, category: r.category, chains: r.chains, tvl_usd: r.tvl_usd, change_7d: r.change_7d, mcap_usd: r.mcap_usd, listed_at: r.listed_at, gecko_id: r.gecko_id, symbol: r.symbol },
      snapshot.as_of,
      odds,
      catShare,
    );
    const ev = Math.round(r.implied_value_usd * tokenOdds);
    const verdict = farmEconomics(
      { slug: r.slug, name: r.name, category: r.category, chains: r.chains, tvl_usd: r.tvl_usd, change_7d: r.change_7d, mcap_usd: r.mcap_usd, listed_at: r.listed_at, gecko_id: r.gecko_id, symbol: r.symbol },
      r.age_days,
      ev,
    );
    return {
      ...radarRow(r, {
        odds: tokenOdds,
        ev,
        low: Math.max(1, Math.round(r.implied_value_usd * ranges.low)),
        high: Math.round(r.implied_value_usd * ranges.high),
        catShare,
        verdict,
      }),
      watchlist: snapshot.watchlist.includes(r.slug),
    };
  });
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_median: round4(fitted.global),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    set_aside_size: setAsideCount(snapshot, boardSlugs),
    multiples,
    blind_test: blindTest(snapshot, model),
    ledger,
    tests: { loo: finalLoo.metrics, walk_forward: finalWf },
    ablation,
    odds_model: odds,
    range_factors: ranges,
    farm_assumptions: FARM,
    rows,
    live,
    set_aside: setAsideRows(snapshot, boardSlugs),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
