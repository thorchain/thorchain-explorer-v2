<template>
  <Page class="ov-page" :aria-busy="String(loading)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/network">Network</nuxt-link> / Earnings
        </nav>
        <h1>Earnings</h1>
        <p>What THORChain earns, and where every RUNE of it goes.</p>
      </div>
      <div class="er-periods" role="group" aria-label="Period">
        <button
          v-for="o in periods"
          :key="o.key"
          type="button"
          :aria-pressed="String(period === o.key)"
          @click="setPeriod(o.key)"
        >
          {{ o.text }}
        </button>
      </div>
    </div>

    <p v-if="failed" class="ov-card ov-empty">
      Earnings are unavailable right now.
      <button type="button" class="er-retry" @click="load">Try again</button>
    </p>

    <template v-else>
      <div class="ov-cells er-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span class="mono" :style="{ color: s.color }">
            <i v-if="!totals" class="sk" style="width: 7rem" />
            <template v-else>{{ s.value }}</template>
          </span>
          <span class="label">
            <i v-if="!totals" class="sk" style="width: 9rem" />
            <template v-else>{{ s.note }}</template>
          </span>
        </div>
      </div>

      <!-- Where it goes -->
      <section class="ov-card er-flow-card">
        <div class="er-pad">
          <h2>Where earnings go</h2>
          <span class="label">
            <i v-if="!totals" class="sk" style="width: 22rem" />
            <template v-else>
              {{ periodLabel }} · {{ pct(totals.allocations.share, 0) }} came
              off the top, the pendulum split the other
              {{ pct(totals.pendulum.share, 0) }}
            </template>
          </span>
        </div>
        <div
          v-if="flow"
          class="er-flow"
          :style="{ height: `${flow.height}px` }"
        >
          <div class="er-flow__art">
            <svg
              :viewBox="`0 0 ${flow.width} ${flow.height}`"
              preserveAspectRatio="none"
              role="img"
              :aria-label="flowLabel"
            >
              <path
                v-for="(g, i) in flow.groups"
                :key="`g${i}`"
                :d="g.path"
                :fill="groups[i].color"
                opacity="0.18"
              />
              <path
                v-for="r in flow.recipients"
                :key="r.key"
                :d="r.path"
                :fill="r.color"
                opacity="0.32"
              />
              <rect
                :width="flow.bar"
                :height="flow.source.h"
                fill="var(--font-color)"
              />
              <rect
                v-for="(g, i) in flow.groups"
                :key="`b${i}`"
                :x="g.x"
                :y="g.y"
                :width="flow.bar"
                :height="g.h"
                :fill="groups[i].color"
              />
              <rect
                v-for="r in flow.recipients"
                :key="`r${r.key}`"
                :x="r.x"
                :y="r.y"
                :width="flow.bar"
                :height="Math.max(1, r.h)"
                :fill="r.color"
              />
            </svg>
            <div class="er-flow__mid" style="left: 1.4%; top: 50%">
              <b>System income</b>
            </div>
            <div
              v-for="(g, i) in flow.groups"
              :key="i"
              class="er-flow__mid"
              :style="{
                left: `${((g.x + flow.bar) / flow.width) * 100}%`,
                top: `${Math.max(18, g.y + g.h / 2)}px`,
              }"
            >
              <b>{{ groups[i].name }}</b>
              <span class="mono">{{ usd(groups[i].value) }}</span>
            </div>
          </div>
          <div class="er-flow__labels">
            <div
              v-for="r in flow.recipients"
              :key="r.key"
              :style="{ top: `${r.label}px` }"
            >
              <b>{{ r.name }}</b>
              <span class="mono">{{ usd(r.value) }}</span>
            </div>
          </div>
        </div>
        <div v-else class="er-flow"><i class="sk er-block" /></div>

        <div class="er-table-wrap">
          <table class="er-table">
            <thead>
              <tr>
                <th scope="col">Recipient</th>
                <th scope="col" class="wide">Rule today</th>
                <th scope="col" class="wide">Set by</th>
                <th scope="col" class="num">Share</th>
                <th scope="col" class="num">{{ periodLabel }}</th>
              </tr>
            </thead>
            <tbody v-for="g in tableGroups" :key="g.title">
              <tr class="er-group">
                <th scope="rowgroup" colspan="5">
                  <b>{{ g.title }}</b> <span class="label">· {{ g.note }}</span>
                </th>
              </tr>
              <tr v-for="r in g.rows" :key="r.key">
                <th scope="row">
                  <i class="swatch" :style="{ background: r.color }" />{{
                    r.name
                  }}
                </th>
                <td class="wide">{{ r.rule }}</td>
                <td class="mono er-set wide">{{ r.setBy }}</td>
                <td class="num mono">
                  <i v-if="!totals" class="sk" style="width: 3rem" />
                  <template v-else>{{ pct(r.share) }}</template>
                </td>
                <td class="num mono strong">
                  <i v-if="!totals" class="sk" style="width: 6rem" />
                  <template v-else>${{ r.value | number('0,0') }}</template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="er-foot">
          <span class="label">
            Affiliate rev-share is paid out before these splits. USD at the RUNE
            price of each {{ unit }}.
            <template v-if="rulesChanged">
              Shares differ from today’s rules where a setting changed during
              the period.
            </template>
          </span>
          <nuxt-link class="ov-link" to="/network/pendulum">
            How the pendulum splits the rest
          </nuxt-link>
        </div>
      </section>

      <!-- Recipients -->
      <div class="er-row">
        <section v-for="c in cards" :key="c.title" class="ov-card">
          <div class="ov-head">
            <div>
              <h2>
                <i class="swatch" :style="{ background: c.color }" />{{
                  c.title
                }}
              </h2>
              <span class="label">{{ c.note }}</span>
            </div>
            <nuxt-link class="ov-link" :to="c.to">{{ c.link }}</nuxt-link>
          </div>
          <div class="ov-cells">
            <div v-for="f in c.cells" :key="f.label">
              <span class="label">{{ f.label }}</span>
              <span class="ov-value mono">
                <i v-if="!f.value" class="sk" style="width: 5rem" />
                <template v-else>{{ f.value }}</template>
              </span>
              <span class="label">{{ f.note }}</span>
            </div>
          </div>
        </section>
      </div>

      <!-- Over time -->
      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>{{ weekly ? 'Weekly' : 'Daily' }} earnings</h2>
            <span class="label">{{
              selected
                ? `${selected.name}, on its own scale`
                : 'Bar height is system income, coloured by where it went'
            }}</span>
          </div>
          <span v-if="chartStats" class="label">
            {{ weekly ? 'Weekly' : 'Daily' }} average
            <b class="mono">{{ chartStats.average }}</b> ·
            {{ chartStats.label }}
            <b class="mono">{{ chartStats.value }}</b>
          </span>
        </div>
        <VChart
          v-if="chart"
          :key="recipient"
          class="er-chart"
          :option="chart"
          :theme="chartTheme"
          :autoresize="true"
        />
        <div v-else class="er-chart"><i class="sk er-block" /></div>
        <div class="er-filter" role="group" aria-label="Show recipient">
          <button
            type="button"
            :aria-pressed="String(recipient === 'all')"
            @click="recipient = 'all'"
          >
            All recipients
          </button>
          <button
            v-for="r in filterItems"
            :key="r.key"
            type="button"
            :aria-pressed="String(recipient === r.key)"
            @click="recipient = r.key"
          >
            <i class="swatch" :style="{ background: r.color }" />{{ r.name }}
          </button>
        </div>
      </section>
    </template>
  </Page>
</template>

<script>
import moment from 'moment'
import { mapGetters } from 'vuex'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart } from 'echarts/charts'
import { TooltipComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { compactNumber } from '~/utils'
import { networkSetting } from '~/utils/pendulum'
import {
  ALLOCATIONS,
  PENDULUM_SIDES,
  RECIPIENTS,
  earningsHistory,
  earningsTotals,
  flowLayout,
} from '~/utils/systemEarnings'

use([SVGRenderer, GridComponent, BarChart, TooltipComponent])

// Weeks for "All": Midgard returns at most 400 intervals, over seven years
const ALL_WEEKS = 400
const PERIODS = [
  ...[7, 30, 90, 180, 365].map((d) => ({ key: String(d), text: `${d}D` })),
  { key: 'all', text: 'All' },
]
const DEFAULT_PERIOD = '90'

// Nodes first, so the largest part sits on the axis
const STACK = [...PENDULUM_SIDES, ...ALLOCATIONS]

const utc = (time, format) => moment.utc(time).format(format)

export default {
  components: { VChart },
  data() {
    return {
      periods: PERIODS,
      filterItems: STACK,
      period: DEFAULT_PERIOD,
      recipient: 'all',
      // loaded histories by period
      histories: {},
      loading: true,
      failed: false,
      mimir: undefined,
      constants: undefined,
    }
  },
  head: {
    title: 'THORChain Network Explorer | Earnings',
  },
  computed: {
    ...mapGetters({ network: 'getNetworkData' }),
    weekly() {
      return this.period === 'all'
    },
    unit() {
      return this.weekly ? 'week' : 'day'
    },
    history() {
      return this.histories[this.period]
    },
    totals() {
      return this.history && earningsTotals(this.history)
    },
    periodLabel() {
      if (!this.weekly) return `Last ${this.period} days`
      return this.history
        ? `Since ${utc(this.history[0].start, 'MMM YYYY')}`
        : 'All time'
    },
    stats() {
      const t = this.totals
      const share = (g) => (t ? `${this.pct(g.share)}` : '')
      const of = (key) => t?.recipients.find((r) => r.key === key)
      return [
        {
          label: 'System income',
          value: t && this.usd(t.total),
          note:
            t &&
            `Liquidity fees ${this.usd(t.fees)} · block rewards ${this.usd(t.blockRewards)}`,
        },
        {
          label: 'To nodes',
          value: t && this.usd(t.nodes),
          note: t && `${share(of('nodes'))} · via the pendulum`,
          color: 'var(--c-nodes)',
        },
        {
          label: 'To liquidity providers',
          value: t && this.usd(t.lps),
          note: t && `${share(of('lps'))} · via the pendulum`,
          color: 'var(--c-pools)',
        },
        {
          label: 'To protocol allocations',
          value: t && this.usd(t.allocations.value),
          note: t && `${share(t.allocations)} · POL, TCY, funds, burn`,
        },
      ]
    },
    groups() {
      return [
        {
          name: 'Protocol allocations',
          color: '#94a3b8',
          value: this.totals?.allocations.value,
        },
        {
          name: 'Incentive pendulum',
          color: '#60a5fa',
          value: this.totals?.pendulum.value,
        },
      ]
    },
    flow() {
      return this.totals && flowLayout(this.totals)
    },
    flowLabel() {
      const parts = this.totals.recipients
        .map((r) => `${r.name} ${this.pct(r.share)}`)
        .join(', ')
      return `Where system income went, ${this.periodLabel.toLowerCase()}: ${parts}`
    },
    settings() {
      return Object.fromEntries(
        ALLOCATIONS.map((r) => [
          r.key,
          networkSetting(r.setting, this.mimir, this.constants),
        ])
      )
    },
    tableGroups() {
      const t = this.totals
      const number = this.$options.filters.number
      const row = (r) => {
        const setting = this.settings[r.key]
        const live = t?.recipients.find((x) => x.key === r.key)
        return {
          ...r,
          share: live?.share,
          value: live?.value,
          rule: !r.pool
            ? 'Incentive pendulum'
            : setting
              ? `${setting.value / 100}% of system income`
              : '—',
          setBy: !r.pool
            ? 'getPoolShare'
            : setting
              ? `${r.setting} ${number(setting.value, '0,0')} · ${setting.source}`
              : r.setting,
        }
      }
      return [
        {
          title: 'Taken off the top',
          note: 'fixed shares set by Mimir and constants',
          rows: ALLOCATIONS.map(row),
        },
        {
          title: 'Split by the incentive pendulum',
          note: 'what remains, between nodes and LPs',
          rows: PENDULUM_SIDES.map(row),
        },
      ]
    },
    rulesChanged() {
      return this.totals?.recipients.some((r) => {
        const setting = this.settings[r.key]
        return setting && Math.abs(r.share - setting.value / 10_000) > 0.005
      })
    },
    cards() {
      const t = this.totals
      const money = (v) => (t ? (v === null ? '—' : this.usd(v)) : '')
      const apr = (v) => (this.network ? (v ? this.pct(+v, 2) : '—') : '')
      const node = t?.perNodeDay ?? null
      const active = this.network?.activeNodeCount
      return [
        {
          title: 'Earnings per node',
          color: '#60a5fa',
          note: [
            active && `${active} active nodes`,
            this.network?.bondingAPR &&
              `bond APR ${this.pct(+this.network.bondingAPR, 2)}`,
          ]
            .filter(Boolean)
            .join(' · '),
          to: '/nodes',
          link: 'See nodes',
          cells: [
            { label: 'Weekly', days: 7, note: 'Per node, average' },
            { label: 'Monthly', days: 30, note: 'Per node, 30 days' },
            { label: 'Yearly', days: 365, note: 'Per node, at this pace' },
          ].map((c) => ({ ...c, value: money(node && node * c.days) })),
        },
        {
          title: 'Liquidity providers',
          color: '#2cbe8c',
          note: 'All pools, from the pendulum’s share',
          to: '/pools',
          link: 'See pools',
          cells: [
            {
              label: 'Weekly',
              value: money(t && t.lpsDay * 7),
              note: 'All pools, average',
            },
            {
              label: 'Monthly',
              value: money(t && t.lpsDay * 30),
              note: 'All pools, 30 days',
            },
            {
              label: 'Pool APR',
              value: apr(this.network?.liquidityAPR),
              note: 'Across pools',
            },
          ],
        },
      ]
    },
    selected() {
      return RECIPIENTS.find((r) => r.key === this.recipient)
    },
    chartStats() {
      if (!this.totals) return null
      const key = this.selected?.key ?? 'total'
      // the week still running would pull the average down
      const full = this.history.filter((d) => d.end <= this.loadedAt)
      const sum = full.reduce((a, d) => a + d[key], 0)
      const average = this.usd(sum / (full.length || 1))
      if (this.selected) {
        const { value } = this.totals.recipients.find((r) => r.key === key)
        return { average, label: 'total', value: this.usd(value) }
      }
      const peak = this.history.reduce((a, d) => (d.total > a.total ? d : a))
      const on = utc(peak.start, this.weekly ? 'MMM D, YYYY' : 'MMM D')
      return {
        average,
        label: 'peak',
        value: `${this.usd(peak.total)} ${this.weekly ? 'in the week of' : 'on'} ${on}`,
      }
    },
    chart() {
      const days = this.history
      if (!this.totals) return null
      const series = this.selected ? [this.selected] : STACK
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: ([{ dataIndex }]) => this.tooltip(days[dataIndex], series),
        },
        grid: { left: 56, right: 8, top: 8, bottom: 24, containLabel: false },
        xAxis: {
          type: 'category',
          data: days.map((d) =>
            utc(d.start, days.length > 200 ? 'MMM YYYY' : 'MMM D')
          ),
          axisTick: { show: false },
          axisLabel: {
            hideOverlap: true,
            // about six labels; the first starts in a bit so it isn't cut off
            interval: (i) => {
              const step = Math.max(1, Math.ceil(days.length / 6))
              return i % step === Math.floor(step / 3)
            },
          },
        },
        yAxis: {
          type: 'value',
          splitNumber: 3,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            fontFamily: 'Roboto Mono',
            fontSize: 10,
            color: 'var(--text-faint-color)',
            formatter: (v) => `$${this.$options.filters.number(v, '0,0.0a')}`,
          },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
        series: series.map((r) => ({
          type: 'bar',
          name: r.name,
          stack: 'earnings',
          barWidth: '72%',
          itemStyle: { color: r.color },
          data: days.map((d) => d[r.key]),
        })),
      }
    },
  },
  mounted() {
    const { period } = this.$route.query
    if (PERIODS.some((o) => o.key === period)) this.period = period
    this.load()
    this.loadSettings()
  },
  methods: {
    usd(value) {
      return `${value < 0 ? '−' : ''}$${compactNumber(Math.abs(value))}`
    },
    pct(share, decimals = 1) {
      return `${(share * 100).toFixed(decimals)}%`
    },
    setPeriod(period) {
      if (period === this.period) return
      this.period = period
      this.$router.replace({ query: { ...this.$route.query, period } })
      this.load()
    },
    async load() {
      const { period } = this
      this.failed = false
      this.loading = !this.histories[period]
      if (!this.loading) return
      const all = period === 'all'
      try {
        const { data } = await this.$api.earnings(
          all ? 'week' : 'day',
          all ? ALL_WEEKS : +period + 1
        )
        this.loadedAt = Date.now()
        // The day still running is left out, so periods hold whole days only
        const intervals = all ? data.intervals : data.intervals.slice(0, -1)
        const history = earningsHistory(intervals)
        if (!earningsTotals(history)) throw new Error('No earnings returned')
        this.$set(this.histories, period, Object.freeze(history))
      } catch (error) {
        console.warn('Failed to load earnings:', error)
        if (period === this.period) this.failed = true
      }
      if (period === this.period) this.loading = false
    },
    loadSettings() {
      const get = (field, request) =>
        request
          .then(({ data }) => (this[field] = data))
          .catch((error) => console.warn(`Failed to load ${field}:`, error))
      get('mimir', this.$api.getMimir())
      get('constants', this.$api.getConstants())
    },
    // Only dates, numbers and our own labels go in, never text from the chain
    tooltip(day, series) {
      const row = (name, value, color = 'transparent') =>
        `<div style="display:flex;justify-content:space-between;gap:16px"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${color}"></i>${name}</span><b>${this.usd(value)}</b></div>`
      const running = day.end > this.loadedAt ? ', so far' : ''
      return [
        `<b>${this.weekly ? 'Week of ' : ''}${utc(day.start, 'MMM D, YYYY')}${running}</b>`,
        ...series.map((r) => row(r.name, day[r.key], r.color)),
        series.length > 1 ? row('System income', day.total) : '',
      ].join('')
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.strong {
  font-weight: 600;
  color: var(--sec-font-color);
}

.er-periods,
.er-filter {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6;

  button {
    display: inline-flex;
    align-items: center;
    gap: $space-7;
    min-height: 32px;
    padding: $space-0 $space-12;
    border: 1px solid var(--border-color);
    border-radius: $radius-md;
    background: none;
    color: var(--font-color);
    font: inherit;
    font-size: $font-size-s;
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }
    &[aria-pressed='true'] {
      border-color: var(--chip-on-border);
      background: var(--chip-on-bg);
      color: var(--chip-on-text);
      font-weight: 600;
    }
    @media (max-width: 600px) {
      min-height: 44px;
    }
  }
}
.er-retry {
  border: 0;
  background: none;
  color: var(--primary-color);
  font: inherit;
  cursor: pointer;
}

.er-stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-radius: $radius-2lg;

  > div {
    padding: $space-16 $space-18;
  }
  .mono {
    font-size: $font-size-xl;
    font-weight: 700;
    line-height: 1.25;
    color: var(--sec-font-color);
  }
  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (max-width: 600px) {
    > div {
      padding: $space-12;
    }
    .mono {
      font-size: $font-size-lg;
    }
  }
}

.er-flow-card {
  gap: 0;
  padding: 0;
  overflow: hidden;
}
.er-pad {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  padding: $space-18 $space-18 $space-6;
}
.er-flow {
  display: flex;
  gap: $space-10;
  height: 330px;
  margin: $space-12 $space-18 $space-24;

  &__art {
    position: relative;
    flex: 1;
    min-width: 0;

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
  }
  &__mid {
    position: absolute;
    display: flex;
    flex-direction: column;
    padding-left: $space-10;
    font-size: $font-size-sm;
    pointer-events: none;
    transform: translateY(-50%);

    .mono {
      font-size: $font-size-xs;
      color: var(--sec-font-color);
    }
    @media (max-width: 900px) {
      display: none;
    }
  }
  &__labels {
    position: relative;
    flex: 0 0 min(270px, 56%);
    font-size: $font-size-s;

    > div {
      position: absolute;
      left: 0;
      right: 0;
      display: flex;
      justify-content: space-between;
      gap: $space-8;
      line-height: 20px;
      white-space: nowrap;
      transform: translateY(-50%);
    }
    b {
      font-weight: 600;
    }
    @media (max-width: 600px) {
      font-size: $font-size-xs;
    }
  }
}
.er-block {
  width: 100%;
  height: 100%;
}

.er-table-wrap {
  overflow-x: auto;
  border-top: 1px solid var(--border-color);
}
.er-table {
  width: 100%;
  min-width: 820px;
  border-collapse: collapse;
  font-size: $font-size-s;

  th,
  td {
    padding: $space-10 $space-16;
    text-align: left;
    font-weight: 400;
  }
  tr {
    border-bottom: 1px solid var(--divider-color);
  }
  tbody:last-child tr:last-child {
    border-bottom: 0;
  }
  thead th {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  tbody th[scope='row'] {
    font-weight: 600;
    color: var(--sec-font-color);

    .swatch {
      margin-right: $space-10;
    }
  }
  .num {
    text-align: right;
  }
  .er-group {
    background: var(--surface-3-color);
  }
  .er-set {
    font-size: $font-size-xs;
  }
  @media (max-width: 600px) {
    min-width: 0;

    th,
    td {
      padding: $space-10 $space-12;
    }
    .wide {
      display: none;
    }
  }
}
.er-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-8;
  padding: $space-10 $space-16;
  border-top: 1px solid var(--border-color);
}

.er-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-16;

  h2 .swatch {
    margin-right: $space-8;
  }
  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 600px) {
    .ov-value {
      font-size: $font-size-desktop;
    }
  }
}

.er-chart {
  height: 280px !important;
  min-height: 0;
}
</style>
