import { assetFromString, securedToAsset } from '~/utils'

// Cosmos denom -> asset string the pool list and AssetIcon understand.
// `rune` and bare app-layer denoms (`tcy`, `ruji`) are native THORChain
// assets; `btc-btc` / `eth-usdc-0x…` are secured assets whose pool is the
// dot-delimited native form (see amountToUSD).
export function denomToAssetStr(denom) {
  if (!denom) return ''
  if (denom === 'rune') return 'THOR.RUNE'
  if (!denom.includes('-') && !denom.includes('.')) {
    return `THOR.${denom.toUpperCase()}`
  }
  return securedToAsset(denom).toUpperCase()
}

// Parses the raw denom first so `secure: true` survives for the badge.
export function describeDenom(denom) {
  const assetStr = denomToAssetStr(denom)
  const parsed = denom
    ? (assetFromString(denom.toUpperCase()) ?? assetFromString(assetStr))
    : null
  return {
    assetStr,
    parsed,
    ticker: parsed?.ticker || (denom || '').toUpperCase(),
  }
}

// Prices only what the pool list covers: amountToUSD returns NaN/0 for an
// asset without a pool, which formatUsdValue would show as a confident "$0".
export function usdOrNull(ctx, assetStr, amount) {
  if (!assetStr || !amount) return null
  const value = ctx.amountToUSD(assetStr, amount, ctx.pools)
  return Number.isFinite(value) && value > 0 ? ctx.formatUsdValue(value) : null
}
