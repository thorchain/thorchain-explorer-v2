<template>
  <span v-tooltip="tooltip" class="coin">
    <slot />
    <AssetIcon :asset="iconAsset" height="1.2rem" chain-height="0.8rem" />
    <span class="amount">
      <span>
        <span class="mono">{{ short }}</span>
        <small>{{ ticker }}</small>
      </span>
      <small v-if="usd && inlineUsd" class="usd">{{ usd }}</small>
    </span>
  </span>
</template>

<script>
import { assetFromString } from '~/utils'

// An amount in 1e8 units with the asset's logo and name; the full amount is
// in the tooltip. `asset` can be a Midgard asset or a Cosmos denom.
export default {
  name: 'CoinAmount',
  props: {
    asset: { type: String, required: true },
    amount: { type: Number, required: true },
    usd: { type: String, default: null },
    // show the USD value under the amount instead of in the tooltip
    inlineUsd: { type: Boolean, default: false },
  },
  computed: {
    parsed() {
      return (
        assetFromString(this.asset) ?? assetFromString(this.asset.toUpperCase())
      )
    },
    ticker() {
      const ticker = this.parsed?.ticker
      if (!ticker) return this.asset
      // denoms are lower case, except the "s" that marks a staked asset
      return /^s[A-Z]/.test(ticker) ? ticker : ticker.toUpperCase()
    },
    iconAsset() {
      // a staked asset has the logo of what is staked
      const staked = this.ticker.match(/^s([A-Z]+)$/)
      return staked ? `THOR.${staked[1]}` : this.asset.toUpperCase()
    },
    value() {
      return this.amount / 1e8
    },
    short() {
      if (this.value === 0) return '0'
      return this.value >= 1
        ? this.$options.filters.number(this.value, '0,0.00')
        : new Intl.NumberFormat('en-US', {
            maximumSignificantDigits: 3,
          }).format(this.value)
    },
    fullName() {
      // token factory denoms and unknown assets have no chain to show
      if (!this.parsed || this.parsed.id) return this.ticker
      return this.showAsset(
        assetFromString(this.asset) ? this.asset : this.asset.toUpperCase()
      )
    },
    tooltip() {
      const full = `${this.decimalFormat(this.value)} ${this.fullName}`
      return this.usd && !this.inlineUsd ? `${full} ≈ ${this.usd}` : full
    },
  },
}
</script>

<style lang="scss" scoped>
.coin {
  display: inline-flex;
  align-items: center;
  gap: $space-5;
  color: var(--sec-font-color);
  white-space: nowrap;

  small {
    font-size: $font-size-xs;
    color: var(--font-color);
  }
  .amount {
    display: flex;
    flex-direction: column;
    gap: $space-2;
  }
  .usd {
    font-size: $font-size-xxs;
  }
  ::v-deep .icon-asset-container {
    flex: none;
    margin-right: $space-2;
  }
}
</style>
