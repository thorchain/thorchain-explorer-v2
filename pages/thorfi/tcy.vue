<template>
  <Page class="ov-page" :aria-busy="String(info === undefined)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/thorfi">THORFi</nuxt-link> / TCY
        </nav>
        <h1>TCY</h1>
        <p>
          Stakers share {{ incomeShare || 'part' }} of THORChain’s system
          income, paid in RUNE.
        </p>
      </div>
      <div class="tc-chips">
        <span
          v-if="functions"
          :class="['tc-chip', halted.length ? 'warn' : 'on']"
        >
          <i class="dot" />{{ functionsText }}
        </span>
        <span v-if="height" class="tc-chip">
          <i class="dot" />Live · block
          <b class="mono">{{ height | number('0,0') }}</b>
        </span>
      </div>
    </div>

    <p v-if="info === null" class="ov-card ov-empty">
      TCY figures are unavailable right now.
      <button type="button" class="tc-text-btn" @click="loadInfo">
        Try again
      </button>
    </p>

    <!-- Key figures -->
    <div v-if="info !== null" class="ov-cells tc-hero">
      <div v-for="s in hero" :key="s.label">
        <span class="label">{{ s.label }}</span>
        <span :class="['tc-hero__value mono', s.tone]">
          <i v-if="!s.value" class="sk" style="width: 8rem" />
          <template v-else>
            {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
          </template>
        </span>
        <span class="label">
          <i v-if="!s.note" class="sk" style="width: 11rem" />
          <template v-else>{{ s.note }}</template>
        </span>
        <span v-if="s.extra" class="tc-hero__extra">{{ s.extra }}</span>
      </div>
    </div>

    <!-- Economics -->
    <section v-if="info !== null" class="ov-card">
      <div class="ov-head">
        <h2>Economics</h2>
        <span class="label">Market caps use total supply</span>
      </div>
      <div class="ov-cells tc-economics">
        <div v-for="e in economicsCells" :key="e.label">
          <span class="label">{{ e.label }}</span>
          <span class="ov-value mono">
            <i v-if="!info" class="sk" style="width: 6rem" />
            <template v-else>{{ e.value || '—' }}</template>
          </span>
          <span class="label">{{ e.note }}</span>
        </div>
      </div>
    </section>

    <!-- Earnings and staking -->
    <div class="tc-row tc-row--wide">
      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>Stake earnings</h2>
            <span class="label">Daily, in USD at each day’s RUNE price</span>
          </div>
          <span v-if="earnings" class="label">
            Last {{ earnings.days.length }} days
            <b class="mono tc-total">{{ usd(earnings.usd) }}</b> ·
            <span class="mono">{{ compact(earnings.rune) }} RUNE</span>
          </span>
        </div>
        <p v-if="failed(intervals)" class="ov-empty">
          Earnings are unavailable right now.
        </p>
        <VChart
          v-else-if="earnings"
          class="tc-chart"
          :option="earningsChart"
          :theme="chartTheme"
          :autoresize="true"
        />
        <div v-else class="tc-chart"><i class="sk tc-block" /></div>
        <div class="tc-notes">
          <span class="tc-key"><i class="tc-today" />Today so far</span>
          <span v-if="earnings">
            TCY pool swap fees over the same days, not included:
            <b class="mono">{{ usd(earnings.feesUsd) }}</b>
          </span>
        </div>
        <p class="label">
          Only staked TCY earns. The share of unclaimed TCY buys back TCY.
        </p>
      </section>

      <section v-if="info !== null" class="ov-card">
        <h2>Staking</h2>
        <dl class="tc-list">
          <div v-for="r in stakingRows" :key="r.label">
            <dt>{{ r.label }}</dt>
            <dd>
              <span class="mono">
                <i v-if="!r.value" class="sk" style="width: 6rem" />
                <template v-else>{{ r.value }}</template>
              </span>
              <small v-if="r.note">{{ r.note }}</small>
            </dd>
          </div>
        </dl>
        <div class="tc-links">
          <nuxt-link class="ov-link" to="/stakers">View stakers</nuxt-link>
          <a
            class="ov-link"
            href="https://tcy.thorchain.org/manage"
            target="_blank"
            rel="noopener noreferrer"
            >Auto-compounding details</a
          >
        </div>
      </section>
    </div>

    <!-- Payouts and flows -->
    <div class="tc-row">
      <section class="ov-card tc-flush">
        <div class="ov-head tc-pad">
          <div>
            <h2>Recent payouts</h2>
            <span class="label">
              RUNE sent out pro rata, unclaimed TCY’s share included
            </span>
          </div>
          <button
            v-if="payouts && payouts.length > PAYOUTS_SHOWN"
            type="button"
            class="tc-text-btn"
            :aria-expanded="String(allPayouts)"
            @click="allPayouts = !allPayouts"
          >
            {{ allPayouts ? 'Show latest' : `Show all ${payouts.length}` }}
          </button>
        </div>
        <p v-if="failed(payouts)" class="ov-empty">
          Payouts are unavailable right now.
        </p>
        <p v-else-if="payouts && !payouts.length" class="ov-empty">
          No payouts in the last 30 days
        </p>
        <div v-else :class="['tc-table-wrap', { scroll: allPayouts }]">
          <table class="tc-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Block</th>
                <th scope="col" class="num">Paid (RUNE)</th>
                <th scope="col" class="num">RUNE per 1,000 TCY</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="payouts">
                <tr v-for="p in shownPayouts" :key="p.height">
                  <th v-tooltip="utc(p.time, 'MMM D, HH:mm [UTC]')" scope="row">
                    {{ ago(p.time) }}
                  </th>
                  <td class="mono">
                    <nuxt-link class="ov-link" :to="`/block/${p.height}`">{{
                      p.height | number('0,0')
                    }}</nuxt-link>
                  </td>
                  <td
                    v-tooltip="
                      `≈ ${usd(p.usd)} at the time, to ${p.recipients} recipients`
                    "
                    class="num mono strong"
                  >
                    {{ p.amount | number('0,0') }}
                  </td>
                  <td class="num mono">
                    {{ p.per1000 === null ? '—' : p.per1000.toFixed(4) }}
                  </td>
                </tr>
              </template>
              <template v-else>
                <tr v-for="i in PAYOUTS_SHOWN" :key="i">
                  <td v-for="j in 4" :key="j">
                    <i class="sk" style="width: 5rem" />
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>

      <section class="ov-card">
        <div class="ov-head">
          <div>
            <h2>Staking flows</h2>
            <span class="label">
              TCY staked and unstaked each day, last 30 days
            </span>
          </div>
          <span v-if="flows" class="label">
            Net
            <b :class="['mono tc-total', flows.net < 0 ? 'bad' : 'good']">{{
              signed(flows.net)
            }}</b>
            TCY
          </span>
        </div>
        <p v-if="failed(flows)" class="ov-empty">
          Staking flows are unavailable right now.
        </p>
        <VChart
          v-else-if="flows"
          class="tc-chart tc-chart--grow"
          :option="flowsChart"
          :theme="chartTheme"
          :autoresize="true"
        />
        <div v-else class="tc-chart"><i class="sk tc-block" /></div>
        <div class="tc-notes">
          <span class="tc-key"
            ><i class="swatch" style="background: #2cbe8c" />Staked
            <b v-if="flows" class="mono">{{ compact(flows.staked) }}</b></span
          >
          <span class="tc-key"
            ><i class="swatch" style="background: #f87171" />Unstaked
            <b v-if="flows" class="mono">{{ compact(flows.unstaked) }}</b></span
          >
        </div>
      </section>
    </div>

    <template v-if="info !== null">
      <!-- Supply -->
      <section class="ov-card tc-flush">
        <div class="tc-pad">
          <div class="ov-head">
            <div>
              <h2>Supply</h2>
              <span class="label">
                <template v-if="info">{{
                  compactShort(info.TCYSupply)
                }}</template>
                TCY, fixed · circulating = claimed
              </span>
            </div>
            <nuxt-link class="ov-link" to="/holders?asset=TCY"
              >View holders</nuxt-link
            >
          </div>
          <div v-if="supply" class="tc-split" aria-hidden="true">
            <div
              v-for="s in supply"
              :key="s.key"
              :class="{ dimmed: activeSupply && activeSupply !== s.key }"
              :style="{ flexGrow: s.share, background: s.color }"
              v-on="hover('activeSupply', s.key)"
            />
          </div>
          <div v-else class="tc-split sk" />
        </div>
        <div class="tc-table-wrap">
          <table class="tc-table">
            <thead>
              <tr>
                <th scope="col">Where it sits</th>
                <th scope="col" class="num">Amount (TCY)</th>
                <th scope="col" class="num">Share</th>
                <th scope="col" class="num wide">Value</th>
              </tr>
            </thead>
            <tbody v-if="supply">
              <tr
                v-for="s in supply"
                :key="s.key"
                :class="{ dimmed: activeSupply && activeSupply !== s.key }"
                v-on="hover('activeSupply', s.key)"
              >
                <th scope="row">
                  <span class="tc-name">
                    <i class="swatch" :style="{ background: s.color }" />
                    <span
                      >{{ s.name }}<small>{{ s.note }}</small></span
                    >
                  </span>
                </th>
                <td
                  v-tooltip="`${exact(s.amount)} TCY`"
                  class="num mono strong"
                >
                  {{ compact(s.amount) }}
                </td>
                <td class="num mono">{{ pct(s.share) }}</td>
                <td class="num mono wide">≈ {{ usd(s.usd) }}</td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr v-for="i in 6" :key="i">
                <td v-for="j in 4" :key="j" :class="{ wide: j === 4 }">
                  <i class="sk" style="width: 6rem" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Claims -->
      <section class="ov-card tc-flush">
        <div class="tc-pad">
          <div class="ov-head">
            <div>
              <h2>Claims</h2>
              <span class="label">
                TCY waiting to be claimed, by the asset it was owed in
              </span>
            </div>
            <span class="label">
              No deadline. Claim from the original wallet, only on the
              <a
                class="ov-link tc-inline"
                href="https://tcy.thorchain.org"
                target="_blank"
                rel="noopener noreferrer"
                >official site</a
              >.
            </span>
          </div>
          <div class="tc-claims">
            <div
              :class="{ dimmed: activeClaim === 'unclaimed' }"
              v-on="hover('activeClaim', 'claimed')"
            >
              <span class="label">Claimed · circulating supply</span>
              <span class="ov-value mono">
                <i v-if="!claims" class="sk" style="width: 8rem" />
                <template v-else>
                  {{ compact(claims.claimed) }} <small>TCY</small>
                </template>
              </span>
              <span v-if="claims" class="label">
                by {{ claims.claimedWallets | number('0,0') }} wallets ({{
                  pct(claims.walletShare, 0)
                }})
              </span>
            </div>
            <div
              :class="{ dimmed: activeClaim === 'claimed' }"
              v-on="hover('activeClaim', 'unclaimed')"
            >
              <span class="label">Unclaimed</span>
              <span class="ov-value mono warn">
                <i v-if="!claims" class="sk" style="width: 8rem" />
                <template v-else>
                  {{ compact(claims.unclaimed) }}
                  <small>TCY · ≈ {{ usd(claims.unclaimedUsd) }}</small>
                </template>
              </span>
              <span v-if="claims" class="label">
                across {{ claims.unclaimedWallets | number('0,0') }} wallets
              </span>
            </div>
            <div v-if="claims" class="tc-claims__bar">
              <div class="tc-split" aria-hidden="true">
                <div
                  :class="{ dimmed: activeClaim === 'unclaimed' }"
                  :style="{
                    flexGrow: claims.share,
                    background: 'var(--primary-color)',
                  }"
                  v-on="hover('activeClaim', 'claimed')"
                />
                <div
                  :class="{ dimmed: activeClaim === 'claimed' }"
                  :style="{
                    flexGrow: 1 - claims.share,
                    background: 'var(--warning-color)',
                  }"
                  v-on="hover('activeClaim', 'unclaimed')"
                />
              </div>
              <span class="label"
                >{{ pct(claims.share, 0) }} of claimable TCY claimed</span
              >
            </div>
          </div>
        </div>
        <div v-if="claims" class="tc-table-wrap">
          <table class="tc-table">
            <thead>
              <tr>
                <th scope="col">Asset</th>
                <th scope="col">Share of unclaimed</th>
                <th scope="col" class="num">TCY</th>
                <th scope="col" class="num wide">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in shownAssets" :key="a.asset">
                <th v-tooltip="a.asset" scope="row">
                  <span class="tc-name">
                    <asset-icon
                      :asset="a.asset"
                      height="1.25rem"
                      chain-height="0.55rem"
                    />
                    <span class="mono">{{ showAsset(a.asset) }}</span>
                  </span>
                </th>
                <td>
                  <span class="tc-share">
                    <span class="tc-share__track wide" aria-hidden="true"
                      ><i :style="{ width: `${a.share * 100}%` }"
                    /></span>
                    <span class="mono">{{
                      a.share < 0.001 ? '<0.1%' : pct(a.share, 1)
                    }}</span>
                  </span>
                </td>
                <td
                  v-tooltip="`${exact(a.amount)} TCY`"
                  class="num mono strong"
                >
                  {{ compact(a.amount) }}
                </td>
                <td class="num mono wide">{{ usd(a.usd) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div
          v-if="claims && claims.assets.length > ASSETS_SHOWN"
          class="tc-foot"
        >
          <span class="label">{{ assetsText }}</span>
          <button
            type="button"
            class="tc-btn"
            :aria-expanded="String(allAssets)"
            @click="allAssets = !allAssets"
          >
            {{
              allAssets
                ? `Show top ${ASSETS_SHOWN}`
                : `Show all ${claims.assets.length}`
            }}
          </button>
        </div>
      </section>
    </template>

    <!-- Functions and settings -->
    <section class="ov-card tc-row tc-row--plain">
      <div class="tc-col">
        <div class="ov-head">
          <h2>Functions</h2>
          <nuxt-link class="ov-link" to="/network/votes">See Mimir</nuxt-link>
        </div>
        <p v-if="failed(mimir)" class="label">
          Function states are unavailable right now.
        </p>
        <ul v-else-if="functions" class="tc-functions">
          <li
            v-for="f in functions"
            :key="f.key"
            :class="['tc-chip small', f.halted ? 'bad' : 'on']"
          >
            <i class="dot" />{{ f.name
            }}<template v-if="f.halted"> · halted</template>
          </li>
        </ul>
        <i v-else class="sk" style="width: 20rem" />
      </div>
      <div class="tc-col">
        <h2>Settings</h2>
        <dl class="tc-list">
          <div v-for="s in settingRows" :key="s.label">
            <dt>{{ s.label }}</dt>
            <dd class="mono">{{ s.value }}</dd>
          </div>
        </dl>
      </div>
    </section>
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
  nextPayout,
  payoutRows,
  stakeEarnings,
  stakingDays,
  tcyApr,
  tcyClaims,
  tcyEconomics,
  tcyFunctions,
  tcySupply,
} from '~/utils/tcy'

use([SVGRenderer, GridComponent, BarChart, TooltipComponent])

const PAYOUTS_SHOWN = 7
const ASSETS_SHOWN = 8

const SUPPLY_PARTS = {
  staked: { name: 'Staked', color: '#2cbe8c' },
  treasury: { name: 'Treasury', color: '#60a5fa' },
  unclaimed: { name: 'Unclaimed', color: '#fbbf24' },
  unstaked: { name: 'Unstaked', color: '#f472b6' },
  protocol: { name: 'Protocol owned', color: '#a78bfa' },
  pooled: { name: 'Pooled', color: '#22d3ee' },
}

const utc = (time, format) => moment.utc(time).format(format)

export default {
  components: { VChart },
  data() {
    return {
      PAYOUTS_SHOWN,
      ASSETS_SHOWN,
      // undefined while loading, null when the request failed
      info: undefined,
      mimir: undefined,
      constants: undefined,
      intervals: undefined,
      payoutData: undefined,
      stakingData: undefined,
      loadedAt: 0,
      allPayouts: false,
      allAssets: false,
      // the part hovered in a bar or its rows; the others dim
      activeSupply: null,
      activeClaim: null,
    }
  },
  head: {
    title: 'THORChain Network Explorer | TCY',
  },
  computed: {
    ...mapGetters({
      chainsHeight: 'getChainsHeight',
      runePrice: 'getRunePrice',
      pools: 'getPools',
    }),
    height() {
      return this.chainsHeight?.THOR
    },
    settings() {
      const get = (name) =>
        networkSetting(name, this.mimir, this.constants)?.value
      return {
        incomeBps: get('TCYStakeSystemIncomeBps'),
        minRune: get('MinRuneForTCYStakeDistribution'),
        minTcy: get('MinTCYForTCYStakeDistribution'),
      }
    },
    incomeShare() {
      const { incomeBps } = this.settings
      return incomeBps === undefined ? '' : `${incomeBps / 100}%`
    },
    settingRows() {
      const { minRune, minTcy } = this.settings
      const amount = (v, unit) =>
        v === undefined
          ? '—'
          : `${(v / 1e8).toLocaleString('en-US', { maximumFractionDigits: 8 })} ${unit}`
      return [
        {
          label: 'TCY share of system income',
          value: this.incomeShare || '—',
        },
        {
          label: 'Min RUNE for stake distribution',
          value: amount(minRune, 'RUNE'),
        },
        {
          label: 'Min TCY for stake distribution',
          value: amount(minTcy, 'TCY'),
        },
      ]
    },
    functions() {
      return tcyFunctions(this.mimir, this.constants)
    },
    halted() {
      return (this.functions ?? []).filter((f) => f.halted)
    },
    functionsText() {
      return this.halted.length
        ? `Halted: ${this.halted.map((f) => f.name.toLowerCase()).join(', ')}`
        : 'All TCY functions on'
    },
    apr() {
      return tcyApr(this.info, this.runePrice)
    },
    economics() {
      return tcyEconomics(this.info, this.runePrice)
    },
    economicsCells() {
      const e = this.economics
      const { info } = this
      return [
        {
          label: 'Market cap',
          value: e && this.usd(e.marketCap),
          note: info && `${compactAxis(info.TCYSupply)} TCY`,
        },
        {
          label: 'vs RUNE market cap',
          value: e?.vsRune && this.pct(e.vsRune),
          note: e?.runeCap && `RUNE market cap ${this.usd(e.runeCap)}`,
        },
        {
          label: 'Multiple',
          value: e?.multiple && `${e.multiple.toFixed(1)}×`,
          note: 'Market cap ÷ yearly earnings',
        },
        {
          label: 'Yearly earnings',
          value: e?.yearlyEarnings && `≈ ${this.usd(e.yearlyEarnings)}`,
          note: 'Last 7 days × 52',
        },
      ]
    },
    poolDepth() {
      const pool = this.pools?.find((p) => p.asset === 'THOR.TCY')
      // both sides of a pool are worth the same
      return pool && this.runePrice
        ? ((2 * pool.runeDepth) / 1e8) * this.runePrice
        : undefined
    },
    fund() {
      return this.info && this.info.pending_reward / 1e8
    },
    payout() {
      return nextPayout(this.height, this.fund, this.settings.minRune / 1e8)
    },
    payoutNote() {
      if (!this.info || !this.runePrice || !this.payout) return ''
      const { blocks, seconds } = this.payout
      const minutes = Math.round(seconds / 60)
      const time = minutes < 60 ? `${minutes}m` : `${Math.round(minutes / 60)}h`
      return `≈ ${this.usd(this.fund * this.runePrice)} · next payout in ~${time} (${this.exact(blocks)} blocks)`
    },
    payoutExtra() {
      if (this.halted.some((f) => f.key === 'TCYStakeDistributionHalt')) {
        return 'Stake distribution is halted'
      }
      const amount = this.payout?.amount
      if (!this.info || amount === null || amount === undefined) return ''
      const step = this.exact(this.settings.minRune / 1e8)
      return amount
        ? `Would pay ${this.exact(amount)} RUNE now, in steps of ${step}`
        : `Pays out once it holds ${step} RUNE`
    },
    hero() {
      const { info, runePrice } = this
      const week = info && info.last_week_earnings / 1e8
      return [
        {
          label: 'Staking APR',
          value: this.apr !== null && this.pct(this.apr),
          note: 'Paid in RUNE · from the last 7 days',
          tone: 'good',
        },
        {
          label: 'Payout fund',
          value: info && this.compact(this.fund),
          unit: 'RUNE',
          note: this.payoutNote,
          extra: this.payoutExtra,
        },
        {
          label: 'Earnings (7D)',
          value: info && this.compact(week),
          unit: 'RUNE',
          note: info && runePrice && `≈ ${this.usd(week * runePrice)}`,
        },
        {
          label: 'TCY price',
          value: info && `$${info.price.toFixed(4)}`,
          note:
            info &&
            [
              runePrice && `${(info.price / runePrice).toFixed(4)} RUNE`,
              this.poolDepth && `pool depth ≈ ${this.usd(this.poolDepth)}`,
            ]
              .filter(Boolean)
              .join(' · '),
        },
      ]
    },
    stakingRows() {
      const { info } = this
      const tcy = (v) => info && `${this.compact(v / 1e8)} TCY`
      const value = (v) => `≈ ${this.usd((v / 1e8) * info.price)}`
      return [
        {
          label: 'Total staked',
          value: tcy(info?.staker_info.total),
          note:
            info &&
            `${value(info.staker_info.total)} · incl. ${this.compact(info.treasury_staked / 1e8)} by the treasury`,
        },
        {
          label: 'Stakers',
          value: info && `${this.exact(info.staker_info.count)} wallets`,
        },
        {
          label: 'Locked for auto-compounding',
          value: tcy(info?.total_tcy_locked),
          note:
            info &&
            `${value(info.total_tcy_locked)} · ${this.compact(info.stcy_minted / 1e8)} sTCY minted`,
        },
      ]
    },
    earnings() {
      // info fills in the running day, so wait until it has settled
      if (!this.intervals || this.info === undefined) return null
      return stakeEarnings(this.intervals, this.info, this.loadedAt)
    },
    earningsChart() {
      const { days } = this.earnings
      return {
        ...this.chartBase(days, (v) => `$${compactAxis(v)}`),
        tooltip: this.chartTooltip(days, (d) => [
          { name: 'Stake earnings', value: this.usd(d.usd), color: '#2cbe8c' },
          { name: 'In RUNE', value: this.compact(d.rune) },
        ]),
        series: [
          {
            type: 'bar',
            name: 'Stake earnings',
            barWidth: '70%',
            data: days.map((d) => ({
              value: d.usd,
              itemStyle: d.today
                ? {
                    color: 'transparent',
                    borderColor: '#2cbe8c',
                    borderType: 'dashed',
                    borderWidth: 1,
                  }
                : { color: '#2cbe8c', borderRadius: [2, 2, 0, 0] },
            })),
          },
        ],
      }
    },
    payouts() {
      if (!this.payoutData) return this.payoutData
      return payoutRows(this.payoutData.payouts, this.info?.TCYSupply)
    },
    shownPayouts() {
      return this.allPayouts
        ? this.payouts
        : this.payouts.slice(0, PAYOUTS_SHOWN)
    },
    flows() {
      if (!this.stakingData) return this.stakingData
      const { meta, intervals } = this.stakingData
      return {
        days: stakingDays(intervals),
        net: meta.netAmount / 1e8,
        staked: meta.stakeAmount / 1e8,
        unstaked: meta.unstakeAmount / 1e8,
      }
    },
    flowsChart() {
      const { days } = this.flows
      const bar = (name, color, data) => ({
        type: 'bar',
        name,
        stack: 'flow',
        barWidth: '62%',
        itemStyle: { color },
        data,
      })
      return {
        ...this.chartBase(days, compactAxis),
        tooltip: this.chartTooltip(days, (d) => [
          { name: 'Staked', value: this.compact(d.staked), color: '#2cbe8c' },
          {
            name: 'Unstaked',
            value: this.compact(d.unstaked),
            color: '#f87171',
          },
          { name: 'Net', value: `${this.signed(d.net)} TCY`, total: true },
        ]),
        series: [
          bar(
            'Staked',
            '#2cbe8c',
            days.map((d) => d.staked)
          ),
          bar(
            'Unstaked',
            '#f87171',
            days.map((d) => -d.unstaked)
          ),
        ],
      }
    },
    supply() {
      const { info } = this
      const notes = info && {
        staked: `Plus ${this.compact(info.treasury_staked / 1e8)} staked by the treasury`,
        treasury: `${this.compact(info.treasury_staked / 1e8)} staked · ${this.compact(info.treasury / 1e8)} liquid`,
        unclaimed: `Not yet claimed by ${this.exact(info.unclaim_info.count)} wallets`,
        unstaked: 'Free to trade · earns nothing until staked',
        protocol: 'Bought back with the yield of unclaimed TCY, then staked',
        pooled: 'In the TCY pool',
      }
      return tcySupply(info)?.map((s) => ({
        ...s,
        ...SUPPLY_PARTS[s.key],
        note: notes[s.key],
      }))
    },
    claims() {
      return tcyClaims(this.info)
    },
    shownAssets() {
      const { assets } = this.claims
      return this.allAssets ? assets : assets.slice(0, ASSETS_SHOWN)
    },
    assetsText() {
      const { assets } = this.claims
      if (this.allAssets) return `All ${assets.length} assets`
      const rest = assets.slice(ASSETS_SHOWN)
      return `Top ${ASSETS_SHOWN} of ${assets.length} assets · the other ${rest.length} hold ${this.usd(rest.reduce((a, x) => a + x.usd, 0))}`
    },
  },
  mounted() {
    this.loadInfo()
    this.load('mimir', this.$api.getMimir())
    this.load('constants', this.$api.getConstants())
    this.load('payoutData', this.$api.getTcyPayouts())
    this.load('stakingData', this.$api.getTcyStaking())
    this.load(
      'intervals',
      this.$api.earnings('day', '30').then(({ data }) => {
        this.loadedAt = Date.now()
        return { data: data.intervals }
      })
    )
  },
  methods: {
    utc,
    async load(field, request) {
      try {
        this[field] = Object.freeze((await request).data)
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
        this[field] = null
      }
    },
    loadInfo() {
      this.info = undefined
      this.load('info', this.$api.getTcyInfo())
    },
    hover(field, key) {
      return {
        mouseenter: () => (this[field] = key),
        mouseleave: () => (this[field] = null),
      }
    },
    failed(value) {
      return value === null
    },
    compact(value) {
      return compactNumber(value)
    },
    compactShort(value) {
      return compactAxis(value)
    },
    exact(value) {
      return this.$options.filters.number(value, '0,0')
    },
    usd(value) {
      return `$${compactNumber(value)}`
    },
    signed(value) {
      return `${value > 0 ? '+' : ''}${compactNumber(value)}`
    },
    pct(share, decimals = 2) {
      return `${(share * 100).toFixed(decimals)}%`
    },
    ago(time) {
      const hours = Math.max(0, Math.floor((Date.now() - time) / 3_600_000))
      const days = Math.floor(hours / 24)
      if (!hours) return 'under 1h ago'
      return days ? `${days}d ${hours % 24}h ago` : `${hours}h ago`
    },
    chartBase(days, formatter) {
      return {
        grid: { left: 48, right: 4, top: 8, bottom: 24, containLabel: false },
        xAxis: {
          type: 'category',
          data: days.map((d) => utc(d.start, 'MMM D')),
          axisLine: { onZero: false, show: false },
          axisTick: { show: false },
          axisLabel: {
            hideOverlap: true,
            interval: (i) => i % 7 === 3,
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
            formatter,
          },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
      }
    },
    // Only dates, numbers and our own labels go in, never text from the chain
    chartTooltip(days, rows) {
      const row = ({ name, value, color, total }) => `
        <span class="${total ? 'tooltip-total' : ''}">
          <span class="series-name-color">
            ${color ? `<span class="data-color" style="background-color: ${color}"></span>` : ''}
            ${name}
          </span>
          <b>${value}</b>
        </span>`
      return {
        confine: true,
        trigger: 'axis',
        axisPointer: {
          type: 'shadow',
          shadowStyle: { color: 'rgba(120, 144, 156, 0.12)' },
        },
        formatter: ([{ dataIndex }]) => {
          const day = days[dataIndex]
          return `
            <div class="tooltip-header">
              ${utc(day.start, 'dddd, MMM D')}
              ${day.today ? '<span class="tooltip-sub">so far</span>' : ''}
            </div>
            <div class="tooltip-body">${rows(day).map(row).join('')}</div>`
        },
      }
    },
  },
}

const axisFormat = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
function compactAxis(value) {
  return axisFormat.format(value).replace('-', '−')
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';
@import '~assets/styles/thorfi';

.tc-economics {
  grid-template-columns: repeat(4, minmax(0, 1fr));

  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.tc-total {
  font-size: $font-size-sm;
  color: var(--tone, var(--sec-font-color));
}
.tc-chart {
  height: 230px !important;
  min-height: 0;

  &--grow {
    flex: 1 1 230px;
  }
}
.tc-block {
  width: 100%;
  height: 100%;
}
.tc-today {
  width: 10px;
  height: 10px;
  border: 1px dashed var(--primary-color);
  border-radius: $radius-xs;
}
.tc-links {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8 $space-16;
}
.tc-inline {
  font-size: inherit;
}
.tc-claims {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: $space-16;

  > div {
    display: flex;
    flex-direction: column;
    gap: $space-4;
    transition: opacity 0.15s;
  }
  > .dimmed {
    opacity: 0.45;
  }
  &__bar .tc-split {
    height: 8px;
  }
  @media (max-width: 800px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
