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
          <i class="dot" />Live · <span class="tc-desk">block</span>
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
      <div v-for="s in hero" :key="s.label" :class="{ first: s.payout }">
        <span class="label">{{ s.label }}</span>
        <span :class="['tc-hero__value mono', s.tone]">
          <i v-if="!s.value" class="sk" style="width: 8rem" />
          <template v-else>
            {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
          </template>
        </span>
        <span v-if="s.note" :class="['label', { mono: s.payout }]">{{
          s.note
        }}</span>
        <div v-if="s.payout && info && fundBar.length" class="tc-fund">
          <div class="label">
            <span
              >Fund <b class="mono">{{ exact(fund) }} RUNE</b></span
            >
            <span
              >steps of <b class="mono">{{ exact(step) }}</b></span
            >
          </div>
          <div class="tc-fund__bar" aria-hidden="true">
            <span
              v-for="(f, i) in fundBar"
              :key="i"
              :style="{ flexGrow: f.size }"
              ><i
                :class="{ partial: f.partial }"
                :style="{ width: `${f.fill * 100}%` }"
            /></span>
          </div>
        </div>
        <p v-if="s.info" class="tc-info tc-hero__foot">
          <info-icon aria-hidden="true" />{{ s.info }}
        </p>
        <dl v-else class="tc-minis tc-hero__foot">
          <div v-for="m in s.minis" :key="m.label">
            <dt class="label">{{ m.label }}</dt>
            <dd :class="['mono', m.tone]">
              <i v-if="!m.value" class="sk" style="width: 5rem" />
              <template v-else>{{ m.value }}</template>
            </dd>
          </div>
        </dl>
      </div>
    </div>

    <!-- Economics -->
    <section v-if="info !== null" class="ov-card">
      <div class="ov-head">
        <h2>Economics</h2>
        <span class="label"
          >Market caps use total supply<template v-if="info">
            ({{ compactShort(info.TCYSupply) }} TCY)</template
          ></span
        >
      </div>
      <div class="ov-cells tc-economics">
        <div v-for="e in economicsCells" :key="e.label">
          <span class="label">{{ e.label }}</span>
          <span :class="['ov-value mono', e.tone]">
            <i v-if="!info" class="sk" style="width: 6rem" />
            <template v-else>{{ e.value || '—' }}</template>
          </span>
          <span v-if="e.note" class="label">{{ e.note }}</span>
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
        <p v-if="narrow && earnings" class="tc-picked mono" aria-live="polite">
          {{ pickedText('earnings') }}
        </p>
        <VChart
          v-if="earnings"
          ref="earnings"
          class="tc-chart"
          :option="earningsChart"
          :theme="chartTheme"
          :autoresize="true"
          @updateAxisPointer="pick('earnings', $event)"
        />
        <div v-else-if="!failed(intervals)" class="tc-chart">
          <i class="sk tc-block" />
        </div>
        <dl v-if="earnings" class="tc-minis tc-charted">
          <div>
            <dt class="label">
              Charted<template v-if="incomeShare">
                · {{ incomeShare }} of system income</template
              >
            </dt>
            <dd class="mono">{{ usd(earnings.usd) }}</dd>
          </div>
          <div>
            <dt class="label">Not charted · TCY pool swap fees</dt>
            <dd class="mono quiet">{{ usd(earnings.feesUsd) }}</dd>
          </div>
        </dl>
        <span class="tc-key label"><i class="tc-today" />Today so far</span>
      </section>

      <section v-if="info !== null" class="ov-card">
        <h2>Staking</h2>
        <dl class="tc-list">
          <div v-for="r in stakingRows" :key="r.label" :class="{ sub: r.sub }">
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
              Once a day, every {{ exact(PAYOUT_BLOCKS) }} blocks · pro rata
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
          <table class="tc-table tc-stack tc-stack--payouts">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Block</th>
                <th scope="col" class="num">Paid out</th>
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
                    {{ exact(p.amount) }} <span class="tc-unit">RUNE</span>
                    <small v-if="p.steps !== null" class="tc-desk">{{
                      stepsText(p.steps)
                    }}</small>
                  </td>
                  <td class="num mono">
                    <span v-if="p.steps !== null" class="tc-phone"
                      >{{ stepsText(p.steps) }} ·
                    </span>
                    {{ p.per1000 === null ? '—' : p.per1000.toFixed(4) }}
                    <span class="tc-phone">per 1,000 TCY</span>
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
        <p v-if="payouts && payouts.length" class="tc-info tc-info--foot">
          <info-icon aria-hidden="true" />Amounts include the share owed to
          unclaimed TCY, which is used to buy TCY back.
        </p>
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
        <p v-if="narrow && flows" class="tc-picked mono" aria-live="polite">
          {{ pickedText('flows') }}
        </p>
        <VChart
          v-if="flows"
          ref="flows"
          class="tc-chart tc-chart--flows"
          :option="flowsChart"
          :theme="chartTheme"
          :autoresize="true"
          @updateAxisPointer="pick('flows', $event)"
        />
        <div v-else-if="!failed(flows)" class="tc-chart">
          <i class="sk tc-block" />
        </div>
        <div class="tc-flows">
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
          <table class="tc-table tc-stack tc-stack--supply">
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
          </div>
          <p class="tc-callout" role="note">
            <shield-icon aria-hidden="true" />
            <span>
              <b>No deadline to claim.</b> Claim from the wallet that held the
              original position, and only on the
              <a
                class="ov-link tc-inline"
                href="https://tcy.thorchain.org"
                target="_blank"
                rel="noopener noreferrer"
                >official site</a
              >. Nobody needs your seed phrase to claim.
            </span>
          </p>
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
          <table class="tc-table tc-stack tc-stack--assets">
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
                  {{ compact(a.amount) }}<span class="tc-phone"> TCY</span>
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
import InfoIcon from '~/assets/images/info.svg?inline'
import ShieldIcon from '~/assets/images/shield.svg?inline'
import { networkSetting } from '~/utils/pendulum'
import {
  PAYOUT_BLOCKS,
  fundSegments,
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
  components: { VChart, InfoIcon, ShieldIcon },
  data() {
    return {
      PAYOUT_BLOCKS,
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
      // phones show a tapped bar's figures above its chart, not in a tooltip
      narrow: false,
      picked: null,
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
      return [
        { label: 'Market cap', value: e && this.usd(e.marketCap) },
        {
          label: 'Size vs RUNE',
          value: e?.vsRune && this.pct(e.vsRune),
          note: e?.runeCap && `of RUNE’s ${this.usd(e.runeCap)}`,
        },
        {
          label: 'Yearly earnings, at this pace',
          value: e?.yearlyEarnings && `≈ ${this.usd(e.yearlyEarnings)}`,
          note: 'Last 7 days × 52',
          tone: 'good',
        },
        {
          label: 'Price / earnings',
          value: e?.multiple && `${e.multiple.toFixed(1)}×`,
          note: 'Market cap ÷ yearly earnings',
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
      return this.info ? this.info.pending_reward / 1e8 : undefined
    },
    // The fund pays out in whole steps of this much RUNE
    step() {
      return this.settings.minRune / 1e8
    },
    fundBar() {
      return fundSegments(this.fund, this.step)
    },
    payout() {
      return nextPayout(this.height, this.fund, this.step)
    },
    payoutCell() {
      const { payout } = this
      const halted = this.halted.some(
        (f) => f.key === 'TCYStakeDistributionHalt'
      )
      // The step comes from Mimir; without it these two can't be known
      const missing = this.failed(this.mimir) ? '—' : ''
      const rune = (v) =>
        Number.isFinite(v) ? `${this.exact(v)} RUNE` : missing
      const minutes = payout && Math.round(payout.seconds / 60)
      const time = minutes < 60 ? `${minutes}m` : `${Math.round(minutes / 60)}h`
      const block =
        payout &&
        `block ${this.exact(payout.height)} · ${this.exact(payout.blocks)} blocks`
      let note = block
      if (halted) note = 'Stake distribution is halted'
      else if (payout?.amount === 0)
        note = `${block} · needs ${rune(this.step)}`
      return {
        label: 'Next payout',
        payout: true,
        value: halted ? 'Halted' : payout && `~${time}`,
        tone: halted ? 'warn' : '',
        note,
        minis: [
          {
            // The fund keeps filling until the payout
            label: 'Would pay now',
            value: rune(payout?.amount),
            tone: payout?.amount ? 'good' : 'quiet',
          },
          { label: 'Carries over', value: rune(payout?.rest) },
        ],
      }
    },
    hero() {
      const { info, runePrice } = this
      const week = info && info.last_week_earnings / 1e8
      return [
        {
          label: 'Staking APR',
          value: this.apr !== null && this.pct(this.apr),
          note: 'Paid in RUNE · based on the last 7 days',
          tone: 'good',
          info: 'Only staked TCY earns. Unclaimed TCY’s share buys TCY back.',
        },
        this.payoutCell,
        {
          label: 'Earned (7D)',
          value: info && this.compact(week),
          unit: 'RUNE',
          minis: [
            {
              label: 'In USD',
              value: info && runePrice && this.usd(week * runePrice),
            },
            {
              label: 'Per day, average',
              value: info && `${this.compact(week / 7)} RUNE`,
            },
          ],
        },
        {
          label: 'TCY price',
          value: info && `$${info.price.toFixed(4)}`,
          minis: [
            {
              label: 'In RUNE',
              value: info && runePrice && (info.price / runePrice).toFixed(4),
            },
            {
              label: 'Pool depth',
              value: this.poolDepth && this.usd(this.poolDepth),
            },
          ],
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
          note: info && value(info.staker_info.total),
        },
        {
          label: 'of which the treasury',
          value: tcy(info?.treasury_staked),
          sub: true,
        },
        {
          label: 'Stakers',
          value: info && `${this.exact(info.staker_info.count)} wallets`,
        },
        {
          label: 'Locked for auto-compounding',
          value: tcy(info?.total_tcy_locked),
          note: info && value(info.total_tcy_locked),
        },
        {
          label: 'sTCY minted for it',
          value: info && `${this.compact(info.stcy_minted / 1e8)} sTCY`,
          sub: true,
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
      return payoutRows(
        this.payoutData.payouts,
        this.info?.TCYSupply,
        this.step
      )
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
    this.measure()
    window.addEventListener('resize', this.measure)
    document.addEventListener('pointerdown', this.clearPicked)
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
  beforeDestroy() {
    window.removeEventListener('resize', this.measure)
    document.removeEventListener('pointerdown', this.clearPicked)
  },
  methods: {
    utc,
    measure() {
      this.narrow = window.innerWidth < 640
    },
    pick(chart, { axesInfo }) {
      if (axesInfo?.length) this.picked = { chart, index: axesInfo[0].value }
      else if (this.picked?.chart === chart) this.picked = null
    },
    // A tap outside a chart drops its highlighted bar, which also calls pick()
    clearPicked({ target }) {
      if (!this.narrow) return
      for (const name of ['earnings', 'flows']) {
        const chart = this.$refs[name]
        if (chart && !chart.$el.contains(target)) {
          chart.dispatchAction({
            type: 'updateAxisPointer',
            currTrigger: 'leave',
          })
        }
      }
    },
    pickedText(chart) {
      const day =
        this.picked?.chart === chart && this[chart].days[this.picked.index]
      if (!day) return 'Tap a bar for its value'
      const date = utc(day.start, 'MMM D')
      return chart === 'earnings'
        ? `${date}${day.today ? ' so far' : ''} · ${this.usd(day.usd)} · ${this.compact(day.rune)} RUNE`
        : `${date} · +${this.compact(day.staked)} · −${this.compact(day.unstaked)} TCY`
    },
    stepsText(steps) {
      return `${steps} ${steps === 1 ? 'step' : 'steps'}`
    },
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
      const { narrow } = this
      const last = days.length - 1
      return {
        grid: {
          left: narrow ? 36 : 48,
          right: narrow ? 0 : 4,
          top: 8,
          bottom: 24,
          containLabel: false,
        },
        xAxis: {
          type: 'category',
          data: days.map((d) => utc(d.start, 'MMM D')),
          axisLine: { onZero: false, show: false },
          axisTick: { show: false },
          axisLabel: {
            hideOverlap: true,
            interval: (i) =>
              narrow
                ? i === 0 || i === Math.round(last / 2) || i === last
                : i % 7 === 3,
            alignMaxLabel: narrow ? 'right' : undefined,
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
        showContent: !this.narrow,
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

.tc-hero,
.tc-economics {
  grid-template-columns: repeat(4, minmax(0, 1fr));

  @media (max-width: 1023px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
// No box of its own inside the card: only dividers, in line with the heading
.tc-economics {
  margin: 0 (-$space-14);
  border: 0;
  border-radius: 0;

  @media (min-width: 1024px) {
    > div {
      padding-block: $space-2;
    }
  }
}
.tc-hero__foot {
  margin-top: auto;
  padding-top: $space-12;
  border-top: 1px solid var(--divider-color);
}
.tc-info {
  display: flex;
  gap: $space-8;
  font-size: $font-size-s;
  line-height: 1.4;

  svg {
    flex: none;
    width: 14px;
    height: 14px;
    margin-top: $space-2;
    fill: currentColor;
  }
  &--foot {
    padding: $space-10 $space-16;
    border-top: 1px solid var(--divider-color);
  }
}
// Two labelled figures side by side; one per line when they don't fit
.tc-minis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.5rem), 1fr));
  gap: $space-8 $space-12;
  margin-bottom: 0;

  dd {
    margin: $space-2 0 0;
    font-size: 15px;
    font-weight: 600;
    white-space: nowrap;
    color: var(--tone, var(--sec-font-color));
  }
  .quiet {
    color: var(--text-faint-color);
  }
}
.tc-charted {
  margin-top: 0;
  padding-top: $space-12;
  border-top: 1px solid var(--divider-color);
}
.tc-fund {
  display: flex;
  flex-direction: column;
  gap: $space-6;
  margin: $space-4 0 $space-12;

  > .label {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 $space-8;
  }
  &__bar {
    display: flex;
    gap: $space-2;
    height: 8px;
    overflow: hidden;
    border-radius: $radius-sm;

    span {
      flex: 1 1 0;
      min-width: 0;
      background: var(--divider-color);
    }
    i {
      display: block;
      height: 100%;
      background: var(--primary-color);
    }
    .partial {
      opacity: 0.45;
    }
  }
}
.tc-list .sub dt {
  padding-left: $space-14;
}
.tc-list dd {
  flex: none;
  white-space: nowrap;
}
.tc-unit {
  font-size: 11px;
  color: var(--font-color);
}
.tc-callout {
  display: flex;
  gap: $space-10;
  padding: $space-10 $space-14;
  border: 1px solid color-mix(in srgb, var(--warning-color) 30%, transparent);
  border-radius: $radius-md;
  background: color-mix(in srgb, var(--warning-color) 8%, transparent);
  font-size: $font-size-s;
  line-height: 1.5;
  color: var(--sec-font-color);

  svg {
    flex: none;
    width: 16px;
    height: 16px;
    margin-top: $space-2;
    fill: var(--warning-color);
  }
}
.tc-flows {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8 $space-18;
  font-size: $font-size-xs;

  b {
    font-size: $font-size-sm;
  }
}
.tc-phone {
  display: none;
}
.tc-stack--payouts :is(th, td) {
  white-space: nowrap;
}
.tc-picked {
  font-size: $font-size-xs;
  color: var(--sec-font-color);
}
.tc-total {
  font-size: $font-size-sm;
  color: var(--tone, var(--sec-font-color));
}
.tc-chart {
  height: 230px !important;
  min-height: 0;

  &--flows {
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

@media (max-width: 1023px) {
  .tc-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

// Phones: one hero cell per row, and tables as two-line rows
@media (max-width: 639px) {
  .ov-page {
    gap: $space-12;
  }
  .ov-card:not(.tc-flush) {
    padding: $space-16;
  }
  .tc-desk,
  .tc-table .tc-desk {
    display: none;
  }
  .tc-phone {
    display: inline;
  }
  .tc-hero {
    grid-template-columns: minmax(0, 1fr);

    > div {
      padding: $space-14 $space-16;
    }
    > .first {
      order: -1;
    }
    &__value {
      font-size: 24px;
    }
    &__foot {
      margin-top: $space-8;
    }
  }
  .tc-economics {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  }
  .tc-list > div {
    flex-wrap: wrap;
  }
  .tc-list dt {
    flex: 1 1 6rem;
  }
  .tc-list dd {
    margin-left: auto;
  }
  .tc-pad.ov-head,
  .tc-pad > .ov-head {
    flex-wrap: nowrap;

    > :last-child:not(:first-child) {
      flex: none;
    }
  }
  .tc-economics .ov-value {
    font-size: 18px;
  }
  .tc-charted {
    grid-template-columns: minmax(0, 1fr);
  }
  .tc-chart {
    height: 184px !important;

    &--flows {
      flex: none;
      height: 150px !important;
    }
  }
  .ov-crumbs a {
    padding: $space-16 0;
  }
  .tc-flows {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8rem), 1fr));
  }
  .tc-text-btn,
  .tc-btn,
  .ov-head > .ov-link,
  .tc-links .ov-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
  }
  .tc-foot .tc-btn {
    justify-content: center;
    width: 100%;
  }
  // a taller tap area without taller lines
  .tc-stack .ov-link,
  .tc-inline {
    padding: $space-14 0;
  }

  .tc-table-wrap {
    position: relative;
  }
  .tc-table.tc-stack {
    display: block;

    tbody {
      display: block;
    }
    thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      align-items: baseline;
      gap: $space-4 $space-6;
      padding: $space-12 $space-16;
    }
    th,
    td {
      padding: 0;
    }
    .num {
      white-space: nowrap;
    }
    .wide {
      display: block;
    }
  }
  .tc-stack--payouts tr > * {
    &:nth-child(2) {
      grid-area: 2 / 1;
    }
    &:nth-child(3) {
      grid-area: 1 / 2 / auto / span 2;
    }
    &:nth-child(4) {
      grid-area: 2 / 2 / auto / span 2;
      font-size: $font-size-xs;
    }
  }
  .tc-stack--supply tr > * {
    &:nth-child(1) {
      grid-area: 1 / 1 / span 2;
    }
    &:nth-child(2) {
      grid-area: 1 / 2 / auto / span 2;
    }
    &:nth-child(3),
    &:nth-child(4) {
      grid-row: 2;
      font-size: $font-size-xs;
    }
    &:nth-child(4)::before {
      content: '· ';
    }
  }
  .tc-stack--assets tr > * {
    &:nth-child(1) {
      grid-area: 1 / 1;
    }
    &:nth-child(2) {
      grid-area: 2 / 1 / auto / span 3;
    }
    &:nth-child(3),
    &:nth-child(4) {
      grid-row: 1;
    }
    &:nth-child(4)::before {
      content: '· ';
    }
  }
  .tc-stack--assets .tc-share__track {
    flex: 1;
  }
}
// a phone zoomed to 200%
@media (max-width: 319px) {
  .tc-table.tc-stack tr {
    display: flex;
    flex-wrap: wrap;
  }
  .tc-table.tc-stack .num {
    white-space: normal;
  }
}
</style>
