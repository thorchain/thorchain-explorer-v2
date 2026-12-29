<template>
  <section class="wallet">
    <div class="section-head">
      <h2>{{ isThor ? 'Wallet' : 'Chain explorers' }}</h2>
      <span class="hint">
        {{ isThor ? 'Liquid balances only' : 'Balances on the native chain' }}
      </span>
    </div>

    <div v-if="!isThor" class="explorers">
      <a
        v-for="explorer in explorers"
        :key="explorer.chain"
        v-bind="explorerLinkAttrs(explorer.url)"
        target="_blank"
      >
        <asset-icon :asset="baseChainAsset(explorer.chain)" height="1.2rem" />
        {{ explorer.chain }}
        <external-icon class="external" aria-hidden="true" />
      </a>
      <p v-if="!explorers.length" class="section-empty">
        No block explorer is known for this address.
      </p>
    </div>
    <p v-else-if="loading" class="section-empty">Loading balances…</p>
    <p v-else-if="failed" class="section-empty">Couldn't load the balances.</p>
    <p v-else-if="!rows.length" class="section-empty">
      No liquid balances on this address.
    </p>
    <div v-else class="table-scroll rows">
      <table>
        <thead>
          <tr>
            <th scope="col">Asset</th>
            <th scope="col" class="r">Amount</th>
            <th scope="col" class="r">Value</th>
            <th scope="col" class="r">Share</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in rows" :key="i">
            <th scope="row">
              <span class="asset">
                <asset-icon :asset="iconAsset(row.asset)" :chain="false" />
                <span>
                  <b>{{ assetName(row.asset) }}</b>
                  <span class="sub">{{ getAssetSubtitle(row.asset) }}</span>
                </span>
              </span>
            </th>
            <td v-tooltip="decimalFormat(row.amount)" class="r mono">
              {{ formatAmount(row.amount) }}
            </td>
            <td class="r mono">
              <template v-if="row.value !== null">
                {{ formatCurrency(+row.value.toFixed(2)) }}
              </template>
              <span v-else class="faint">No price</span>
            </td>
            <td>
              <span class="share">
                <span class="track">
                  <span
                    :style="{
                      width: `${(row.share || 0) * 100}%`,
                      background: barColor(row.asset),
                    }"
                  />
                </span>
                <span class="mono" :class="{ faint: row.share === null }">
                  {{ formatShare(row.share) }}
                </span>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script>
import { validate } from '@swyftx/api-crypto-address-validator'
import { getExplorerAddressUrl, explorerLinkAttrs } from '~/utils'
import { isThorAddress } from '~/utils/addressOverview'
import ExternalIcon from '@/assets/images/external.svg?inline'

const BAR_COLORS = {
  BTC: '#f8a329',
  ETH: '#627eea',
  RUNE: 'var(--primary-color)',
  USDC: '#4d9dff',
  USDT: '#2fbf9b',
  SOL: '#8b5cf6',
  RUJI: '#a78bfa',
  sRUJI: '#a78bfa',
  TCY: 'var(--hue-amber)',
}

const ASSET_NAMES = {
  BTC: 'Bitcoin',
  BCH: 'Bitcoin Cash',
  DOGE: 'Dogecoin',
  ETH: 'Ethereum',
  LTC: 'Litecoin',
  RUNE: 'RUNE',
  SOL: 'Solana',
  USDC: 'USDC',
  USDT: 'USDT',
  RUJI: 'RUJI',
}

const CHAIN_NAMES = {
  AVAX: 'Avalanche',
  BASE: 'Base',
  BCH: 'Bitcoin Cash',
  BNB: 'BNB Chain',
  BSC: 'Binance Smart Chain',
  BTC: 'Bitcoin',
  DOGE: 'Dogecoin',
  ETH: 'Ethereum',
  GAIA: 'Cosmos',
  LTC: 'Litecoin',
  SOL: 'Solana',
  THOR: 'THORChain',
  TRON: 'TRON',
  XRP: 'XRP Ledger',
  XMR: 'Monero',
}

export default {
  name: 'Balance',
  components: { ExternalIcon },
  props: {
    address: { type: String, required: true },
    // from walletRows()
    rows: { type: Array, required: true },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
  },
  computed: {
    isThor() {
      return isThorAddress(this.address)
    },
    explorers() {
      const blockChains = [
        'btc',
        'eth',
        'doge',
        'bch',
        'ltc',
        'atom',
        'xrp',
        'trx',
      ]
      const explorers = []

      for (let i = 0; i < blockChains.length; i++) {
        let chain = blockChains[i]
        const valid = validate(this.address, chain)

        if (valid && chain === 'eth') {
          const evms = ['ETH', 'BSC', 'AVAX', 'BASE']
          evms.forEach((evm) => {
            explorers.push({
              chain: evm,
              url: getExplorerAddressUrl(evm, this.address),
            })
          })
        } else if (valid) {
          if (chain === 'atom') {
            chain = 'gaia'
          }
          if (chain === 'trx') {
            chain = 'tron'
          }
          explorers.push({
            chain: chain.toUpperCase(),
            url: getExplorerAddressUrl(chain.toUpperCase(), this.address),
          })
        }
      }

      return explorers
    },
  },
  methods: {
    explorerLinkAttrs,
    assetName(asset) {
      const ticker = this.showAsset(asset, true)
      return ASSET_NAMES[ticker] || ticker
    },
    barColor(asset) {
      return (
        BAR_COLORS[this.showAsset(asset, true)] || 'var(--text-faint-color)'
      )
    },
    iconAsset(asset) {
      const ticker = this.showAsset(asset, true)
      if (ticker === 'RUNE') return 'THOR.RUNE'
      // a staked asset has the logo of what is staked
      if (asset.chain === 'THOR' && /^s[A-Z]+$/.test(ticker)) {
        return `THOR.${ticker.slice(1)}`
      }
      return asset
    },
    getAssetSubtitle(asset) {
      const chainName = CHAIN_NAMES[asset?.chain] || asset?.chain

      if (asset?.secure) {
        return `${chainName} · Secured`
      }
      if (asset?.trade) {
        return `${chainName} · Trade`
      }
      if (asset?.synth) {
        return `${chainName} · Synth`
      }
      if (asset?.chain === 'THOR') {
        return 'THORChain'
      }
      return `${chainName} · Native`
    },
    formatAmount(amount) {
      if (amount >= 1) return this.$options.filters.number(amount, '0,0.00')
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 8,
        maximumSignificantDigits: 4,
      }).format(amount)
    },
    formatShare(share) {
      if (share === null) return '—'
      if (share > 0 && share < 0.001) return '<0.1%'
      return this.$options.filters.percent(share, 1)
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/address-sections';

.wallet {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
}
h2 {
  margin: 0;
  font-size: $font-size-smm;
  font-weight: 700;
  color: var(--sec-font-color);
}
.section-head {
  min-height: 52px;
}
.hint {
  font-size: $font-size-xs;
  color: var(--font-color);
}
.rows {
  max-height: 290px;
  overflow-y: auto;
}
th b {
  font-weight: 600;
  color: var(--sec-font-color);
}
.asset {
  display: flex;
  align-items: center;
  gap: $space-4;
}
.share {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: $space-10;

  > .mono {
    min-width: 48px;
    text-align: right;
  }
}
.track {
  width: 80px;
  height: 5px;
  overflow: hidden;
  border-radius: $radius-full;
  background: var(--border-color);

  span {
    display: block;
    height: 100%;
  }
  @media (max-width: 480px) {
    display: none;
  }
}
.explorers {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
  padding: $space-16;

  a {
    display: inline-flex;
    align-items: center;
    gap: $space-4;
    min-height: 40px;
    padding: 0 $space-12;
    border: 1px solid var(--border-color);
    border-radius: $radius-lg;
    color: var(--sec-font-color);
    font-size: $font-size-s;
    text-decoration: none;

    &:hover {
      border-color: var(--text-faint-color);
    }
  }
  .external {
    width: 0.9rem;
    height: 0.9rem;
    fill: currentColor;
  }
}
</style>
