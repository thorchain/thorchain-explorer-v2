<template>
  <div class="ov-page of-page">
    <div class="ov-title">
      <div>
        <span class="ov-crumbs">
          <nuxt-link to="/network">Network</nuxt-link> / Outbound fees
        </span>
        <h1>Outbound fees</h1>
        <p>
          What users pay when THORChain sends coins out, against the gas it
          actually spends.
        </p>
      </div>
      <span v-if="height" class="of-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <p v-if="loaded && !rows.length" class="ov-card ov-empty">
      Outbound fees are unavailable right now.
    </p>
    <template v-else>
      <section class="ov-cells of-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span :class="['mono', 'of-stat', s.tone]">
            <i v-if="!ready" class="sk" style="width: 6rem" />
            <template v-else>
              {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
            </template>
          </span>
          <span class="label">{{ s.note }}</span>
        </div>
      </section>

      <div class="of-row">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>How the fee adjusts</h2>
              <span class="label">
                <template v-if="settings">
                  The multiplier falls as an asset’s surplus grows, from
                  {{ times(settings.max) }} at zero to
                  {{ times(settings.min) }} at
                  {{ settings.target | number('0,0') }} RUNE
                </template>
                <template v-else>
                  The multiplier falls as an asset’s surplus grows
                </template>
              </span>
            </div>
          </div>
          <VChart
            v-if="chart"
            class="of-chart"
            :option="chart"
            :theme="chartTheme"
            :autoresize="true"
          />
          <p v-else-if="loaded" class="ov-empty">
            The fee settings are unavailable right now.
          </p>
          <div v-else class="of-chart sk" />
          <div v-if="chart" class="of-legend">
            <span><i style="background: var(--c-nodes)" />Asset</span>
            <span><i style="background: var(--red)" />At or near the max</span>
            <span>
              <i style="background: var(--warning-color)" />{{
                topSpender.name
              }}, the most gas spent
            </span>
            <span><i class="dash" />Surplus target</span>
          </div>
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Needs attention</h2>
              <span v-if="!ready || alerts.length" class="label">
                Little or no surplus yet, so these charge close to the maximum
              </span>
            </div>
          </div>
          <div v-if="!ready" class="of-alerts">
            <i v-for="i in 3" :key="i" class="sk of-alert-skeleton" />
          </div>
          <div v-else-if="alerts.length" class="of-alerts">
            <div v-for="a in alerts" :key="a.asset" class="of-alert">
              <div>
                <nuxt-link class="ov-link mono" :to="`/pool/${a.asset}`">{{
                  a.name
                }}</nuxt-link>
                <span class="label">
                  Gas used {{ pct(a.used) }} of fees · surplus
                  {{ a.surplus | number('0,0') }} RUNE
                </span>
              </div>
              <b class="mono">{{ times(a.multiplier) }}</b>
            </div>
          </div>
          <p v-else class="label">
            {{
              settings
                ? 'No asset is near the maximum.'
                : 'Unknown while the fee settings are unavailable.'
            }}
          </p>

          <h3>Settings</h3>
          <dl class="of-settings">
            <div v-for="s in settingRows" :key="s.name">
              <dt>{{ s.label }}</dt>
              <dd class="mono">
                <i v-if="!s.value && !loaded" class="sk" style="width: 4rem" />
                <b v-else>{{ s.value || '—' }}</b>
                <small>{{ s.name }}{{ s.source && ` · ${s.source}` }}</small>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section class="ov-card of-table-card">
        <div class="ov-head">
          <div>
            <h2>By chain</h2>
            <span class="label">
              Tokens share their chain’s gas, so they’re grouped under it ·
              sorted by gas spent
            </span>
          </div>
          <button
            v-if="groups.length"
            type="button"
            class="of-button"
            @click="toggleAll"
          >
            {{ allOpen ? 'Collapse all' : 'Expand all' }}
          </button>
        </div>
        <div class="of-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Chain / asset</th>
                <th v-for="c in columns" :key="c" scope="col" class="num">
                  {{ c }}
                </th>
              </tr>
            </thead>
            <tbody v-if="!ready">
              <tr v-for="i in 12" :key="i">
                <th scope="row"><i class="sk" style="width: 7rem" /></th>
                <td v-for="c in columns" :key="c" class="num">
                  <i class="sk" style="width: 4rem" />
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr
                v-for="r in tableRows"
                :id="r.id"
                :key="r.key"
                :class="{ group: r.group, child: r.child }"
              >
                <th scope="row">
                  <div class="of-name">
                    <template v-if="r.group">
                      <button
                        type="button"
                        class="of-caret"
                        :aria-expanded="String(isOpen(r.chain))"
                        :aria-label="`${r.chain} assets`"
                        @click="toggle(r.chain)"
                      >
                        <angle-icon />
                      </button>
                      <asset-icon :asset="baseChainAsset(r.chain)" />
                      <b>{{ r.chain }}</b>
                      <span class="label">{{ r.assets.length }} assets</span>
                      <span v-if="r.atMax" class="of-pill">
                        {{ r.atMax }} near max
                      </span>
                    </template>
                    <template v-else>
                      <asset-icon
                        :asset="r.asset"
                        :height="r.child ? '1.2rem' : undefined"
                      />
                      <nuxt-link
                        v-tooltip="r.asset"
                        class="ov-link mono"
                        :to="`/pool/${r.asset}`"
                        >{{ r.name }}</nuxt-link
                      >
                    </template>
                  </div>
                </th>
                <td :data-label="columns[0]" class="num mono">
                  <span v-if="r.group" class="faint">—</span>
                  <template v-else>{{ amount(r.fee) }} {{ r.ticker }}</template>
                </td>
                <td :data-label="columns[1]" class="num mono">
                  {{ r.withheld | number('0,0') }}
                </td>
                <td :data-label="columns[2]" class="num mono">
                  {{ r.spent | number('0,0') }}
                </td>
                <td :data-label="columns[3]" class="num mono">
                  <span v-if="r.used === null" class="faint">—</span>
                  <span v-else :class="['of-meter', r.usedTone]">
                    <span aria-hidden="true"
                      ><i :style="{ width: width(r.used) }"
                    /></span>
                    <b>{{ pct(r.used) }}</b>
                  </span>
                </td>
                <td :data-label="columns[4]" class="num mono">
                  <span :class="{ faint: !Math.round(r.surplus) }">{{
                    r.surplus | number('0,0')
                  }}</span>
                  <small
                    v-if="!r.group && r.toTarget !== null"
                    class="of-meter info"
                  >
                    <span aria-hidden="true"
                      ><i :style="{ width: width(r.toTarget) }"
                    /></span>
                    <b>{{ pct(Math.min(1, r.toTarget), 0) }}</b>
                  </small>
                </td>
                <td :data-label="columns[5]" class="num mono">
                  <span v-if="r.group" class="label">per asset</span>
                  <template v-else>
                    <b :class="['of-multiplier', r.tone]">{{
                      times(r.multiplier)
                    }}</b>
                    <small v-if="r.atMin">at min</small>
                    <small v-else-if="r.atMax">{{
                      times(r.multiplier) === times(settings.max)
                        ? 'at max'
                        : 'near max'
                    }}</small>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="of-foot">
          <span>
            Withheld, spent and surplus are running totals in RUNE. Gas used
            turns amber at 90% and red at 100%.
          </span>
          <span>THOR.RUNE pays no L1 gas and isn’t listed.</span>
        </div>
      </section>
    </template>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { LineChart, ScatterChart } from 'echarts/charts'
import { TooltipComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import AngleIcon from '~/assets/images/angle-down.svg?inline'
import { compactNumber } from '~/utils'
import { networkSetting } from '~/utils/pendulum'
import {
  feeRows,
  feesByChain,
  feeTotals,
  multiplierAt,
} from '~/utils/outboundFees'

use([SVGRenderer, LineChart, ScatterChart, TooltipComponent, GridComponent])

const TOOLTIP_ROWS = 6
const SETTINGS = {
  max: 'MaxOutboundFeeMultiplierBasisPoints',
  min: 'MinOutboundFeeMultiplierBasisPoints',
  target: 'TargetOutboundFeeSurplusRune',
  usd: 'MinimumL1OutboundFeeUSD',
}

export default {
  components: { AngleIcon, VChart },
  data() {
    return {
      loaded: false,
      fees: undefined,
      mimir: undefined,
      constants: undefined,
      // ETH's 19 assets would bury the other chains on a phone
      open: [this.$route.query.chain ?? (window.innerWidth > 640 ? 'ETH' : '')],
      columns: [
        'Outbound fee',
        'Withheld',
        'Gas spent',
        'Gas used of fees',
        'Surplus · to target',
        'Multiplier',
      ],
    }
  },
  head: {
    title: 'THORChain Network Explorer | Outbound fees',
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
      chainsHeight: 'getChainsHeight',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    found() {
      return Object.fromEntries(
        Object.entries(SETTINGS).map(([key, name]) => [
          key,
          networkSetting(name, this.mimir, this.constants),
        ])
      )
    },
    settings() {
      const { max, min, target } = this.found
      if (!max || !min || !target) return undefined
      return {
        max: max.value / 1e4,
        min: min.value / 1e4,
        target: target.value / 1e8,
      }
    },
    settingRows() {
      const usd = this.$options.filters.currency
      const count = this.$options.filters.number
      return [
        ['max', 'Maximum multiplier', (v) => this.times(v / 1e4)],
        ['min', 'Minimum multiplier', (v) => this.times(v / 1e4)],
        [
          'target',
          'Surplus target per asset',
          (v) => `${count(v / 1e8, '0,0')} RUNE`,
        ],
        ['usd', 'Minimum L1 outbound fee', (v) => usd(v / 1e8)],
      ].map(([key, label, format]) => ({
        label,
        name: SETTINGS[key],
        value: this.found[key] && format(this.found[key].value),
        source: this.found[key]?.source ?? '',
      }))
    },
    rows() {
      return feeRows(this.fees, this.settings)
    },
    // The settings decide which assets are near the max, so wait for them too
    ready() {
      return this.rows.length > 0 && (!!this.settings || this.loaded)
    },
    stats() {
      const t = feeTotals(this.rows)
      const usd = (v) =>
        this.runePrice ? `≈ $${compactNumber(v * this.runePrice)}` : ''
      const note = (v, text) => [usd(v), text].filter(Boolean).join(' · ')
      const known = this.settings
      const near = this.rows.filter((r) => r.atMax).length
      const low = this.rows.filter((r) => r.atMin).length
      return [
        {
          label: 'Fees withheld',
          value: compactNumber(t.withheld),
          unit: 'RUNE',
          note: note(t.withheld, 'charged to users so far'),
        },
        {
          label: 'Gas spent',
          value: compactNumber(t.spent),
          unit: 'RUNE',
          note: note(
            t.spent,
            t.used === null ? '' : `${this.pct(t.used)} of fees withheld`
          ),
        },
        {
          label: 'Surplus',
          value: compactNumber(t.surplus),
          unit: 'RUNE',
          note: note(t.surplus, 'kept by the reserve'),
          tone: 'good',
        },
        {
          label: 'At or near the max fee',
          value: known ? near : '—',
          note: known
            ? `Assets close to ${this.times(known.max)} · ${low} at the ${this.times(known.min)} minimum`
            : 'Fee settings unavailable',
          tone: near ? 'bad' : '',
        },
      ]
    },
    alerts() {
      return this.rows.filter((r) => r.atMax).sort((a, b) => b.used - a.used)
    },
    topSpender() {
      return this.rows.reduce((a, r) => (r.spent > a.spent ? r : a))
    },
    chains() {
      return feesByChain(this.rows)
    },
    groups() {
      return this.chains.filter((c) => c.assets.length > 1)
    },
    allOpen() {
      return this.groups.every((c) => this.isOpen(c.chain))
    },
    tableRows() {
      return this.chains.flatMap((c) => {
        const id = `chain-${c.chain}`
        if (c.assets.length === 1) {
          return [{ ...c.assets[0], id, key: c.assets[0].asset }]
        }
        const children = this.isOpen(c.chain) ? c.assets : []
        return [
          { ...c, group: true, id, key: id },
          ...children.map((a) => ({ ...a, child: true, key: a.asset })),
        ]
      })
    },
    chart() {
      if (!this.rows.length || !this.settings) return null
      const { max, min, target } = this.settings
      // Large surpluses all pay the minimum, so they share the right edge
      const edge = target * 1.25
      const points = this.rows
        .filter((r) => r.multiplier !== null)
        .map((r) => ({ ...r, x: Math.min(r.surplus, edge) }))
      const near = points.filter((p) => p.atMax)
      const last = near.reduce((a, p) => (a && a.x > p.x ? a : p), null)
      const amount = (v) => this.$options.filters.number(v, '0,0')
      const axis = {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
      }
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      const line = (data, lineStyle) => ({
        type: 'line',
        data,
        lineStyle,
        symbol: 'none',
        // the theme smooths lines, and this one is exact
        smooth: false,
        silent: true,
        tooltip: { show: false },
      })
      return {
        tooltip: {
          confine: true,
          trigger: 'item',
          // dots can sit on top of each other, so list everything under it
          formatter: ({ data }) => {
            const here = points.filter(
              (p) =>
                Math.abs(p.x - data.value[0]) < edge / 150 &&
                Math.abs(p.multiplier - data.value[1]) < max / 60
            )
            const more = here.length - TOOLTIP_ROWS
            return [
              ...here
                .sort((a, b) => b.spent - a.spent)
                .slice(0, TOOLTIP_ROWS)
                .map(
                  (p) =>
                    `<div style="display:flex;justify-content:space-between;gap:16px"><b>${p.name}</b><span>${amount(p.surplus)} RUNE · ${this.times(p.multiplier)}</span></div>`
                ),
              more > 0 ? `and ${more} more` : '',
            ].join('')
          },
        },
        grid: { left: 36, right: 24, top: 14, bottom: 26 },
        xAxis: {
          ...axis,
          min: 0,
          max: edge,
          interval: target / 2,
          splitLine: { show: false },
          axisLabel: {
            ...label,
            hideOverlap: true,
            formatter: (v) => {
              const text = v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : `${v}`
              if (v === target) return `${text} target`
              return v >= edge ? `${text}+` : text
            },
          },
        },
        yAxis: {
          ...axis,
          min: 0,
          max: Math.ceil(max),
          interval: 1,
          axisLabel: { ...label, formatter: (v) => `${v}×` },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
        series: [
          line(
            [
              [target, 0],
              [target, Math.ceil(max)],
            ],
            { type: 'dashed', width: 1, color: 'var(--primary-color)' }
          ),
          line(
            [0, target, edge].map((x) => [
              x,
              multiplierAt(x, { max, min, target }),
            ]),
            { width: 2, color: 'var(--font-color)' }
          ),
          {
            type: 'scatter',
            // red and amber dots go last, on top of the others
            data: [...points]
              .sort((a, b) => this.dotRank(a) - this.dotRank(b))
              .map((p) => {
                const rank = this.dotRank(p)
                const color = [
                  'var(--c-nodes)',
                  'var(--warning-color)',
                  'var(--red)',
                ][rank]
                const text =
                  p === last
                    ? near.map((n) => n.name).join(' · ')
                    : rank === 1
                      ? p.name
                      : ''
                return {
                  value: [p.x, p.multiplier],
                  symbolSize: rank ? 12 : 9,
                  itemStyle: { color, opacity: rank ? 1 : 0.75 },
                  label: {
                    show: !!text,
                    position: 'right',
                    distance: 8,
                    formatter: text,
                    fontFamily: 'Roboto Mono',
                    fontSize: 12,
                    color,
                  },
                }
              }),
          },
        ],
      }
    },
  },
  async mounted() {
    await Promise.all([
      this.load('fees', this.$api.getOutboundFees()),
      this.load('mimir', this.$api.getMimir()),
      this.load('constants', this.$api.getConstants()),
    ])
    this.loaded = true
    const { chain } = this.$route.query
    if (!chain) return
    await this.$nextTick()
    document.getElementById(`chain-${chain}`)?.scrollIntoView()
  },
  methods: {
    async load(field, request) {
      try {
        this[field] = (await request).data
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
      }
    },
    dotRank(row) {
      return row.atMax ? 2 : row.asset === this.topSpender.asset ? 1 : 0
    },
    times(value) {
      return value === null ? '—' : `${value.toFixed(2)}×`
    },
    pct(share, decimals = 1) {
      return share === null ? '—' : `${(share * 100).toFixed(decimals)}%`
    },
    width(share) {
      return `${Math.min(1, share) * 100}%`
    },
    // Small fees need their digits: 0.00000939 BTC, but 5,916.79 XRUNE
    amount(value) {
      return value.toLocaleString('en-US', {
        maximumFractionDigits: value >= 100 ? 2 : value >= 1 ? 4 : 8,
      })
    },
    isOpen(chain) {
      return this.open.includes(chain)
    },
    toggle(chain) {
      this.open = this.isOpen(chain)
        ? this.open.filter((c) => c !== chain)
        : [...this.open, chain]
    },
    toggleAll() {
      this.open = this.allOpen ? [] : this.groups.map((c) => c.chain)
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.of-page {
  display: flex;
  flex-direction: column;
}
small {
  font-size: 11px;
  color: var(--font-color);
}
.of-live {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  padding: $space-7 $space-14;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: $font-size-xs;

  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--primary-color);
  }
}

.of-stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-radius: $radius-2lg;

  > div {
    padding: $space-14 $space-16;
  }
  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.of-stat {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--tone, var(--sec-font-color));

  small {
    font-size: $font-size-xs;
  }
}

.of-row {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: $space-16;

  @media (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.of-chart {
  flex: 1;
  width: 100%;
  min-height: 340px;

  @media (max-width: 640px) {
    min-height: 260px;
  }
}
.of-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6 $space-18;
  font-size: $font-size-xs;

  span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
  i {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  .dash {
    width: 16px;
    height: 0;
    border-top: 1px dashed var(--primary-color);
    border-radius: 0;
  }
}

.of-alerts {
  display: flex;
  flex-direction: column;
  gap: $space-8;
}
.of-alert-skeleton {
  height: 52px;
}
.of-alert {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: $space-12;
  padding: $space-10 $space-12;
  border: 1px solid color-mix(in srgb, var(--red) 30%, transparent);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--red) 7%, transparent);

  > div {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: $space-3;
  }
  .ov-link {
    font-weight: 600;
  }
  > b {
    color: var(--red);
  }
}
.of-settings {
  margin: 0;

  > div {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: $space-12;
    padding: $space-8 $space-0;
    border-top: 1px solid var(--divider-color);
    font-size: $font-size-s;
  }
  dd {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: $space-2;
    min-width: 0;
    margin: 0;
    text-align: right;
  }
  small {
    font-size: 10px;
    overflow-wrap: anywhere;
  }
}

.of-table-card {
  gap: 0;
  padding: 0;

  > .ov-head {
    align-items: center;
    padding: $space-14 $space-16;
    border-bottom: 1px solid var(--border-color);
  }
}
.of-button {
  min-height: 32px;
  padding: $space-0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: none;
  color: var(--sec-font-color);
  font: inherit;
  font-size: $font-size-xs;
  cursor: pointer;
}
.of-scroll {
  overflow-x: auto;
}
table {
  width: 100%;
  min-width: 960px;
  border-collapse: collapse;
  font-size: $font-size-s;
}
th,
td {
  padding: $space-9 $space-12;
  text-align: left;
  font-weight: 400;
  color: var(--sec-font-color);

  &:first-child {
    padding-left: $space-16;
  }
  &:last-child {
    padding-right: $space-16;
  }
  > small {
    display: block;
  }
}
thead th {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
  color: var(--font-color);
}
tbody tr {
  border-top: 1px solid var(--divider-color);
  // clears the sticky site header when a link scrolls to a chain
  scroll-margin-top: 80px;

  &.child {
    background: var(--bg-color);
  }
}
.num {
  text-align: right;
  white-space: nowrap;
}
.of-name {
  display: flex;
  align-items: center;
  gap: $space-6;
  // lines names up with those that have a caret
  padding-left: 34px;
  white-space: nowrap;

  .group & {
    padding-left: 0;
  }
  .child & {
    padding-left: 62px;
  }
}
.of-caret {
  display: inline-flex;
  flex: none;
  justify-content: center;
  align-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: none;
  cursor: pointer;

  svg {
    width: 14px;
    height: 14px;
    fill: var(--font-color);
    transform: rotate(-90deg);
    transition: transform 0.15s ease;
  }
  &[aria-expanded='true'] svg {
    transform: none;
  }
}
.of-pill {
  padding: $space-2 $space-8;
  border-radius: $radius-full;
  background: color-mix(in srgb, var(--red) 14%, transparent);
  color: var(--red);
  font-size: 11px;
  font-weight: 600;
}
.of-meter {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: $space-10;

  > span {
    width: 74px;
    height: 6px;
    overflow: hidden;
    border-radius: $radius-full;
    background: var(--surface-4-color);
  }
  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--tone);
  }
  // same width on every row, so the bars line up
  b {
    min-width: 3.4rem;
    font-weight: 400;
    color: var(--sec-font-color);
  }
  &.warn b,
  &.bad b {
    color: var(--tone);
  }
}
small.of-meter {
  display: flex;
  gap: $space-6;

  > span {
    width: 56px;
    height: 4px;
  }
  b {
    min-width: 2.1rem;
    color: var(--font-color);
  }
}
.of-multiplier {
  font-weight: 400;
  color: var(--tone, var(--sec-font-color));

  &.good,
  &.bad {
    font-weight: 600;
  }
}
.of-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-8;
  padding: $space-10 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: $font-size-xs;
}

// Phones: each row becomes a card, with its column names beside the values
@media (max-width: 640px) {
  .of-button {
    min-height: 44px;
  }
  .of-caret {
    width: 44px;
    height: 44px;
  }
  table {
    min-width: 0;
  }
  table,
  tbody {
    display: block;
  }
  thead {
    display: none;
  }
  tbody tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $space-10 $space-12;
    padding: $space-14;
  }
  tbody th,
  tbody .num {
    padding: 0 !important;
    text-align: left;
    white-space: normal;
  }
  tbody th {
    grid-column: 1 / -1;
  }
  .of-name,
  .child .of-name {
    padding-left: 0;
  }
  tbody td::before {
    content: attr(data-label);
    display: block;
    margin-bottom: $space-2;
    font-family: Montserrat, sans-serif;
    font-size: 11px;
    color: var(--font-color);
  }
  .of-meter,
  small.of-meter {
    justify-content: flex-start;
  }
}
</style>
