<template>
  <Page class="ov-page" :aria-busy="String(loading)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/pools">Pools</nuxt-link> / Pool earnings
        </nav>
        <h1>Pool earnings</h1>
        <p>Which pools bring in the most swap fees, and where those fees go.</p>
      </div>
      <div class="pe-period">
        <span class="label">{{ range }}</span>
        <option-toggle
          label="Period"
          :options="periods"
          :value="period.key"
          @input="setPeriod"
        />
      </div>
    </div>

    <p v-if="failed" class="ov-card ov-empty">
      Pool earnings are unavailable right now.
      <button type="button" class="ov-link pe-retry" @click="load">
        Try again
      </button>
    </p>

    <template v-else>
      <section class="ov-cells ov-stats pe-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span :class="['ov-value mono', s.tone]">
            <i v-if="!ready" class="sk" style="width: 6rem" />
            <template v-else>
              {{ s.value }}
              <small v-if="s.change" :class="['pe-change', tone(s.change)]">
                {{ signed(s.change) }}
              </small>
            </template>
          </span>
          <span class="label">
            <i v-if="!ready" class="sk" style="width: 9rem" />
            <template v-else>{{ s.note }}</template>
          </span>
        </div>
      </section>

      <div class="pe-pair">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>APR by pool</h2>
              <span class="label">
                APR is fees / depth, scaled to a year. Wider pools are deeper,
                and the area is the swap fees.
              </span>
            </div>
            <span v-if="ready" class="label pe-average">
              <i />All pools <b class="mono">{{ pct(totals.apr) }}</b>
            </span>
          </div>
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
                <div
                  v-for="b in chart.bars"
                  :key="b.name"
                  :class="['pe-bar', { others: !b.asset, on: b === active }]"
                  :style="{
                    width: `${b.width * 100}%`,
                    '--bar': b.asset ? assetColorPalette(b.asset) : null,
                  }"
                  @mouseenter="point(b)"
                  @mouseleave="point(null)"
                  @focusin="point(b)"
                  @focusout="point(null)"
                >
                  <component
                    :is="b.asset ? 'nuxt-link' : 'div'"
                    :to="b.asset ? `/pool/${b.asset}` : null"
                    :role="b.asset ? null : 'img'"
                    :aria-label="barLabel(b)"
                  >
                    <i :style="{ height: `${b.height * 100}%` }" />
                  </component>
                </div>
              </div>
              <div
                v-if="tip"
                class="pe-tip"
                :style="tip.style"
                aria-hidden="true"
              >
                <div class="tooltip-header">
                  <asset-icon
                    v-if="tip.bar.asset"
                    :asset="tip.bar.asset"
                    height="1.1rem"
                  />
                  <b>{{ tip.bar.name }}</b>
                </div>
                <table>
                  <thead>
                    <tr>
                      <td />
                      <td />
                      <td>Change</td>
                      <td>Of all pools</td>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="line in tip.lines" :key="line.label">
                      <th scope="row">{{ line.label }}</th>
                      <td class="mono">{{ line.value }}</td>
                      <td :class="['mono pe-change', tone(line.change)]">
                        {{ line.changeText }}
                      </td>
                      <td class="mono">{{ line.share }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div
                v-if="top"
                class="pe-mean"
                :style="{ bottom: `${(totals.apr / top) * 100}%` }"
              />
            </div>
            <div class="pe-names" aria-hidden="true">
              <span
                v-for="b in chart.bars"
                :key="b.name"
                :class="{
                  wide: b.width >= (b.asset ? 0.18 : 0.11),
                  mid: b.width >= 0.055,
                }"
                :style="{ width: `${b.width * 100}%` }"
              >
                <asset-icon v-if="b.asset" :asset="b.asset" height="1.1rem" />
                <b class="mono">{{ b.asset ? b.name : 'Others' }}</b>
              </span>
            </div>
          </div>
        </section>

        <fees-by-pool
          :ranking="ranking"
          :range="shortRange"
          :before="period.before"
          :marked="hovered"
          :loading="!ready"
          :usd="usd"
          :signed="signed"
          :tone="tone"
          @hover="hovered = $event"
        />
      </div>

      <section class="ov-card pe-table">
        <h2>Pools</h2>
        <asset-table
          :columns="columns"
          :rows="rows"
          initial-sort="fees"
          noun="pools"
          min-width="1120px"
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
          <template v-for="key in ['volume', 'fees']" #[key]="{ row }">
            <span :key="key" class="pe-money">
              <span
                v-tooltip="exact(row[key])"
                :class="{ faint: !row[key], strong: key === 'fees' }"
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
          <template #distributed="{ row }">
            <VMenu :triggers="['hover', 'focus', 'touch']" placement="top">
              <button
                type="button"
                class="pe-split"
                :aria-label="`${row.name}: how the fees were distributed`"
              >
                <span v-for="part in split(row)" :key="part.key">
                  <small
                    v-if="part.change"
                    :class="['pe-change', tone(part.change)]"
                  >
                    {{ signed(part.change) }}
                  </small>
                  <span :class="{ faint: !part.rune }">{{
                    usd(part.rune)
                  }}</span>
                  <small class="unit">{{ part.short }}</small>
                </span>
              </button>
              <template #popper>
                <div class="pe-pop">
                  <div class="tooltip-header">
                    <asset-icon :asset="row.asset" height="1.1rem" />
                    <b>{{ row.name }}</b> fees distributed
                  </div>
                  <div class="pe-pop-bar" aria-hidden="true">
                    <i
                      v-for="part in split(row)"
                      :key="part.key"
                      :style="{
                        flexGrow: part.share || 0,
                        background: part.color,
                      }"
                    />
                  </div>
                  <table>
                    <tbody>
                      <tr v-for="part in split(row)" :key="part.key">
                        <th scope="row">
                          <i
                            class="data-color"
                            :style="{ background: part.color }"
                          />
                          {{ part.name }}
                        </th>
                        <td class="mono">{{ usd(part.rune) }}</td>
                        <td class="mono">{{ pct(part.share, 1) }}</td>
                        <td :class="['mono pe-change', tone(part.change)]">
                          {{ part.change ? signed(part.change) : '—' }}
                        </td>
                      </tr>
                      <tr class="total">
                        <th scope="row">Total</th>
                        <td class="mono">{{ usd(row.distributed) }}</td>
                        <td />
                        <td
                          :class="[
                            'mono pe-change',
                            tone(row.distributedChange),
                          ]"
                        >
                          {{
                            row.distributedChange
                              ? signed(row.distributedChange)
                              : '—'
                          }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p>
                    Others are nodes, TCY stakers, the burn, the POL reserve and
                    the dev and marketing funds. Changes are against the
                    {{ period.before }} before.
                  </p>
                </div>
              </template>
            </VMenu>
          </template>
          <template #yearlyFees="{ row }">
            <span
              v-tooltip="exact(row.yearlyFees)"
              :class="{ faint: !row.yearlyFees }"
              >{{ usd(row.yearlyFees) }}</span
            >
          </template>
          <template #apr="{ row }">
            <span class="pe-money">
              <span :class="{ faint: !row.apr }">{{ pct(row.apr) }}</span>
              <small
                v-if="row.aprChange"
                :class="['pe-change', tone(row.aprChange)]"
              >
                {{ points(row.aprChange) }}
              </small>
            </span>
          </template>
          <template #feesDepth="{ row }">
            <span class="pe-money">
              <span :class="{ faint: !row.feesDepth }">{{
                pct(row.feesDepth, 3)
              }}</span>
              <small
                v-if="row.feesDepthChange"
                :class="['pe-change', tone(row.feesDepthChange)]"
              >
                {{ signed(row.feesDepthChange) }}
              </small>
            </span>
          </template>
          <template #depth="{ row }">
            <span class="pe-depth">
              <span v-for="side in depthSides(row)" :key="side.key">
                <small
                  v-if="side.change"
                  :class="['pe-change', tone(side.change)]"
                >
                  {{ signed(side.change) }}
                </small>
                <span v-tooltip="side.exact">{{ side.amount }}</span>
                <small class="unit">{{ side.unit }}</small>
              </span>
            </span>
          </template>
          <template #note>
            <span>
              USD at the current RUNE price. Changes are in RUNE, against the
              {{ period.before }} before; depth changes are since the start of
              the period.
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
import FeesByPool from './components/feesByPool.vue'
import { compactNumber } from '~/utils'
import {
  earningRows,
  earningTotals,
  aprBars,
  feesRanking,
} from '~/utils/poolEarnings'

const PERIODS = [
  { key: 'day', text: '24h', before: 'day', api: '' },
  { key: 'week', text: '7D', before: '7 days', api: 'Week' },
  { key: 'month', text: '30D', before: 'month', api: 'Month' },
  { key: 'year', text: 'Year', before: 'year', api: 'Year' },
]
const DEFAULT_PERIOD = PERIODS[1]

export default {
  components: { AssetTable, FeesByPool },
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
      // the pool pointed at, in the chart or the table
      hovered: null,
      // the bar pointed at, which gets the popover
      pointed: null,
      columns: [
        { key: 'name', label: 'Pool' },
        { key: 'volume', label: 'Volume', num: true },
        { key: 'fees', label: 'Swap fees', num: true },
        {
          key: 'feesDepth',
          label: 'Fees / depth',
          num: true,
          tip: 'Swap fees of this period ÷ the value of both sides of the pool. The change is relative to the ratio of the period before.',
        },
        {
          key: 'distributed',
          label: 'Distributed',
          num: true,
          tip: 'Where the fees went: to the pool’s liquidity providers (LPs), and to nodes and the protocol.',
        },
        {
          key: 'yearlyFees',
          label: 'Est. yearly earnings',
          num: true,
          tip: 'Swap fees of this period over a year.',
        },
        {
          key: 'apr',
          label: 'APR',
          num: true,
          tip: 'Estimated yearly earnings ÷ the value of both sides of the pool. It is what the pool earns, not what its LPs receive. Changes are in percentage points.',
        },
        {
          key: 'depth',
          label: 'Depth',
          num: true,
          tip: 'Asset and RUNE in the pool at the end of the period, and how much each changed since its start.',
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
    chart() {
      return aprBars(this.rows, this.period.key)
    },
    ranking() {
      return feesRanking(this.rows)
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
    tip() {
      const bar = this.pointed
      if (!bar || !this.ready) return null
      const line = (label, value, change, format, share) => ({
        label,
        value,
        change,
        changeText: change ? format(change) : '—',
        share: share === undefined ? '' : this.pct(share, 1),
      })
      return {
        bar,
        style: this.tipPlace(bar),
        lines: [
          line('APR', this.pct(bar.apr), bar.aprChange, this.points),
          line(
            'Fees',
            this.usd(bar.fees),
            bar.feesChange,
            this.signed,
            this.totals.fees > 0 ? bar.fees / this.totals.fees : null
          ),
          line(
            'Depth',
            this.usd(bar.depth),
            bar.runeDepthChange,
            this.signed,
            bar.width
          ),
        ],
      }
    },
    // Whole UTC days, the last one included
    days() {
      const first = this.history?.pools[0]
      if (!first) return null
      return {
        start: moment.unix(+first.startTime).utc(),
        end: moment.unix(+first.endTime - 1).utc(),
      }
    },
    range() {
      if (!this.days) return ''
      const { start, end } = this.days
      const last = `${end.format('MMM D, YYYY')} UTC`
      if (start.isSame(end, 'day')) return last
      const sameYear = start.isSame(end, 'year')
      return `${start.format(sameYear ? 'MMM D' : 'MMM D, YYYY')} – ${last}`
    },
    shortRange() {
      if (!this.days) return ''
      const { start, end } = this.days
      if (start.isSame(end, 'day')) return end.format('MMM D')
      if (!start.isSame(end, 'year')) {
        return `${start.format('MMM D, YYYY')} – ${end.format('MMM D, YYYY')}`
      }
      const sameMonth = start.isSame(end, 'month')
      return `${start.format('MMM D')} – ${end.format(sameMonth ? 'D' : 'MMM D')}`
    },
    stats() {
      const t = this.totals
      if (!t) {
        return [
          'Swap fees',
          'Volume',
          'From the top 2 pools',
          'Fees ÷ depth',
          'Pool depth',
        ].map((label) => ({ label }))
      }
      const { number } = this.$options.filters
      const lead = this.ranking.top.slice(0, 2)
      const versus = this.history.previous
        ? ` · vs previous ${this.period.before}`
        : ''
      return [
        {
          label: 'Swap fees',
          value: this.usd(t.fees),
          tone: 'good',
          change: t.feesChange,
          note: `${number(t.fees, '0,0')} RUNE${versus}`,
        },
        {
          label: 'Volume',
          value: this.usd(t.volume),
          change: t.volumeChange,
          note: `${number(t.swaps, '0,0')} swaps`,
        },
        {
          label: 'From the top 2 pools',
          value: lead.length
            ? this.pct(
                lead.reduce((total, r) => total + r.share, 0),
                1
              )
            : '—',
          note: lead.length
            ? `of all fees · ${lead.map((r) => r.name).join(' and ')}`
            : 'no fees in this period',
        },
        {
          label: 'Fees ÷ depth',
          value: this.pct(t.apr, 1),
          note: 'Annualised · not what LPs earn',
        },
        {
          label: 'Pool depth',
          value: this.usd(t.depth),
          change: t.depthChange,
          note: 'Since the start of the period',
        },
      ]
    },
  },
  watch: {
    chart() {
      this.pointed = null
    },
    'period.key': 'load',
  },
  mounted() {
    this.load()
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
    depthSides(row) {
      return [
        ['assetDepth', row.ticker],
        ['runeDepth', 'RUNE'],
      ].map(([key, unit]) => ({
        key,
        unit,
        amount: compactNumber(row[key]),
        exact: `${this.$options.filters.number(row[key], '0,0.00[000000]')} ${unit}`,
        change: row[`${key}Change`],
      }))
    },
    pct(share, decimals = 2) {
      return share === null ? '—' : `${(share * 100).toFixed(decimals)}%`
    },
    points(change) {
      const value = (Math.abs(change) * 100).toFixed(2)
      return `${change < 0 ? '−' : '+'}${value} pp`
    },
    split(row) {
      const part = (key, name, short, color) => ({
        key,
        name,
        short,
        color,
        rune: row[key],
        share: row.distributed > 0 ? row[key] / row.distributed : null,
        change: row[`${key}Change`],
      })
      return [
        part('lps', 'Liquidity providers', 'LPs', '#2cbe8c'),
        part('others', 'Others', 'Others', '#60a5fa'),
      ]
    },
    signed(share) {
      // past ten times, a percentage is hard to read
      if (share >= 9) return `${(share + 1).toFixed(0)}×`
      const pct = (Math.abs(share) * 100).toFixed(1)
      if (pct === '0.0') return '0.0%'
      return `${share < 0 ? '−' : '+'}${pct}%`
    },
    tone(change) {
      // what rounds to 0.0% is neither
      if (!change || Math.abs(change) < 0.0005) return null
      return change < 0 ? 'bad' : 'good'
    },
    point(bar) {
      this.pointed = bar
      this.hovered = bar && bar.asset
    },
    // Just above a low bar, beside a tall one, and always inside the plot
    tipPlace(bar) {
      const { bars } = this.chart
      const start = bars
        .slice(0, bars.indexOf(bar))
        .reduce((total, b) => total + b.width, 0)
      const end = start + bar.width
      const share = (v) => `${v * 100}%`
      if (bar.height < 0.45) {
        return {
          left: `clamp(0px, ${share((start + end) / 2)} - var(--tip) / 2, 100% - var(--tip))`,
          bottom: `calc(${share(bar.height)} + 10px)`,
        }
      }
      const top = `min(${share(1 - bar.height)}, 100% - 130px)`
      return (start + end) / 2 > 0.5
        ? { top, right: `min(${share(1 - start)} + 10px, 100% - var(--tip))` }
        : { top, left: `min(${share(end)} + 10px, 100% - var(--tip))` }
    },
    barLabel(b) {
      return `${b.name}: ${this.pct(b.apr)} APR on ${this.usd(b.depth)}, ${this.usd(b.fees)} in swap fees.`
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

// five figures; the first takes a whole row where they stand in pairs
.pe-stats {
  grid-template-columns: repeat(5, minmax(0, 1fr));

  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > div:first-child {
      grid-column: 1 / -1;
    }
  }
}
.ov-value .pe-change {
  font-size: $font-size-xs;
  color: var(--tone, var(--font-color));
}

.pe-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-16;

  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
  }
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
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;

  &.sk {
    height: 296px;
  }
}
.pe-plot {
  position: relative;
  // as tall as the card beside it
  flex: 1 0 auto;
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
  min-width: 0;
  height: 100%;
  // a gap that leaves the widths in proportion
  padding-right: 2px;

  > * {
    display: flex;
    align-items: flex-end;
    height: 100%;

    &:focus-visible {
      outline: 2px solid var(--primary-color);
    }
  }
  i {
    display: block;
    width: 100%;
    min-height: 1px;
    border-radius: $radius-xs $radius-xs 0 0;
    background: var(--bar, var(--primary-color));
    // keeps colours close to the card's, like XRP's, visible
    box-shadow: inset 0 0 0 1px
      color-mix(in srgb, var(--sec-font-color) 25%, transparent);
    opacity: 0.75;
    transition: opacity 0.15s;
  }
  &.others {
    --bar: var(--text-faint-color);
  }
  &:hover i,
  &.on i {
    opacity: 1;
  }
}
.pe-tip {
  --tip: 290px;

  position: absolute;
  z-index: 2;
  width: var(--tip);
  padding: $space-10;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--card-bg-color);
  box-shadow: 0 6px 20px rgb(0 0 0 / 35%);
  font-size: $font-size-xs;
  color: var(--sec-font-color);
  pointer-events: none;

  table {
    width: 100%;
    margin-top: $space-5;
    border-collapse: collapse;
  }
  th {
    font-weight: 400;
    text-align: left;
  }
  td {
    padding: $space-4 $space-0 $space-4 $space-8;
    text-align: right;
    white-space: nowrap;
  }
  thead td {
    font-size: 11px;
    color: var(--font-color);
  }
  @media (max-width: 640px) {
    --tip: 270px;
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
  // hidden would keep the table header from sticking to the page
  overflow: clip;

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
.pe-split {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: inherit;
  cursor: help;

  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
}
.pe-pop {
  display: flex;
  flex-direction: column;
  gap: $space-8;
  width: 290px;
  max-width: 100%;
  font-size: $font-size-xs;

  table {
    width: 100%;
    border-collapse: collapse;
  }
  th {
    font-weight: 400;
    text-align: left;
  }
  .data-color {
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: $space-4;
  }
  td {
    padding: $space-4 $space-0 $space-4 $space-8;
    text-align: right;
    white-space: nowrap;
  }
  .total > * {
    border-top: 1px solid var(--border-color);
    font-weight: 600;
  }
  p {
    margin: 0;
    line-height: 1.5;
    color: var(--font-color);
  }
}
.pe-pop-bar {
  display: flex;
  gap: 2px;
  height: 8px;

  i {
    flex: 0 1 0;
    border-radius: $radius-xs;
  }
}
.pe-split,
.pe-depth {
  display: inline-flex;
  flex-direction: column;

  small {
    font-size: 11px;
  }
  .unit {
    color: var(--font-color);
  }
}
</style>
