<template>
  <Page class="ov-page" :aria-busy="String(loading)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/txs">Transactions</nuxt-link> / Swaps
        </nav>
        <h1>Swaps</h1>
        <p>How much is swapped on THORChain, and the largest swaps.</p>
      </div>
      <span v-if="height" class="ov-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
        <span v-if="updatedAt" class="faint"
          >· <updated-ago :time="updatedAt"
        /></span>
      </span>
    </div>

    <section class="ov-cells ov-stats sw-stats">
      <div v-for="s in stats" :key="s.label">
        <span class="label">{{ s.label }}</span>
        <span :class="['ov-value mono', s.tone]">
          <i v-if="loading" class="sk" style="width: 6rem" />
          <template v-else>
            {{ s.value }}
            <small
              v-if="known(s.change)"
              :class="['sw-change', s.change < 0 ? 'bad' : 'good']"
              >{{ signed(s.change) }}</small
            >
          </template>
        </span>
        <span class="label">
          <i v-if="loading" class="sk" style="width: 9rem" />
          <template v-else>{{ s.note }}</template>
        </span>
      </div>
    </section>

    <section class="ov-card">
      <div class="ov-head sw-head">
        <div>
          <h2>Swap volume</h2>
          <span class="label">
            {{ weekly ? 'Weekly' : 'Daily' }}, in USD<template
              v-if="points.length"
            >
              · {{ range }}</template
            >
          </span>
        </div>
        <div class="sw-controls">
          <option-toggle
            label="Chart period"
            :options="periods"
            :value="period.key"
            @input="setPeriod"
          />
          <select
            class="sw-pool"
            aria-label="Pool"
            :value="pool"
            @change="setPool($event.target.value)"
          >
            <option value="">All assets</option>
            <option v-for="asset in assets" :key="asset" :value="asset">
              {{ showAsset(asset) }}
            </option>
          </select>
          <button
            type="button"
            class="sw-icon-button"
            aria-label="Download the swap volume as CSV"
            :disabled="!points.length"
            @click="download"
          >
            <file-download />
          </button>
        </div>
      </div>

      <p v-if="failed" class="ov-empty">
        Swap volume is unavailable right now.
        <button type="button" class="ov-link sw-retry" @click="load">
          Try again
        </button>
      </p>
      <template v-else>
        <div class="sw-legend">
          <div
            v-for="t in types"
            :key="t.key"
            @mouseenter="highlight(t.name)"
            @mouseleave="highlight(null)"
          >
            <span class="label">
              <i class="swatch" :style="{ background: t.color }" />{{ t.name }}
              swaps
            </span>
            <i v-if="loading" class="sk" style="width: 6rem" />
            <span v-else-if="t.value" class="mono">
              <b>{{ usd(t.value) }}</b> <small>{{ pct(t.share) }}</small>
            </span>
            <span v-else class="label none">
              None<template v-if="t.key === 'synth' && mintingPaused">
                · minting paused</template
              >
            </span>
          </div>
        </div>
        <i v-if="loading" class="sw-chart sk" />
        <p v-else-if="!totals || !totals.volume" class="ov-empty">
          No swaps in this period.
        </p>
        <VChart
          v-else
          ref="chart"
          class="sw-chart"
          :option="chart"
          :theme="chartTheme"
          :autoresize="true"
        />
      </template>
    </section>

    <largest-swaps
      v-if="hasLargest"
      :period="tablePeriod"
      @period="setQuery({ tablePeriod: $event })"
      @updated="updatedAt = $event"
    />
  </Page>
</template>

<script>
import moment from 'moment'
import { mapGetters } from 'vuex'
import { use } from 'echarts/core'
import { LabelLayout } from 'echarts/features'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart } from 'echarts/charts'
import {
  GridComponent,
  MarkPointComponent,
  TooltipComponent,
} from 'echarts/components'
import VChart from 'vue-echarts'
import LargestSwaps, { TABLE_PERIODS } from './components/LargestSwaps.vue'
import FileDownload from '~/assets/images/file-download.svg?inline'
import { compactNumber } from '~/utils'
import { SWAP_TYPES } from '~/utils/insightsOverview'
import { downloadCsv } from '~/utils/koinlyCsv'
import { csvOf, quietDays, swapPoints, swapTotals } from '~/utils/swapsOverview'

use([
  SVGRenderer,
  BarChart,
  GridComponent,
  LabelLayout,
  MarkPointComponent,
  TooltipComponent,
])

const YEAR = 365
const PERIODS = [
  { key: '30', text: '30D', length: 30 },
  { key: '90', text: '90D', length: 90 },
  { key: '180', text: '180D', length: 180 },
  { key: '365', text: '365D', length: YEAR },
  { key: '100w', text: '100W', length: 100, weekly: true },
]
const SAVED_PERIOD = 'selectedPeriod'
const NAMES = {
  native: 'Native',
  trade: 'Trade asset',
  secured: 'Secured asset',
  synth: 'Synth',
}

const short = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export default {
  components: { FileDownload, LargestSwaps, VChart },
  data() {
    return {
      periods: PERIODS,
      saved: undefined,
      // whole days or weeks by request, so that going back to a period or an
      // asset doesn't load it again
      history: {},
      failed: false,
      mintingPaused: false,
      updatedAt: undefined,
    }
  },
  head: {
    title: 'THORChain Network Explorer | Swaps',
  },
  computed: {
    ...mapGetters({ pools: 'getPools', chainsHeight: 'getChainsHeight' }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    hasLargest() {
      return process.env.NETWORK !== 'chainnet'
    },
    assets() {
      const assets = (this.pools ?? []).map((p) => p.asset)
      // keeps an asset from the URL selected while the pools load
      return this.pool && !assets.includes(this.pool)
        ? [this.pool, ...assets]
        : assets
    },
    pool() {
      return this.$route.query.pool ?? ''
    },
    period() {
      const find = (key) => PERIODS.find((p) => p.key === key)
      return (
        find(this.$route.query.chartPeriod) ?? find(this.saved) ?? find('90')
      )
    },
    tablePeriod() {
      const { tablePeriod } = this.$route.query
      return (
        TABLE_PERIODS.find((p) => p.key === tablePeriod) ?? TABLE_PERIODS[0]
      )
    },
    weekly() {
      return !!this.period.weekly
    },
    // what has to be loaded for the chosen period and asset
    source() {
      return `${this.weekly ? 'week' : 'day'}|${this.pool}`
    },
    loaded() {
      return this.history[this.source]
    },
    loading() {
      return !this.loaded && !this.failed
    },
    points() {
      return this.loaded?.slice(-this.period.length) ?? []
    },
    before() {
      if (this.weekly) return []
      const { length } = this.period
      if (length === YEAR) return this.history[`year|${this.pool}`] ?? []
      return this.loaded?.slice(-2 * length, -length) ?? []
    },
    totals() {
      return swapTotals(this.points, this.before, this.weekly ? 4 : 7)
    },
    range() {
      if (!this.points.length) return '—'
      const first = moment.utc(this.points[0].time)
      // a week is named by its first day, and runs for 6 more
      const last = moment
        .utc(this.points[this.points.length - 1].time)
        .add(this.weekly ? 6 : 0, 'days')
      return `${first.format('MMM D, YYYY')} – ${last.format('MMM D, YYYY')}`
    },
    stats() {
      const t = this.totals ?? {}
      const unit = this.weekly ? 'week' : 'day'
      const length = `${this.points.length || this.period.length} ${unit}s`
      const compared = this.known(t.volumeChange)
      const against = compared ? `vs the ${length} before` : `Last ${length}`
      return [
        {
          label: `Volume, ${length}`,
          value: this.usd(t.volume),
          change: t.volumeChange,
          note: compared
            ? `${against} (${this.usd(t.volumeBefore)})`
            : this.range,
        },
        {
          label: 'Swaps',
          value: this.amount(t.swaps),
          change: t.swapsChange,
          note: against,
        },
        {
          label: `Per ${unit}, average`,
          value: this.usd(t.average),
          note: `Last ${this.weekly ? 4 : 7} ${unit}s: ${this.usd(
            t.recentAverage
          )} a ${unit}`,
        },
        {
          label: 'Fees paid',
          value: this.amount(t.fees),
          tone: 'good',
          note: `RUNE · ≈ ${this.usd(t.feesUSD)}`,
        },
        {
          label: `Busiest ${unit}`,
          value: this.usd(t.busiest?.volume),
          note: t.busiest
            ? `${this.weekly ? 'Week of ' : ''}${moment
                .utc(t.busiest.time)
                .format('MMM D, YYYY')}`
            : '—',
        },
      ]
    },
    types() {
      return Object.entries(SWAP_TYPES).map(([key, { color }]) => ({
        key,
        color,
        name: NAMES[key],
        ...this.totals?.types[key],
      }))
    },
    notes() {
      if (this.weekly) return []
      return quietDays(this.points).map((n) => {
        const from = this.date(n.from)
        const sameMonth = this.date(n.from, 'MMM') === this.date(n.to, 'MMM')
        const to = this.date(n.to, sameMonth ? 'D' : 'MMM D')
        return {
          ...n,
          text: `${n.from === n.to ? from : `${from}–${to}`}: ${
            n.empty ? 'no data' : 'almost no volume'
          }`,
        }
      })
    },
    chart() {
      const { points, notes } = this
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      const used = this.types.filter((t) => t.value)
      const series = used.map(({ key, name, color }) => ({
        name,
        type: 'bar',
        stack: 'volume',
        barCategoryGap: '24%',
        itemStyle: { color, borderRadius: 0 },
        // echarts can't lighten a CSS variable, and would draw no fill at all
        emphasis: { focus: 'series', itemStyle: { color } },
        blur: { itemStyle: { opacity: 0.2 } },
        data: points.map((p) => p.types[key]),
      }))
      const peak = points.indexOf(this.totals.busiest)
      series[series.length - 1].markPoint = {
        silent: true,
        symbol: 'circle',
        symbolSize: 5,
        symbolOffset: [0, -6],
        itemStyle: { color: 'var(--sec-font-color)' },
        label: {
          ...label,
          position: 'top',
          color: 'var(--sec-font-color)',
          formatter: this.usd(points[peak].volume),
        },
        data: [{ coord: [peak, points[peak].volume] }],
      }
      // the shaded days are bars on axes of their own, as wide as the day
      const shade = points.map(() => null)
      for (const { from, to, text } of notes) {
        for (let i = from; i <= to; i++) shade[i] = { value: 1 }
        shade[Math.floor((from + to) / 2)].label = {
          show: true,
          formatter: text,
        }
      }
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: ([{ dataIndex }]) => this.tooltip(dataIndex),
        },
        grid: { left: 4, right: 28, top: 24, bottom: 4, containLabel: true },
        xAxis: [
          {
            type: 'category',
            data: points.map((_, i) => this.date(i)),
            axisLine: { lineStyle: { color: 'var(--border-color)' } },
            axisTick: { show: false },
            axisLabel: {
              ...label,
              hideOverlap: true,
              interval: this.weekly
                ? 'auto'
                : (i) =>
                    points.length > 30
                      ? this.date(i, 'D') === '1'
                      : i % 7 === 0,
              formatter: (text, i) =>
                this.weekly ? this.date(i, 'MMM YYYY') : text,
            },
          },
          {
            type: 'category',
            show: false,
            axisLabel: { show: false },
            data: points.map((_, i) => i),
            axisPointer: { show: false },
          },
        ],
        yAxis: [
          {
            type: 'value',
            splitNumber: 4,
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: {
              show: true,
              lineStyle: { type: 'dashed', color: 'var(--border-color)' },
            },
            axisLabel: { ...label, formatter: (v) => `$${short.format(v)}` },
          },
          {
            type: 'value',
            show: false,
            axisLabel: { show: false },
            min: 0,
            max: 1,
          },
        ],
        series: [
          ...series,
          {
            name: 'Notes',
            type: 'bar',
            xAxisIndex: 1,
            yAxisIndex: 1,
            silent: true,
            barCategoryGap: 0,
            itemStyle: {
              color: 'var(--sec-font-color)',
              opacity: 0.06,
              borderRadius: 0,
            },
            label: {
              show: false,
              position: 'insideTop',
              fontSize: 11,
              color: 'var(--font-color)',
              // or it gets the opacity of the shading
              opacity: 1,
            },
            labelLayout: { hideOverlap: true },
            data: shade,
          },
        ],
      }
    },
  },
  watch: {
    source() {
      this.load()
    },
    period() {
      this.loadYearBefore()
    },
  },
  created() {
    this.saved = localStorage.getItem(SAVED_PERIOD)
  },
  mounted() {
    this.load()
    this.loadMimir()
  },
  methods: {
    async load() {
      const { source, pool, weekly } = this
      this.failed = false
      if (!this.history[source]) {
        try {
          // A year of days covers every daily period, and the days before
          // it is compared with up to 180. One more for the one still running.
          const { data } = await this.$api.getSwapsHistory({
            interval: weekly ? 'week' : 'day',
            count: (weekly ? 100 : YEAR) + 1,
            pool: pool || undefined,
          })
          const points = swapPoints(data.intervals.slice(0, -1))
          if (!points.length) throw new Error('No intervals returned')
          this.$set(this.history, source, Object.freeze(points))
        } catch (error) {
          console.warn('Failed to load the swap history:', error)
          if (source === this.source) this.failed = true
          return
        }
      }
      this.loadYearBefore()
    },
    // Only 365D needs the year before, so it has its own request
    async loadYearBefore() {
      const { pool, points } = this
      const key = `year|${pool}`
      if (this.period.length !== YEAR || !points.length || this.history[key]) {
        return
      }
      const to = points[0].time / 1000
      try {
        const { data } = await this.$api.getSwapsHistory({
          interval: 'day',
          from: to - YEAR * 86400,
          to,
          pool: pool || undefined,
        })
        const before = data.intervals.filter((it) => +it.startTime < to)
        this.$set(this.history, key, Object.freeze(swapPoints(before)))
      } catch (error) {
        console.warn('Failed to load the year before:', error)
      }
    },
    async loadMimir() {
      try {
        const { data } = await this.$api.getMimir()
        this.mintingPaused = data.MINTSYNTHS > 0
      } catch (error) {
        console.warn('Failed to load mimir:', error)
      }
    },
    setQuery(query) {
      this.$router
        .replace({ query: { ...this.$route.query, ...query } })
        .catch(() => {})
    },
    setPeriod(key) {
      localStorage.setItem(SAVED_PERIOD, key)
      this.setQuery({ chartPeriod: key })
    },
    setPool(asset) {
      this.setQuery({ pool: asset || undefined })
    },
    tooltip(index) {
      const point = this.points[index]
      const note = this.notes.find((n) => n.from <= index && n.to >= index)
      const line = ([name, value, color]) =>
        `<div class="tooltip-item space"><span class="tooltip-item">${
          color
            ? `<div class="data-color" style="background-color: ${color}"></div>`
            : ''
        }${name}</span><b>${value}</b></div>`
      const rows = note?.empty
        ? [['No data', '—']]
        : [
            ...this.types
              .filter((t) => t.value)
              .map((t) => [t.name, this.usd(point.types[t.key]), t.color]),
            ['Total', this.usd(point.volume)],
            ['Swaps', point.swaps.toLocaleString('en-US')],
          ]
      const title = this.weekly
        ? `Week of ${this.date(index, 'MMM D, YYYY')}`
        : this.date(index, 'ddd, MMM D, YYYY')
      return `<div class="tooltip-header">${title}</div>
        <div class="tooltip-body">${rows.map(line).join('')}</div>`
    },
    highlight(seriesName) {
      const { chart } = this.$refs
      if (!chart) return
      chart.dispatchAction({ type: 'downplay' })
      if (seriesName) chart.dispatchAction({ type: 'highlight', seriesName })
    },
    download() {
      const rows = this.points.map((p) => ({
        date: moment.utc(p.time).format('YYYY-MM-DD'),
        nativeUSD: p.types.native.toFixed(2),
        tradeUSD: p.types.trade.toFixed(2),
        securedUSD: p.types.secured.toFixed(2),
        synthUSD: p.types.synth.toFixed(2),
        totalUSD: p.volume.toFixed(2),
        swaps: p.swaps,
        feesRUNE: p.fees,
      }))
      const name = ['swap-volume', this.pool || 'all', this.period.key]
      const date = moment.utc().format('YYYY-MM-DD')
      downloadCsv(`${name.join('-')}-${date}.csv`, csvOf(rows))
    },
    date(index, format = 'MMM D') {
      const point = this.points[index]
      return point ? moment.utc(point.time).format(format) : '—'
    },
    known(value) {
      return value !== null && Number.isFinite(value)
    },
    amount(value) {
      return this.known(value) ? compactNumber(value) : '—'
    },
    usd(value) {
      return this.known(value) ? `$${compactNumber(value)}` : '—'
    },
    pct(share) {
      return this.known(share) ? `${(share * 100).toFixed(1)}%` : '—'
    },
    signed(change) {
      return `${change < 0 ? '−' : '+'}${Math.round(Math.abs(change) * 100)}%`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';
@import './components/swaps';

.sw-stats {
  grid-template-columns: repeat(5, minmax(0, 1fr));

  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > :last-child {
      grid-column: 1 / -1;
    }
  }
}
.ov-value .sw-change {
  color: var(--tone);
}
.sw-head {
  align-items: center;
}
// the shared header stacks what is in it
.ov-head.sw-head > div.sw-controls.sw-controls {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-10;
  max-width: 100%;
}
.sw-pool {
  max-width: 180px;
  min-height: 36px;
  padding: 0 $space-10;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--card-bg-color);
  color: var(--sec-font-color);
  font: inherit;
  font-size: $font-size-xs;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  @media (max-width: 640px) {
    flex: 1;
    min-height: 44px;
  }
}
.sw-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-12 $space-32;

  > div {
    display: flex;
    flex-direction: column;
    gap: $space-3;
  }
  .label {
    display: flex;
    align-items: center;
    gap: $space-6;
  }
  .none {
    color: var(--text-faint-color);
    line-height: 1.8;
  }
  b {
    font-size: $font-size-md;
  }
  @media (max-width: 640px) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.sw-chart {
  // other pages set a min-height on every chart
  min-height: 0;
  width: 100%;
  height: 320px;

  @media (max-width: 640px) {
    height: 260px;
  }
  &.sk {
    display: block;
  }
}
</style>
