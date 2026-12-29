<template>
  <Page class="ov-page">
    <div class="ov-title">
      <div>
        <span class="ov-crumbs">
          <nuxt-link to="/pools">Pools</nuxt-link> / Pool depth
        </span>
        <h1>Pool depth</h1>
        <p>How much of each coin a pool holds. Deeper pools give less slip.</p>
      </div>
      <span v-if="height" class="ov-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <div class="dp-controls">
      <div class="dp-pool">
        <span class="label">Pool</span>
        <Select
          :value="pool"
          :options="options"
          label="Pool"
          @input="setQuery('pool', $event)"
        />
      </div>
      <nuxt-link class="ov-link" :to="`/pool/${pool}`">
        Open {{ ticker }} pool
      </nuxt-link>
      <div class="ov-options" role="group" aria-label="Period">
        <button
          v-for="p in periods"
          :key="p.mode"
          type="button"
          :aria-pressed="String(period.mode === p.mode)"
          @click="setQuery('period', p.mode)"
        >
          {{ p.text }}
        </button>
      </div>
    </div>

    <p v-if="!loading && !points.length" class="ov-card ov-empty">
      {{
        failed
          ? 'Pool depth is unavailable right now.'
          : 'This pool held nothing in this period.'
      }}
    </p>
    <template v-else>
      <section class="ov-cells ov-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">
            <i v-if="s.color" class="swatch" :style="{ background: s.color }" />
            {{ s.label }}
          </span>
          <span class="ov-value mono">
            <i v-if="loading" class="sk" style="width: 6rem" />
            <template v-else>
              {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
            </template>
          </span>
          <span class="label">
            <template v-if="!loading">
              <b v-if="s.change" :class="['mono dp-change', s.tone]">{{
                s.change
              }}</b>
              {{ s.note }}
            </template>
          </span>
        </div>
      </section>

      <div class="dp-row">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Change in depth</h2>
              <span class="label">
                Each side against its own start<template v-if="points.length"
                  >, {{ date(points[0].time, true) }}</template
                >
              </span>
            </div>
            <div class="ov-legend label">
              <span>
                <i class="swatch" :style="{ background: colors.asset }" />{{
                  ticker
                }}
              </span>
              <span>
                <i class="swatch" :style="{ background: colors.rune }" />RUNE
              </span>
            </div>
          </div>
          <div v-if="loading" class="dp-chart sk" />
          <VChart
            v-else
            class="dp-chart"
            :option="depthChart"
            :theme="chartTheme"
            :autoresize="true"
          />
          <span class="label">
            The sides part when the price moves, and move together when
            liquidity is added or taken out.
          </span>
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Pool value</h2>
              <span class="label">Both sides, at the prices of the time</span>
            </div>
          </div>
          <div v-if="loading" class="dp-chart sk" />
          <VChart
            v-else
            class="dp-chart"
            :option="valueChart"
            :theme="chartTheme"
            :autoresize="true"
          />
        </section>
      </div>
    </template>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import {
  TooltipComponent,
  GridComponent,
  MarkLineComponent,
} from 'echarts/components'
import VChart from 'vue-echarts'
import { assetFromString, compactNumber } from '~/utils'
import {
  changeOf,
  depthHistory,
  liquidityMoves,
  poolNow,
  swapAtSlip,
} from '~/utils/poolHistory'

use([
  SVGRenderer,
  LineChart,
  TooltipComponent,
  GridComponent,
  MarkLineComponent,
])

const DEFAULT_POOL = 'BTC.BTC'
// Midgard gives at most 400 points, so longer periods use wider steps
const PERIODS = [
  { text: '90 days', mode: '90d', interval: 'day', count: 90 },
  { text: '180 days', mode: '180d', interval: 'day', count: 180 },
  { text: '1 year', mode: '1y', interval: 'day', count: 365 },
  { text: '2 years', mode: '2y', interval: 'week', count: 104 },
  { text: 'All', mode: 'all', interval: 'month', count: 100 },
]
const short = new Intl.NumberFormat('en-US', { notation: 'compact' })
const COLORS = { asset: '#fbbf24', rune: 'var(--primary-color)' }

export default {
  components: { VChart },
  data() {
    return {
      periods: PERIODS,
      colors: COLORS,
      loading: true,
      failed: false,
      intervals: undefined,
    }
  },
  head() {
    return { title: `THORChain Network Explorer | ${this.ticker} pool depth` }
  },
  computed: {
    ...mapGetters({ pools: 'getPools', chainsHeight: 'getChainsHeight' }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    pool() {
      return this.$route.query.pool || DEFAULT_POOL
    },
    period() {
      const { period } = this.$route.query
      return PERIODS.find((p) => p.mode === period) ?? PERIODS[2]
    },
    ticker() {
      return assetFromString(this.pool)?.ticker || this.pool
    },
    // Deepest first; the open pool is listed even when it isn't active
    options() {
      const list = (this.pools ?? [])
        .filter((p) => p.status === 'available')
        .sort((a, b) => b.runeDepth - a.runeDepth)
        .map((p) => p.asset)
      if (!list.includes(this.pool)) list.unshift(this.pool)
      return list.map((value) => ({
        value,
        label: this.showAsset(value),
        asset: value,
      }))
    },
    points() {
      return depthHistory(this.intervals)
    },
    // The live pool, or the last of the history for one that isn't listed
    now() {
      const pool = this.pools?.find((p) => p.asset === this.pool)
      return pool ? poolNow(pool) : this.points[this.points.length - 1]
    },
    stats() {
      const { now, points } = this
      const first = points[0]
      if (!first || !now) {
        return [
          'Pool value',
          `${this.ticker} in the pool`,
          'RUNE in the pool',
          'Swap size at 1% slip',
        ].map((label) => ({ label, value: '—' }))
      }
      const side = (label, color, value, start) => {
        const change = changeOf(value, start)
        return {
          label,
          color,
          value: this.amount(value),
          change: this.signed(change),
          tone: change < 0 ? 'bad' : change > 0 ? 'good' : '',
          note: `since ${this.date(first.time, true)}`,
        }
      }
      const swap = swapAtSlip(now.rune, 0.01)
      const members = points[points.length - 1].members
      return [
        {
          label: 'Pool value',
          value: now.usd ? this.usd(now.usd) : '—',
          note: `${members.toLocaleString('en-US')} liquidity providers`,
        },
        side(
          `${this.ticker} in the pool`,
          COLORS.asset,
          now.asset,
          first.asset
        ),
        side('RUNE in the pool', COLORS.rune, now.rune, first.rune),
        {
          label: 'Swap size at 1% slip',
          // half of the pool's value is its RUNE
          value: now.usd ? this.usd((swap / now.rune / 2) * now.usd) : '—',
          note: `${compactNumber(swap)} RUNE in one swap, not streamed`,
        },
      ]
    },
    depthChart() {
      const { points } = this
      const line = (name, key, color) => ({
        name,
        type: 'line',
        data: points.map((p) => p[key] * 100),
        // the theme smooths lines, and these are exact
        smooth: false,
        showSymbol: false,
        lineStyle: { width: 2, color },
        itemStyle: { color },
      })
      const series = [
        line(this.ticker, 'assetChange', COLORS.asset),
        line('RUNE', 'runeChange', COLORS.rune),
      ]
      series[0].markLine = {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: 'var(--font-color)' },
        label: {
          fontFamily: 'Montserrat',
          fontSize: 11,
          color: 'var(--font-color)',
          formatter: ({ data }) => data.text,
        },
        data: liquidityMoves(points).map((m) => ({
          xAxis: m.index,
          text: `Both sides ${this.signed(m.change, 0)}`,
          // near an edge the text has to run inwards or it is cut off
          label: {
            align:
              m.index > points.length * 0.8
                ? 'right'
                : m.index < points.length * 0.2
                  ? 'left'
                  : 'center',
          },
        })),
      }
      return this.chartOption({
        series,
        // a pool that grew many times over has no use for a negative axis
        min: Math.max(...points.map((p) => p.runeChange)) > 5 ? 0 : undefined,
        axis: (v) =>
          v > 0 ? `+${short.format(v)}%` : `${v}%`.replace('-', '−'),
        rows: (p) => [
          [
            this.ticker,
            `${this.amount(p.asset)} (${this.signed(p.assetChange)})`,
            COLORS.asset,
          ],
          [
            'RUNE',
            `${this.amount(p.rune)} (${this.signed(p.runeChange)})`,
            COLORS.rune,
          ],
        ],
      })
    },
    valueChart() {
      const color = 'var(--c-nodes)'
      return this.chartOption({
        series: [
          {
            name: 'Pool value',
            type: 'line',
            data: this.points.map((p) => p.usd),
            smooth: false,
            showSymbol: false,
            lineStyle: { width: 2, color },
            itemStyle: { color },
            areaStyle: { color, opacity: 0.12 },
          },
        ],
        min: 0,
        axis: (v) => `$${short.format(v)}`,
        rows: (p) => [
          ['Pool value', p.usd === null ? '—' : this.usd(p.usd), color],
        ],
      })
    },
  },
  watch: {
    pool: 'load',
    'period.mode': 'load',
  },
  mounted() {
    this.load()
  },
  methods: {
    async load() {
      const { pool } = this
      const { mode, count, interval } = this.period
      this.loading = true
      let intervals
      let failed = false
      try {
        const { data } = await this.$api.getPoolDepth(
          pool,
          count,
          undefined,
          interval
        )
        intervals = data.intervals
      } catch (error) {
        console.warn(`Failed to load the depth of ${pool}:`, error)
        failed = true
      }
      // another pool or period was picked while this one loaded
      if (pool !== this.pool || mode !== this.period.mode) return
      this.intervals = intervals
      this.failed = failed
      this.loading = false
    },
    setQuery(key, value) {
      if (value === this.$route.query[key]) return
      this.$router.replace({ query: { ...this.$route.query, [key]: value } })
    },
    chartOption({ series, axis, rows, min }) {
      const { points } = this
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          formatter: ([{ dataIndex }]) => `
            <div class="tooltip-header">
              ${this.date(points[dataIndex].time, true)}
            </div>
            <div class="tooltip-body">
              ${rows(points[dataIndex])
                .map(
                  ([name, value, color]) =>
                    `<div class="tooltip-item space"><span class="tooltip-item"><div class="data-color" style="background-color: ${color}"></div>${name}</span><b>${value}</b></div>`
                )
                .join('')}
            </div>`,
        },
        grid: { left: 4, right: 22, top: 26, bottom: 10, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: points.map((p) => this.date(p.time)),
          axisLine: {
            onZero: false,
            lineStyle: { color: 'var(--border-color)' },
          },
          axisTick: { show: false },
          axisLabel: { ...label, hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          min,
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { ...label, formatter: axis },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
        series,
      }
    },
    date(time, exact = false) {
      const day = moment.utc(time)
      if (this.period.interval === 'month') return day.format('MMM YYYY')
      return day.format(exact ? 'MMM D, YYYY' : 'MMM D')
    },
    amount(value) {
      return value >= 1e5
        ? compactNumber(value)
        : value.toLocaleString('en-US', { maximumFractionDigits: 2 })
    },
    usd(value) {
      return `$${compactNumber(value)}`
    },
    signed(share, decimals = 1) {
      if (share === null || share === undefined) return ''
      // past ten times, a percentage is hard to read
      if (share >= 9) return `${(share + 1).toFixed(0)}×`
      const pct = (Math.abs(share) * 100).toFixed(decimals)
      return `${share < 0 ? '−' : '+'}${pct}%`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

small {
  font-size: 11px;
  color: var(--font-color);
}
.dp-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-12 $space-16;

  .ov-options {
    margin-left: auto;

    @media (max-width: 640px) {
      margin-left: 0;
    }
  }
}
.dp-pool {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
}
.dp-change {
  color: var(--tone, inherit);
}
.dp-row {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: $space-16;

  @media (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.dp-chart {
  // other pages set a min-height on every chart
  min-height: 0;
  width: 100%;
  height: 320px;

  @media (max-width: 640px) {
    height: 240px;
  }
}
</style>
