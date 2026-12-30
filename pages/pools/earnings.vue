<template>
  <Page class="ov-page" :aria-busy="String(loading)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/pools">Pools</nuxt-link> / Pool earnings
        </nav>
        <h1>Pool earnings</h1>
        <p>What liquidity providers (LPs) earn in each pool.</p>
      </div>
      <div class="pe-period">
        <span class="label">{{ range }}</span>
        <div class="ov-options" role="group" aria-label="Period">
          <button
            v-for="p in periods"
            :key="p.key"
            type="button"
            :aria-pressed="String(period.key === p.key)"
            @click="setPeriod(p.key)"
          >
            {{ p.text }}
          </button>
        </div>
      </div>
    </div>

    <p v-if="failed" class="ov-card ov-empty">
      Pool earnings are unavailable right now.
      <button type="button" class="ov-link pe-retry" @click="load">
        Try again
      </button>
    </p>

    <template v-else>
      <section class="ov-cells ov-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span :class="['ov-value mono', s.tone]">
            <i v-if="!ready" class="sk" style="width: 6rem" />
            <template v-else>{{ s.value }}</template>
          </span>
          <span class="label">
            <i v-if="!ready" class="sk" style="width: 9rem" />
            <template v-else>
              <span v-if="s.change" :class="['pe-change', tone(s.change)]">
                {{ signed(s.change) }}
              </span>
              {{ s.note }}
            </template>
          </span>
        </div>
      </section>

      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>Return by pool</h2>
            <span class="label">
              Wider pools are deeper, taller ones return more. The area is what
              LPs earned.
            </span>
          </div>
          <span v-if="ready" class="label pe-average">
            <i />All pools <b class="mono">{{ pct(totals.yearly) }}</b> a year
          </span>
        </div>
        <p v-if="ready && claimed.length" class="pe-note">
          LPs of <b>{{ claimed.map((r) => r.name).join(' and ') }}</b> can’t
          redeem anything now: synths are owed the whole pool. The returns shown
          are what the pool earned.
        </p>
        <div v-if="!ready" class="pe-chart sk" />
        <div v-else class="pe-chart">
          <div class="pe-plot">
            <div
              v-for="line in chart.lines"
              :key="line"
              class="pe-line"
              :style="{ bottom: `${(line / top) * 100}%` }"
            >
              <span class="mono">{{ +(line * 100).toFixed(2) }}%</span>
            </div>
            <div class="pe-bars">
              <component
                :is="b.asset ? 'nuxt-link' : 'div'"
                v-for="b in chart.bars"
                :key="b.name"
                v-tooltip="barTooltip(b)"
                :to="b.asset ? `/pool/${b.asset}` : null"
                :aria-label="barTooltip(b)"
                :class="['pe-bar', { others: !b.asset, on: b === active }]"
                :style="{ width: `${b.width * 100}%` }"
                @mouseenter.native="hovered = b.asset"
                @mouseleave.native="hovered = null"
              >
                <i :style="{ height: `${b.height * 100}%` }" />
              </component>
            </div>
            <div
              v-if="top"
              class="pe-mean"
              :style="{ bottom: `${(totals.yearly / top) * 100}%` }"
            />
          </div>
          <div class="pe-names" aria-hidden="true">
            <span
              v-for="b in chart.bars"
              :key="b.name"
              :class="{
                wide: b.width >= (b.asset ? 0.08 : 0.05),
                mid: b.width >= 0.025,
              }"
              :style="{ width: `${b.width * 100}%` }"
            >
              <asset-icon v-if="b.asset" :asset="b.asset" height="1.1rem" />
              <b class="mono">{{ b.asset ? b.name : 'Others' }}</b>
            </span>
          </div>
        </div>
      </section>

      <section class="ov-card pe-table">
        <h2>Pools</h2>
        <asset-table
          :columns="columns"
          :rows="rows"
          initial-sort="earnings"
          noun="pools"
          min-width="900px"
          :limit="15"
          :marked="hovered"
          :loading="loading"
          @hover="hovered = $event && $event.asset"
        >
          <template #name="{ row }">
            <span class="pe-pool">
              <asset-icon :asset="row.asset" height="1.4rem" />
              <nuxt-link
                v-tooltip="row.asset"
                class="ov-link mono"
                :to="`/pool/${row.asset}`"
              >
                {{ row.name }}
              </nuxt-link>
            </span>
          </template>
          <template #yearly="{ row }">
            <span
              v-tooltip="isClaimed(row) ? claimedTip : null"
              :class="{ faint: !row.yearly, 'pe-claimed': isClaimed(row) }"
              >{{ pct(row.yearly) }}</span
            >
          </template>
          <template
            v-for="key in ['earnings', 'fees', 'volume']"
            #[key]="{ row }"
          >
            <span :key="key" class="pe-money">
              <span
                v-tooltip="exact(row[key])"
                :class="{ faint: !row[key], strong: key === 'earnings' }"
              >
                {{ usd(row[key]) }}
              </span>
              <small
                v-if="row[`${key}Change`]"
                :class="['pe-change', tone(row[`${key}Change`])]"
              >
                {{ signed(row[`${key}Change`]) }}
              </small>
            </span>
          </template>
          <template #kept="{ row }">
            <span :class="{ faint: !row.kept }">{{ pct(row.kept, 1) }}</span>
          </template>
          <template #feeRate="{ row }">
            {{ (row.feeRate * 1e4).toFixed(1) }} bp
          </template>
          <template #depth="{ row }">
            <span v-tooltip="exact(row.depth)">{{ usd(row.depth) }}</span>
          </template>
          <template #note>
            <span>
              USD at the current RUNE price. Changes are in RUNE, against the
              {{ period.before }} before.
            </span>
          </template>
        </asset-table>
      </section>
    </template>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import AssetTable from './components/assetTable.vue'
import { compactNumber } from '~/utils'
import { claimedBySynths } from '~/utils/poolOverview'
import { earningRows, earningTotals, returnBars } from '~/utils/poolEarnings'

const PERIODS = [
  { key: 'day', text: '24h', before: 'day', api: '' },
  { key: 'week', text: '7D', before: '7 days', api: 'Week' },
  { key: 'month', text: '30D', before: 'month', api: 'Month' },
  { key: 'year', text: 'Year', before: 'year', api: 'Year' },
]
const DEFAULT_PERIOD = PERIODS[1]

export default {
  components: { AssetTable },
  asyncData({ redirect }) {
    if (process.env.NETWORK === 'mainnet') {
      return
    }
    return redirect('/pools')
  },
  data() {
    return {
      periods: PERIODS,
      // { pools, previous } by period, so going back to one is instant
      histories: {},
      failed: false,
      thorPools: undefined,
      claimedTip:
        'Earned by the pool. Its LPs can’t redeem anything while synths are owed the whole pool.',
      // the pool pointed at, in the chart or the table
      hovered: null,
      columns: [
        { key: 'name', label: 'Pool' },
        {
          key: 'earnings',
          label: 'LP earnings',
          num: true,
          tip: 'What stayed in the pool for its liquidity providers.',
        },
        {
          key: 'yearly',
          label: 'Yearly return',
          num: true,
          tip: 'LP earnings of this period over a year, divided by the value of both sides of the pool. Price moves are not included.',
        },
        { key: 'fees', label: 'Swap fees', num: true },
        {
          key: 'kept',
          label: 'Kept by LPs',
          num: true,
          tip: 'LP earnings ÷ swap fees. The rest goes to nodes, TCY, the burn and the protocol’s funds.',
          noneTip: 'No swap fees in this period',
        },
        { key: 'volume', label: 'Volume', num: true },
        {
          key: 'feeRate',
          label: 'Fee rate',
          num: true,
          tip: 'Swap fees ÷ volume, in basis points (1 bp is 0.01%).',
          noneTip: 'No swaps in this period',
        },
        {
          key: 'depth',
          label: 'Depth',
          num: true,
          tip: 'Value of both sides of the pool at the end of the period.',
        },
      ],
    }
  },
  head: {
    title: 'THORChain Network Explorer | Pool earnings',
  },
  computed: {
    ...mapGetters({ runePrice: 'getRunePrice' }),
    period() {
      const { period } = this.$route.query
      return PERIODS.find((p) => p.key === period) ?? DEFAULT_PERIOD
    },
    history() {
      return this.histories[this.period.key]
    },
    loading() {
      return !this.history && !this.failed
    },
    ready() {
      return !!this.totals && +this.runePrice > 0
    },
    rows() {
      const { pools, previous } = this.history ?? {}
      return earningRows(pools, previous, this.period.key)
    },
    totals() {
      return earningTotals(this.rows, this.history?.previous, this.period.key)
    },
    claimed() {
      return this.rows.filter(this.isClaimed)
    },
    chart() {
      return returnBars(this.rows, this.period.key)
    },
    top() {
      return this.chart.lines.at(-1)
    },
    // A pool too small for its own bar is in the last one
    active() {
      if (!this.hovered) return null
      const { bars } = this.chart
      return (
        bars.find((b) => b.asset === this.hovered) ??
        bars.find((b) => !b.asset) ??
        null
      )
    },
    // Whole UTC days
    range() {
      const first = this.history?.pools[0]
      if (!first) return ''
      const start = moment.unix(+first.startTime).utc()
      const end = moment.unix(+first.endTime - 1).utc()
      const last = `${end.format('MMM D, YYYY')} UTC`
      if (start.isSame(end, 'day')) return last
      const sameYear = start.isSame(end, 'year')
      return `${start.format(sameYear ? 'MMM D' : 'MMM D, YYYY')} – ${last}`
    },
    stats() {
      const t = this.totals
      if (!t) {
        return ['LP earnings', 'Yearly return', 'Swap fees', 'Volume'].map(
          (label) => ({ label })
        )
      }
      const before = `vs the ${this.period.before} before`
      return [
        {
          label: 'LP earnings',
          value: this.usd(t.earnings),
          change: t.earningsChange,
          note: t.earningsChange ? before : '',
          tone: 'good',
        },
        {
          label: 'Yearly return',
          value: this.pct(t.yearly),
          note: `on ${this.usd(t.depth)} in the pools${this.period.key === 'year' ? '' : ', at this pace'}`,
        },
        {
          label: 'Swap fees',
          value: this.usd(t.fees),
          change: t.feesChange,
          note: `· LPs kept ${this.pct(t.kept, 1)}`,
        },
        {
          label: 'Volume',
          value: this.usd(t.volume),
          change: t.volumeChange,
          note: `· ${this.$options.filters.number(t.swaps, '0,0')} swaps`,
        },
      ].map((s) => ({
        ...s,
        note: s.change ? s.note : s.note.replace(/^· /, ''),
      }))
    },
  },
  watch: {
    'period.key': 'load',
  },
  mounted() {
    this.load()
    this.loadThorPools()
  },
  methods: {
    async load() {
      const { key, api } = this.period
      this.failed = false
      if (this.histories[key]) return
      try {
        const [now, before] = await Promise.all([
          this.$api.getPoolsHistory(api),
          // only the changes need it
          this.$api.getOldPoolsHistory(api).catch((error) => {
            console.warn('Failed to load the period before:', error)
          }),
        ])
        if (!now.data.pools?.length) throw new Error('No pools returned')
        this.$set(this.histories, key, {
          pools: now.data.pools,
          previous: before?.data.pools,
        })
      } catch (error) {
        console.warn(`Failed to load the ${key} earnings:`, error)
        // another period may have been picked meanwhile
        if (key === this.period.key) this.failed = true
      }
    },
    // only for the note, so the page works without it
    async loadThorPools() {
      try {
        this.thorPools = Object.freeze((await this.$api.getThorPools()).data)
      } catch (error) {
        console.warn('Failed to load the THORNode pools:', error)
      }
    },
    isClaimed({ asset }) {
      return claimedBySynths(this.thorPools?.find((p) => p.asset === asset))
    },
    setPeriod(period) {
      if (period === this.period.key) return
      this.$router.replace({ query: { ...this.$route.query, period } })
    },
    usd(rune) {
      return this.runePrice ? `$${compactNumber(rune * this.runePrice)}` : '—'
    },
    exact(rune) {
      return `${this.$options.filters.number(rune, '0,0.00')} RUNE`
    },
    pct(share, decimals = 2) {
      return share === null ? '—' : `${(share * 100).toFixed(decimals)}%`
    },
    signed(share) {
      // past ten times, a percentage is hard to read
      if (share >= 9) return `${(share + 1).toFixed(0)}×`
      const pct = (Math.abs(share) * 100).toFixed(1)
      return `${share < 0 ? '−' : '+'}${pct}%`
    },
    tone(change) {
      return change < 0 ? 'bad' : 'good'
    },
    barTooltip(b) {
      return `${b.name}: ${this.pct(b.yearly)} a year on ${this.usd(b.depth)}. LPs earned ${this.usd(b.earnings)}.`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.pe-period {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8 $space-14;
}
.pe-retry {
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
}
.pe-change {
  color: var(--tone);
}

.pe-note {
  padding: $space-10 $space-12;
  border: 1px solid color-mix(in srgb, var(--warning-color) 30%, transparent);
  border-radius: $radius-md;
  background: color-mix(in srgb, var(--warning-color) 7%, transparent);
  font-size: $font-size-s;
  line-height: 1.5;
}
.pe-claimed {
  color: var(--warning-color);
}
.pe-average {
  display: inline-flex;
  align-items: center;
  gap: $space-6;

  i {
    width: 18px;
    border-top: 2px dashed var(--sec-font-color);
  }
}
.pe-chart {
  width: 100%;

  &.sk {
    height: 296px;
  }
}
.pe-plot {
  position: relative;
  height: 260px;
  margin: $space-8 $space-0 $space-0 44px;

  @media (max-width: 640px) {
    height: 200px;
  }
}
.pe-line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 1px dashed var(--border-color);

  span {
    position: absolute;
    right: 100%;
    margin-right: $space-8;
    font-size: 11px;
    color: var(--text-faint-color);
    transform: translateY(-50%);
  }
}
.pe-bars {
  position: absolute;
  inset: 0;
  display: flex;
}
.pe-bar {
  display: flex;
  align-items: flex-end;
  min-width: 0;
  height: 100%;
  // a gap that leaves the widths in proportion
  padding-right: 2px;

  i {
    display: block;
    width: 100%;
    min-height: 1px;
    border-radius: $radius-xs $radius-xs 0 0;
    background: color-mix(in srgb, var(--primary-color) 70%, transparent);
    transition: background 0.15s;
  }
  &.others i {
    background: var(--text-faint-color);
  }
  &:hover i,
  &.on i {
    background: var(--primary-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
  }
}
.pe-mean {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 2px dashed var(--sec-font-color);
  pointer-events: none;
}
.pe-names {
  display: flex;
  margin: $space-8 $space-0 $space-0 44px;

  > span {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: $space-7;
    min-width: 0;
    height: 28px;
    font-size: 11px;
  }
  // only where they fit
  ::v-deep .icon-asset-container,
  b {
    display: none;
    flex: none;
    margin: 0;
  }
  .mid ::v-deep .icon-asset-container {
    display: block;
  }
  .wide b {
    display: block;
    font-weight: 500;
  }
  @media (max-width: 900px) {
    .mid:not(.wide) ::v-deep .icon-asset-container,
    .wide b {
      display: none;
    }
  }
}

.pe-table {
  gap: 0;
  padding: 0;
  overflow: hidden;

  h2 {
    padding: $space-14 $space-16;
    border-bottom: 1px solid var(--border-color);
  }
}
.pe-pool {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
}
.pe-money {
  display: inline-flex;
  flex-direction: column;

  .strong {
    font-weight: 600;
  }
  small {
    font-size: 11px;
  }
}
</style>
