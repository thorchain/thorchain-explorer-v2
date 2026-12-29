<template>
  <div class="po">
    <p v-if="failed" class="ov-card ov-empty">
      This pool is unavailable right now, or doesn't exist.
    </p>
    <template v-else>
      <section class="ov-cells ov-stats po-stats">
        <div v-for="s in cells" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span :class="['ov-value mono', s.tone]">
            <i v-if="s.value === undefined" class="sk" style="width: 5rem" />
            <template v-else>
              {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
            </template>
          </span>
          <span class="label">{{ s.note }}</span>
        </div>
      </section>

      <div class="po-row halves">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Where this pool's fees went</h2>
              <span class="label">
                Last {{ dayCount }} full days · liquidity fees in RUNE
              </span>
            </div>
            <nuxt-link class="ov-link" to="/network/pendulum">
              How the pendulum splits fees
            </nuxt-link>
          </div>
          <p v-if="errors.earnings" class="ov-empty">Fees are unavailable.</p>
          <div v-else-if="!fees" class="po-chart tall sk" />
          <template v-else>
            <div class="ov-cells">
              <div
                v-for="p in feeParts"
                :key="p.key"
                :class="{ dimmed: active && active !== p.key }"
                @mouseenter="active = p.key"
                @mouseleave="active = null"
              >
                <span class="label">
                  <i class="swatch" :style="{ background: p.color }" />
                  {{ p.name }}
                </span>
                <span class="ov-value mono">
                  {{ amount(p.value) }} <small>RUNE</small>
                </span>
                <span class="label mono">{{ pct(p.share) }}</span>
              </div>
            </div>
            <div class="po-split" aria-hidden="true">
              <i
                v-for="p in feeParts"
                :key="p.key"
                :class="{ dimmed: active && active !== p.key }"
                :style="{ width: `${p.share * 100}%`, background: p.color }"
                @mouseenter="active = p.key"
                @mouseleave="active = null"
              />
            </div>
            <VChart
              class="po-chart"
              :option="feesChart"
              :theme="chartTheme"
              :autoresize="true"
            />
            <span class="label">
              The split between nodes and protocol is estimated from the whole
              network's. Protocol is the POL reserve, TCY stakers, the dev and
              marketing funds, and the burn.
            </span>
          </template>
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Price</h2>
              <span class="label">Last 30 days · USD, from the pool</span>
            </div>
            <div v-if="priceNow" class="po-price">
              <span class="ov-value mono">{{ price(priceNow) }}</span>
              <span
                v-if="priceChange !== null"
                :class="['label mono po-tone', toneOf(priceChange)]"
              >
                {{ signed(priceChange) }} in 30 days
              </span>
            </div>
          </div>
          <p v-if="errors.depths" class="ov-empty">
            The price history is unavailable.
          </p>
          <div v-else-if="!depths" class="po-chart tall sk" />
          <VChart
            v-else
            class="po-chart tall"
            :option="priceChart"
            :theme="chartTheme"
            :autoresize="true"
          />
          <div class="ov-cells po-end">
            <div v-for="s in sides" :key="s.label">
              <span class="label">{{ s.label }}</span>
              <span :class="['ov-value mono', s.tone]">
                {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
              </span>
              <span class="label mono">{{ s.note }}</span>
            </div>
          </div>
        </section>
      </div>

      <div class="po-row thirds">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Swaps</h2>
              <span class="label">
                Daily volume, last {{ dayCount }} full days<template
                  v-if="stats"
                >
                  · average slip
                  <b class="mono">{{ pct(stats.averageSlip / 1e4, 2) }}</b>
                </template>
              </span>
            </div>
          </div>
          <p v-if="errors.swaps" class="ov-empty">Swaps are unavailable.</p>
          <div v-else-if="!swaps" class="po-chart sk" />
          <p v-else-if="!swaps.total" class="ov-empty">
            No swaps in this period.
          </p>
          <template v-else>
            <div class="po-types">
              <div v-for="t in swaps.types" :key="t.key">
                <span class="label">
                  <i class="swatch" :style="{ background: colors[t.key] }" />
                  {{ t.name }}
                </span>
                <span class="ov-value mono">{{ usd(t.usd) }}</span>
                <span class="label mono">{{ pct(t.share) }}</span>
              </div>
            </div>
            <VChart
              class="po-chart"
              :option="swapsChart"
              :theme="chartTheme"
              :autoresize="true"
            />
            <span v-if="swapNote" class="label">{{ swapNote }}</span>
          </template>
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Top counterpart pools</h2>
              <span class="label">Swapped with {{ ticker }}, last 30 days</span>
            </div>
          </div>
          <p v-if="errors.counterparts || errors.swaps" class="ov-empty">
            Counterpart pools are unavailable.
          </p>
          <div v-else-if="!partners" class="po-list">
            <i v-for="i in 3" :key="i" class="sk" style="width: 100%" />
          </div>
          <p v-else-if="!partners.rows.length" class="ov-empty">
            No counterpart pools in this period.
          </p>
          <ol v-else class="po-list">
            <li v-for="(c, i) in partners.rows" :key="c.pool">
              <span class="label mono">{{ i + 1 }}</span>
              <asset-icon :asset="c.pool" height="1.4rem" />
              <component
                :is="c.pool === 'THOR.RUNE' ? 'span' : 'nuxt-link'"
                class="ov-link"
                :to="`/pool/${c.pool}`"
              >
                {{ short(c.pool) }}
              </component>
              <span class="po-right">
                <b class="mono">{{ usd(c.usd) }}</b>
                <span class="label mono">
                  {{ c.count | number('0,0') }} swaps
                </span>
              </span>
            </li>
          </ol>
          <span v-if="partners && partners.rejected.length" class="label">
            {{ partners.rejected.map(short).join(', ') }} left out: the reported
            volume is higher than the pool's own.
          </span>
          <nuxt-link class="ov-link po-end" :to="`/pool/${poolName}/txs`">
            All {{ ticker }} swaps
          </nuxt-link>
        </section>
      </div>

      <div ref="lps" class="po-row lps">
        <section class="ov-card">
          <div class="ov-head">
            <div>
              <h2>Liquidity providers</h2>
              <span v-if="lps" class="label">
                <b class="mono">{{ lps.count | number('0,0') }}</b> positions ·
                {{ lps.pending }} with pending deposits
              </span>
            </div>
          </div>
          <p v-if="errors.lps" class="ov-empty">
            Liquidity providers are unavailable.
          </p>
          <div v-else-if="!lps" class="po-chart sk" />
          <template v-else>
            <div class="po-split" aria-hidden="true">
              <i
                v-for="t in lpTypes"
                :key="t.key"
                :class="{ dimmed: active && active !== t.key }"
                :style="{ width: `${t.share * 100}%`, background: t.color }"
                @mouseenter="active = t.key"
                @mouseleave="active = null"
              />
            </div>
            <div class="po-types">
              <div
                v-for="t in lpTypes"
                :key="t.key"
                :class="{ dimmed: active && active !== t.key }"
                @mouseenter="active = t.key"
                @mouseleave="active = null"
              >
                <span class="label">
                  <i class="swatch" :style="{ background: t.color }" />
                  {{ t.name }}
                </span>
                <span class="ov-value mono">{{ t.count | number('0,0') }}</span>
                <span class="label mono">{{ pct(t.share, 0) }}</span>
              </div>
            </div>
            <div class="ov-cells po-facts">
              <div>
                <span class="label">Held by the top 10</span>
                <span class="ov-value mono">{{ pct(lps.top10) }}</span>
                <span class="label">of all LP units</span>
              </div>
              <div>
                <span class="label">Protocol and treasury</span>
                <span class="ov-value mono">{{ pct(protocolHeld) }}</span>
                <span class="label">of all LP units</span>
              </div>
              <div v-if="claim !== null">
                <span class="label">LPs' part of the pool</span>
                <span :class="['ov-value mono', claim < 0.1 ? 'warn' : '']">
                  {{ claim > 0 && claim < 0.001 ? '<0.1%' : pct(claim) }}
                </span>
                <span class="label">synths claim the rest</span>
              </div>
            </div>
          </template>
        </section>

        <section class="ov-card">
          <div class="ov-head">
            <h2>Largest positions</h2>
            <nuxt-link class="ov-link" :to="`/pool/${poolName}/lp`">
              All {{ lps ? lps.count.toLocaleString('en-US') : '' }} LP
              positions
            </nuxt-link>
          </div>
          <div v-if="lps && lps.count" class="po-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Address</th>
                  <th scope="col">Deposited</th>
                  <th scope="col" class="num">Share of LP units</th>
                  <th scope="col" class="num">Redeemable now</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(p, i) in largest" :key="p.id">
                  <td class="label mono">{{ i + 1 }}</td>
                  <th scope="row">
                    <nuxt-link
                      class="ov-link mono"
                      :to="`/address/${p.address}`"
                    >
                      {{ formatAddress(p.address) }}
                    </nuxt-link>
                    <lp-owner :owner="p.owner" />
                    <span v-if="p.paired" class="label mono">
                      {{ formatAddress(p.paired) }}
                    </span>
                  </th>
                  <td>
                    <lp-sides :pool="poolName" :type="p.type" />
                  </td>
                  <td class="num mono">
                    <span class="po-bar" aria-hidden="true">
                      <i
                        :style="{
                          width: `${(p.share / largest[0].share) * 100}%`,
                        }"
                      />
                    </span>
                    {{ pct(p.share, 2) }}
                  </td>
                  <td :class="['num mono', { faint: p.usd < 0.01 }]">
                    {{ p.usd > 0 && p.usd < 0.01 ? '<$0.01' : usd(p.usd) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else-if="lps" class="ov-empty">No liquidity providers.</p>
          <div v-else-if="!errors.lps" class="po-chart sk" />
          <span v-if="claim !== null && claim < 0.1" class="label">
            Synths claim almost the whole pool, so positions can be redeemed for
            very little now, whatever was deposited.
          </span>
        </section>
      </div>

      <section class="ov-cells po-details">
        <div v-for="g in details" :key="g.title">
          <h3>{{ g.title }}</h3>
          <dl>
            <div v-for="r in g.rows" :key="r.label">
              <dt>{{ r.label }}</dt>
              <dd>
                <nuxt-link v-if="r.view" class="ov-link" :to="r.view">
                  View
                </nuxt-link>
                <b v-else :class="['mono po-tone', r.tone]">{{ r.value }}</b>
                <span class="label">
                  {{ r.note }}
                  <nuxt-link v-if="r.link" class="ov-link" :to="r.link.to">
                    {{ r.link.text }}
                  </nuxt-link>
                </span>
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </template>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart, LineChart } from 'echarts/charts'
import { TooltipComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import LpOwner from '~/components/LpOwner.vue'
import LpSides from '~/components/LpSides.vue'
import endpoints from '~/api/endpoints'
import { compactNumber } from '~/utils'
import {
  completeDays,
  counterpartPools,
  feeSplit,
  lpClaim,
  lpRows,
  lpSummary,
  swapVolumes,
  yearlyShare,
} from '~/utils/poolOverview'
import { changeOf, depthHistory } from '~/utils/poolHistory'
import { shortAsset, tickerOf } from '~/utils/poolsOverview'

use([SVGRenderer, BarChart, LineChart, TooltipComponent, GridComponent])

const COLORS = {
  lps: 'var(--primary-color)',
  nodes: 'var(--c-nodes)',
  protocol: '#a78bfa',
  // as on the pools page
  native: 'var(--primary-color)',
  trade: '#22d3ee',
  secured: '#f472b6',
  synth: '#94a3b8',
  both: 'var(--primary-color)',
  asset: '#fbbf24',
  rune: 'var(--c-nodes)',
}
const GAS_UNITS = { satsperbyte: 'sats/byte' }
const short = new Intl.NumberFormat('en-US', { notation: 'compact' })

export default {
  components: { VChart, LpOwner, LpSides },
  props: {
    poolName: { type: String, required: true },
    pool: { type: Object, default: undefined },
    inbound: { type: Object, default: undefined },
    stats: { type: Object, default: undefined },
    failed: { type: Boolean, default: false },
  },
  data() {
    return {
      colors: COLORS,
      errors: {},
      // the part hovered in a split bar or its cells; the others dim
      active: null,
      fees: undefined,
      depths: undefined,
      swaps: undefined,
      counterparts: undefined,
      // loaded once the lower half of the page is reached
      positions: undefined,
      allTime: undefined,
      outboundFees: undefined,
    }
  },
  computed: {
    ...mapGetters({ runePrice: 'getRunePrice', pools: 'getPools' }),
    ticker() {
      return tickerOf(this.poolName)
    },
    isNative() {
      return this.poolName.startsWith('THOR.')
    },
    dayCount() {
      return this.fees?.days.length || this.swaps?.days.length || 30
    },
    now() {
      if (!this.pool) return undefined
      return {
        asset: +this.pool.balance_asset / 1e8,
        rune: +this.pool.balance_rune / 1e8,
      }
    },
    // The value of one side; the other is worth the same
    sideUsd() {
      return this.now && this.runePrice
        ? this.now.rune * this.runePrice
        : undefined
    },
    priceNow() {
      return this.sideUsd && this.now.asset ? this.sideUsd / this.now.asset : 0
    },
    priceChange() {
      const first = this.depths?.find((p) => p.price)
      return first && this.priceNow
        ? changeOf(this.priceNow, first.price)
        : null
    },
    cells() {
      const { now, sideUsd, fees, swaps, stats, errors } = this
      const rate =
        fees && sideUsd
          ? yearlyShare(fees.usd, fees.days.length, sideUsd * 2)
          : undefined
      const failed = (key, value) => (errors[key] ? '—' : value)
      return [
        {
          label: 'Pool depth',
          value: sideUsd && this.usd(sideUsd * 2),
          note:
            now &&
            `${this.amount(now.asset)} ${this.ticker} + ${this.amount(now.rune)} RUNE`,
        },
        {
          label: 'Volume, 30 days',
          value: failed('swaps', swaps && this.usd(swaps.total)),
          note: swaps && `${swaps.count.toLocaleString('en-US')} swaps`,
        },
        {
          label: 'Fees, 30 days',
          value: failed('earnings', fees && this.amount(fees.fees)),
          unit: fees && 'RUNE',
          note: fees && `≈ ${this.usd(fees.usd)}`,
        },
        {
          label: 'Fees ÷ depth',
          value: failed(
            'earnings',
            rate === null ? '—' : rate && this.pct(rate)
          ),
          tone: 'good',
          note: 'Annualised, both sides of the pool',
        },
        {
          label: 'LP yield',
          // Midgard measures this against one side of the pool
          value: stats && this.pct(+stats.earningsAnnualAsPercentOfDepth / 2),
          note: 'Annualised, both sides of the pool',
        },
        {
          label: 'Liquidity providers',
          value: stats && (+stats.uniqueMemberCount).toLocaleString('en-US'),
          note: 'Members of this pool',
        },
      ]
    },
    feeParts() {
      const { fees } = this
      return [
        { key: 'lps', name: 'Liquidity providers' },
        { key: 'nodes', name: 'Nodes (est.)' },
        { key: 'protocol', name: 'Protocol (est.)' },
      ].map((p) => ({
        ...p,
        color: COLORS[p.key],
        value: fees[p.key],
        share: fees.fees ? fees[p.key] / fees.fees : 0,
      }))
    },
    feesChart() {
      const { days } = this.fees
      const parts = [...this.feeParts].reverse()
      return this.chartOption({
        days,
        axis: (v) => short.format(v),
        series: parts.map((p) => this.bars(p.name, days, p.key, p.color)),
        rows: (d) => [
          ...this.feeParts.map((p) => [p.name, this.rune(d[p.key]), p.color]),
          ['Fees', this.rune(d.fees)],
        ],
      })
    },
    priceChart() {
      const color = COLORS.asset
      return this.chartOption({
        days: this.depths,
        axis: (v) => `$${v >= 1000 ? short.format(v) : +v.toPrecision(4)}`,
        fit: true,
        series: [
          {
            name: 'Price',
            type: 'line',
            data: this.depths.map((p) => p.price),
            smooth: false,
            showSymbol: false,
            lineStyle: { width: 2, color },
            itemStyle: { color },
            areaStyle: { color, opacity: 0.12 },
          },
        ],
        rows: (d) => [['Price', d.price ? this.price(d.price) : '—', color]],
      })
    },
    sides() {
      const { now, sideUsd, depths, ticker } = this
      const first = depths?.[0]
      const change = first && now ? changeOf(now.asset, first.asset) : null
      const worth = sideUsd ? `≈ ${this.usd(sideUsd)}` : ''
      return [
        {
          label: `${ticker} side`,
          value: now ? this.amount(now.asset) : '—',
          unit: ticker,
          note: worth,
        },
        {
          label: 'RUNE side',
          value: now ? this.amount(now.rune) : '—',
          unit: 'RUNE',
          note: worth,
        },
        {
          label: `${ticker} in pool, 30 days`,
          value: change === null ? '—' : this.signed(change),
          tone: this.toneOf(change),
          note:
            change === null
              ? ''
              : `${this.amount(first.asset)} → ${this.amount(now.asset)}`,
        },
      ]
    },
    swapsChart() {
      const { days, types } = this.swaps
      return this.chartOption({
        days,
        axis: (v) => `$${short.format(v)}`,
        series: types.map((t) => this.bars(t.name, days, t.key, COLORS[t.key])),
        rows: (d) => [
          ...types.map((t) => [t.name, this.usd(d[t.key]), COLORS[t.key]]),
          ['Total', this.usd(d.total)],
          ['Swaps', d.count.toLocaleString('en-US')],
        ],
      })
    },
    swapNote() {
      const { types, empty } = this.swaps
      const notes = []
      if (
        this.pool?.synth_mint_paused &&
        !types.some((t) => t.key === 'synth')
      ) {
        notes.push('No synth swaps: minting is paused.')
      }
      if (empty.length && empty.length <= 3) {
        notes.push(
          `No swaps recorded on ${empty.map((t) => this.date(t)).join(', ')}.`
        )
      } else if (empty.length) {
        notes.push(`${empty.length} days have no swaps recorded.`)
      }
      return notes.join(' ')
    },
    // The pool's own volume tells which counterpart figures can't be right
    partners() {
      return this.counterparts && this.swaps
        ? counterpartPools(this.counterparts, this.swaps.total, 3)
        : undefined
    },
    typeNames() {
      return {
        both: 'Symmetrical',
        asset: `Asym ${this.ticker}`,
        rune: 'Asym RUNE',
      }
    },
    rows() {
      if (!this.positions || !this.pool || !this.runePrice) return undefined
      const { POL_RESERVE_ADDR: pol, MODULE_ADDR: reserve } =
        endpoints[process.env.NETWORK]
      return lpRows(this.positions, this.pool, this.runePrice, { pol, reserve })
    },
    lps() {
      return this.rows && lpSummary(this.rows)
    },
    largest() {
      return this.rows.slice(0, 8)
    },
    protocolHeld() {
      return this.lps.owners
        .filter((o) => o.key !== 'other')
        .reduce((total, o) => total + o.held, 0)
    },
    lpTypes() {
      return this.lps.types.map((t) => ({
        ...t,
        name: this.typeNames[t.key],
        color: COLORS[t.key],
      }))
    },
    claim() {
      return lpClaim(this.pool)
    },
    details() {
      const { pool, inbound, ticker, allTime, poolName } = this
      const groups = []
      if (!this.isNative) {
        const fee = this.outboundFees?.find((f) => f.asset === poolName)
        const amount = +fee?.outbound_fee / 1e8
        const chain = poolName.split('.')[0]
        // dust is counted in the coin the chain takes its gas in
        const gasAsset = this.pools?.find(
          (p) => p.asset.startsWith(`${chain}.`) && !p.asset.includes('-')
        )?.asset
        const gasUnit = inbound?.gas_rate_units
        groups.push({
          title: `Sending ${ticker} out`,
          rows: [
            {
              label: 'Outbound fee',
              value: fee ? `${this.exact(amount)} ${ticker}` : '—',
              note:
                fee &&
                `≈ $${(amount * this.priceNow).toFixed(2)} · multiplier ${(
                  +fee.dynamic_multiplier_basis_points / 1e4
                ).toFixed(2)}× ·`,
              link: { to: '/network/outbound-fees', text: 'Outbound fees' },
            },
            {
              label: 'Gas rate',
              value: inbound
                ? `${(+inbound.gas_rate).toLocaleString('en-US')} ${GAS_UNITS[gasUnit] ?? gasUnit}`
                : '—',
            },
            {
              label: 'Dust threshold',
              value: inbound
                ? `${this.exact(+inbound.dust_threshold / 1e8)} ${gasAsset ? tickerOf(gasAsset) : chain}`
                : '—',
              note: 'Smaller inbounds are ignored',
            },
          ],
        })
      }
      const forms = []
      if (!this.isNative) {
        forms.push(
          {
            label: `Trade asset ${this.short(poolName).replace('.', '~')}`,
            view: '/pools?tab=trade',
            note: `Held outside the pool, 1:1 with ${ticker}`,
          },
          {
            label: `Secured asset ${this.short(poolName).replace('.', '-')}`,
            view: '/pools?tab=secured',
            note: `App layer (Rujira), 1:1 with ${ticker}`,
          }
        )
      }
      if (+pool?.synth_supply > 0) {
        forms.push({
          label: `Synthetic ${ticker}`,
          value: `${this.amount(+pool.synth_supply / 1e8)} ${ticker}`,
          tone: pool.synth_overhang ? 'warn' : '',
          note: `${pool.synth_mint_paused ? 'Minting paused · ' : ''}${this.pct(+pool.synth_per_pool_depth_bps / 1e4, 0)} of pool depth`,
        })
      }
      if (forms.length) {
        groups.push({ title: `Other forms of ${ticker}`, rows: forms })
      }
      const pendingAsset = +pool?.pending_inbound_asset / 1e8
      const pendingRune = +pool?.pending_inbound_rune / 1e8
      const total = +allTime?.swapVolume / 1e8
      const settings = [
        {
          label: 'Pending inbound',
          value: pool ? `${this.amount(pendingAsset)} ${ticker}` : '—',
          tone: pendingAsset ? '' : 'faint',
          note: 'Waiting for the RUNE side',
        },
      ]
      if (pendingRune > 0) {
        settings.push({
          label: 'Pending RUNE',
          value: `${this.amount(pendingRune)} RUNE`,
          note: `Waiting for the ${ticker} side`,
        })
      }
      if (pool?.short_code) {
        settings.push({
          label: 'Short code',
          value: pool.short_code,
          note: `For swap memos, e.g. =:${pool.short_code}:…`,
        })
      }
      settings.push({
        label: 'All-time swaps',
        value: allTime ? `${this.amount(total)} RUNE` : '—',
        note:
          allTime && `≈ ${this.usd(total * this.runePrice)} at today's price`,
      })
      groups.push({ title: 'Pool settings', rows: settings })
      return groups
    },
  },
  mounted() {
    this.load()
    this.observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        this.observer.disconnect()
        this.loadRest()
      },
      { rootMargin: '300px' }
    )
    if (this.$refs.lps) this.observer.observe(this.$refs.lps)
  },
  beforeDestroy() {
    this.observer?.disconnect()
  },
  methods: {
    async get(key, request, apply) {
      try {
        const { data } = await request
        apply(data)
      } catch (error) {
        console.warn(`Failed to load the ${key} of ${this.poolName}:`, error)
        this.$set(this.errors, key, true)
      }
    },
    load() {
      const { poolName } = this
      // one more than 30, as the running day is left out
      const count = 31
      this.get('earnings', this.$api.getEarningHistory(count), (d) => {
        this.fees = Object.freeze(feeSplit(completeDays(d.intervals), poolName))
      })
      this.get('depths', this.$api.getPoolDepth(poolName, 30), (d) => {
        this.depths = Object.freeze(
          depthHistory(d.intervals).map((p) => ({
            ...p,
            price: p.usd === null ? null : p.usd / p.asset / 2,
          }))
        )
      })
      this.get(
        'swaps',
        this.$api.getSwapsHistory({ interval: 'day', count, pool: poolName }),
        (d) => {
          this.swaps = Object.freeze(swapVolumes(completeDays(d.intervals)))
        }
      )
      this.get(
        'counterparts',
        this.$api.getPoolCounterparts(poolName, '30d'),
        (d) => {
          this.counterparts = d?.counterparts ?? []
        }
      )
    },
    loadRest() {
      const { poolName } = this
      this.get('lps', this.$api.getLpPositions(poolName), (d) => {
        this.positions = Object.freeze(d ?? [])
      })
      this.get('all-time stats', this.$api.getPoolStats(poolName), (d) => {
        this.allTime = d
      })
      if (this.isNative) return
      this.get('outbound fee', this.$api.getOutboundFees(), (d) => {
        this.outboundFees = d
      })
    },
    bars(name, days, key, color) {
      return {
        name,
        type: 'bar',
        stack: 'total',
        barCategoryGap: '25%',
        data: days.map((d) => d[key]),
        itemStyle: { color, borderRadius: 0 },
      }
    },
    chartOption({ days, series, axis, rows, fit }) {
      const label = {
        fontFamily: 'Roboto Mono',
        fontSize: 11,
        color: 'var(--text-faint-color)',
      }
      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: fit ? 'line' : 'shadow' },
          formatter: ([{ dataIndex }]) => `
            <div class="tooltip-header">${this.date(days[dataIndex].time)}</div>
            <div class="tooltip-body">
              ${rows(days[dataIndex])
                .map(
                  ([name, value, color]) =>
                    `<div class="tooltip-item space"><span class="tooltip-item">${
                      color
                        ? `<div class="data-color" style="background-color: ${color}"></div>`
                        : ''
                    }${name}</span><b>${value}</b></div>`
                )
                .join('')}
            </div>`,
        },
        grid: { left: 4, right: 14, top: 10, bottom: 4, containLabel: true },
        xAxis: {
          type: 'category',
          boundaryGap: !fit,
          data: days.map((d) => this.date(d.time)),
          axisLine: {
            onZero: false,
            lineStyle: { color: 'var(--border-color)' },
          },
          axisTick: { show: false },
          axisLabel: { ...label, hideOverlap: true },
        },
        yAxis: {
          type: 'value',
          // prices are read by their change, amounts from zero
          scale: !!fit,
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
    short: shortAsset,
    date: (time) => moment.utc(time).format('MMM D'),
    amount(value) {
      return value >= 1e4
        ? compactNumber(value)
        : value.toLocaleString('en-US', { maximumFractionDigits: 2 })
    },
    exact: (value) =>
      value.toLocaleString('en-US', { maximumFractionDigits: 8 }),
    rune: (value) =>
      `${value.toLocaleString('en-US', { maximumFractionDigits: 0 })} RUNE`,
    usd: (value) =>
      value >= 1e4
        ? `$${compactNumber(value)}`
        : `$${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
    price: (value) =>
      `$${value.toLocaleString(
        'en-US',
        value >= 1000
          ? { maximumFractionDigits: 0 }
          : value >= 1
            ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
            : { maximumSignificantDigits: 4 }
      )}`,
    pct: (share, decimals = 1) => `${(share * 100).toFixed(decimals)}%`,
    signed: (share) =>
      `${share < 0 ? '−' : '+'}${(Math.abs(share) * 100).toFixed(1)}%`,
    toneOf: (change) => (change < 0 ? 'bad' : change > 0 ? 'good' : ''),
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.po {
  display: flex;
  flex-direction: column;
  gap: $space-16;
}
small {
  font-size: 11px;
}
.po-stats {
  grid-template-columns: repeat(6, minmax(0, 1fr));

  @media (max-width: 1100px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.po-row {
  display: grid;
  gap: $space-16;

  &.halves {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  &.thirds {
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  }
  &.lps {
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  }
  @media (max-width: 1000px) {
    &.halves,
    &.thirds,
    &.lps {
      grid-template-columns: minmax(0, 1fr);
    }
  }
}
.po-chart {
  // other pages set a min-height on every chart
  min-height: 0;
  width: 100%;
  height: 220px;

  &.tall {
    height: 300px;
  }
}
// Pins the last part of a card to its bottom, next to a taller card
.po-end {
  margin-top: auto;
}
.po-split {
  display: flex;
  flex: none;
  gap: 2px;
  height: 10px;
  overflow: hidden;
  border-radius: $radius-full;

  > i {
    transition: opacity 0.15s;

    &.dimmed {
      opacity: 0.2;
    }
  }
}
.ov-cells > div,
.po-types > div {
  transition: opacity 0.15s;

  &.dimmed > * {
    opacity: 0.45;
  }
}
.po-types {
  display: flex;
  flex-wrap: wrap;
  gap: $space-12 $space-24;

  > div {
    display: flex;
    flex-direction: column;
    gap: $space-3;
  }
}
.po-facts {
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  margin-top: auto;
}
.po-price {
  text-align: right;

  .ov-value {
    font-size: 22px;
  }
}
.po-tone {
  color: var(--tone, var(--sec-font-color));
}
.po-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;

  > .sk {
    height: 2rem;
    margin-bottom: $space-12;
  }
  li {
    display: flex;
    align-items: center;
    gap: $space-10;
    padding: $space-10 $space-0;
    border-bottom: 1px solid var(--divider-color);

    &:last-child {
      border-bottom: 0;
    }
  }
}
.po-right {
  display: flex;
  flex-direction: column;
  margin-left: auto;
  text-align: right;
}
.po-scroll {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: $font-size-s;

  th,
  td {
    padding: $space-8;
    border-bottom: 1px solid var(--divider-color);
    font-weight: 400;
    text-align: left;
    white-space: nowrap;
  }
  thead th {
    color: var(--font-color);
    font-size: 11px;
  }
  tbody tr:last-child > * {
    border-bottom: 0;
  }
  tbody th .label {
    display: block;
  }
  td.num:not(.faint) {
    color: var(--sec-font-color);
  }
  .num {
    text-align: right;
  }
}
.po-bar {
  display: inline-block;
  width: 72px;
  height: 5px;
  margin-right: $space-8;
  overflow: hidden;
  border-radius: $radius-full;
  background: var(--divider-color);
  vertical-align: middle;

  i {
    display: block;
    height: 100%;
    background: var(--primary-color);
  }
}
.po-details {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  border-radius: $radius-2lg;

  > div {
    gap: $space-8;
    padding: $space-18;
  }
  dl {
    margin: 0;

    > div {
      display: flex;
      justify-content: space-between;
      gap: $space-12;
      padding: $space-10 $space-0;
      border-bottom: 1px solid var(--divider-color);

      &:last-child {
        border-bottom: 0;
      }
    }
  }
  dt {
    font-size: $font-size-s;
  }
  dd {
    display: flex;
    flex-direction: column;
    gap: $space-3;
    margin: 0;
    text-align: right;

    .label .ov-link {
      font-size: inherit;
    }
  }
}
</style>
