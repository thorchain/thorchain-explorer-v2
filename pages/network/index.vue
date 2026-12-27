<template>
  <Page class="network-page">
    <div class="nw-title">
      <div>
        <h1>Network</h1>
        <p>Chain health, outbounds, governance and the RUNE economy.</p>
      </div>
      <span v-if="height" class="nw-live">
        <span class="dot good" />
        Live · block
        <b class="mono">{{ height | number('0,0') }}</b>
        <span class="faint">· <updated-ago :time="updatedAt" /></span>
      </span>
    </div>

    <div v-if="banner" :class="['nw-banner', banner.tone]" role="status">
      <danger-icon class="nw-banner__icon" />
      <div class="nw-banner__text">
        <b>{{ banner.title }}</b>
        <span>{{ banner.text }}</span>
      </div>
      <nuxt-link class="nw-btn" to="/network/votes">See Mimir</nuxt-link>
    </div>

    <!-- Key figures -->
    <div class="nw-card nw-stats">
      <div v-for="s in stats" :key="s.label" class="nw-stat">
        <span class="label">{{ s.label }}</span>
        <skeleton-item :loading="s.value === undefined" custom-class="nw-skel">
          <span :class="['nw-stat__value', 'mono', s.tone]">
            {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
          </span>
        </skeleton-item>
        <span class="label">
          {{ s.note || '—' }}
          <template v-if="s.word">
            · <span :class="['word', s.tone]">{{ s.word }}</span>
          </template>
        </span>
      </div>
    </div>

    <!-- Reserve and supply -->
    <div v-if="isMainnet()" class="nw-row nw-row--top">
      <section class="nw-card nw-pad nw-row__wide">
        <div class="nw-head">
          <h2>Reserve flows</h2>
          <span class="label">Last 30 days · daily</span>
        </div>
        <div class="nw-flows">
          <div v-for="f in flows" :key="f.label" class="nw-flow">
            <span class="label">{{ f.label }}</span>
            <span class="nw-flow__value mono" :style="{ color: f.color }">
              {{ f.value }}
            </span>
            <span class="label">{{ f.note }}</span>
          </div>
        </div>
        <div class="nw-legend">
          <span v-for="s in reserveSeries" :key="s.key">
            <i class="swatch" :style="{ background: s.color }" />{{ s.name }}
            <template v-if="s.below">(below the line)</template>
          </span>
        </div>
        <VChart
          v-if="reserveChart"
          class="nw-chart"
          :option="reserveChart"
          :theme="chartTheme"
          :autoresize="true"
        />
        <p v-else-if="loaded" class="nw-empty">
          Reserve history is unavailable right now.
        </p>
        <ChartLoader v-else :bar-count="30" />
        <span v-if="reserveChart" class="label faint">
          Scale in RUNE per day
        </span>
      </section>

      <section class="nw-card nw-pad nw-row__side">
        <div class="nw-head">
          <h2>RUNE supply</h2>
          <span class="label">500M total</span>
        </div>
        <template v-if="supply">
          <div class="nw-supply-bar" aria-hidden="true">
            <div
              v-for="s in supply"
              :key="s.key"
              :class="{ dimmed: activeSupply && activeSupply !== s.key }"
              :style="{
                width: `${s.share * 100}%`,
                background: supplyColors[s.key],
              }"
              @mouseenter="activeSupply = s.key"
              @mouseleave="activeSupply = null"
            />
          </div>
          <div>
            <component
              :is="s.to ? 'nuxt-link' : 'div'"
              v-for="s in supply"
              :key="s.key"
              :to="s.to"
              :class="[
                'nw-supply-row',
                { dimmed: activeSupply && activeSupply !== s.key },
              ]"
              @mouseenter.native="activeSupply = s.key"
              @mouseleave.native="activeSupply = null"
              @focus.native="activeSupply = s.key"
              @blur.native="activeSupply = null"
              v-on="s.to ? {} : supplyHover(s.key)"
            >
              <i class="swatch" :style="{ background: supplyColors[s.key] }" />
              <span>{{ s.name }}</span>
              <span class="mono strong">
                {{ compact(s.value) }}
                <small>RUNE</small>
              </span>
              <span class="mono share">{{ s.share | percent(1) }}</span>
            </component>
          </div>
        </template>
        <div v-if="bondedVsPooled" class="nw-ratio">
          <div class="nw-ratio__head">
            <span>Bonded vs pooled</span>
            <b class="mono">{{ bondedVsPooled.ratio }}</b>
          </div>
          <div
            v-for="b in bondedVsPooled.bars"
            :key="b.key"
            class="nw-ratio__row"
          >
            <span>{{ b.name }}</span>
            <progress-bar
              :width="b.width"
              height="6px"
              :color="supplyColors[b.key]"
            />
            <span class="mono strong">{{ compact(b.value) }}</span>
          </div>
        </div>
        <p v-if="!supply && loaded" class="nw-empty">
          Supply figures are unavailable right now.
        </p>
        <template v-if="!supply && !loaded">
          <skeleton-loader v-for="i in 6" :key="i" height="1.6rem" />
        </template>
      </section>
    </div>

    <!-- Outbound queue -->
    <section class="nw-card">
      <div class="nw-head nw-head--line">
        <h2>Outbound queue</h2>
        <nuxt-link to="/vaults">See vaults</nuxt-link>
      </div>
      <div class="nw-queue">
        <div v-for="q in queueStats" :key="q.label" class="nw-stat">
          <span class="label">{{ q.label }}</span>
          <span :class="['nw-stat__value', 'mono', q.tone]">{{ q.value }}</span>
        </div>
      </div>
      <div class="nw-queue-list">
        <div
          v-for="g in outbounds ? outbounds.groups : []"
          :key="g.key"
          class="nw-late"
        >
          <asset-icon :asset="baseChainAsset(g.chain)" />
          <div class="nw-late__text">
            <b>{{ g.chain }} · {{ plural(g.count, 'payment') }}</b>
            <span class="label">
              {{
                g.kind === 'waiting'
                  ? 'Waiting for signing to resume'
                  : 'Past the signing window with no halt in place'
              }}
            </span>
          </div>
          <span
            :class="[
              'nw-late__time',
              'mono',
              g.kind === 'waiting' ? 'warn' : 'bad',
            ]"
          >
            {{ blocksDuration(g.blocks) }}
            {{ g.kind === 'waiting' ? 'waiting' : 'late' }}
            <small>{{ g.blocks | number('0,0') }} blocks</small>
          </span>
          <nuxt-link
            class="nw-btn"
            to="/dashboard"
            :aria-label="`View ${g.chain} outbounds`"
          >
            View
          </nuxt-link>
        </div>
        <p class="nw-queue-note">
          <template v-if="!outbounds">
            {{
              loaded
                ? 'The outbound queue is unavailable right now.'
                : 'Loading the outbound queue…'
            }}
          </template>
          <template v-else-if="outbounds.unknown">
            {{ plural(outbounds.unknown, 'payment') }} running late. Mimir is
            unavailable, so a halt can't be ruled out.
          </template>
          <template v-else-if="!outbounds.stuck">
            <check-icon class="nw-check" />
            No stuck payments. Late payments caused by halts aren't counted as
            stuck.
          </template>
          <template v-else>
            Stuck payments are more than {{ lateAfter }} blocks late on a chain
            that can sign.
          </template>
        </p>
      </div>
    </section>

    <!-- Churn and migration -->
    <section class="nw-card">
      <div class="nw-head nw-head--line">
        <div class="nw-head__group">
          <h2>Churn &amp; vault migration</h2>
          <span v-if="churn !== 'unknown'" :class="['pill', churnLabel.tone]">
            {{ churnLabel.text }}
          </span>
        </div>
        <nuxt-link to="/network/churn">Churn details</nuxt-link>
      </div>
      <ol class="nw-steps">
        <li v-for="(s, i) in churnSteps" :key="s.title" :class="s.state">
          <div class="nw-steps__bar" />
          <div class="nw-steps__title">
            <span class="nw-steps__num mono">
              {{ s.state === 'done' ? '✓' : i + 1 }}
            </span>
            {{ s.title }}
          </div>
          <span class="label">{{ s.sub }}</span>
        </li>
      </ol>
      <div class="nw-churn">
        <div class="nw-churn__facts">
          <div v-for="f in churnFacts" :key="f.label" class="nw-fact">
            <span>{{ f.label }}</span>
            <span class="mono strong">{{ f.value }}</span>
          </div>
        </div>
        <div class="nw-churn__main">
          <div v-if="migration" class="nw-mig">
            <div class="nw-mig__head">
              <div>
                <span class="label">
                  {{ plural(migration.retiring.length, 'retiring vault') }}
                </span>
                <span class="mono keys">
                  {{ migration.retiring.map(shortKey).join(', ') }}
                </span>
              </div>
              <span class="nw-mig__arrow" aria-label="moving to">→</span>
              <div>
                <span class="label">
                  {{ plural(migration.fresh.length, 'new vault') }}
                </span>
                <span class="mono keys">
                  {{ migration.fresh.map(shortKey).join(', ') || '—' }}
                </span>
              </div>
              <div class="nw-mig__round">
                <span>
                  Round <b class="mono">{{ migration.round }}</b> of
                  <span class="mono">{{ migration.rounds }}</span>
                </span>
                <div class="nw-mig__ticks" aria-hidden="true">
                  <i
                    v-for="r in migration.rounds"
                    :key="r"
                    :class="{
                      done: r < migration.round,
                      active: r === migration.round,
                    }"
                  />
                </div>
              </div>
            </div>
            <div v-if="migration.chains.length" class="nw-mig__chains">
              <div v-for="c in migration.chains" :key="c.chain">
                <span class="mono strong">{{ c.chain }}</span>
                <progress-bar
                  :width="c.pct"
                  height="6px"
                  :color="
                    c.pct === 100 ? 'var(--green)' : 'var(--warning-color)'
                  "
                />
                <span class="mono">{{ c.pct }}%</span>
              </div>
            </div>
            <p v-else class="nw-empty">
              Progress for each chain is unavailable right now.
            </p>
            <div class="nw-mig__foot">
              <span>
                Funds moved:
                <b class="mono">{{
                  migration.pct === null ? '—' : `${migration.pct}%`
                }}</b>
                ·
                <b
                  :class="[
                    'mono',
                    { faint: outbounds && !outbounds.migrations },
                  ]"
                  >{{ outbounds ? outbounds.migrations : '—' }}</b
                >
                migration txs pending
              </span>
              <span>
                {{ migration.retrying ? 'Next retry' : 'Next round' }} in
                <b class="mono"
                  >~{{ blocksDuration(migration.blocksToNext) }}</b
                >
              </span>
            </div>
          </div>
          <p v-else class="nw-idle">
            <i class="dot" />
            {{
              churn === 'migrating'
                ? 'Migration running. Vault details are not available yet.'
                : 'No migration running. Vault progress appears here during a churn.'
            }}
          </p>
        </div>
      </div>
    </section>

    <!-- Changes and version -->
    <div
      :class="[
        'nw-row',
        'nw-row--top',
        { 'nw-row--single': !upgrading && !isMainnet() },
      ]"
    >
      <section class="nw-card nw-pad nw-row__wide nw-changes">
        <div class="nw-head">
          <h2>Recent network changes</h2>
          <nuxt-link to="/network/votes">All Mimir votes</nuxt-link>
        </div>
        <template v-if="changes && changes.length">
          <div v-for="c in changes" :key="c.txID" class="nw-change">
            <i :class="['swatch', c.tone]" />
            <div class="nw-change__text">
              <b>{{ c.title }}</b>
              <span class="mono">{{ c.key }}={{ c.value }}</span>
            </div>
            <div class="nw-change__when">
              <span>{{ ago(c.time) }}</span>
              <span>
                <span class="mono">{{ c.height | number('0,0') }}</span> ·
                <nuxt-link
                  :to="`/tx/${c.txID}`"
                  :aria-label="`Open transaction for ${c.title}`"
                  >tx</nuxt-link
                >
              </span>
            </div>
          </div>
        </template>
        <p v-else-if="loaded" class="nw-empty">
          {{
            changes
              ? 'No recent changes.'
              : 'Recent changes are unavailable right now.'
          }}
        </p>
        <skeleton-loader v-for="i in 5" v-else :key="i" height="2.2rem" />
      </section>

      <div v-if="upgrading || isMainnet()" class="nw-row__side nw-stack">
        <section v-if="upgrading" class="nw-card nw-pad">
          <div class="nw-head">
            <h2>Version upgrade</h2>
            <span class="pill warn">In progress</span>
          </div>
          <template v-if="upgrade">
            <div class="nw-version">
              <span class="mono strong">
                {{ upgrade.done }} <small>/ {{ upgrade.total }} nodes</small>
              </span>
              <span class="mono">{{ upgrade.version }}</span>
            </div>
            <progress-bar
              :width="upgrade.pct"
              height="8px"
              color="var(--green)"
            />
            <span v-if="upgrade.newer" class="label">
              Version {{ upgrade.newer }} is already running on a standby node.
            </span>
          </template>
          <skeleton-loader v-else height="3rem" />
        </section>

        <section v-if="isMainnet()" class="nw-card nw-pad">
          <div class="nw-head">
            <h2>Rujira</h2>
            <span v-if="rujira" :class="['pill', rujira.tone]">
              {{ rujira.label }}
            </span>
          </div>
          <div v-if="rujira">
            <div v-for="f in rujiraFacts" :key="f.label" class="nw-fact">
              <span>{{ f.label }}</span>
              <span :class="['nw-fact__state', f.tone]">{{ f.value }}</span>
            </div>
          </div>
          <p v-else-if="loaded" class="nw-empty">
            Rujira status is unavailable right now.
          </p>
          <skeleton-loader v-else height="5rem" />
          <span v-if="rujiraNote" class="label">{{ rujiraNote }}</span>
        </section>
      </div>
    </div>

    <!-- Chains -->
    <section class="nw-card">
      <div class="nw-head nw-head--line">
        <div>
          <h2>Chains</h2>
          <span class="label">
            {{
              chains.length ? plural(chains.length, 'chain') + ' · ' : ''
            }}problems listed first · hover a function for details
          </span>
        </div>
        <div class="nw-legend">
          <span><i class="dot good" />Running</span>
          <span><i class="dot warn" />Limited or scheduled</span>
          <span><i class="swatch small bad" />Halted</span>
        </div>
      </div>
      <TableLoader
        v-if="!loaded && !chains.length"
        :cols="chainCols"
        :rows="Array(10).fill({})"
      />
      <p v-else-if="!chains.length" class="nw-empty">
        Chain status is unavailable right now.
      </p>
      <div v-else class="nw-table-wrap">
        <table class="nw-table">
          <thead>
            <tr>
              <th
                v-for="c in chainCols"
                :key="c.field"
                scope="col"
                :class="{ num: c.num }"
              >
                {{ c.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="c in chains"
              :key="c.chain"
              :class="{ halted: c.state.tone === 'bad' }"
            >
              <th scope="row">
                <div class="nw-chain">
                  <asset-icon :asset="baseChainAsset(c.chain)" />
                  {{ c.chain }}
                </div>
              </th>
              <td>
                <span :class="['pill', c.state.tone]">{{ c.state.label }}</span>
              </td>
              <td>
                <div class="nw-fns">
                  <span
                    v-for="f in c.functions"
                    :key="f.label"
                    v-tooltip="f.reason"
                    :class="f.tone"
                  >
                    <i
                      :class="[
                        f.tone === 'bad' ? 'swatch small' : 'dot',
                        f.tone,
                      ]"
                    />{{ f.label }}
                  </span>
                </div>
              </td>
              <td class="mono num strong">
                <template v-if="c.observed">{{
                  c.observed | number('0,0')
                }}</template>
                <template v-else>—</template>
              </td>
              <td class="mono num">
                {{ c.gas_rate | number('0,0') }} {{ c.gasUnits }}
              </td>
              <td class="mono num strong">
                {{ baseToDecimal(c.outbound_fee) }} <small>{{ c.gas }}</small>
              </td>
              <td class="mono num">
                {{ c.outbound_tx_size | number('0,0') }}
              </td>
              <td class="mono num">
                {{ baseToDecimal(c.dust_threshold) }} <small>{{ c.gas }}</small>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </Page>
</template>

<script>
import { gt, rsort, valid } from 'semver'
import { mapGetters } from 'vuex'
import moment from 'moment'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart } from 'echarts/charts'
import { TooltipComponent, GridComponent } from 'echarts/components'
import VChart from 'vue-echarts'

import CheckIcon from '~/assets/images/check-mark.svg?inline'
import DangerIcon from '~/assets/images/danger.svg?inline'
import endpoints from '~/api/endpoints'
import { HALT_FIELDS, chainHalts } from '~/utils/chainHalts'
import {
  LATE_AFTER_BLOCKS,
  baseToDecimal,
  blocksDuration,
  chainState,
  churnState,
  haltBanner,
  migrationProgress,
  outboundSummary,
  pausedDepositAssets,
  plural,
  recentMimirChanges,
  reserveDays,
  retiringVaults,
  securityMargin,
  shortDuration,
  supplyBreakdown,
} from '~/utils/networkOverview'
import { haltedCodes, rujiraStatus } from '~/utils/rujiraStatus'

use([SVGRenderer, GridComponent, BarChart, TooltipComponent])

const REFRESH_MS = 60_000
// Several votes make one change, so ask for more than the five shown
const MIMIR_VOTES = 50

const GAS_TICKERS = { BASE: 'ETH', GAIA: 'ATOM', BSC: 'BNB', TRON: 'TRX' }

const RESERVE_SERIES = [
  { key: 'outboundFee', name: 'Outbound fee', color: '#2cbe8c' },
  { key: 'networkFee', name: 'Network fee', color: '#60a5fa' },
  // TODO: confirm the side of the line. It is drawn as income because the API
  // reports blockRewards as negative; if emissions leave the reserve, set
  // `below: true` and flip the sign where the values are read.
  { key: 'emission', name: 'Reward emission', color: '#f87171' },
  {
    key: 'reimbursement',
    name: 'Gas reimbursement',
    color: '#f59e0b',
    below: true,
  },
]

export default {
  components: { CheckIcon, DangerIcon, VChart },
  data() {
    return {
      loaded: false,
      now: Date.now(),
      updatedAt: undefined,
      lastblock: undefined,
      thorNetwork: undefined,
      inbound: undefined,
      mimir: undefined,
      version: undefined,
      allocation: undefined,
      reserve: undefined,
      earnings: undefined,
      outboundQueue: undefined,
      scheduledQueue: undefined,
      mimirVotes: undefined,
      lastChurn: undefined,
      vaults: undefined,
      vaultsBefore: undefined,
      vaultsBeforeHeight: undefined,
      // halted contract codes by checksum: { contracts, label }
      wasmCodes: {},
      // the supply item under the pointer, in the bar or the list
      activeSupply: null,
      lateAfter: LATE_AFTER_BLOCKS,
      reserveSeries: RESERVE_SERIES,
      supplyColors: {
        free: '#facc15',
        burnt: '#22c55e',
        bonded: '#60a5fa',
        pooled: '#2cbe8c',
        cexs: '#f87171',
        reserve: '#fb923c',
      },
      chainCols: [
        { label: 'Chain', field: 'chain' },
        { label: 'Status', field: 'status' },
        { label: 'Functions', field: 'functions' },
        { label: 'Observed height', field: 'observed', num: true },
        { label: 'Fee rate', field: 'gas_rate', num: true },
        { label: 'Outbound fee', field: 'outbound_fee', num: true },
        { label: 'Tx size', field: 'outbound_tx_size', num: true },
        { label: 'Dust threshold', field: 'dust_threshold', num: true },
      ],
    }
  },
  head: {
    title: 'THORChain Network Explorer | Network',
  },
  computed: {
    ...mapGetters({
      chainsHeight: 'getChainsHeight',
      network: 'getNetworkData',
      nodes: 'getNodesData',
      pools: 'getPools',
      runePrice: 'getRunePrice',
    }),
    height() {
      return +(this.chainsHeight?.THOR ?? this.lastblock?.[0]?.thorchain) || 0
    },
    chains() {
      return (this.inbound ?? [])
        .map((inbound) => {
          const { chain } = inbound
          const halts = chainHalts(inbound, this.mimir, this.height)
          const pausedAssets = pausedDepositAssets(
            chain,
            this.mimir,
            this.pools
          )
          return {
            ...inbound,
            name: this.chainName(chain),
            halts,
            pausedAssets,
            state: chainState(halts, pausedAssets),
            functions: this.chainFunctions(halts, pausedAssets),
            gas: GAS_TICKERS[chain] ?? chain,
            gasUnits: inbound.gas_rate_units?.replace(
              'satsperbyte',
              'sat/byte'
            ),
            observed: this.lastblock?.find((b) => b.chain === chain)
              ?.last_observed_in,
          }
        })
        .sort(
          (a, b) =>
            a.state.rank - b.state.rank || a.chain.localeCompare(b.chain)
        )
    },
    banner() {
      return haltBanner(this.chains)
    },
    activeNodes() {
      return this.nodes?.filter((n) => n.status === 'Active')
    },
    upgrade() {
      const active = this.activeNodes
      const version = rsort(
        (active ?? []).map((n) => n.version).filter((v) => valid(v))
      )[0]
      if (!version) return null
      const done = active.filter((n) => n.version === version).length
      const newer = this.nodes
        .map((n) => n.version)
        .filter((v) => valid(v) && gt(v, version))
      return {
        version,
        done,
        total: active.length,
        // only a finished upgrade reads 100%
        pct: Math.floor((done / active.length) * 100),
        newer: rsort(newer)[0],
      }
    },
    // Also while only standby nodes run a newer version
    upgrading() {
      return !!this.upgrade && (this.upgrade.pct < 100 || !!this.upgrade.newer)
    },
    churn() {
      return churnState({
        mimir: this.mimir,
        height: this.height,
        lastChurnHeight: this.lastChurn?.height,
        migrating: this.thorNetwork?.vaults_migrating,
      })
    },
    churnLabel() {
      return {
        migrating: { text: 'Migrating', tone: 'warn' },
        paused: { text: 'Paused', tone: 'bad' },
        keygen: { text: 'Keygen', tone: 'warn' },
        waiting: { text: 'Waiting', tone: 'good' },
        unknown: { text: '—', tone: 'dim' },
      }[this.churn]
    },
    blocksToChurn() {
      const target = +this.network?.nextChurnHeight
      return target && this.height ? Math.max(0, target - this.height) : null
    },
    lastChurnAgo() {
      return this.lastChurn
        ? this.ago(Math.floor(+this.lastChurn.date / 1e6))
        : '—'
    },
    churnSteps() {
      const wait = {
        paused: 'Churn paused by Mimir',
        waiting:
          this.blocksToChurn === null
            ? '—'
            : `Next churn in ~${blocksDuration(this.blocksToChurn)}`,
      }[this.churn]
      const current = { keygen: 1, migrating: 2 }[this.churn] ?? 0
      const subs = [
        wait ?? '—',
        this.churn === 'keygen' ? 'Creating the new vaults' : '—',
        this.migration
          ? `Round ${this.migration.round} of ${this.migration.rounds}`
          : '—',
        '—',
      ]
      if (this.churn === 'migrating') {
        subs[0] = this.lastChurn
          ? `Block ${this.$options.filters.number(this.lastChurn.height, '0,0')}`
          : '—'
        subs[1] = 'New vaults created'
        subs[3] = 'Old vaults retired'
      }
      const first = current ? 'Churn triggered' : 'Waiting'
      return [first, 'Keygen', 'Migrating', 'Complete'].map((title, i) => ({
        title,
        sub: subs[i],
        state:
          i < current
            ? 'done'
            : i === current
              ? `active ${this.churnLabel.tone}`
              : 'next',
      }))
    },
    churnFacts() {
      const number = (v) =>
        v || v === 0 ? this.$options.filters.number(v, '0,0') : '—'
      // Midgard lists the nodes that changed state, not the full sets
      const moves = this.lastChurn
        ? `${this.lastChurn.active_nodes?.length ?? 0} / ${this.lastChurn.standby_nodes?.length ?? 0}`
        : '—'
      if (this.churn === 'migrating') {
        return [
          { label: 'Churn started', value: this.lastChurnAgo },
          { label: 'Nodes joined / left', value: moves },
          { label: 'Migration rounds', value: this.migration?.rounds ?? '—' },
          {
            label: 'Blocks per round',
            value: number(this.migration?.interval),
          },
        ]
      }
      const paused = this.churn === 'paused'
      return [
        { label: 'Last churn', value: this.lastChurnAgo },
        {
          label: paused ? 'Target after resume' : 'Next churn block',
          value: number(+this.network?.nextChurnHeight || null),
        },
        { label: 'Blocks to target', value: number(this.blocksToChurn) },
        { label: 'Nodes joined / left last churn', value: moves },
      ]
    },
    migration() {
      if (!this.thorNetwork?.vaults_migrating || !this.pools) return null
      return migrationProgress({
        vaults: this.vaults,
        before: this.vaultsBefore,
        mimir: this.mimir,
        height: this.height,
        priceByAsset: Object.fromEntries(
          this.pools.map((p) => [p.asset, p.assetPrice])
        ),
      })
    },
    outbounds() {
      return outboundSummary({
        outbound: this.outboundQueue,
        scheduled: this.scheduledQueue,
        signing: Object.fromEntries(
          this.chains.map((c) => [c.chain, c.halts.signing.status])
        ),
        height: this.height,
      })
    },
    queueStats() {
      const q = this.outbounds
      const known = q && !q.unknown
      return [
        {
          label: 'Pending',
          value: q?.pending ?? '—',
          tone: q?.pending === 0 && 'faint',
        },
        {
          label: 'Waiting on a halt',
          value: known ? q.waiting : '—',
          tone: known && (q.waiting ? 'warn' : 'faint'),
        },
        {
          label: 'Stuck',
          value: known ? q.stuck : '—',
          tone: known && (q.stuck ? 'bad' : 'faint'),
        },
      ]
    },
    rujira() {
      return rujiraStatus({
        mimir: this.mimir,
        height: this.height,
        codes: this.wasmCodes,
      })
    },
    rujiraFacts() {
      const { halted, paused, deposits, withdrawals, unchecked } = this.rujira
      const flow = (label, chains) => ({
        label,
        value: chains.length ? `Halted on ${chains.join(', ')}` : 'Running',
        tone: chains.length ? 'warn' : 'good',
      })
      let contracts = { value: 'Running', tone: 'good' }
      if (halted) contracts = { value: 'All halted', tone: 'bad' }
      else if (paused.length)
        contracts = { value: `Halted: ${paused.join(', ')}`, tone: 'warn' }
      else if (unchecked) contracts = { value: 'Unknown', tone: 'dim' }
      return [
        { label: 'Contracts', ...contracts },
        flow('Secured asset deposits', deposits),
        flow('Secured asset withdrawals', withdrawals),
      ]
    },
    rujiraNote() {
      const { retired, unchecked } = this.rujira ?? {}
      if (unchecked && this.loaded) {
        return `${plural(unchecked, 'halted contract version')} couldn't be checked.`
      }
      return retired
        ? `${plural(retired, 'old contract version')} halted, with no contracts using ${retired === 1 ? 'it' : 'them'}.`
        : ''
    },
    changes() {
      return recentMimirChanges(this.mimirVotes, this.mimir)
    },
    stats() {
      const bond = +this.thorNetwork?.effective_security_bond / 1e8
      const pooled = +this.network?.totalPooledRune / 1e8
      const tor = +this.thorNetwork?.tor_price_in_rune / 1e8
      const missing = this.loaded ? '—' : undefined
      const margin = securityMargin(bond, pooled)
      const { upgrade } = this
      const age = this.height - this.version?.next_since_height

      return [
        {
          label: 'Version',
          value: this.version?.current ?? missing,
          note: [
            upgrade &&
              (upgrade.pct === 100
                ? `All ${upgrade.total} nodes`
                : `${upgrade.done} of ${upgrade.total} on ${upgrade.version}`),
            this.height && age >= 0 && blocksDuration(age),
          ]
            .filter(Boolean)
            .join(' · '),
        },
        {
          label: 'Active nodes',
          value: this.activeNodes?.length ?? missing,
          note:
            this.nodes &&
            `Standby: ${this.nodes.filter((n) => n.status === 'Standby').length}`,
        },
        {
          label: 'Effective security bond',
          value: bond ? this.compact(bond) : missing,
          unit: bond && 'RUNE',
          note: this.usd(bond),
        },
        {
          label: 'Security margin',
          value: margin?.text ?? missing,
          tone: margin?.tone,
          word: margin?.word,
          note: pooled && `Bond vs ${this.compact(pooled)} pooled`,
        },
        {
          label: 'TOR price',
          value: tor ? this.$options.filters.number(tor, '0.000') : missing,
          unit: tor && 'RUNE',
          note: this.usd(tor),
        },
        {
          label: 'Churn',
          value: this.churn === 'unknown' ? missing : this.churnLabel.text,
          note: this.lastChurn && `Last churn ${this.lastChurnAgo}`,
        },
      ]
    },
    flows() {
      const meta = this.reserve?.meta
      const outbound = +meta?.gasFeeOutbound / 1e8
      const network = +meta?.networkFee / 1e8
      const gas = +meta?.gasReimbursement / 1e8
      const signed = (v) =>
        Number.isFinite(v)
          ? `${v < 0 ? '−' : '+'}${this.compact(Math.abs(v))}`
          : '—'
      return [
        {
          label: 'Outbound fees',
          value: signed(outbound),
          note: this.usd(outbound) || '—',
          color: '#2cbe8c',
        },
        {
          label: 'Network fees',
          value: signed(network),
          note: this.usd(network) || '—',
          color: '#60a5fa',
        },
        {
          label: 'Gas reimbursement',
          value: signed(-gas),
          note: this.usd(gas) || '—',
          color: '#f59e0b',
        },
        {
          label: 'Net to reserve',
          value: signed(outbound + network - gas),
          note: 'before emissions',
        },
      ]
    },
    supply() {
      const links = {
        pooled: '/pools',
        bonded: '/nodes',
        reserve: `/address/${endpoints[process.env.NETWORK].MODULE_ADDR}`,
      }
      return supplyBreakdown(this.network, this.allocation)?.map((s) => ({
        ...s,
        to: links[s.key],
      }))
    },
    bondedVsPooled() {
      const part = (key) => this.supply?.find((s) => s.key === key)
      const [bonded, pooled] = [part('bonded'), part('pooled')]
      if (!bonded?.value || !pooled?.value) return null
      const most = Math.max(bonded.value, pooled.value)
      return {
        ratio: `${(bonded.value / pooled.value).toFixed(1)}×`,
        bars: [bonded, pooled].map((s) => ({
          ...s,
          width: (s.value / most) * 100,
        })),
      }
    },
    reserveChart() {
      const days = reserveDays(this.reserve, this.earnings)
      if (!days.length) return null
      const rune = (v) =>
        v === null || v === undefined
          ? '—'
          : `${this.normalFormat(v).replace('—', '−')} RUNE`

      return {
        tooltip: {
          confine: true,
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: ([{ dataIndex }]) => {
            const day = days[dataIndex]
            const row = (name, value, color = 'transparent') =>
              `<div style="display:flex;justify-content:space-between;gap:16px"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px;background:${color}"></i>${name}</span><b>${rune(value)}</b></div>`
            return [
              `<b>${moment(day.time).format('dddd, MMM D')}</b>`,
              ...RESERVE_SERIES.map((s) => row(s.name, day[s.key], s.color)),
              row('Net before emissions', day.net),
            ].join('')
          },
        },
        grid: { left: 44, right: 0, top: 8, bottom: 24, containLabel: false },
        xAxis: {
          type: 'category',
          data: days.map((d) => moment(d.time).format('MMM D')),
          axisTick: { show: false },
          axisLabel: {
            onZero: false,
            // starts on the third day: a label under the first bar gets cut off
            interval: (i) => i % 5 === 2,
            hideOverlap: true,
          },
          axisLine: { onZero: true },
          position: 'bottom',
        },
        yAxis: {
          type: 'value',
          splitNumber: 2,
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            fontFamily: 'Roboto Mono',
            fontSize: 10,
            color: 'var(--text-faint-color)',
            formatter: (v) =>
              v ? `${v > 0 ? '+' : '−'}${this.compact(Math.abs(v))}` : '0',
          },
          splitLine: {
            show: true,
            lineStyle: { type: 'dashed', color: 'var(--border-color)' },
          },
        },
        series: RESERVE_SERIES.map((s) => ({
          type: 'bar',
          name: s.name,
          stack: 'flows',
          barWidth: '72%',
          itemStyle: { color: s.color },
          data: days.map((d) => d[s.key]),
        })),
      }
    },
  },
  watch: {
    // Only looked up when a code gets halted, not on every refresh
    mimir() {
      this.loadWasmCodes()
    },
  },
  async mounted() {
    // Shown as soon as they arrive: one slow or failing endpoint must not hold
    // back the rest. Nodes, network, pools and height come from the store.
    await Promise.all([
      this.load('lastblock', this.$api.getLastBlockHeight()),
      this.load('version', this.$api.getThorVersion()),
      this.load('allocation', this.$api.getNetworkAllocation()),
      this.isMainnet() && this.load('reserve', this.$api.getReserveHistory()),
      this.isMainnet() && this.load('earnings', this.$api.getEarningHistory()),
      this.load('lastChurn', this.$api.getChurn(), (churns) => churns?.[0]),
      this.loadMigration(),
      this.refresh(),
    ])
    if (this._isDestroyed) return
    this.loaded = true
    this.refreshInterval = setInterval(this.tick, REFRESH_MS)
    document.addEventListener('visibilitychange', this.onVisible)
  },
  beforeDestroy() {
    clearInterval(this.refreshInterval)
    document.removeEventListener('visibilitychange', this.onVisible)
  },
  methods: {
    baseToDecimal,
    blocksDuration,
    plural,
    tick() {
      if (document.hidden) return
      this.now = Date.now()
      this.refresh()
      const queued = this.outbounds?.migrations
      if (this.thorNetwork?.vaults_migrating || queued) this.loadMigration()
    },
    // Refreshes are skipped in a hidden tab, so catch up when it is shown
    onVisible() {
      if (Date.now() - this.refreshedAt >= REFRESH_MS) this.tick()
    },
    // A failed refresh keeps the last good data
    async load(field, request, pick = (data) => data) {
      try {
        this[field] = pick((await request).data)
        return true
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
        return false
      }
    },
    async refresh() {
      this.refreshedAt = Date.now()
      const results = await Promise.all([
        this.load('inbound', this.$api.getInboundAddresses()),
        this.load('mimir', this.$api.getMimir()),
        this.load(
          'outboundQueue',
          // the raw queue lacks blocks_since_scheduled but still lists payments
          this.$api.getOutboundsDetail().catch(() => this.$api.getOutbound()),
          (data) => data ?? []
        ),
        this.load(
          'scheduledQueue',
          this.$api.getScheduled(),
          (data) => data ?? []
        ),
        this.load(
          'mimirVotes',
          this.$api.getActionsNoCancel({ type: 'mimir', limit: MIMIR_VOTES }),
          (data) => data?.actions
        ),
      ])
      // the page is as fresh as its oldest part
      if (results.every(Boolean)) this.updatedAt = Date.now()
    },
    // Vaults are only fetched while funds are moving between them
    async loadMigration() {
      await this.load('thorNetwork', this.$api.getThorNetwork())
      if (!this.thorNetwork?.vaults_migrating) return
      await this.load('vaults', this.$api.getAsgard())
      const retiring = retiringVaults(this.vaults)
      if (!retiring.length) return
      const before = Math.max(...retiring.map((v) => +v.status_since)) - 1
      if (this.vaultsBeforeHeight === before) return
      await this.load('vaultsBefore', this.$api.getAsgard(before), (vaults) => {
        this.vaultsBeforeHeight = before
        return vaults
      })
    },
    async loadWasmCodes() {
      const missing = new Set(
        haltedCodes(this.mimir, this.height).filter((c) => !this.wasmCodes[c])
      )
      if (!missing.size || this.loadingWasmCodes) return
      this.loadingWasmCodes = true
      try {
        const found = []
        let pageKey
        do {
          const { data } = await this.$api.getWasmCodes(pageKey)
          for (const c of data.code_infos) {
            const checksum = c.data_hash.toLowerCase()
            if (missing.has(checksum)) found.push({ checksum, id: c.code_id })
          }
          pageKey = data.pagination?.next_key
        } while (
          pageKey &&
          new Set(found.map((f) => f.checksum)).size < missing.size
        )

        const codes = {}
        await Promise.all(
          found.map(async ({ checksum, id }) => {
            const { contracts } = (await this.$api.getWasmCodeContracts(id))
              .data
            const label = contracts.length
              ? (await this.$api.getWasmContract(contracts[0])).data
                  .contract_info.label
              : undefined
            // the same code can be uploaded more than once
            const seen = codes[checksum]
            codes[checksum] = {
              contracts: (seen?.contracts ?? 0) + contracts.length,
              label: seen?.label ?? label,
            }
          })
        )
        this.wasmCodes = { ...this.wasmCodes, ...codes }
      } catch (error) {
        console.warn('Failed to look up halted contract codes:', error)
      } finally {
        this.loadingWasmCodes = false
      }
    },
    // `.native` only reaches the linked rows; plain ones need DOM listeners
    supplyHover(key) {
      return {
        mouseenter: () => (this.activeSupply = key),
        mouseleave: () => (this.activeSupply = null),
      }
    },
    chainFunctions(halts, pausedAssets) {
      return HALT_FIELDS.map(({ label, field }) => {
        const { status, reason } = halts[field]
        if (status === 'halted') return { label, tone: 'bad', reason }
        if (status === 'scheduled') return { label, tone: 'warn', reason }
        if (field === 'lp' && pausedAssets.length) {
          const names = pausedAssets.map((a) => this.showAsset(a)).join(', ')
          return {
            label: `LP (${pausedAssets.length})`,
            tone: 'warn',
            reason: `Deposits paused for ${names}`,
          }
        }
        if (status === 'unknown') return { label, tone: 'dim', reason }
        return { label, tone: 'good', reason: `${label} is running` }
      })
    },
    compact(value) {
      return this.$options.filters.number(value, '0,0a')
    },
    usd(rune) {
      if (!rune || !this.runePrice) return ''
      return `≈ $${this.$options.filters.number(rune * this.runePrice, '0,0.00a')}`
    },
    ago(time) {
      return `${shortDuration(Math.max(0, this.now - time) / 1000)} ago`
    },
    shortKey(key) {
      return key.slice(-6)
    },
  },
}
</script>

<style lang="scss" scoped>
.network-page {
  gap: $space-16;
  padding: $space-0 $space-8;
}

h2 {
  margin: 0;
  font-size: $font-size-desktop;
  font-weight: 700;
  color: var(--sec-font-color);
}
p {
  margin: 0;
}
small {
  font-size: $font-size-xs;
  font-weight: 400;
  color: var(--font-color);
}
b,
.strong {
  color: var(--sec-font-color);
}
.mono {
  font-variant-numeric: tabular-nums;
}
.label {
  font-size: $font-size-xs;
  color: var(--font-color);
}
.faint {
  --tone: var(--text-faint-color);
  color: var(--text-faint-color);
}
.word {
  color: var(--tone);
}
a:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
  border-radius: $radius-sm;
}
a:not(.nw-btn):not(.nw-supply-row) {
  color: var(--primary-color);
  font-size: $font-size-s;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.good {
  --tone: var(--green);
}
.warn {
  --tone: var(--warning-color);
}
.bad {
  --tone: var(--red);
}
.info {
  --tone: var(--highlight);
}
.dim {
  --tone: var(--font-color);
}

.dot,
.swatch {
  display: inline-block;
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: $radius-xs;
  background: var(--tone);
}
.dot,
.swatch.small {
  width: 7px;
  height: 7px;
}
.dot {
  border-radius: 50%;
}
.pill {
  display: inline-block;
  padding: $space-2 $space-9;
  border-radius: $radius-full;
  font-size: $font-size-xs;
  font-weight: 600;
  white-space: nowrap;
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) 15%, transparent);
}

.nw-title {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: $space-12;

  h1 {
    margin: 0 0 $space-6;
    font-size: 1.4rem;
    color: var(--sec-font-color);
  }
  p {
    font-size: $font-size-s;
  }
}
.nw-live {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  padding: $space-7 $space-14;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: $font-size-xs;
}

.nw-btn {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: $space-0 $space-14;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  color: var(--sec-font-color);
  font-size: $font-size-s;
  text-decoration: none;

  &:hover {
    border-color: var(--primary-color);
    color: var(--primary-color);
  }
}

.nw-banner {
  display: flex;
  align-items: center;
  gap: $space-12;
  padding: $space-14 $space-18;
  border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent);
  border-radius: $radius-2lg;
  background: color-mix(in srgb, var(--tone) 6%, transparent);

  &__icon {
    flex: none;
    width: 20px;
    height: 20px;
    fill: var(--tone);
  }
  &__text {
    display: flex;
    flex-direction: column;
    flex: 1;
    gap: $space-3;
    font-size: $font-size-s;

    b {
      font-size: $font-size-sm;
    }
  }
  .nw-btn {
    flex: none;
  }
  @media (max-width: 600px) {
    flex-wrap: wrap;
  }
}

.nw-card {
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
}
.nw-pad {
  display: flex;
  flex-direction: column;
  gap: $space-14;
  padding: $space-18;
}
.nw-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: $space-8;

  &--line {
    padding: $space-14 $space-18;
    border-bottom: 1px solid var(--border-color);
  }
  &__group {
    display: flex;
    align-items: center;
    gap: $space-10;
  }
}
.nw-empty {
  padding: $space-20;
  text-align: center;
  font-size: $font-size-s;
}

// Cells share 1px gaps, so dividers stay right however the grid wraps
.nw-stats,
.nw-queue,
.nw-flows {
  display: grid;
  gap: 1px;
  overflow: hidden;
  background: var(--divider-color);

  > * {
    background: var(--card-bg-color);
  }
}
.nw-stats {
  grid-template-columns: repeat(6, minmax(0, 1fr));

  @media (max-width: 1100px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.nw-stat {
  display: flex;
  flex-direction: column;
  gap: $space-6;
  padding: $space-14 $space-16;

  > .label:first-child {
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  &__value {
    font-size: 1.2rem;
    font-weight: 600;
    color: var(--tone, var(--sec-font-color));
  }
}
.nw-queue {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  border-bottom: 1px solid var(--border-color);
}

.nw-row {
  display: grid;
  grid-template-columns: minmax(0, 2.2fr) minmax(0, 1fr);
  gap: $space-16;

  &--top {
    align-items: start;
  }
  &--single {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.nw-stack {
  display: flex;
  flex-direction: column;
  gap: $space-16;
  min-width: 0;
}
.nw-flows {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;

  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.nw-flow {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-12 $space-14;

  &:last-child {
    background: var(--surface-3-color);
  }
  &__value {
    font-size: $font-size-desktop;
    font-weight: 600;
    color: var(--sec-font-color);
  }
}
.nw-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6 $space-16;
  font-size: $font-size-xs;

  span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
}
.nw-card .nw-chart {
  height: 280px !important;
  min-height: 0;
}

.nw-supply-bar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: $radius-full;
  overflow: hidden;

  > div {
    transition: opacity 0.2s;
  }
  .dimmed {
    opacity: 0.2;
  }
}
.nw-supply-row {
  display: grid;
  grid-template-columns: 14px 1fr auto 56px;
  align-items: center;
  gap: $space-10;
  padding: $space-8 $space-0;
  border-bottom: 1px solid var(--divider-color);
  font-size: $font-size-sm;
  color: var(--font-color);
  text-decoration: none;
  transition: opacity 0.2s;

  &.dimmed {
    opacity: 0.45;
  }
  .share {
    text-align: right;
  }
}
a.nw-supply-row:hover {
  color: var(--primary-color);
}

.nw-ratio {
  display: flex;
  flex-direction: column;
  gap: $space-8;
  font-size: $font-size-xs;

  &__head {
    display: flex;
    justify-content: space-between;
    font-size: $font-size-s;
  }
  &__row {
    display: grid;
    grid-template-columns: 60px 1fr 52px;
    align-items: center;
    gap: $space-8;

    > :last-child {
      text-align: right;
    }
  }
}

.nw-queue-list {
  padding: $space-6 $space-18 $space-8;
}
.nw-late {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: $space-14;
  padding: $space-10 $space-0;
  border-bottom: 1px solid var(--divider-color);
  font-size: $font-size-s;

  &__text {
    display: flex;
    flex-direction: column;
    gap: $space-2;
  }
  &__time {
    font-size: $font-size-xs;
    text-align: right;
    color: var(--tone);

    small {
      display: block;
    }
  }
}
.nw-queue-note {
  display: flex;
  align-items: center;
  gap: $space-8;
  padding: $space-10 $space-0;
  font-size: $font-size-s;
}
.nw-check {
  flex: none;
  width: 16px;
  height: 16px;
  fill: var(--green);
}

.nw-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $space-8;
  margin: 0;
  padding: $space-16 $space-18 $space-6;
  list-style: none;

  li {
    --step: var(--border-color);
    display: flex;
    flex-direction: column;
    gap: $space-8;
  }
  .done {
    --step: var(--green);
  }
  .active {
    --step: var(--tone);
  }
  .label {
    padding-left: 30px;
  }
  &__bar {
    height: 4px;
    border-radius: $radius-full;
    background: var(--step);
  }
  &__title {
    display: flex;
    align-items: center;
    gap: $space-8;
    font-size: $font-size-s;
    font-weight: 600;
  }
  .done &__title,
  .active &__title {
    color: var(--sec-font-color);
  }
  &__num {
    display: grid;
    place-items: center;
    flex: none;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    font-size: 11px;
    background: color-mix(in srgb, var(--step) 30%, transparent);
  }
  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.nw-churn {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: $space-20;
  padding: $space-10 $space-18 $space-18;

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.nw-fact {
  display: flex;
  justify-content: space-between;
  gap: $space-12;
  padding: $space-8 $space-0;
  border-bottom: 1px solid var(--divider-color);
  font-size: $font-size-s;
}
.nw-fact__state {
  color: var(--tone);
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}
.nw-idle {
  display: flex;
  align-items: center;
  gap: $space-8;
  padding: $space-9 $space-12;
  border: 1px solid var(--divider-color);
  border-radius: $radius-lg;
  font-size: $font-size-s;

  .dot {
    background: var(--border-color);
  }
}
.nw-mig {
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  font-size: $font-size-xs;

  &__head,
  &__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-10;
    padding: $space-12 $space-14;
  }
  &__head {
    border-bottom: 1px solid var(--divider-color);

    > div {
      display: flex;
      flex-direction: column;
      gap: $space-3;
    }
    .keys {
      color: var(--sec-font-color);
    }
  }
  &__head &__round {
    margin-left: auto;
    align-items: flex-end;
  }
  &__arrow {
    font-size: $font-size-md;
  }
  &__ticks {
    display: flex;
    gap: $space-3;

    i {
      width: 18px;
      height: 6px;
      border-radius: $radius-xs;
      background: var(--border-color);
    }
    .done {
      background: var(--green);
    }
    .active {
      background: var(--warning-color);
    }
  }
  &__chains {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    column-gap: $space-24;
    padding: $space-6 $space-14 $space-10;

    > div {
      display: grid;
      grid-template-columns: 48px 1fr 44px;
      align-items: center;
      gap: $space-10;
      padding: $space-7 $space-0;
      border-bottom: 1px solid var(--divider-color);

      > :last-child {
        text-align: right;
      }
    }
  }
  &__foot {
    justify-content: space-between;
    border-top: 1px solid var(--divider-color);
  }
}

.nw-changes {
  gap: 0;

  .nw-head {
    padding-bottom: $space-6;
  }
}
.nw-change {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  align-items: center;
  gap: $space-12;
  padding: $space-10 $space-0;
  border-bottom: 1px solid var(--divider-color);
  font-size: $font-size-s;

  &:last-child {
    border-bottom: 0;
  }
  &__text,
  &__when {
    display: flex;
    flex-direction: column;
    gap: $space-3;
  }
  &__text {
    overflow-wrap: anywhere;

    .mono {
      font-size: 11px;
    }
  }
  &__when {
    align-items: flex-end;
    font-size: $font-size-xs;
    white-space: nowrap;
  }
}
.nw-version {
  display: flex;
  justify-content: space-between;
  align-items: baseline;

  .strong {
    font-size: $font-size-md;
    font-weight: 600;
  }
}

.nw-table-wrap {
  overflow-x: auto;
}
.nw-table {
  width: 100%;
  min-width: 1050px;
  border-collapse: collapse;
  font-size: $font-size-xs;

  th,
  td {
    padding: $space-10;
    text-align: left;
    border-bottom: 1px solid var(--divider-color);

    &:first-child {
      padding-left: $space-18;
    }
    &:last-child {
      padding-right: $space-18;
    }
  }
  thead th {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--font-color);
  }
  .num {
    text-align: right;
    white-space: nowrap;
  }
  tbody tr:last-child > * {
    border-bottom: 0;
  }
  .halted > * {
    background: color-mix(in srgb, var(--red) 6%, transparent);
  }
}
.nw-chain {
  display: flex;
  align-items: center;
  gap: $space-10;
  font-size: $font-size-s;
  font-weight: 600;
  color: var(--sec-font-color);
}
.nw-fns {
  display: flex;
  flex-wrap: wrap;
  gap: $space-4 $space-10;

  > span {
    display: inline-flex;
    align-items: center;
    gap: $space-4;
    cursor: default;
  }
  .bad,
  .warn {
    color: var(--tone);
    font-weight: 600;
  }
}
</style>
