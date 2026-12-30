<template>
  <div class="ov-page in-page" :aria-busy="String(loading)">
    <div class="ov-title">
      <div>
        <h1>Insights</h1>
        <p>How much THORChain is used, and what it earns from it.</p>
      </div>
      <span v-if="days.length" class="label">
        Last {{ days.length }} full days · {{ range }}, UTC
      </span>
    </div>

    <!-- has its own source, so it shows even when the insights fail -->
    <section class="ov-card">
      <div class="ov-head">
        <div>
          <h2>RUNE price</h2>
          <span class="label">Against USDT and BTC on Binance</span>
        </div>
      </div>
      <div class="in-price">
        <trading-view-chart />
        <dl>
          <div v-for="m in marketFacts" :key="m.label">
            <dt class="label">{{ m.label }}</dt>
            <dd class="mono">
              <i v-if="marketLoading" class="sk" style="width: 5rem" />
              <template v-else>{{ m.value }}</template>
            </dd>
          </div>
        </dl>
      </div>
    </section>

    <p v-if="failed" class="ov-card ov-empty">
      Insights are unavailable right now.
      <button type="button" class="in-retry" @click="load">Try again</button>
    </p>

    <template v-else>
      <section class="ov-cells ov-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span class="ov-value mono">
            <i v-if="loading" class="sk" style="width: 6rem" />
            <template v-else>{{ s.value }}</template>
          </span>
          <span class="label">
            <i v-if="loading" class="sk" style="width: 8rem" />
            <template v-else>{{ s.note }}</template>
          </span>
        </div>
      </section>

      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>Swap volume</h2>
            <span class="label">
              Per day, by the kind of asset swapped<template
                v-if="unit === 'usd'"
                >. The dashed line is the average</template
              >
            </span>
          </div>
          <option-toggle
            v-model="unit"
            label="Show volume as"
            :options="units"
          />
        </div>
        <div class="ov-legend label">
          <span
            v-for="s in volumeSeries"
            :key="s.name"
            @mouseenter="highlight('volume', s.name)"
            @mouseleave="highlight('volume', null)"
          >
            <i class="swatch" :style="{ background: s.color }" />{{ s.name }}
            <b class="mono">{{ pct(s.share) }}</b>
          </span>
        </div>
        <i v-if="loading" class="in-chart tall sk" />
        <p v-else-if="!volumeSeries.length" class="ov-empty">
          No swap volume available.
        </p>
        <VChart
          v-else
          ref="volume"
          class="in-chart tall"
          :option="volumeChart"
          :theme="chartTheme"
          :autoresize="true"
        />
      </section>

      <div class="in-pair wide-first">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Swap fees by pool</h2>
              <span class="label">Which pools the fees came from, per day</span>
            </div>
            <nuxt-link class="ov-link" to="/network/earnings">
              Where earnings go
            </nuxt-link>
          </div>
          <div class="ov-legend label">
            <span
              v-for="s in poolSeries"
              :key="s.name"
              @mouseenter="highlight('fees', s.name)"
              @mouseleave="highlight('fees', null)"
            >
              <i class="swatch" :style="{ background: s.color }" />{{ s.name }}
              <b class="mono">{{ pct(s.share) }}</b>
            </span>
          </div>
          <i v-if="loading" class="in-chart sk" />
          <VChart
            v-else
            ref="fees"
            class="in-chart"
            :option="feesChart"
            :theme="chartTheme"
            :autoresize="true"
          />
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Fee rate</h2>
              <span class="label">Fees as a share of the volume, per day</span>
            </div>
          </div>
          <i v-if="loading" class="in-chart sk" />
          <VChart
            v-else
            class="in-chart"
            :option="rateChart"
            :theme="chartTheme"
            :autoresize="true"
          />
        </section>
      </div>

      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>Swap fees and reward emission</h2>
            <span class="label">
              <i v-if="incomeLoading" class="sk" style="width: 16rem" />
              <template v-else-if="income">
                {{
                  incomeUnit === 'share'
                    ? 'Share of the income per month'
                    : 'Income per month, in RUNE'
                }}<template v-if="income.offSince"
                  >. Emission has been close to zero since
                  {{ monthOf(income.offSince) }}</template
                >
              </template>
            </span>
          </div>
          <option-toggle
            v-model="incomeUnit"
            label="Show income as"
            :options="incomeUnits"
          />
        </div>
        <div v-if="income" class="ov-legend label">
          <span
            v-for="s in incomeSeries"
            :key="s.name"
            @mouseenter="highlight('income', s.name)"
            @mouseleave="highlight('income', null)"
          >
            <i class="swatch" :style="{ background: s.color }" />{{ s.name }}
            <b class="mono">{{ amount(s.total) }} RUNE</b>
            <span class="mono">{{ pct(s.share) }}</span>
          </span>
        </div>
        <i v-if="incomeLoading" class="in-chart tall sk" />
        <p v-else-if="!income" class="ov-empty">
          Income history is unavailable right now.
        </p>
        <VChart
          v-else
          ref="income"
          class="in-chart tall"
          :option="incomeChart"
          :theme="chartTheme"
          :autoresize="true"
        />
      </section>

      <div class="in-pair">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Value in the pools</h2>
              <span class="label">In USD, so price moves count too</span>
            </div>
            <nuxt-link class="ov-link" to="/pools/tvl">TVL by chain</nuxt-link>
          </div>
          <i v-if="loading" class="in-chart sk" />
          <VChart
            v-else
            class="in-chart"
            :option="pooledChart"
            :theme="chartTheme"
            :autoresize="true"
          />
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Liquidity added and withdrawn</h2>
              <span class="label">
                <template v-if="totals">
                  {{ usd(totals.added) }} in, {{ usd(totals.withdrawn) }} out
                </template>
                <i v-else class="sk" style="width: 9rem" />
              </span>
            </div>
            <nuxt-link class="ov-link" to="/pools/earnings">
              Changes by pool
            </nuxt-link>
          </div>
          <i v-if="loading" class="in-chart sk" />
          <VChart
            v-else
            class="in-chart"
            :option="liquidityChart"
            :theme="chartTheme"
            :autoresize="true"
          />
        </section>
      </div>

      <nav class="in-more" aria-label="More insights">
        <nuxt-link class="ov-link" to="/insights/leaderboard">
          Affiliate leaderboard
        </nuxt-link>
        <nuxt-link class="ov-link" to="/insights/burn">RUNE burn</nuxt-link>
      </nav>
    </template>
  </div>
</template>

<script>
import moment from 'moment'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart, LineChart } from 'echarts/charts'
import {
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import VChart from 'vue-echarts'
import { compactNumber } from '~/utils'
import {
  feesByPool,
  incomeHistory,
  incomeTotals,
  insightDays,
  insightTotals,
  swapTypes,
} from '~/utils/insightsOverview'
import { shortAsset } from '~/utils/poolsOverview'

use([
  SVGRenderer,
  BarChart,
  LineChart,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
])

const UNITS = [
  { key: 'usd', text: 'USD' },
  { key: 'share', text: 'Share' },
]
const INCOME_UNITS = [
  { key: 'rune', text: 'RUNE' },
  { key: 'share', text: 'Share' },
]
const TYPES = {
  native: { name: 'Native', color: 'var(--hue-blue)' },
  trade: { name: 'Trade', color: 'var(--primary-color)' },
  secured: { name: 'Secured', color: 'var(--hue-amber)' },
  synth: { name: 'Synth', color: 'var(--hue-purple)' },
}
// Pools with their own colour in the fees chart; the rest are added up
const SHOWN = 4
const POOL_COLORS = {
  'BTC.BTC': '#fb923c',
  'ETH.ETH': '#60a5fa',
}
const SPARE = ['#f472b6', '#22d3ee', '#a78bfa', '#fbbf24']
const OTHERS = '#546672'

const short = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const shortUSD = (v) => `${v < 0 ? '−' : ''}$${short.format(Math.abs(v))}`

export default {
  components: { VChart },
  data() {
    return {
      units: UNITS,
      unit: 'usd',
      incomeUnits: INCOME_UNITS,
      incomeUnit: 'rune',
      loading: true,
      failed: false,
      days: [],
      months: [],
      incomeLoading: true,
      market: undefined,
      marketLoading: true,
    }
  },
  computed: {
    totals() {
      return insightTotals(this.days)
    },
    range() {
      return `${this.date(0)} – ${this.date(this.days.length - 1)}`
    },
    stats() {
      const t = this.totals ?? {}
      const change = this.signed(t.pooledChange)
      return [
        {
          label: 'Swap volume',
          value: this.usd(t.volume),
          note: `${this.usd(t.averageVolume)} a day on average`,
        },
        {
          label: 'Swap fees',
          value: this.usd(t.fees),
          note: `${this.bps(t.feeRate)} of the volume`,
        },
        {
          label: 'Value in the pools',
          value: this.usd(t.pooled),
          note: `${change} since ${this.date(0)}`,
        },
        {
          label: 'RUNE burned',
          value: `${this.amount(t.burned)} RUNE`,
          note: `≈ ${this.usd(t.burnedUSD)}`,
        },
      ]
    },
    volumeSeries() {
      return swapTypes(this.days).map((t) => ({ ...t, ...TYPES[t.key] }))
    },
    volumeChart() {
      const share = this.unit === 'share'
      const { days } = this
      const series = this.volumeSeries.map((s) => ({
        ...this.bars(s.name, s.color),
        stack: 'volume',
        data: share
          ? s.values.map((v, i) => (days[i].volume ? v / days[i].volume : null))
          : s.values,
      }))
      if (!share && series.length) {
        series[0].markLine = this.averageLine(this.totals.averageVolume)
      }
      return this.option({
        series,
        axis: share
          ? {
              max: 1,
              interval: 0.25,
              axisLabel: { formatter: (v) => this.pct(v, 0) },
            }
          : { axisLabel: { formatter: shortUSD } },
        rows: (i) => [
          ...this.volumeSeries.map((s) => [
            s.name,
            share && days[i].volume
              ? this.pct(s.values[i] / days[i].volume)
              : this.usd(s.values[i]),
            s.color,
          ]),
          ['Total', this.usd(days[i].volume)],
          ['Swaps', this.count(days[i].swaps)],
        ],
      })
    },
    poolSeries() {
      const spare = [...SPARE]
      return feesByPool(this.days, SHOWN).map((s) => ({
        ...s,
        name: s.pool ? shortAsset(s.pool) : `${s.count} other pools`,
        color: s.pool ? (POOL_COLORS[s.pool] ?? spare.shift()) : OTHERS,
      }))
    },
    feesChart() {
      return this.option({
        series: this.poolSeries.map((s) => ({
          ...this.bars(s.name, s.color),
          stack: 'fees',
          data: s.values,
        })),
        axis: { axisLabel: { formatter: shortUSD } },
        rows: (i) => [
          ...this.poolSeries.map((s) => [
            s.name,
            this.usd(s.values[i]),
            s.color,
          ]),
          ['Total', this.usd(this.days[i].fees)],
        ],
      })
    },
    rateChart() {
      const color = 'var(--primary-color)'
      return this.option({
        series: [
          {
            ...this.bars('Fee rate', color),
            data: this.days.map((d) => d.feeRate && d.feeRate * 1e4),
          },
        ],
        axis: { axisLabel: { formatter: (v) => `${v} bps` } },
        rows: (i) => [
          ['Fee rate', this.bps(this.days[i].feeRate), color],
          ['Fees', this.usd(this.days[i].fees)],
          ['Volume', this.usd(this.days[i].volume)],
        ],
      })
    },
    income() {
      return incomeTotals(this.months)
    },
    incomeSeries() {
      const { fees, feesShare, emission, emissionShare } = this.income
      return [
        {
          key: 'fees',
          name: 'Swap fees',
          color: 'var(--primary-color)',
          total: fees,
          share: feesShare,
        },
        {
          key: 'emission',
          name: 'Reward emission',
          color: 'var(--hue-purple)',
          total: emission,
          share: emissionShare,
        },
      ]
    },
    incomeChart() {
      const { months } = this
      const running = months.length - 1
      const share = this.incomeUnit === 'share'
      // emission can be just below 0, which is no share of anything
      const shareOf = (m, key) => {
        const total = m.fees + Math.max(0, m.emission)
        return total > 0 ? Math.max(0, m[key]) / total : null
      }
      return this.option({
        labels: months.map((m) => this.monthOf(m.time)),
        title: (i) =>
          `${this.monthOf(months[i].time)}${i === running ? ' so far' : ''}`,
        series: this.incomeSeries.map((s) => ({
          ...this.bars(s.name, s.color),
          stack: 'income',
          data: months.map((m) => (share ? shareOf(m, s.key) : m[s.key])),
        })),
        // the months just below 0 are too small to see, and would add an empty
        // band under the chart; the tooltip has them
        axis: share
          ? {
              max: 1,
              interval: 0.25,
              axisLabel: { formatter: (v) => this.pct(v, 0) },
            }
          : { min: 0, axisLabel: { formatter: (v) => short.format(v) } },
        rows: (i) => {
          const month = months[i]
          const rune = (value) => `${this.amount(value)} RUNE`
          return [
            ...this.incomeSeries.map((s) => [
              s.name,
              share ? this.pct(shareOf(month, s.key)) : rune(month[s.key]),
              s.color,
            ]),
            ['Total', rune(month.fees + month.emission)],
          ]
        },
      })
    },
    pooledChart() {
      const color = 'var(--primary-color)'
      return this.option({
        series: [this.line('Value', color, 'pooled')],
        axis: { scale: true, axisLabel: { formatter: shortUSD } },
        rows: (i) => [['Value', this.usd(this.days[i].pooled), color]],
      })
    },
    liquidityChart() {
      const added = 'var(--primary-color)'
      const withdrawn = 'var(--hue-red)'
      return this.option({
        series: [
          {
            ...this.bars('Added', added),
            stack: 'liquidity',
            data: this.days.map((d) => d.added),
          },
          {
            ...this.bars('Withdrawn', withdrawn),
            stack: 'liquidity',
            data: this.days.map((d) => d.withdrawn && -d.withdrawn),
          },
        ],
        axis: { axisLabel: { formatter: shortUSD } },
        rows: (i) => {
          const day = this.days[i]
          return [
            ['Added', this.usd(day.added), added],
            ['Withdrawn', this.usd(day.withdrawn), withdrawn],
          ]
        },
      })
    },
    marketFacts() {
      const {
        quote,
        cmc_rank: rank,
        circulating_supply: supply,
      } = this.market ?? {}
      return [
        { label: 'Market cap', value: this.usd(quote?.USD?.market_cap) },
        { label: 'Market cap rank', value: rank ? `#${rank}` : '—' },
        {
          label: 'Circulating supply',
          value: supply ? `${this.amount(supply)} RUNE` : '—',
        },
        {
          label: 'Traded on exchanges · 24h',
          value: this.usd(quote?.USD?.volume_24h),
        },
      ]
    },
  },
  mounted() {
    this.load()
    this.loadMarket()
    this.loadIncome()
  },
  methods: {
    async load() {
      this.loading = true
      this.failed = false
      try {
        // Holds swaps, earnings, TVL and liquidity changes of the last 30 days
        const { data } = await this.$api.getDashboardPlots()
        const days = insightDays(data)
        if (!days.length) throw new Error('No days returned')
        this.days = Object.freeze(days)
      } catch (error) {
        console.warn('Failed to load insights:', error)
        this.failed = true
      }
      this.loading = false
    },
    async loadMarket() {
      try {
        this.market = (await this.$api.getCoinMarketInfo()).data
      } catch (error) {
        console.warn('Failed to load the RUNE market data:', error)
      }
      this.marketLoading = false
    },
    async loadIncome() {
      try {
        // All months since the first one, April 2021
        const { data } = await this.$api.earnings('month', 100)
        this.months = Object.freeze(incomeHistory(data.intervals))
      } catch (error) {
        console.warn('Failed to load the income history:', error)
      }
      this.incomeLoading = false
    },
    // What all charts here share; `rows` gives the tooltip lines of a
    // point. Points are the loaded days unless `labels` and `title` say else
    option({
      series,
      axis,
      rows,
      labels = this.days.map((_, i) => this.date(i)),
      title = (i) => this.date(i, 'ddd, MMM D'),
    }) {
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      const line = ([name, value, color]) =>
        `<div class="tooltip-item space"><span class="tooltip-item">${
          color
            ? `<div class="data-color" style="background-color: ${color}"></div>`
            : ''
        }${name}</span><b>${value}</b></div>`
      const bars = series[0]?.type === 'bar'
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: bars ? 'shadow' : 'line' },
          formatter: ([{ dataIndex }]) =>
            `<div class="tooltip-header">${title(dataIndex)}</div>
            <div class="tooltip-body">${rows(dataIndex).map(line).join('')}</div>`,
        },
        grid: { left: 4, right: 24, top: 10, bottom: 4, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: bars,
          data: labels,
          axisLine: {
            onZero: false,
            lineStyle: { color: 'var(--border-color)' },
          },
          axisTick: { show: false },
          axisLabel: { ...label, hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          splitNumber: 3,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
          ...axis,
          axisLabel: { ...label, ...axis.axisLabel },
        },
        series,
      }
    },
    bars(name, color) {
      return {
        name,
        type: 'bar',
        barCategoryGap: '24%',
        itemStyle: { color, borderRadius: 0 },
        // echarts can't lighten a CSS variable, and would draw no fill at all
        emphasis: { focus: 'series', itemStyle: { color } },
        blur: { itemStyle: { opacity: 0.2 } },
      }
    },
    line(name, color, key) {
      return {
        name,
        type: 'line',
        smooth: false,
        showSymbol: false,
        symbolSize: 8,
        lineStyle: { width: 2, color },
        itemStyle: { color },
        emphasis: { itemStyle: { color }, lineStyle: { color } },
        data: this.days.map((d) => d[key]),
      }
    },
    averageLine(value) {
      return {
        silent: true,
        symbol: 'none',
        animation: false,
        label: { show: false },
        lineStyle: { type: 'dashed', width: 1, color: 'var(--sec-font-color)' },
        data: [{ yAxis: value }],
      }
    },
    highlight(ref, seriesName) {
      const chart = this.$refs[ref]
      if (!chart) return
      chart.dispatchAction({ type: 'downplay' })
      if (seriesName) chart.dispatchAction({ type: 'highlight', seriesName })
    },
    date(index, format = 'MMM D') {
      const day = this.days[index]
      return day ? moment.utc(day.time).format(format) : '—'
    },
    monthOf(time) {
      return moment.utc(time).format('MMM YYYY')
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
    count(value) {
      return this.known(value) ? value.toLocaleString('en-US') : '—'
    },
    bps(share) {
      return this.known(share) ? `${(share * 1e4).toFixed(1)} bps` : '—'
    },
    pct(share, decimals = 1) {
      return this.known(share) ? `${(share * 100).toFixed(decimals)}%` : '—'
    },
    signed(change) {
      if (!this.known(change)) return '—'
      return `${change < 0 ? '−' : '+'}${this.pct(Math.abs(change))}`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.in-page {
  display: flex;
  flex-direction: column;
}
.in-chart {
  // other pages set a min-height on every chart
  min-height: 0;
  width: 100%;
  height: 240px;

  &.tall {
    height: 320px;

    @media (max-width: 640px) {
      height: 260px;
    }
  }
  // not on the chart itself, whose own flex layout sizes the canvas
  &.sk {
    display: block;
  }
}
.in-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-16;

  &.wide-first {
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  }
  > .ov-card {
    justify-content: space-between;
  }
  @media (max-width: 900px) {
    &,
    &.wide-first {
      grid-template-columns: minmax(0, 1fr);
    }
  }
}
.in-price {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 260px;
  align-items: center;
  gap: $space-20;

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }

  dl {
    margin: 0;

    > div {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: $space-12;
      padding: $space-10 0;

      & + div {
        border-top: 1px solid var(--divider-color);
      }
    }
  }
  dt {
    font-weight: 400;
  }
  dd {
    margin: 0;
    color: var(--sec-font-color);
    font-size: $font-size-s;
  }
}
.in-more {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8 $space-20;
}
.in-retry {
  margin-left: $space-8;
  border: 0;
  background: none;
  color: var(--primary-color);
  font: inherit;
  cursor: pointer;
}
</style>
