<template>
  <Page class="ov-page" :aria-busy="String(loading)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/pools">Pools</nuxt-link> / RUNEPool
        </nav>
        <h1>RUNEPool</h1>
        <p>RUNE from providers, which the protocol spread over its pools.</p>
      </div>
      <span v-if="height" class="ov-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <!-- What still works -->
    <section v-if="status" class="ov-card rp-state">
      <span
        v-for="s in states"
        :key="s.name"
        :class="['rp-pill', s.on ? 'good' : 'bad']"
      >
        <i />{{ s.name }} {{ s.on ? 'open' : 'paused' }}
      </span>
      <span v-if="idleDays !== null">
        The protocol last moved RUNE in or out of a pool
        <b>{{ idleDays | number('0,0') }} days ago</b>.
      </span>
      <nuxt-link class="ov-link" to="/network/settings?area=pol">
        RUNEPool settings
      </nuxt-link>
    </section>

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

    <!-- Where the RUNE is -->
    <section class="ov-card rp-table">
      <div class="rp-pad">
        <div class="ov-head">
          <div>
            <h2>Where it is</h2>
            <span class="label">
              Both sides of each pool, in RUNE. Providers and the Reserve share
              all of it.
            </span>
          </div>
          <div v-if="summary" class="ov-legend label">
            <span v-for="o in owners" :key="o.name">
              <i class="swatch" :style="{ background: o.color }" />{{ o.name }}
              <b class="mono">{{ pct(o.share, 1) }}</b>
            </span>
          </div>
        </div>
        <div v-if="summary" class="rp-bar" aria-hidden="true">
          <i
            v-for="o in owners"
            :key="o.name"
            :style="{ width: `${o.share * 100}%`, background: o.color }"
          />
        </div>
        <p v-if="claimed.length" class="rp-note">
          <b>{{ claimed.map((r) => r.name).join(' and ') }}</b>
          {{ claimed.length > 1 ? 'positions are' : 'position is' }} worth
          nothing now: synths are owed the whole pool, so none is left for
          liquidity providers until synths are redeemed.
          {{ claimed.length > 1 ? 'They were' : 'It was' }} worth
          <span class="mono">{{ rune(claimedAdded) }}</span> when added.
        </p>
      </div>
      <p v-if="!loading && !positions.length" class="ov-empty">
        RUNEPool’s positions are unavailable right now.
      </p>
      <asset-table
        v-else-if="positions.length"
        :columns="positionColumns"
        :rows="positions"
        initial-sort="value"
        noun="pools"
        min-width="720px"
        :loading="loading"
      >
        <template #name="{ row }">
          <span class="rp-name">
            <asset-icon :asset="row.asset" height="1.4rem" />
            <nuxt-link class="ov-link mono" :to="`/pool/${row.asset}`">
              {{ row.name }}
            </nuxt-link>
          </span>
        </template>
        <template #value="{ row }">
          <span v-tooltip="usd(row.value)" :class="{ faint: row.value < 1 }">
            {{ row.value | number('0,0') }}
          </span>
        </template>
        <template #added="{ row }">{{ row.added | number('0,0') }}</template>
        <template #share="{ row }">{{ pct(row.share, 1) }}</template>
        <template #synths="{ row }">
          <span :class="['rp-tone', { bad: row.claimed }]">
            {{ pct(row.synths, 1) }}
          </span>
        </template>
        <template #moved="{ row }">
          <span v-tooltip="`Block ${number(row.moved)}`">
            {{ days(height - row.moved) }} days ago
          </span>
        </template>
      </asset-table>
      <div v-else class="rp-pad"><i class="sk rp-block" /></div>
    </section>

    <!-- Decline -->
    <section class="ov-card">
      <div class="ov-head">
        <div>
          <h2>Units held by providers</h2>
          <span class="label">
            At the end of each month. Units only change with deposits and
            withdrawals, not with prices.
          </span>
        </div>
        <span v-if="summary" class="label">
          1 unit is worth
          <b class="mono">{{ summary.unitPrice.toFixed(3) }} RUNE</b> now
        </span>
      </div>
      <VChart
        v-if="history.length"
        class="rp-chart"
        :option="chart"
        :theme="chartTheme"
        :autoresize="true"
      />
      <i v-else-if="loading" class="sk rp-chart" />
      <p v-else class="ov-empty">
        RUNEPool’s history is unavailable right now.
      </p>
    </section>

    <!-- Providers -->
    <section class="ov-card rp-table">
      <div class="ov-head rp-pad rp-tools">
        <h2>Providers</h2>
        <form class="rp-filters" role="search" @submit.prevent>
          <input
            v-model.trim="search"
            type="search"
            aria-label="Search by address"
            placeholder="e.g. thor10cf…"
          />
          <div class="ov-options" role="group" aria-label="Providers">
            <button
              v-for="g in groups"
              :key="g.name"
              type="button"
              :aria-pressed="String(showLeft === g.left)"
              @click="showLeft = g.left"
            >
              {{ g.name }} <span class="mono">{{ g.count }}</span>
            </button>
          </div>
        </form>
      </div>
      <asset-table
        v-if="shownProviders.length"
        :key="String(showLeft)"
        :columns="providerColumns"
        :rows="shownProviders"
        :initial-sort="showLeft ? 'deposited' : 'value'"
        noun="providers"
        min-width="820px"
        :limit="15"
        :step="50"
      >
        <template #address="{ row }">
          <Address :address="row.address" :use-custom-name="true" />
        </template>
        <template #value="{ row }">
          <span v-tooltip="usd(row.value)">
            {{ row.value | number('0,0.00') }}
          </span>
        </template>
        <template #share="{ row }">{{ pct(row.share) }}</template>
        <template #deposited="{ row }">
          {{ row.deposited | number('0,0.00') }}
        </template>
        <template #withdrawn="{ row }">
          <span :class="{ faint: !row.withdrawn }">
            {{ row.withdrawn | number('0,0.00') }}
          </span>
        </template>
        <template #pnl="{ row }">
          <span :class="['rp-money rp-tone', tone(row.pnl)]">
            {{ signed(row.pnl) }}
            <small v-if="row.result !== null">
              {{ signedPct(row.result) }}
            </small>
          </span>
        </template>
        <template #age="{ row }">{{ days(row.age) }} days ago</template>
        <template #wait="{ row }">
          <span v-if="row.wait" class="rp-tone warn">
            in {{ days(row.wait) }} days
          </span>
          <span v-else>Now</span>
        </template>
      </asset-table>
      <p v-else-if="!loading" class="ov-empty">
        {{
          providers.length
            ? 'No providers match this address.'
            : 'The providers are unavailable right now.'
        }}
      </p>
      <div v-else class="rp-pad"><i class="sk rp-block" /></div>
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
import Address from '~/components/transactions/Address.vue'
import { compactNumber } from '~/utils'
import {
  SECONDS_PER_BLOCK,
  positionRows,
  providerRows,
  runePoolStatus,
  runePoolSummary,
  unitsChange,
  unitsHistory,
} from '~/utils/runePool'

use([SVGRenderer, BarChart, TooltipComponent, GridComponent])

const ADDRESS = { key: 'address', label: 'Provider' }
const DEPOSITED = { key: 'deposited', label: 'Deposited', num: true }
const WITHDRAWN = { key: 'withdrawn', label: 'Withdrawn', num: true }
const RESULT = {
  key: 'pnl',
  label: 'Result',
  num: true,
  tip: 'Value now plus everything withdrawn, minus everything deposited, in RUNE.',
}

export default {
  components: { Address, AssetTable, VChart },
  data() {
    return {
      loading: true,
      runePool: undefined,
      rawPositions: undefined,
      thorPools: undefined,
      rawProviders: undefined,
      rawHistory: undefined,
      mimir: undefined,
      constants: undefined,
      showLeft: false,
      search: '',
      positionColumns: [
        { key: 'name', label: 'Pool' },
        { key: 'value', label: 'Worth now', num: true },
        {
          key: 'added',
          label: 'Worth when added',
          num: true,
          tip: 'In RUNE, at the prices of the time. Without what was withdrawn since.',
        },
        {
          key: 'share',
          label: 'Share of LPs',
          num: true,
          tip: 'RUNEPool’s part of all liquidity provider units in the pool.',
        },
        {
          key: 'synths',
          label: 'Owed to synths',
          num: true,
          tip: 'Synths, compared with the value of both sides of the pool. From 100%, nothing is left for liquidity providers.',
        },
        { key: 'moved', label: 'Last moved', num: true },
      ],
    }
  },
  head: {
    title: 'THORChain Network Explorer | RUNEPool',
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
      chainsHeight: 'getChainsHeight',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    summary() {
      return runePoolSummary(this.runePool)
    },
    status() {
      return this.height
        ? runePoolStatus(this.mimir, this.constants, this.height)
        : null
    },
    states() {
      return [
        { name: 'Deposits', on: this.status.deposits },
        { name: 'Withdrawals', on: this.status.withdrawals },
      ]
    },
    positions() {
      return positionRows(this.rawPositions, this.thorPools)
    },
    claimed() {
      return this.positions.filter((r) => r.claimed)
    },
    claimedAdded() {
      return this.claimed.reduce((t, r) => t + r.added, 0)
    },
    idleDays() {
      if (!this.positions.length || !this.height) return null
      return this.days(
        this.height - Math.max(...this.positions.map((r) => r.moved))
      )
    },
    owners() {
      const { providers, reserve } = this.summary
      return [
        { name: 'Providers', color: '#2cbe8c', share: providers.share },
        { name: 'Reserve', color: '#60a5fa', share: reserve.share },
      ]
    },
    providers() {
      return providerRows(this.rawProviders, {
        height: this.height,
        maturity: this.status?.maturity,
      })
    },
    active() {
      return this.providers.filter((p) => p.active)
    },
    groups() {
      return [
        { name: 'Still in', left: false, count: this.active.length },
        {
          name: 'Left',
          left: true,
          count: this.providers.length - this.active.length,
        },
      ]
    },
    shownProviders() {
      const search = this.search.toLowerCase()
      return this.providers.filter(
        (p) => p.active !== this.showLeft && p.address.includes(search)
      )
    },
    providerColumns() {
      if (this.showLeft) return [ADDRESS, DEPOSITED, WITHDRAWN, RESULT]
      const locked = this.status?.maturity
        ? `Deposits stay locked for ${this.days(this.status.maturity)} days after the last one.`
        : null
      return [
        ADDRESS,
        { key: 'value', label: 'Value · RUNE', num: true },
        { key: 'share', label: 'Share', num: true },
        DEPOSITED,
        WITHDRAWN,
        RESULT,
        { key: 'age', label: 'Last deposit', num: true },
        { key: 'wait', label: 'Can withdraw', num: true, tip: locked },
      ]
    },
    history() {
      return unitsHistory(this.rawHistory)
    },
    stats() {
      const p = this.summary?.providers
      const largest = Math.max(0, ...this.active.map((a) => a.share))
      const change = unitsChange(this.history)
      return [
        {
          label: 'Providers’ RUNE now',
          ready: p,
          value: p && this.rune(p.value),
          note: p && `≈ ${this.usd(p.value)}`,
        },
        {
          label: 'Providers’ result',
          ready: p,
          value: p && this.signedPct(p.result),
          note:
            p &&
            `${this.compact(p.pnl)} on ${this.rune(p.deposit)} put in, net of withdrawals`,
          tone: p && this.tone(p.pnl),
        },
        {
          label: 'Providers',
          ready: this.active.length,
          value: this.number(this.active.length),
          note: `the largest has ${this.pct(largest, 0)} of it`,
        },
        {
          label: 'Units · 12 months',
          ready: change !== null,
          value: this.signedPct(change),
          note: 'deposits minus withdrawals',
          tone: change < 0 ? 'bad' : 'good',
        },
      ]
    },
    chart() {
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      const month = (d) => moment.utc(d.time).format('MMM YYYY')
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: ([{ dataIndex }]) => {
            const d = this.history[dataIndex]
            const line = (name, value) =>
              `<span><span>${name}</span><b>${value}</b></span>`
            return `<div class="tooltip-header">${month(d)}</div>
              <div class="tooltip-body">
                ${line('Units', this.number(d.units))}
                ${line('Providers', this.number(d.count))}
              </div>`
          },
        },
        grid: { left: 4, right: 16, top: 10, bottom: 4, containLabel: true },
        xAxis: {
          type: 'category',
          data: this.history.map(month),
          axisLine: { lineStyle: { color: 'var(--border-color)' } },
          axisTick: { show: false },
          axisLabel: { ...label, hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          splitNumber: 4,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { ...label, formatter: (v) => compactNumber(v) },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
        series: [
          {
            type: 'bar',
            barCategoryGap: '25%',
            itemStyle: { color: '#2cbe8c', borderRadius: [2, 2, 0, 0] },
            data: this.history.map((d) => d.units),
          },
        ],
      }
    },
  },
  async mounted() {
    // Little happens here, so once per visit is enough
    await Promise.all([
      this.load('runePool', this.$api.getRunePool()),
      this.load('rawPositions', this.$api.getRunePoolsInfo()),
      this.load('thorPools', this.$api.getThorPools()),
      this.load('rawProviders', this.$api.getRunePoolProviders()),
      this.load(
        'rawHistory',
        this.$api.getRunePoolHistory(),
        (d) => d.intervals
      ),
      this.load('mimir', this.$api.getMimir()),
      this.load('constants', this.$api.getConstants()),
    ])
    this.loading = false
  },
  methods: {
    async load(field, request, pick = (data) => data) {
      try {
        this[field] = Object.freeze(pick((await request).data))
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
      }
    },
    number(value) {
      return this.$options.filters.number(value, '0,0')
    },
    compact(value) {
      return compactNumber(value)
    },
    rune(value) {
      return `${compactNumber(value)} RUNE`
    },
    usd(value) {
      return this.runePrice ? `$${compactNumber(value * this.runePrice)}` : '—'
    },
    pct(share, decimals = 2) {
      return share === null ? '—' : `${(share * 100).toFixed(decimals)}%`
    },
    sign(value) {
      return value < 0 ? '−' : value > 0 ? '+' : ''
    },
    signed(value) {
      const amount = this.$options.filters.number(Math.abs(value), '0,0.00')
      return this.sign(value) + amount
    },
    signedPct(share) {
      return `${this.sign(share)}${(Math.abs(share) * 100).toFixed(1)}%`
    },
    tone(value) {
      return value < 0 ? 'bad' : value > 0 ? 'good' : ''
    },
    days(blocks) {
      return Math.floor((blocks * SECONDS_PER_BLOCK) / 86400)
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.rp-tone {
  color: var(--tone, inherit);
}
.rp-state {
  flex-flow: row wrap;
  align-items: center;
  gap: $space-8 $space-14;
  padding: $space-12 $space-16;
  font-size: $font-size-s;

  .ov-link {
    margin-left: auto;
  }
}
.rp-pill {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  padding: $space-4 $space-10;
  border-radius: $radius-full;
  background: color-mix(in srgb, var(--tone) 14%, transparent);
  color: var(--tone);
  font-size: $font-size-xs;
  font-weight: 600;

  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--tone);
  }
}

.rp-table {
  gap: 0;
  padding: 0;
  overflow: hidden;
}
.rp-pad {
  display: flex;
  flex-direction: column;
  gap: $space-14;
  padding: $space-18 $space-16;
  border-bottom: 1px solid var(--border-color);
}
.rp-bar {
  display: flex;
  gap: 2px;
  height: 8px;
  overflow: hidden;
  border-radius: $radius-full;
}
.rp-note {
  padding: $space-10 $space-12;
  border: 1px solid color-mix(in srgb, var(--warning-color) 30%, transparent);
  border-radius: $radius-md;
  background: color-mix(in srgb, var(--warning-color) 7%, transparent);
  font-size: $font-size-s;
  line-height: 1.5;

  .mono {
    color: var(--sec-font-color);
  }
}
.rp-block {
  width: 100%;
  height: 180px;
}
.rp-name {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
}
.rp-money {
  display: inline-flex;
  flex-direction: column;

  small {
    font-size: 11px;
  }
}

.rp-chart {
  // other pages set a min-height on every chart
  min-height: 0;
  width: 100%;
  height: 240px;
}

.ov-head.rp-tools {
  flex-direction: row;
  align-items: center;
  padding: $space-12 $space-16;
}
.rp-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-10;
}
.rp-filters input[type='search'] {
  min-height: 32px;
  width: 200px;
  padding: $space-0 $space-12;
  // inputs can't have a border: base.scss removes it
  box-shadow: inset 0 0 0 1px var(--border-color);
  border-radius: $radius-md;
  background: none;
  color: var(--sec-font-color);
  font: inherit;
  font-size: $font-size-s;

  &::placeholder {
    color: var(--font-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  @media (max-width: 640px) {
    min-height: 44px;
    // smaller text makes iPhones zoom in
    font-size: 16px;
  }
}
</style>
