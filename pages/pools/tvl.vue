<template>
  <Page class="ov-page">
    <div class="ov-title">
      <div>
        <span class="ov-crumbs">
          <nuxt-link to="/pools">Pools</nuxt-link> / TVL by chain
        </span>
        <h1>TVL by chain</h1>
        <p>The value of what liquidity pools hold, on each chain.</p>
      </div>
      <span v-if="height" class="ov-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <section class="ov-cells ov-stats">
      <div v-for="s in stats" :key="s.label">
        <span class="label">{{ s.label }}</span>
        <span :class="['ov-value mono', s.ready && s.tone]">
          <template v-if="s.ready">{{ s.value }}</template>
          <i v-else-if="loading" class="sk" style="width: 6rem" />
          <span v-else class="faint">—</span>
        </span>
        <span class="label">{{ s.ready ? s.note : '' }}</span>
      </div>
    </section>

    <section class="ov-card">
      <div class="ov-head tv-head">
        <div>
          <h2>Over time</h2>
          <span class="label">
            Both sides of every pool, at the prices of the time
          </span>
        </div>
        <div class="ov-options" role="group" aria-label="Period">
          <button
            v-for="p in periods"
            :key="p.mode"
            type="button"
            :aria-pressed="String(period.mode === p.mode)"
            @click="setPeriod(p.mode)"
          >
            {{ p.text }}
          </button>
        </div>
      </div>
      <div v-if="loading" class="tv-chart sk" />
      <p v-else-if="!series.length" class="ov-empty">
        TVL history is unavailable right now.
      </p>
      <template v-else>
        <div class="ov-legend label">
          <span
            v-for="s in series"
            :key="s.name"
            @mouseenter="highlight(s.name)"
            @mouseleave="highlight(null)"
          >
            <i class="swatch" :style="{ background: s.color }" />{{
              s.others ? s.name : chainName(s.name)
            }}
          </span>
        </div>
        <VChart
          ref="chart"
          class="tv-chart"
          :option="chart"
          :theme="chartTheme"
          :autoresize="true"
        />
      </template>
    </section>

    <section v-if="rows.length" class="ov-card tv-table">
      <h2>Chains</h2>
      <asset-table
        :columns="columns"
        :rows="rows"
        initial-sort="usd"
        noun="chains"
        min-width="760px"
        :loading="loading"
        @hover="highlight($event && $event.series)"
      >
        <template #name="{ row }">
          <span class="tv-chain">
            <i class="swatch" :style="{ background: row.color }" />
            <asset-icon :asset="baseChainAsset(row.asset)" height="1.4rem" />
            {{ row.name }}
          </span>
        </template>
        <template #usd="{ row }">{{ usd(row.usd) }}</template>
        <template #share="{ row }">
          <span class="tv-share">
            <span aria-hidden="true">
              <i
                :style="{
                  width: `${(row.usd / rows[0].usd) * 100}%`,
                  background: row.color,
                }"
              />
            </span>
            <b>{{ (row.share * 100).toFixed(1) }}%</b>
          </span>
        </template>
        <template #change="{ row }">
          <span :class="['tv-change', tone(row.change)]">
            {{ signed(row.change) }}
          </span>
        </template>
        <template #pools="{ row }">{{ row.pools }}</template>
        <template #largest="{ row }">
          <nuxt-link
            v-if="row.largest"
            class="ov-link"
            :to="`/pool/${row.largest}`"
          >
            {{ showAsset(row.largest) }}
          </nuxt-link>
        </template>
      </asset-table>
    </section>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart } from 'echarts/charts'
import { TooltipComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import AssetTable from './components/assetTable.vue'
import { compactNumber } from '~/utils'
import {
  chainsNow,
  changeOf,
  peakIndex,
  tvlByChain,
  tvlSeries,
} from '~/utils/poolHistory'

use([SVGRenderer, BarChart, TooltipComponent, GridComponent])

const PERIODS = [
  { text: '90 days', mode: '90d', interval: 'day', count: 90 },
  { text: '180 days', mode: '180d', interval: 'day', count: 180 },
  { text: '1 year', mode: '1y', interval: 'week', count: 52 },
  { text: '2 years', mode: '2y', interval: 'week', count: 104 },
  { text: 'All', mode: 'all', interval: 'month', count: 100 },
]
// Chains with their own colour in the chart; smaller ones are added up
const SHOWN = 8
const COLORS = {
  BTC: '#fb923c',
  ETH: '#60a5fa',
  BSC: '#fbbf24',
  BCH: '#2cbe8c',
  TRON: '#f472b6',
  AVAX: '#a78bfa',
  XRP: '#22d3ee',
  DOGE: '#94a3b8',
}
const SPARE = ['#e879f9', '#a3e635', '#f87171', '#2dd4bf']
const OTHERS = '#546672'

const short = new Intl.NumberFormat('en-US', { notation: 'compact' })

export default {
  components: { AssetTable, VChart },
  data() {
    return {
      periods: PERIODS,
      loading: true,
      // responses by period, so going back to one is instant
      histories: {},
    }
  },
  head: {
    title: 'THORChain Network Explorer | TVL by chain',
  },
  computed: {
    ...mapGetters({
      pools: 'getPools',
      runePrice: 'getRunePrice',
      chainsHeight: 'getChainsHeight',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    period() {
      const { period } = this.$route.query
      return PERIODS.find((p) => p.mode === period) ?? PERIODS[0]
    },
    tvl() {
      return tvlByChain(this.histories[this.period.mode])
    },
    // The live pools, so these don't depend on the period
    now() {
      return chainsNow(this.pools, this.tvl)
    },
    series() {
      const spare = [...SPARE]
      return tvlSeries(this.tvl.chains, SHOWN).map((s) => ({
        ...s,
        color: s.others ? OTHERS : (COLORS[s.name] ?? spare.shift() ?? OTHERS),
      }))
    },
    rows() {
      const colors = Object.fromEntries(
        this.series.map((s) => [s.name, s.color])
      )
      return this.now.map((c) => ({
        ...c,
        asset: c.chain,
        name: this.chainName(c.chain),
        largest: c.largest.pool,
        color: colors[c.chain] ?? OTHERS,
        series: colors[c.chain] ? c.chain : 'Others',
      }))
    },
    columns() {
      return [
        { key: 'name', label: 'Chain' },
        { key: 'usd', label: 'TVL', num: true },
        { key: 'share', label: 'Share', num: true },
        {
          key: 'change',
          label: `Change · ${this.span}`,
          num: true,
          tip: 'In USD, so price moves count too',
          noneTip: 'Had no pools at the start of this period',
        },
        { key: 'pools', label: 'Pools', num: true },
        { key: 'largest', label: 'Largest pool' },
      ]
    },
    // "All" starts where the available history does
    span() {
      return this.period.mode === 'all' ? 'all' : this.period.text
    },
    stats() {
      const { totals, times } = this.tvl
      const [first, second] = this.now
      const total = this.now.reduce((sum, c) => sum + c.usd, 0)
      const change = total ? changeOf(total, totals[0]) : null
      const peak = peakIndex(totals)
      return [
        {
          label: 'In the pools now',
          ready: first,
          value: this.usd(total),
          note: this.runePrice
            ? `worth ${compactNumber(total / this.runePrice)} RUNE`
            : '',
        },
        {
          label: `Change · ${this.span}`,
          ready: change !== null,
          value: this.signed(change),
          note: `from ${this.usd(totals[0])}, ${this.date(times[0], true)}`,
          tone: this.tone(change),
        },
        {
          label: `Highest · ${this.span}`,
          ready: totals.length,
          value: this.usd(totals[peak]),
          note: this.date(times[peak], true),
        },
        {
          label: 'Largest chain',
          ready: second,
          value: this.chainName(first?.chain),
          note: second
            ? `${(first.share * 100).toFixed(1)}% of TVL · ${(
                (first.share + second.share) *
                100
              ).toFixed(1)}% with ${this.chainName(second.chain)}`
            : '',
        },
      ]
    },
    chart() {
      const { times, totals } = this.tvl
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params) => {
            const i = params[0].dataIndex
            const line = (name, value, color = '') =>
              `<div class="tooltip-item space"><span class="tooltip-item">${
                color &&
                `<div class="data-color" style="background-color: ${color}"></div>`
              }${name}</span><b>${this.usd(value)}</b></div>`
            return `<div class="tooltip-header">${this.date(times[i], true)}</div>
              <div class="tooltip-body">
                ${params
                  .filter((p) => p.value > 0)
                  .sort((a, b) => b.value - a.value)
                  .map((p) =>
                    line(
                      p.seriesName === 'Others'
                        ? 'Others'
                        : this.chainName(p.seriesName),
                      p.value,
                      p.color
                    )
                  )
                  .join('')}
              </div>
              <div class="tooltip-total">${line('Total', totals[i])}</div>`
          },
        },
        grid: { left: 4, right: 16, top: 10, bottom: 10, containLabel: true },
        xAxis: {
          type: 'category',
          data: times.map((t) => this.date(t)),
          axisLine: { lineStyle: { color: 'var(--border-color)' } },
          axisTick: { show: false },
          axisLabel: { ...label, hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { ...label, formatter: (v) => `$${short.format(v)}` },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
        series: this.series.map((s) => ({
          name: s.name,
          type: 'bar',
          stack: 'tvl',
          barCategoryGap: '20%',
          itemStyle: { color: s.color, borderRadius: 0 },
          emphasis: { focus: 'series' },
          blur: { itemStyle: { opacity: 0.2 } },
          data: s.values,
        })),
      }
    },
  },
  watch: {
    'period.mode': 'load',
  },
  mounted() {
    this.load()
  },
  methods: {
    async load() {
      const { mode, count, interval } = this.period
      if (!this.histories[mode]) {
        this.loading = true
        try {
          const { data } = await this.$api.getTVLHistory(count, interval)
          this.$set(this.histories, mode, data.intervals)
        } catch (error) {
          console.warn('Failed to load the TVL history:', error)
        }
      }
      // another period was picked while this one loaded
      if (mode === this.period.mode) this.loading = false
    },
    setPeriod(period) {
      if (period === this.period.mode) return
      this.$router.replace({ query: { ...this.$route.query, period } })
    },
    highlight(seriesName) {
      const chart = this.$refs.chart
      if (!chart) return
      chart.dispatchAction({ type: 'downplay' })
      if (seriesName) chart.dispatchAction({ type: 'highlight', seriesName })
    },
    date(time, exact = false) {
      const day = moment.utc(time)
      if (this.period.interval === 'month') return day.format('MMM YYYY')
      return day.format(exact ? 'MMM D, YYYY' : 'MMM D')
    },
    usd(value) {
      return `$${compactNumber(value)}`
    },
    signed(share) {
      // past ten times, a percentage is hard to read
      if (share >= 9) return `${(share + 1).toFixed(0)}×`
      const pct = (Math.abs(share) * 100).toFixed(1)
      return `${share < 0 ? '−' : '+'}${pct}%`
    },
    tone(change) {
      return change < 0 ? 'bad' : change > 0 ? 'good' : ''
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.tv-head {
  align-items: center;
}
.tv-chart {
  // other pages set a min-height on every chart
  min-height: 0;
  width: 100%;
  height: 340px;

  @media (max-width: 640px) {
    height: 260px;
  }
}
.tv-table {
  gap: 0;
  padding: 0;
  overflow: hidden;

  h2 {
    padding: $space-14 $space-16;
    border-bottom: 1px solid var(--border-color);
  }
}
.tv-chain {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  font-weight: 600;
}
.tv-change {
  color: var(--tone, inherit);
}
.tv-share {
  display: inline-flex;
  align-items: center;
  gap: $space-12;

  > span {
    width: 110px;
    height: 6px;
    overflow: hidden;
    border-radius: $radius-full;
    background: var(--surface-4-color);

    @media (max-width: 640px) {
      display: none;
    }
  }
  i {
    display: block;
    height: 100%;
    border-radius: inherit;
  }
  b {
    min-width: 3.4rem;
    font-weight: 400;
    text-align: right;

    @media (max-width: 640px) {
      min-width: 0;
    }
  }
}
</style>
