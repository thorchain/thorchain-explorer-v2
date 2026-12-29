<template>
  <Page class="ov-page">
    <div class="ov-title">
      <div>
        <h1>Pools</h1>
        <p>Every asset THORChain holds, and what it’s used for.</p>
      </div>
      <span v-if="height" class="pl-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <!-- Activity, one period at a time -->
    <section class="ov-card pl-activity">
      <div class="pl-activity__head">
        <span class="label">Pool activity</span>
        <div class="pl-periods" role="group" aria-label="Period">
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
      <div class="ov-cells pl-stats">
        <div v-for="s in stats" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span :class="['mono', s.tone]">
            <i v-if="s.value === undefined" class="sk" style="width: 6rem" />
            <template v-else>{{ s.value }}</template>
          </span>
          <span class="label">{{ s.note }}</span>
        </div>
      </div>
    </section>

    <!-- Where the coins are -->
    <section class="ov-card">
      <div class="ov-head">
        <div>
          <h2>Where the assets sit</h2>
          <span class="label">
            <template v-if="breakdown">
              {{ usd(vaultTotal) }} of native assets in THORChain’s vaults,
              {{ (vaultTotal / pooled.value).toFixed(1) }}× what’s in the pools
            </template>
            <template v-else>Native assets in THORChain’s vaults</template>
          </span>
        </div>
        <nuxt-link class="ov-link" to="/vaults">See vaults</nuxt-link>
      </div>
      <template v-if="breakdown">
        <div class="pl-bar" aria-hidden="true">
          <div
            v-for="p in breakdown"
            :key="p.key"
            :style="{ width: `${p.share * 100}%`, background: colors[p.key] }"
          />
        </div>
        <div class="pl-legend">
          <span v-for="p in breakdown" :key="p.key">
            <i class="swatch" :style="{ background: colors[p.key] }" />
            {{ p.name }} <b class="mono">{{ usd(p.usd) }}</b>
          </span>
        </div>
      </template>
      <div v-else-if="!loaded" class="pl-bar sk" />
      <div class="pl-kinds">
        <div v-for="k in kinds" :key="k.tab" class="pl-kind">
          <div class="pl-kind__name">
            <h3>
              <i class="swatch" :style="{ background: k.color }" />{{ k.name }}
            </h3>
            <span class="mono pl-chip">{{ k.notation }}</span>
          </div>
          <div>
            <span class="ov-value mono">
              <i v-if="k.value === undefined" class="sk" style="width: 5rem" />
              <template v-else>{{ usd(k.value) }}</template>
            </span>
            <span class="label">{{ k.note }}</span>
          </div>
          <p>{{ k.text }}</p>
          <span class="label">Used by: {{ k.usedBy }}</span>
          <button type="button" class="ov-link" @click="openTab(k.tab)">
            {{ k.link }}
          </button>
        </div>
      </div>
      <span class="label">
        All three are the same native coins in the same vaults, secured by node
        bond. Only how they’re used differs.
      </span>
    </section>

    <!-- Tables -->
    <section ref="tables" class="ov-card pl-tables">
      <div class="pl-tabs" role="tablist" aria-label="Asset kind">
        <button
          v-for="t in tabs"
          :id="`tab-${t.key}`"
          :key="t.key"
          type="button"
          role="tab"
          aria-controls="pools-panel"
          :aria-selected="String(tab === t.key)"
          @click="setTab(t.key)"
        >
          <i v-if="t.color" class="swatch" :style="{ background: t.color }" />{{
            t.name
          }}
          <span v-if="t.count !== undefined" class="mono">{{ t.count }}</span>
        </button>
      </div>

      <div id="pools-panel" role="tabpanel" :aria-labelledby="`tab-${tab}`">
        <template v-if="tab === 'pools' || tab === 'staged'">
          <div v-if="tab === 'pools' && target" class="pl-target">
            <asset-icon :asset="target.asset" height="1.8rem" />
            <div>
              <span class="label">Next POL target</span>
              <b class="mono">{{ target.name }}</b>
            </div>
            <div v-for="f in targetFacts" :key="f.label">
              <span class="label">{{ f.label }}</span>
              <b class="mono">{{ f.value }}</b>
            </div>
            <p class="label">
              Highest fees / depth this cycle among pools POL can deploy into.
              At the reset, the leader becomes the pool POL deploys into.
            </p>
          </div>
          <asset-table
            :key="tab"
            :columns="poolColumns"
            :rows="tab === 'pools' ? activePools : stagedPools"
            :marked="target && target.asset"
            :loading="!loaded"
            initial-sort="depth"
            min-width="1200px"
            :noun="tab === 'pools' ? 'active pools' : 'staged pools'"
          >
            <template #name="{ row }">
              <span class="pl-asset">
                <asset-icon :asset="row.asset" />
                <nuxt-link
                  v-tooltip="row.asset"
                  class="ov-link mono"
                  :to="`/pool/${row.asset}`"
                  >{{ row.name }}</nuxt-link
                >
              </span>
            </template>
            <template #price="{ row }">
              <span>{{ price(row.price) }}</span>
              <small
                v-if="row.oracle"
                v-tooltip="
                  `Oracle price: ${price(row.oracle.oracle)}. This is the gap to the oracle, not a price change.`
                "
                :class="['oracle', row.oracle.tone]"
                >{{ row.oracle.text }}</small
              >
              <small v-else class="faint">No oracle feed</small>
            </template>
            <template #depth="{ row }">
              <b>{{ usd(row.depth) }}</b>
            </template>
            <template #volume="{ row }">
              <span :class="{ faint: !row.volume }">{{ usd(row.volume) }}</span>
            </template>
            <template #assetDepth="{ row }">
              <span>{{ units(row.assetDepth) }} {{ row.ticker }}</span>
              <small>{{ units(row.runeDepth) }} RUNE</small>
            </template>
            <template #volumeDepth="{ row }">
              <span :class="{ faint: !row.volumeDepth }">{{
                pct(row.volumeDepth)
              }}</span>
            </template>
            <template #feesDepth="{ row }">
              <span
                v-if="target && row.asset === target.asset"
                v-tooltip="'Next POL target'"
                class="pl-star"
                ><span aria-hidden="true">★</span>
                {{ pct(row.feesDepth, 3) }}</span
              >
              <span v-else :class="{ faint: !row.feesDepth }">{{
                pct(row.feesDepth, 3)
              }}</span>
            </template>
            <template #held="{ row }">
              <span>{{ units(row.held) }} {{ row.ticker }}</span>
              <small>{{ pct(row.heldShare, 0) }} of pool</small>
            </template>
            <template #protocol="{ row }">
              <template v-if="row.positions.length">
                <div v-for="x in row.positions" :key="x.key">
                  <span>
                    <span :class="['pl-tag', x.key]">{{ x.label }}</span>
                    {{ usd(x.value) }}
                  </span>
                  <small>{{ pct(x.share) }} of pool</small>
                </div>
              </template>
              <span v-else class="faint">—</span>
            </template>
            <template #yearly="{ row }">
              <span :class="{ faint: !row.yearly }">{{ usd(row.yearly) }}</span>
            </template>
            <template #note>
              <span>
                Fees / depth counts fees since the pool cycle began (every
                {{ cycleDays }} days). Held in vaults includes trade and secured
                assets.
              </span>
            </template>
          </asset-table>
        </template>

        <template v-else>
          <div class="ov-cells pl-summary">
            <div v-for="s in wrapped.summary" :key="s.label">
              <span class="label">{{ s.label }}</span>
              <span class="ov-value mono">
                <i v-if="!wrapped.list" class="sk" style="width: 5rem" />
                <template v-else>{{ s.value }}</template>
              </span>
              <span class="label">{{ s.note }}</span>
            </div>
          </div>
          <p class="pl-intro label">
            <template v-if="tab === 'trade'">
              Trade assets (<span class="mono">BTC~BTC</span>) are native assets
              credited to a THORChain address and kept out of the pools. They
              mint and redeem 1:1 with no slippage.
            </template>
            <template v-else>
              Secured assets (<span class="mono">BTC-BTC</span>) are tokens on
              the Rujira app layer, each backed 1:1 by a native asset in
              THORChain’s vaults.
              <nuxt-link class="ov-link" to="/rujira/ruji">Rujira</nuxt-link>
            </template>
          </p>
          <asset-table
            :key="tab"
            :columns="wrapped.columns"
            :rows="wrapped.rows"
            :loading="!loaded"
            :limit="12"
            initial-sort="value"
            min-width="720px"
            :noun="tab === 'trade' ? 'trade assets' : 'secured assets'"
          >
            <template #name="{ row }">
              <span class="pl-asset">
                <asset-icon :asset="row.native" />
                <nuxt-link
                  v-tooltip="row.asset"
                  class="ov-link mono"
                  :to="`/pool/${row.native}`"
                  >{{ row.name }}</nuxt-link
                >
              </span>
            </template>
            <template #value="{ row }">
              <b>{{ usd(row.value) }}</b>
              <small>{{ units(row.units) }} {{ row.ticker }}</small>
            </template>
            <template #volume="{ row }">
              <span :class="{ faint: !row.volume }">{{ usd(row.volume) }}</span>
            </template>
            <template #share="{ row }">
              <span class="pl-share">
                <span aria-hidden="true"
                  ><i
                    :style="{
                      width: `${Math.min(1, row.share) * 100}%`,
                      background: colors[tab === 'trade' ? 'trade' : 'secured'],
                    }"
                /></span>
                <b>{{ pct(row.share) }}</b>
              </span>
            </template>
            <template #held="{ row }">
              <span>{{ units(row.held) }} {{ row.ticker }}</span>
              <small>{{ pct(row.heldShare, 0) }} of pool</small>
            </template>
          </asset-table>
        </template>
      </div>
    </section>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import AssetTable from './components/assetTable.vue'
import endpoints from '~/api/endpoints'
import { compactNumber } from '~/utils'
import { shortDuration, vaultBreakdown } from '~/utils/networkOverview'
import { nextPolReserveTarget, poolCycleProgress } from '~/utils/polReserve'
import {
  poolActivity,
  poolRows,
  pooledAssets,
  totalPooled,
  vaultHoldings,
  wrappedRows,
} from '~/utils/poolsOverview'

const COLORS = {
  pools: '#2cbe8c',
  trade: '#22d3ee',
  secured: '#f472b6',
  streaming: '#fbbf24',
  rest: '#78909c',
}
const TABS = ['pools', 'staged', 'trade', 'secured']
const HELD = {
  key: 'held',
  label: 'Held in vaults',
  num: true,
  tip: 'All of this asset in the vaults: pooled, trade, secured and in transit.',
  noneTip: 'Native THORChain asset, not held in vaults',
}

export default {
  components: { AssetTable },
  data() {
    return {
      colors: COLORS,
      periods: [
        { key: 'day', text: '24h', note: 'Last 24 hours', api: '' },
        { key: 'week', text: '7D', note: 'Last 7 days', api: 'Week' },
        { key: 'month', text: '30D', note: 'Last 30 days', api: 'Month' },
        { key: 'year', text: 'Year', note: 'Last year', api: 'Year' },
      ],
      period: 'day',
      // pool history by period; null when it could not be loaded
      histories: {},
      loaded: false,
      thorPools: undefined,
      thorNetwork: undefined,
      vaults: undefined,
      tradeAssets: undefined,
      securedAssets: undefined,
      streams: undefined,
      mimir: undefined,
      oracle: undefined,
      polUnits: undefined,
      reserveUnits: undefined,
      poolColumns: [
        { key: 'name', label: 'Pool' },
        {
          key: 'price',
          label: 'Price',
          num: true,
          tip: 'Pool price, and how far it sits from the oracle price. Not a 24h change.',
        },
        {
          key: 'depth',
          label: 'Depth',
          num: true,
          tip: 'Value of the asset side of the pool.',
        },
        { key: 'volume', label: 'Volume 24h', num: true },
        { key: 'assetDepth', label: 'Balances', num: true },
        {
          key: 'volumeDepth',
          label: 'Volume / depth',
          num: true,
          tip: 'Volume in 24 hours, divided by the value of both sides of the pool.',
        },
        {
          key: 'feesDepth',
          label: 'Fees / depth',
          num: true,
          tip: 'Liquidity fees collected this pool cycle, divided by the value of both sides of the pool. Resets to zero every cycle.',
        },
        HELD,
        {
          key: 'protocol',
          label: 'Protocol liquidity',
          num: true,
          tip: 'Liquidity the protocol owns in the pool. POL: the POL reserve module. Reserve: the module that backs RUNEPool.',
        },
        {
          key: 'yearly',
          label: 'Est. yearly',
          num: true,
          tip: 'LP earnings of the last 24 hours × 365.',
        },
      ],
    }
  },
  head: {
    title: 'THORChain Network Explorer | Pools',
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
      pools: 'getPools',
      chainsHeight: 'getChainsHeight',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    tab() {
      const { tab } = this.$route.query
      return TABS.includes(tab) ? tab : 'pools'
    },
    day() {
      return this.histories.day ?? undefined
    },
    held() {
      return vaultHoldings(this.vaults)
    },
    rows() {
      return poolRows({
        pools: this.pools,
        thorPools: this.thorPools,
        held: this.held,
        day: this.day,
        oracle: this.oracle,
        polUnits: this.polUnits,
        reserveUnits: this.reserveUnits,
        runePrice: this.runePrice,
      })
    },
    activePools() {
      return this.rows.filter((r) => r.active)
    },
    stagedPools() {
      return this.rows.filter((r) => !r.active)
    },
    tradeRows() {
      return wrappedRows({
        list: this.tradeAssets,
        pools: this.pools,
        held: this.held,
      })
    },
    securedRows() {
      return wrappedRows({
        list: this.securedAssets,
        pools: this.pools,
        day: this.day,
      })
    },
    tabs() {
      const ready = !!this.pools
      return [
        {
          key: 'pools',
          name: 'Pools',
          count: ready ? this.activePools.length : undefined,
        },
        {
          key: 'staged',
          name: 'Staged',
          count: ready ? this.stagedPools.length : undefined,
        },
        {
          key: 'trade',
          name: 'Trade assets',
          color: COLORS.trade,
          count: ready && this.tradeAssets ? this.tradeRows.length : undefined,
        },
        {
          key: 'secured',
          name: 'Secured assets',
          color: COLORS.secured,
          count:
            ready && this.securedAssets ? this.securedRows.length : undefined,
        },
      ]
    },
    tabCounts() {
      return this.tabs.map((t) => t.count).join()
    },
    pooled() {
      return pooledAssets(this.pools)
    },
    stats() {
      const { note } = this.periods.find((o) => o.key === this.period)
      const both = totalPooled(this.pools, this.runePrice)
      const failed = this.histories[this.period] === null
      const a =
        both > 0
          ? poolActivity(this.histories[this.period] ?? undefined, {
              period: this.period,
              pooled: both,
              runePrice: this.runePrice,
            })
          : undefined
      const show = (format) => (a ? format(a) : failed ? '—' : undefined)
      return [
        {
          label: 'Total pooled',
          value: both > 0 ? this.usd(both) : undefined,
          note: `Both sides, ${this.activePools.length} active pools`,
        },
        { label: 'Volume', value: show((x) => this.usd(x.volume)), note },
        {
          label: 'Swaps',
          value: show((x) => this.$options.filters.number(x.swaps, '0,0')),
          note,
        },
        {
          label: 'LP earnings',
          value: show((x) => this.usd(x.earnings)),
          note: a ? `APR ${this.pct(a.apr)}` : note,
          tone: 'good',
        },
        {
          label: 'Fee ratio',
          value: show((x) => `${x.feeBps.toFixed(2)} bp`),
          note: 'Fees ÷ volume',
        },
      ]
    },
    vaultTotal() {
      return (+this.thorNetwork?.vaults_liquidity_rune / 1e8) * this.runePrice
    },
    breakdown() {
      if (!this.runePrice) return null
      const names = {
        pools: 'In pools',
        trade: 'Trade assets',
        secured: 'Secured assets',
      }
      return vaultBreakdown({
        total: +this.thorNetwork?.vaults_liquidity_rune / 1e8,
        pools: this.pools,
        trade: this.tradeAssets,
        secured: this.securedAssets,
        streams: this.streams,
      })?.map((p) => ({
        ...p,
        name: names[p.key] ?? p.name,
        usd: p.value * this.runePrice,
      }))
    },
    kindTotals() {
      const total = (list, rows) =>
        list && this.pools
          ? rows.reduce((a, r) => a + r.value, 0)
          : this.loaded
            ? null
            : undefined
      return {
        trade: total(this.tradeAssets, this.tradeRows),
        secured: total(this.securedAssets, this.securedRows),
      }
    },
    kinds() {
      const { trade, secured } = this.kindTotals
      const share = (v) =>
        v && this.pooled.value
          ? `${this.pct(v / this.pooled.value, 0)} of pool depth`
          : ''
      return [
        {
          tab: 'pools',
          name: 'Pooled',
          notation: 'BTC.BTC',
          color: COLORS.pools,
          value: this.pools ? this.pooled.value : undefined,
          // TCY and RUJI are pooled too, but never sit in vaults
          note: this.pools
            ? `asset side of ${this.pooled.count} pools with vault coins`
            : '',
          text: 'Native assets paired 50 / 50 with RUNE. Every swap trades against them, and LPs earn the fees.',
          usedBy: 'swaps, liquidity providers',
          link: 'See pools',
        },
        {
          tab: 'trade',
          name: 'Trade assets',
          notation: 'BTC~BTC',
          color: COLORS.trade,
          value: trade,
          note: share(trade),
          text: 'Native assets held outside the pools and credited to a THORChain address. Mint and redeem 1:1 with no slippage.',
          usedBy: 'arbitrageurs, limit orders',
          link: 'See trade assets',
        },
        {
          tab: 'secured',
          name: 'Secured assets',
          notation: 'BTC-BTC',
          color: COLORS.secured,
          value: secured,
          note: share(secured),
          text: 'Tokens on the Rujira app layer, each backed 1:1 by a native asset in the vaults. They move over IBC and work with smart contracts.',
          usedBy: 'Rujira apps',
          link: 'See secured assets',
        },
      ]
    },
    // The summary and table of the trade or secured tab
    wrapped() {
      const trade = this.tab === 'trade'
      const rows = trade ? this.tradeRows : this.securedRows
      const total = this.kindTotals[trade ? 'trade' : 'secured']
      const kind = trade ? 'Trade' : 'Secured'
      return {
        list: this.pools && (trade ? this.tradeAssets : this.securedAssets),
        rows,
        summary: [
          {
            label: `Total ${kind.toLowerCase()} depth`,
            value: this.usd(total ?? 0),
            note: trade ? 'Held outside the pools' : 'Backed 1:1 in the vaults',
          },
          {
            label: `${kind} / pool depth`,
            value: this.pct((total ?? 0) / (this.pooled.value || 1)),
            note: 'Across all pools',
          },
          {
            label: 'Assets',
            value: rows.length,
            note: 'With a pool and a balance',
          },
        ],
        columns: [
          { key: 'name', label: 'Asset' },
          { key: 'value', label: `${kind} depth`, num: true },
          ...(trade ? [] : [{ key: 'volume', label: 'Volume 24h', num: true }]),
          {
            key: 'share',
            label: `${kind} / pool depth`,
            num: true,
            tip: 'Compared with the asset side of the matching pool. The bar stops at 100%.',
          },
          ...(trade ? [HELD] : []),
        ],
      }
    },
    cycle() {
      return poolCycleProgress(this.height, this.mimir)
    },
    cycleDays() {
      const blocks = this.cycle?.cycle ?? 43200
      return +((blocks * 6) / 86400).toFixed(1)
    },
    // Without Mimir the paused pools are unknown, so nothing is named
    target() {
      if (!this.mimir || !this.thorPools) return null
      const asset = nextPolReserveTarget(
        Object.values(this.thorPools),
        this.mimir,
        this.height
      )
      return this.rows.find((r) => r.asset === asset) ?? null
    },
    targetFacts() {
      const facts = [
        { label: 'Fees / depth', value: this.pct(this.target.feesDepth, 3) },
      ]
      if (!this.cycle) return facts
      return [
        ...facts,
        { label: 'Cycle', value: this.pct(this.cycle.progress, 0) },
        {
          label: 'Resets at block',
          value: this.$options.filters.number(this.cycle.nextReset, '0,0'),
        },
        {
          label: 'Time left',
          value: `~${shortDuration(this.cycle.secondsLeft)}`,
        },
      ]
    },
  },
  watch: {
    // On phones the open tab can be scrolled out of the row, and the counts
    // widen the tabs as they load
    tab: 'showTab',
    tabCounts: 'showTab',
  },
  async mounted() {
    this.showTab()
    // Pools, RUNE price and block height come from the store
    await Promise.all([
      this.loadHistory(),
      this.load('thorNetwork', this.$api.getThorNetwork()),
      this.load('vaults', this.$api.getAsgard()),
      this.load('tradeAssets', this.$api.getTradeAssets(), (d) => d ?? []),
      this.load('securedAssets', this.$api.getSecuredAssets(), (d) => d ?? []),
      this.load('streams', this.$api.getAllStreamingSwaps(), (d) => d ?? []),
      this.load('mimir', this.$api.getMimir()),
      this.load('oracle', this.$api.getOraclePrices(), (d) => d?.prices ?? []),
      this.load('reserveUnits', this.$api.getRunePoolsInfo(), (d) =>
        Object.fromEntries(d.map((e) => [e.pool, +e.units]))
      ),
      this.loadThorPools(),
    ])
    this.loaded = true
  },
  methods: {
    usd(value) {
      return value === null ? '—' : `$${compactNumber(value)}`
    },
    // Prices under a cent keep three significant digits
    price(value) {
      return value > 0 && value < 0.01
        ? `$${value.toFixed(2 - Math.floor(Math.log10(value)))}`
        : this.$options.filters.currency(value)
    },
    pct(share, decimals = 2) {
      return `${(share * 100).toFixed(decimals)}%`
    },
    // Compact from a million up; small amounts keep their digits
    units(value) {
      if (value >= 1e6) return compactNumber(value)
      const format = value < 1 ? '0,0.0000' : '0,0.00'
      return this.$options.filters.number(value, format)
    },
    async load(field, request, pick = (data) => data) {
      try {
        this[field] = pick((await request).data)
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
      }
    },
    setPeriod(period) {
      this.period = period
      this.loadHistory()
    },
    async loadHistory() {
      const { period } = this
      if (this.histories[period]) return
      const { api } = this.periods.find((o) => o.key === period)
      let pools = null
      try {
        pools = (await this.$api.getPoolsHistory(api)).data.pools
      } catch (error) {
        console.warn(`Failed to load the ${period} history:`, error)
      }
      this.$set(this.histories, period, pools)
    },
    async loadThorPools() {
      await this.load('thorPools', this.$api.getThorPools(), (d) =>
        Object.fromEntries(d.map((p) => [p.asset, p]))
      )
      await this.loadPolUnits()
    },
    // POL is held by its own module as a plain LP: one lookup per pool it is in
    async loadPolUnits() {
      const address = endpoints[process.env.NETWORK].POL_RESERVE_ADDR
      if (!address) return
      const assets = Object.values(this.thorPools ?? {})
        .filter((p) => +p.pol_reserve_rune_deposited > 0)
        .map((p) => p.asset)
      const units = {}
      await Promise.all(
        assets.map(async (asset) => {
          try {
            const { data } = await this.$api.getUserLpPosition(asset, address)
            units[asset] = +data.units
          } catch (error) {
            console.warn(`Failed to load POL in ${asset}:`, error)
          }
        })
      )
      this.polUnits = units
    },
    setTab(tab) {
      if (tab === this.tab) return
      const query = { ...this.$route.query, tab }
      if (tab === 'pools') delete query.tab
      this.$router.replace({ query })
    },
    async showTab() {
      await this.$nextTick()
      const button = this.$el.querySelector?.('[role=tab][aria-selected=true]')
      if (!button) return
      const row = button.parentElement
      row.scrollLeft = button.offsetLeft - row.offsetLeft - 12
    },
    openTab(tab) {
      this.setTab(tab)
      this.$refs.tables.scrollIntoView({ behavior: 'smooth' })
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

small {
  display: block;
  font-size: 11px;
  color: var(--font-color);
}

.pl-live {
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

.pl-activity {
  gap: 0;
  padding: 0;
  overflow: hidden;

  &__head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: $space-8;
    padding: $space-12 $space-16;
    border-bottom: 1px solid var(--border-color);
  }
}
.pl-periods {
  display: flex;
  gap: $space-6;

  button {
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
    @media (max-width: 640px) {
      min-height: 44px;
    }
  }
}
.pl-stats {
  grid-template-columns: repeat(5, minmax(0, 1fr));
  border: 0;
  border-radius: 0;

  > div {
    padding: $space-14 $space-16;
  }
  .mono {
    font-size: 22px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--tone, var(--sec-font-color));
  }
  @media (max-width: 1000px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > div:first-child {
      grid-column: 1 / -1;
    }
  }
}

.pl-bar {
  display: flex;
  gap: 2px;
  width: 100%;
  height: 14px;
  overflow: hidden;
  border-radius: $radius-full;
}
.pl-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6 $space-18;
  margin-top: -$space-4;
  font-size: $font-size-xs;

  span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
}
.pl-kinds {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $space-12;

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.pl-kind {
  display: flex;
  flex-direction: column;
  gap: $space-8;
  padding: $space-14 $space-16;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;

  &__name {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  h3 {
    display: flex;
    align-items: center;
    gap: $space-8;
  }
  p {
    font-size: $font-size-s;
    line-height: 1.5;
  }
  .ov-link {
    align-self: flex-start;
    margin-top: auto;
    min-height: 32px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: $font-size-s;
    cursor: pointer;
  }
}
.pl-chip {
  padding: $space-2 $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-sm;
  font-size: $font-size-xs;
}

.pl-tables {
  gap: 0;
  padding: 0;
  // clears the sticky site header when a card link scrolls here
  scroll-margin-top: 80px;
}
.pl-tabs {
  display: flex;
  overflow-x: auto;
  padding: $space-0 $space-8;
  border-bottom: 1px solid var(--border-color);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
  button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: $space-8;
    min-height: 48px;
    padding: $space-0 $space-12;
    border: solid transparent;
    border-width: 2px 0;
    background: none;
    color: var(--font-color);
    font: inherit;
    font-size: $font-size-s;
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }
    &:focus-visible {
      outline-offset: -4px;
    }
    .mono {
      padding: $space-2 $space-8;
      border-radius: $radius-full;
      background: var(--surface-4-color);
      font-size: $font-size-xs;
    }
    &[aria-selected='true'] {
      border-bottom-color: var(--primary-color);
      color: var(--sec-font-color);
      font-weight: 600;

      .mono {
        background: var(--chip-on-bg);
        color: var(--chip-on-text);
      }
    }
  }
}

.pl-target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-10 $space-20;
  margin: $space-14 $space-16;
  padding: $space-12 $space-14;
  border: 1px solid var(--chip-on-border);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--primary-color) 5%, transparent);

  > div:not(.icon-asset-container) {
    display: flex;
    flex-direction: column;
    gap: $space-3;
  }
  p {
    flex: 1 1 280px;
  }
}
.pl-summary {
  border-width: 0 0 1px;
  border-radius: 0;

  > div {
    padding: $space-12 $space-16;
  }
  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > div:first-child {
      grid-column: 1 / -1;
    }
  }
}
.pl-intro {
  padding: $space-12 $space-16;
  border-bottom: 1px solid var(--border-color);

  .ov-link {
    font-size: inherit;
  }
}

.pl-asset {
  display: inline-flex;
  align-items: center;
  gap: $space-6;

  .ov-link {
    font-weight: 600;
  }
}
.oracle {
  color: var(--tone, var(--font-color));
}
.pl-star {
  padding: $space-3 $space-8;
  border: 1px solid var(--chip-on-border);
  border-radius: $radius-md;
  background: var(--chip-on-bg);
  color: var(--chip-on-text);
  font-weight: 600;
}
.pl-tag {
  padding: 1px $space-6;
  border-radius: $radius-sm;
  background: var(--surface-4-color);
  color: var(--font-color);
  font-family: Montserrat, sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;

  &.pol {
    background: color-mix(in srgb, #a78bfa 20%, transparent);
    color: #a78bfa;
  }
}
[theme='light'] .pl-tag.pol {
  color: #6d28d9;
}
.pl-share {
  display: inline-flex;
  align-items: center;
  gap: $space-12;

  > span {
    width: 90px;
    height: 6px;
    overflow: hidden;
    border-radius: $radius-full;
    background: var(--surface-4-color);
  }
  i {
    display: block;
    height: 100%;
    border-radius: inherit;
  }
  // same width on every row, so the bars line up
  b {
    min-width: 4.2rem;
    font-weight: 400;
    text-align: right;
  }
}
</style>
