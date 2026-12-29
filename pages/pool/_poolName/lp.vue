<template>
  <div class="lp">
    <p v-if="error || failed" class="ov-card ov-empty">
      Liquidity providers are unavailable right now.
    </p>
    <template v-else>
      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>Who provides the liquidity</h2>
            <span class="label">
              <template v-if="summary">
                <b class="mono">{{ summary.count | number('0,0') }}</b>
                positions · {{ summary.pending }} with pending deposits · top 10
                hold <b class="mono">{{ pct(summary.top10) }}</b>
              </template>
              <template v-else>By share of the LP units</template>
            </span>
          </div>
        </div>
        <div v-if="!summary" class="lp-loading sk" />
        <p v-else-if="!summary.count" class="ov-empty">
          No liquidity providers.
        </p>
        <template v-else>
          <div class="lp-split" aria-hidden="true">
            <i
              v-for="o in summary.owners"
              :key="o.key"
              :class="{ dimmed: active && active !== o.key }"
              :style="{ width: `${o.held * 100}%`, background: colors[o.key] }"
              @mouseenter="active = o.key"
              @mouseleave="active = null"
            />
          </div>
          <div class="ov-cells lp-owners">
            <div
              v-for="o in summary.owners"
              :key="o.key"
              :class="{ dimmed: active && active !== o.key }"
              @mouseenter="active = o.key"
              @mouseleave="active = null"
            >
              <span class="label">
                <i class="swatch" :style="{ background: colors[o.key] }" />
                {{ o.name }}
              </span>
              <span class="ov-value mono">{{ pct(o.held) }}</span>
              <span class="label">
                <span class="mono">{{ usd(o.usd) }}</span> redeemable ·
                {{ o.count | number('0,0') }}
                {{ o.count === 1 ? 'position' : 'positions' }}
              </span>
            </div>
          </div>
          <span class="label">
            Shares are of the LP units<template v-if="claim !== null"
              >, which own <b class="mono">{{ claimText }}</b> of the pool;
              synths claim the rest</template
            >.
            <template v-if="claim !== null && claim < 0.1">
              Positions can be redeemed for very little now, whatever was
              deposited.
            </template>
          </span>
        </template>
      </section>

      <section v-if="!summary || summary.count" class="ov-card lp-table">
        <div class="lp-controls">
          <div class="ov-options" role="group" aria-label="Positions">
            <button
              v-for="f in filters"
              :key="f.key"
              type="button"
              :aria-pressed="String(filter === f.key)"
              @click="filter = f.key"
            >
              {{ f.name }}
              <span v-if="f.count !== undefined" class="mono">{{
                f.count | number('0,0')
              }}</span>
            </button>
          </div>
          <input
            v-model="search"
            type="search"
            aria-label="Find a position by address"
            placeholder="Find by address"
            @keydown.stop
          />
        </div>
        <div v-if="!rows" class="lp-loading tall sk" />
        <p v-else-if="!shown.length" class="ov-empty">
          No positions match this.
        </p>
        <asset-table
          v-else
          :key="`${filter}:${search}`"
          :columns="columns"
          :rows="shown"
          :limit="30"
          :step="100"
          initial-sort="share"
          noun="positions"
          min-width="60rem"
        >
          <template #address="{ row }">
            <span class="lp-address">
              <nuxt-link class="ov-link mono" :to="`/address/${row.address}`">
                {{ formatAddress(row.address) }}
              </nuxt-link>
              <lp-owner :owner="row.owner" />
              <span v-if="row.pending" class="lp-pending">Pending</span>
            </span>
            <small v-if="row.paired" class="mono">
              {{ formatAddress(row.paired) }}
            </small>
          </template>
          <template #type="{ row }">
            <lp-sides :pool="poolName" :type="row.type" />
          </template>
          <template #addedUsd="{ row }">
            <span :class="{ faint: !row.added.asset }">
              {{ amount(row.added.asset) }} {{ ticker }}
            </span>
            <small :class="{ faint: !row.added.rune }">
              {{ amount(row.added.rune) }} RUNE
            </small>
          </template>
          <template #usd="{ row }">
            <b :class="{ faint: row.usd < 0.01 }">{{ usd(row.usd) }}</b>
            <small>
              {{ amount(row.redeem.asset) }} {{ ticker }} +
              {{ amount(row.redeem.rune) }} RUNE
            </small>
          </template>
          <template #share="{ row }">
            {{ pct(row.share, 2) }}
          </template>
          <template #height="{ row }">
            {{ row.height | number('0,0') }}
          </template>
        </asset-table>
      </section>
    </template>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import AssetTable from '~/pages/pools/components/assetTable.vue'
import LpOwner from '~/components/LpOwner.vue'
import LpSides from '~/components/LpSides.vue'
import endpoints from '~/api/endpoints'
import { compactNumber } from '~/utils'
import { filterLps, lpClaim, lpRows, lpSummary } from '~/utils/poolOverview'
import { tickerOf } from '~/utils/poolsOverview'

export default {
  components: { AssetTable, LpOwner, LpSides },
  // the pool page passes its data to every tab
  inheritAttrs: false,
  props: {
    poolName: { type: String, required: true },
    pool: { type: Object, default: undefined },
    failed: { type: Boolean, default: false },
  },
  data() {
    return {
      positions: undefined,
      error: false,
      // the owner hovered in the bar or its cells; the others dim
      active: null,
      filter: 'all',
      search: '',
      colors: {
        pol: '#a78bfa',
        reserve: 'var(--c-nodes)',
        treasury: '#22d3ee',
        other: 'var(--primary-color)',
      },
    }
  },
  computed: {
    ...mapGetters({ runePrice: 'getRunePrice' }),
    ticker() {
      return tickerOf(this.poolName)
    },
    typeNames() {
      return {
        both: 'Symmetrical',
        asset: `Asym ${this.ticker}`,
        rune: 'Asym RUNE',
      }
    },
    columns() {
      return [
        { key: 'address', label: 'Address' },
        { key: 'type', label: 'Deposited' },
        {
          key: 'addedUsd',
          label: 'Added',
          num: true,
          tip: "The deposit as THORNode records it: one-sided deposits count as half of each side. Sorted by value at today's price.",
        },
        {
          key: 'usd',
          label: 'Redeemable now',
          num: true,
          tip: 'What the position can be withdrawn for, after the part of the pool that synths claim.',
        },
        {
          key: 'share',
          label: 'Share',
          num: true,
          tip: 'Share of the LP units.',
        },
        { key: 'height', label: 'Last added block', num: true },
      ]
    },
    // Protocol positions come from their addresses, so nothing more is fetched
    rows() {
      if (!this.positions || !this.pool || !this.runePrice) return undefined
      const { POL_RESERVE_ADDR: pol, MODULE_ADDR: reserve } =
        endpoints[process.env.NETWORK]
      return Object.freeze(
        lpRows(this.positions, this.pool, this.runePrice, { pol, reserve })
      )
    },
    summary() {
      return this.rows && lpSummary(this.rows)
    },
    filters() {
      const names = {
        all: 'All',
        ...this.typeNames,
        protocol: 'Protocol and treasury',
        pending: 'Pending',
      }
      return Object.entries(names)
        .map(([key, name]) => ({
          key,
          name,
          count: this.rows && filterLps(this.rows, key, '').length,
        }))
        .filter((f) => f.key === 'all' || f.count !== 0)
    },
    shown() {
      return this.rows ? filterLps(this.rows, this.filter, this.search) : []
    },
    claim() {
      return lpClaim(this.pool)
    },
    claimText() {
      return this.claim > 0 && this.claim < 0.001
        ? 'less than 0.1%'
        : this.pct(this.claim)
    },
  },
  async mounted() {
    try {
      const { data } = await this.$api.getLpPositions(this.poolName)
      this.positions = Object.freeze(data ?? [])
    } catch (error) {
      console.warn(`Failed to load the LPs of ${this.poolName}:`, error)
      this.error = true
    }
  },
  methods: {
    pct: (share, decimals = 1) => `${(share * 100).toFixed(decimals)}%`,
    usd(value) {
      if (value > 0 && value < 0.01) return '<$0.01'
      return `$${this.amount(value, 2)}`
    },
    amount(value, decimals = value < 1 ? 6 : 2) {
      return value >= 1e4
        ? compactNumber(value)
        : value.toLocaleString('en-US', { maximumFractionDigits: decimals })
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.lp {
  display: flex;
  flex-direction: column;
  gap: $space-16;
}
.lp-loading {
  width: 100%;
  height: 100px;

  &.tall {
    height: 400px;
  }
}
.lp-split {
  display: flex;
  gap: 2px;
  height: 10px;
  overflow: hidden;
  border-radius: $radius-full;

  > i {
    transition: opacity 0.15s;

    &.dimmed {
      opacity: 0.2;
    }
  }
}
.lp-owners > div {
  transition: opacity 0.15s;

  &.dimmed > * {
    opacity: 0.45;
  }
}
.lp-owners {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
}
.lp-table {
  gap: 0;
  padding: 0;
  overflow: hidden;
}
.lp-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-12;
  padding: $space-14 $space-16;

  // the global input style has no border
  input[type='search'] {
    flex: 0 1 16rem;
    min-height: 32px;
    padding: $space-0 $space-12;
    border: 1px solid var(--border-color) !important;
    border-radius: $radius-md;
    background: none;
    color: var(--sec-font-color);
    font: inherit;
    font-size: $font-size-s;

    &:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    @media (max-width: 640px) {
      flex: 1 1 100%;
      min-height: 44px;
    }
  }
}
.lp-address {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-6;
}
.lp-pending {
  padding: 1px $space-6;
  border-radius: $radius-sm;
  background: color-mix(in srgb, var(--warning-color) 16%, transparent);
  color: var(--warning-color);
  font-size: 10px;
  font-weight: 700;
}
small {
  display: block;
  font-size: 11px;
  color: var(--font-color);
}
small.faint,
b.faint {
  color: var(--text-faint-color);
}
</style>
