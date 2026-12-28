<template>
  <Page class="node-page">
    <div v-if="maintenanceStatus" class="maintenance-banner">
      <div class="maintenance-content">
        <Warning class="maintenance-icon"></Warning>
        <span class="maintenance-text">Maintenance Mode is on</span>
      </div>
    </div>

    <div v-if="isJailed" class="jail-banner">
      <div class="jail-content">
        <Warning class="jail-icon"></Warning>
        <span class="jail-text">Node is Jailed</span>
        <span v-if="jailInfo" class="jail-details">{{ jailInfo }}</span>
      </div>
    </div>

    <div v-if="isRequestedToLeave" class="leave-banner">
      <div class="leave-content">
        <Warning class="leave-icon"></Warning>
        <span class="leave-text">Node is requested to leave</span>
      </div>
    </div>

    <div class="np-crumbs">
      <nuxt-link to="/nodes" class="clickable">Nodes</nuxt-link>
      <span class="dim">/</span>
      <span class="mono">{{ short(nodeId, 6) }}</span>
    </div>

    <!-- Hero -->
    <div class="np-card np-hero">
      <div class="np-hero__top">
        <div class="np-id">
          <div class="np-avatar"><NodeIcon /></div>
          <div class="np-id__text">
            <div class="np-id__row">
              <span class="np-id__name mono">{{ short(nodeId, 9) }}</span>
              <template v-if="loading">
                <span class="sk sk--chip" style="width: 72px" />
                <span class="sk sk--chip" style="width: 64px" />
                <span class="sk sk--chip" style="width: 128px" />
              </template>
              <span
                v-if="node && node.status"
                v-tooltip="
                  node.preflight_status && node.preflight_status.reason
                "
                :class="['status-badge', statusClass]"
              >
                <span class="dot" /> {{ node.status }}
              </span>
              <span v-if="node && node.version" class="np-tag mono">
                v{{ node.version }}
              </span>
              <span
                v-if="node && node.location && node.location.code"
                v-tooltip="
                  `${node.location.code}, ${node.location.city || 'Unknown City'}`
                "
                class="np-tag"
              >
                <VFlag :flag="node.location.code" class="np-tag__flag" />
                {{ node.country || node.location.code }}
              </span>
              <span v-if="node && node.isp" class="np-tag">
                <cloud-image
                  :name="[node.isp, node.org || '']"
                  class="np-tag__cloud"
                />
                <span class="dim">Hosted on</span> {{ hostName }}
              </span>
            </div>
            <div class="np-id__addr mono dim">
              <span>{{ nodeId }}</span>
              <copy :str-copy="nodeId" size="small" />
            </div>
          </div>
        </div>
        <div class="np-hero__actions">
          <div v-if="loading" class="np-operator-chip" aria-hidden="true">
            <span class="dim">Operator</span>
            <span class="mono"><span class="sk" style="width: 110px" /></span>
          </div>
          <nuxt-link
            v-if="node && node.node_operator_address"
            :to="`/address/${node.node_operator_address}`"
            class="np-operator-chip"
          >
            <span class="dim">Operator</span>
            <span class="mono">{{ short(node.node_operator_address, 6) }}</span>
          </nuxt-link>
          <nuxt-link
            v-tooltip="'Show this node in the nodes table'"
            :to="{ path: '/nodes', query: { search: nodeId } }"
            class="np-btn"
          >
            <TableIcon class="np-btn__icon" />
            <span>View in table</span>
          </nuxt-link>
        </div>
      </div>

      <div v-if="loading" class="np-stats" aria-hidden="true">
        <div v-for="label in skeletonStats" :key="label" class="np-stat">
          <div class="np-stat__label">{{ label }}</div>
          <div class="np-stat__value">
            <span class="sk" style="width: 60%" />
          </div>
          <div class="np-stat__sub"><span class="sk" style="width: 80%" /></div>
        </div>
      </div>
      <div v-else-if="node" class="np-stats">
        <div class="np-stat">
          <div class="np-stat__label">Total bond</div>
          <div class="np-stat__value mono">
            {{ totalBond | number('0,0') }}
          </div>
          <div class="np-stat__sub">
            RUNE<template v-if="runePrice">
              · ≈ {{ usd(totalBond * runePrice) }}
            </template>
          </div>
        </div>
        <div class="np-stat">
          <div class="np-stat__label">APR</div>
          <div class="np-stat__value mono pos">
            {{ node.apy != null ? ratePct(node.apy) : '-' }}
          </div>
          <div class="np-stat__sub">for bond providers</div>
        </div>
        <div class="np-stat">
          <div class="np-stat__label">Current reward</div>
          <div class="np-stat__value mono">
            {{ currentReward | number('0,0') }}
          </div>
          <div class="np-stat__sub">
            RUNE<template v-if="runePrice">
              · ≈ {{ usd(currentReward * runePrice) }}
            </template>
            this churn
          </div>
        </div>
        <div class="np-stat">
          <div class="np-stat__label">Operator fee</div>
          <div class="np-stat__value mono">
            {{ operatorFee != null ? ratePct(operatorFee) : '-' }}
          </div>
          <div class="np-stat__sub">of provider rewards</div>
        </div>
        <div class="np-stat">
          <div class="np-stat__label">Slash points</div>
          <div class="np-stat__value mono">
            {{ node.slash_points != null ? node.slash_points : '-' }}
          </div>
          <div class="np-stat__sub">this churn</div>
        </div>
        <div class="np-stat">
          <div class="np-stat__label">Age</div>
          <div
            v-tooltip="node.age && node.age.info"
            class="np-stat__value mono"
          >
            {{
              node.age
                ? $options.filters.number(node.age.number, '0,0.00')
                : '-'
            }}
          </div>
          <div class="np-stat__sub">days</div>
        </div>
        <div class="np-stat">
          <div class="np-stat__label">Providers</div>
          <div class="np-stat__value mono">
            {{ bondedProviders.length }}
            <span class="np-stat__of">/ {{ providers.length }}</span>
          </div>
          <div class="np-stat__sub">bonded / whitelisted</div>
        </div>
      </div>
    </div>

    <!-- Skeleton: same cards and row counts as the loaded page -->
    <div v-if="loading" class="np-grid" role="status" aria-label="Loading node">
      <div class="np-main" aria-hidden="true">
        <div class="np-card">
          <div class="np-card__head">
            <div class="np-card__title">Bond composition</div>
            <span class="sk small" style="width: 150px" />
          </div>
          <div class="np-pad">
            <div class="sk sk--bar" />
            <div class="comp-legend">
              <span v-for="i in 9" :key="i">
                <span class="sk" style="width: 92px" />
              </span>
            </div>
          </div>
        </div>

        <div class="np-card">
          <div class="np-card__head">
            <div class="np-card__title">Bond providers</div>
            <div class="np-head-actions">
              <span class="sk sk--control" style="width: 230px" />
              <span class="sk sk--control" style="width: 200px" />
            </div>
          </div>
          <div class="np-table-wrap">
            <table class="np-table">
              <thead>
                <tr>
                  <th class="num">#</th>
                  <th>Provider</th>
                  <th class="right">Bond (RUNE)</th>
                  <th>Share</th>
                  <th>Rewards</th>
                  <th class="right">Portfolio</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="i in providerLimit" :key="i">
                  <td class="num"><span class="sk" style="width: 14px" /></td>
                  <td><span class="sk" style="width: 120px" /></td>
                  <td class="right"><span class="sk" style="width: 72px" /></td>
                  <td><span class="sk" style="width: 130px" /></td>
                  <td><span class="sk" style="width: 84px" /></td>
                  <td class="right">
                    <span class="sk sk--btn" style="width: 72px" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="np-side" aria-hidden="true">
        <div class="np-card">
          <div class="np-card__head np-card__head--line">
            <div class="np-card__title">Chain sync</div>
            <span class="sk sk--chip" style="width: 80px" />
          </div>
          <div class="sync-list">
            <div v-for="i in 14" :key="i" class="sync-row">
              <span><span class="sk" style="width: 36px" /></span>
              <div class="sync-row__bar" />
              <span class="sync-row__val">
                <span class="sk" style="width: 48px" />
              </span>
            </div>
          </div>
          <div class="sync-legend">
            <span
              v-for="l in syncLegend"
              :key="l.level"
              class="sync-legend__item"
            >
              <span :class="['sync-legend__dot', l.level]" />
              {{ l.label }}
            </span>
          </div>
          <div class="sync-checks">
            <span class="dim">Checks</span>
            <span
              v-for="i in 3"
              :key="i"
              class="sk sk--chip"
              style="width: 64px"
            />
          </div>
        </div>

        <div class="np-card">
          <div class="np-card__head np-card__head--line">
            <div class="np-card__title">Operator</div>
            <span class="sk" style="width: 110px" />
          </div>
          <div class="kv-list">
            <div v-for="label in skeletonOperator" :key="label" class="kv">
              <span>{{ label }}</span>
              <span class="sk" style="width: 80px" />
            </div>
            <span class="sk" style="width: 170px" />
          </div>
        </div>

        <div class="np-card">
          <div class="np-card__head np-card__head--line">
            <div class="np-card__title">Vault</div>
            <span class="sk" style="width: 130px" />
          </div>
          <div class="np-pad-top">
            <div class="kv">
              <span>Signer membership</span>
              <span class="sk" style="width: 60px" />
            </div>
            <div class="key-grid">
              <span v-for="i in signerLimit" :key="i" class="key-chip">
                <span class="sk" style="width: 48px" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="!loading && node" class="np-grid">
      <div class="np-main">
        <!-- Bond composition -->
        <div v-if="composition.length" class="np-card">
          <div class="np-card__head">
            <div class="np-card__title">Bond composition</div>
            <div class="dim small">
              Top 5 providers hold
              <b class="strong mono">{{ ratePct(top5Share, 1) }}</b>
            </div>
          </div>
          <div class="np-pad">
            <div class="comp-bar">
              <div
                v-for="seg in composition"
                :key="seg.key"
                v-tooltip="
                  `${seg.label}: ${runeAmt(seg.bond * 1e8)} RUNE (${ratePct(seg.share, 1)})`
                "
                class="comp-bar__seg"
                :style="{
                  width: `${seg.share * 100}%`,
                  background: seg.color,
                }"
              />
            </div>
            <div class="comp-legend mono">
              <span v-for="seg in composition" :key="seg.key">
                <span class="sq" :style="{ background: seg.color }" />
                <span class="dim">{{ seg.label }}</span>
                <b>{{ sharePct(seg.share) }}</b>
              </span>
            </div>
          </div>
        </div>

        <!-- Bond providers -->
        <div class="np-card">
          <div class="np-card__head">
            <div class="np-card__title">Bond providers</div>
            <div class="np-head-actions">
              <div class="np-tabs">
                <button
                  v-for="t in providerTabs"
                  :key="t.value"
                  :class="{ active: providerTab === t.value }"
                  @click="setProviderTab(t.value)"
                >
                  {{ t.label }} <span>{{ t.count }}</span>
                </button>
              </div>
              <label class="np-search">
                <SearchIcon class="np-search__icon" />
                <input
                  v-model.trim="providerSearch"
                  type="text"
                  placeholder="Search address"
                  aria-label="Search bond provider address"
                />
              </label>
            </div>
          </div>
          <div class="np-table-wrap">
            <table class="np-table">
              <thead>
                <tr>
                  <th class="num">#</th>
                  <th>Provider</th>
                  <th class="right">Bond (RUNE)</th>
                  <th>Share</th>
                  <th>Rewards</th>
                  <th class="right">
                    Portfolio<NewBadge
                      feature="bond-portfolio"
                      tip="New: open a provider's bond portfolio with churn rewards, payouts and APR"
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in visibleProviders" :key="row.bond_address">
                  <td class="num dim mono">{{ row.rank || '-' }}</td>
                  <td>
                    <div class="provider-cell">
                      <span class="sq" :style="{ background: row.color }" />
                      <nuxt-link
                        v-tooltip="row.bond_address"
                        :to="`/address/${row.bond_address}`"
                        class="mono clickable"
                      >
                        {{ short(row.bond_address, 6) }}
                      </nuxt-link>
                      <span v-if="row.isOperator" class="op-badge"
                        >Operator</span
                      >
                    </div>
                  </td>
                  <td class="right mono strong">
                    {{ runeAmt(row.bond) }}
                  </td>
                  <td>
                    <div class="share-cell">
                      <div class="share-bar">
                        <div
                          :style="{
                            width: `${maxShare ? (row.share / maxShare) * 100 : 0}%`,
                            background: row.color,
                          }"
                        />
                      </div>
                      <span class="mono">{{ sharePct(row.share) }}</span>
                    </div>
                  </td>
                  <td>
                    <span
                      v-tooltip="row.rewards.tooltip"
                      :class="['rw-badge', row.rewards.kind]"
                      >{{ row.rewards.label }}</span
                    >
                  </td>
                  <td class="right">
                    <nuxt-link
                      v-tooltip="
                        'Bond portfolio: churn rewards, payouts and APR'
                      "
                      :to="`/bond/${row.bond_address}`"
                      class="np-btn np-btn--sm"
                    >
                      <ChartIcon class="np-btn__icon" /> View
                    </nuxt-link>
                  </td>
                </tr>
                <tr v-if="!filteredProviders.length">
                  <td colspan="6" class="empty">No providers</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="filteredProviders.length" class="np-card__foot">
            <span class="dim small">
              Showing {{ visibleProviders.length }} of
              {{ filteredProviders.length }}
            </span>
            <button
              v-if="filteredProviders.length > providerLimit"
              class="np-btn"
              @click="showAllProviders = !showAllProviders"
            >
              {{
                showAllProviders
                  ? 'Show less'
                  : `Show all ${filteredProviders.length}`
              }}
            </button>
          </div>
        </div>

        <!-- Votes -->
        <div v-if="filteredVotes.length > 0" class="np-card">
          <div class="np-card__head">
            <div class="np-card__title">Last 30 days votes</div>
          </div>
          <div class="np-votes">
            <div
              v-for="(vote, index) in filteredVotes"
              :key="index"
              class="np-vote"
            >
              <div class="strong">{{ vote.value }}</div>
              <div class="small">
                <span class="dim">Key</span>
                <span class="mono">{{ vote.key }}</span>
              </div>
              <div class="small">
                <span class="dim">Date</span>
                <span class="mono">{{ formatVoteDate(vote.date) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="np-side">
        <!-- Chain sync -->
        <div v-if="chainLags.length || hasHealthData" class="np-card">
          <div class="np-card__head np-card__head--line">
            <div class="np-card__title">Chain sync</div>
            <span
              v-if="chainLags.length"
              :class="['sync-pill', { ok: !behindCount }]"
            >
              {{
                behindCount
                  ? `${behindCount} of ${chainLags.length} behind`
                  : 'All synced'
              }}
            </span>
          </div>
          <div class="sync-list">
            <div v-for="c in sortedChainLags" :key="c.name" class="sync-row">
              <span class="sync-row__name mono">{{ c.name }}</span>
              <div class="sync-row__bar">
                <div :class="c.level" :style="{ width: `${c.barPct}%` }"></div>
              </div>
              <span
                v-tooltip="c.tooltip"
                :class="['sync-row__val mono', c.level]"
                >{{ c.text }}</span
              >
            </div>
          </div>
          <div v-if="chainLags.length" class="sync-legend">
            <span
              v-for="l in syncLegend"
              :key="l.level"
              v-tooltip="l.tooltip"
              class="sync-legend__item"
            >
              <span
                :class="['sync-legend__dot', l.level]"
                aria-hidden="true"
              ></span>
              {{ l.label }}
            </span>
          </div>
          <div v-if="hasHealthData" class="sync-checks">
            <span class="dim">Checks</span>
            <span
              v-if="node.missing_blocks != null"
              v-tooltip="
                node.missing_blocks
                  ? `${$options.filters.number(node.missing_blocks, '0,0')} missing blocks`
                  : 'No missing blocks'
              "
              :class="['check-badge', { bad: node.missing_blocks > 0 }]"
            >
              Missing
              {{
                node.missing_blocks > 0
                  ? $options.filters.number(-node.missing_blocks, '0,0')
                  : 'OK'
              }}
            </span>
            <a
              v-if="getHealthText(node.rpcHealth) !== '-'"
              v-tooltip="getHealthTooltip(node.rpcHealth) || 'Open RPC health'"
              :href="getRPCUrl()"
              target="_blank"
              rel="noopener"
              :class="[
                'check-badge',
                { bad: getHealthText(node.rpcHealth) === 'BAD' },
              ]"
            >
              RPC {{ getHealthText(node.rpcHealth) }}
            </a>
            <a
              v-if="getHealthText(node.bifrostHealth) !== '-'"
              v-tooltip="
                getHealthTooltip(node.bifrostHealth) || 'Open Bifrost p2p id'
              "
              :href="getBFRUrl()"
              target="_blank"
              rel="noopener"
              :class="[
                'check-badge',
                { bad: getHealthText(node.bifrostHealth) === 'BAD' },
              ]"
            >
              BFR {{ getHealthText(node.bifrostHealth) }}
            </a>
          </div>
        </div>

        <!-- Operator -->
        <div v-if="node.node_operator_address" class="np-card">
          <div class="np-card__head np-card__head--line">
            <div class="np-card__title">Operator</div>
            <nuxt-link
              v-tooltip="node.node_operator_address"
              :to="`/address/${node.node_operator_address}`"
              class="mono clickable small"
            >
              {{ short(node.node_operator_address, 6) }}
            </nuxt-link>
          </div>
          <div class="kv-list">
            <div class="kv">
              <span>Own bond</span>
              <span class="mono strong">
                {{ runeAmt(operatorRow ? operatorRow.bond : 0) }}
                <span class="dim">RUNE</span>
              </span>
            </div>
            <div class="kv">
              <span>Share of node</span>
              <span class="mono strong">{{
                sharePct(operatorRow ? operatorRow.share : 0, 2)
              }}</span>
            </div>
            <div class="kv">
              <span>Fee charged</span>
              <span class="mono strong">{{
                operatorFee != null ? ratePct(operatorFee) : '-'
              }}</span>
            </div>
            <div class="kv">
              <span>Rewards</span>
              <span
                v-if="operatorRow"
                v-tooltip="
                  `${operatorRow.rewards.tooltip}. The operator fee is always paid to the operator's wallet.`
                "
                :class="['rw-badge', operatorRow.rewards.kind]"
                >{{ operatorRow.rewards.label }}</span
              >
              <span v-else class="dim">-</span>
            </div>
            <nuxt-link
              :to="`/bond/${node.node_operator_address}`"
              class="clickable np-link"
            >
              Operator's bond portfolio
              <NewBadge feature="bond-portfolio" />
              <ArrowRight class="np-link__icon" />
            </nuxt-link>
          </div>
        </div>

        <!-- Vault -->
        <div
          v-if="vaultAddress || (node.signer_membership || []).length"
          class="np-card"
        >
          <div class="np-card__head np-card__head--line">
            <div class="np-card__title">Vault</div>
            <span v-if="vaultAddress" class="vault-id">
              <color-hash :name="vaultAddress" />
              <span v-tooltip="vaultAddress" class="mono primary small">{{
                short(vaultAddress, 6)
              }}</span>
              <copy :str-copy="vaultAddress" size="small" />
            </span>
          </div>
          <div v-if="(node.signer_membership || []).length" class="np-pad-top">
            <div class="kv">
              <span>Signer membership</span>
              <span class="mono strong"
                >{{ node.signer_membership.length }}
                <span class="dim">keys</span></span
              >
            </div>
            <div class="key-grid">
              <span
                v-for="k in visibleSigners"
                :key="k"
                v-tooltip="k"
                class="key-chip mono"
                >…{{ k.slice(-6) }}</span
              >
            </div>
            <button
              v-if="node.signer_membership.length > signerLimit"
              class="np-btn"
              @click="showAllSigners = !showAllSigners"
            >
              {{
                showAllSigners
                  ? 'Show less'
                  : `Show all ${node.signer_membership.length}`
              }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Page>
</template>

<script>
import moment from 'moment'
import { mapGetters } from 'vuex'
import VFlag from '~/components/VFlag.vue'
import CloudImage from '~/components/CloudImage.vue'
import Warning from '~/assets/images/warning.svg?inline'
import TableIcon from '~/assets/images/highlight-list.svg?inline'
import ChartIcon from '~/assets/images/chart.svg?inline'
import NodeIcon from '~/assets/images/node.svg?inline'
import SearchIcon from '~/assets/images/search.svg?inline'
import ArrowRight from '~/assets/images/arrow-small-right.svg?inline'
import { providerYield } from '~/utils/bondChurns'

// colours for the largest providers; the rest share OTHERS_COLOR
const PROVIDER_COLORS = [
  '#2cbe8c',
  '#5b9cf6',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#22d3ee',
  '#fb923c',
  '#94a3b8',
]
const OTHERS_COLOR = '#3a4750'
const PROVIDER_LIMIT = 12
const SIGNER_LIMIT = 9
// labels shown while the node loads, in the order of the loaded page
const SKELETON_STATS = [
  'Total bond',
  'APR',
  'Current reward',
  'Operator fee',
  'Slash points',
  'Age',
  'Providers',
]
const SKELETON_OPERATOR = [
  'Own bond',
  'Share of node',
  'Fee charged',
  'Rewards',
]

export default {
  components: {
    VFlag,
    CloudImage,
    Warning,
    TableIcon,
    ChartIcon,
    NodeIcon,
    SearchIcon,
    ArrowRight,
  },
  asyncData({ params }) {
    return { nodeId: params.nodeId }
  },
  data() {
    return {
      node: undefined,
      asgardVault: null,
      votes: [],
      loading: true,
      providerTab: 'bonded',
      providerSearch: '',
      showAllProviders: false,
      providerLimit: PROVIDER_LIMIT,
      showAllSigners: false,
      signerLimit: SIGNER_LIMIT,
      skeletonStats: SKELETON_STATS,
      skeletonOperator: SKELETON_OPERATOR,
    }
  },
  head: {
    title: 'THORChain Network Explorer | Node',
  },
  computed: {
    ...mapGetters({
      getChainsHeight: 'getChainsHeight',
      runePrice: 'getRunePrice',
    }),
    totalBond() {
      return this.node ? Number(this.node.total_bond || 0) / 1e8 : 0
    },
    currentReward() {
      return this.node ? Number(this.node.current_award || 0) / 1e8 : 0
    },
    operatorFee() {
      const fee = this.node?.bond_providers?.node_operator_fee
      return fee == null ? null : Number(fee) / 1e4
    },
    statusClass() {
      const s = this.node?.status
      return {
        active: s === 'Active',
        standby: s === 'Standby' || s === 'Ready',
        disabled: s === 'Disabled',
        whitelisted: s === 'Whitelisted',
      }
    },
    hostName() {
      const isp = this.node?.isp || ''
      const short = isp
        .replace(
          /[,.]?\s*\b(online|gmbh|llc|inc|ltd|limited|corporation|corp|co|b\.?v|ag|sas|s\.?a|ou|oü)\b\.?/gi,
          ''
        )
        .trim()
      return short || isp
    },
    vaultAddress() {
      return (
        this.asgardVault?.addresses?.find((a) => a.chain === 'THOR')?.address ||
        this.node?.vaultMembership ||
        this.node?.pub_key_set?.secp256k1 ||
        null
      )
    },
    // every whitelisted provider, largest bond first, with display fields
    providers() {
      const list = this.node?.bond_providers?.providers || []
      const totalBond =
        Number(this.node?.total_bond) ||
        list.reduce((sum, p) => sum + Number(p.bond), 0)
      const operator = this.node?.node_operator_address

      return [...list]
        .map((p) => ({ ...p, bond: Number(p.bond) || 0 }))
        .sort((a, b) => b.bond - a.bond)
        .map((p, i) => {
          const bonded = p.bond > 0
          return {
            ...p,
            rank: bonded ? i + 1 : null,
            share: totalBond && bonded ? p.bond / totalBond : 0,
            color: bonded ? PROVIDER_COLORS[i] || OTHERS_COLOR : OTHERS_COLOR,
            isOperator: p.bond_address === operator,
            yield: providerYield(p),
            rewards: this.rewardsLabel(p, bonded),
          }
        })
    },
    bondedProviders() {
      return this.providers.filter((p) => p.bond > 0)
    },
    paidOutProviders() {
      return this.providers.filter((p) => p.yield.rate > 0)
    },
    operatorRow() {
      return this.providers.find((p) => p.isOperator) || null
    },
    maxShare() {
      return Math.max(0, ...this.providers.map((p) => p.share))
    },
    top5Share() {
      return this.bondedProviders
        .slice(0, 5)
        .reduce((sum, p) => sum + p.share, 0)
    },
    composition() {
      const bonded = this.bondedProviders
      const top = bonded.slice(0, PROVIDER_COLORS.length).map((p) => ({
        key: p.bond_address,
        label: `…${p.bond_address.slice(-6)}`,
        bond: p.bond / 1e8,
        share: p.share,
        color: p.color,
      }))
      const rest = bonded.slice(PROVIDER_COLORS.length)
      if (rest.length) {
        top.push({
          key: 'others',
          label: `Others · ${rest.length}`,
          bond: rest.reduce((s, p) => s + p.bond / 1e8, 0),
          share: rest.reduce((s, p) => s + p.share, 0),
          color: OTHERS_COLOR,
        })
      }
      return top
    },
    providerTabs() {
      return [
        {
          value: 'bonded',
          label: 'Bonded',
          count: this.bondedProviders.length,
        },
        {
          value: 'paid',
          label: 'Paid out',
          count: this.paidOutProviders.length,
        },
        { value: 'all', label: 'All', count: this.providers.length },
      ]
    },
    filteredProviders() {
      const list =
        this.providerTab === 'bonded'
          ? this.bondedProviders
          : this.providerTab === 'paid'
            ? this.paidOutProviders
            : this.providers
      const q = this.providerSearch.toLowerCase()
      return q
        ? list.filter((p) => p.bond_address.toLowerCase().includes(q))
        : list
    },
    visibleProviders() {
      return this.showAllProviders
        ? this.filteredProviders
        : this.filteredProviders.slice(0, PROVIDER_LIMIT)
    },
    visibleSigners() {
      const list = this.node?.signer_membership || []
      return this.showAllSigners ? list : list.slice(0, SIGNER_LIMIT)
    },
    filteredVotes() {
      if (!this.votes?.length || !this.node?.node_address) return []

      const nodeAddress = this.node.node_address
      const matchedVotes = []

      for (const voteItem of this.votes) {
        const match = voteItem.votes.find((v) => v.address === nodeAddress)
        if (match) {
          matchedVotes.push({
            key: match.key,
            date: match.date / 1e6,
            value: voteItem.value,
          })
        }
      }

      return matchedVotes
    },
    chainLags() {
      if (!this.node || (!this.node.scanner && !this.node.behind)) return []

      let chains = []
      if (this.node.scanner) {
        chains = Object.keys(this.node.scanner).filter(
          (chain) => chain !== 'THOR'
        )
      } else if (this.node.behind) {
        chains = Object.keys(this.node.behind).filter((c) => c !== 'THOR')
      }

      return chains.map((chain) => {
        const lag =
          this.node.behind && this.node.behind[chain] !== undefined
            ? this.node.behind[chain]
            : (this.node.scanner?.[chain]?.height_lag ?? null)
        const healthy = this.node.healthy?.[chain]
        return { name: chain, lag, healthy }
      })
    },
    behindCount() {
      return this.chainLags.filter((c) => Number(c.lag) > 0).length
    },
    // explains the levels set in sortedChainLags
    syncLegend() {
      return [
        { level: 'ok', label: 'Synced', tooltip: 'No blocks behind' },
        {
          level: 'minor',
          label: 'Slight lag',
          tooltip: 'Fewer than 20 blocks behind',
        },
        {
          level: 'warn',
          label: 'Falling behind',
          tooltip: '20 to 199 blocks behind',
        },
        {
          level: 'bad',
          label: 'Unhealthy',
          tooltip: '200 or more blocks behind, reported unhealthy, or disabled',
        },
      ]
    },
    // most behind first; bars are relative to the chain furthest behind
    sortedChainLags() {
      const lagOf = (c) => (Number(c.lag) > 0 ? Number(c.lag) : 0)
      const max = Math.max(0, ...this.chainLags.map(lagOf))
      return [...this.chainLags]
        .sort((a, b) => lagOf(b) - lagOf(a) || a.name.localeCompare(b.name))
        .map((c) => {
          const lag = c.lag === '' || c.lag == null ? null : Number(c.lag)
          let text = 'OK'
          let level = 'ok'
          let tooltip = ''
          if (lag == null || Number.isNaN(lag)) {
            text = '-'
            level = 'none'
          } else if (lag < 0) {
            text = 'Disabled'
            level = 'bad'
          } else if (lag > 0) {
            text = `-${this.$options.filters.number(lag, lag >= 10000 ? '0.0a' : '0,0')} ${lag === 1 ? 'block' : 'blocks'}`
            level =
              c.healthy === false || lag >= 200
                ? 'bad'
                : lag >= 20
                  ? 'warn'
                  : 'minor'
            tooltip = `${this.$options.filters.number(lag, '0,0')} blocks behind${c.healthy === false ? ' · unhealthy' : ''}`
          }
          return {
            ...c,
            text,
            level,
            tooltip,
            // keep a sliver visible for small lags
            barPct: lag > 0 && max ? Math.max(2, (lag / max) * 100) : 0,
          }
        })
    },
    hasHealthData() {
      const n = this.node
      return (
        !!n &&
        (n.missing_blocks != null ||
          n.rpcHealth != null ||
          n.bifrostHealth != null)
      )
    },
    isJailed() {
      if (!this.node || !this.node.jail || !this.getChainsHeight) return false

      const jailReleaseHeight = this.node.jail.release_height
      const currentBlockHeight = this.getChainsHeight.THOR

      return jailReleaseHeight > currentBlockHeight
    },
    jailInfo() {
      if (!this.node || !this.node.jail || !this.getChainsHeight) return null

      const reason = this.node.jail.reason || 'Unknown reason'
      const releaseHeight = this.node.jail.release_height
      const currentBlockHeight = this.getChainsHeight.THOR

      if (releaseHeight && currentBlockHeight) {
        const blocksRemaining =
          parseInt(releaseHeight) - parseInt(currentBlockHeight)
        if (blocksRemaining > 0) {
          const timeRemaining = moment
            .duration(blocksRemaining * 6, 'seconds')
            .humanize()
          return `Reason: ${reason} | Release in ~${timeRemaining}`
        } else {
          return `Reason: ${reason}`
        }
      }

      return `Reason: ${reason}`
    },
    isRequestedToLeave() {
      return !!this.node && this.node.requested_to_leave === true
    },
    maintenanceStatus() {
      return this.node && this.node.maintenance
    },
  },
  mounted() {
    this.loading = true

    this.$api
      .getNodeInfo(this.nodeId)
      .then((response) => {
        const data = response.data

        if (data && typeof data === 'object') {
          if (data.node) {
            this.node = data.node
            this.votes = data.votes || []
            this.asgardVault = data.asgardVault || data.vault
          } else if (data.nodeAddress || data.node_address) {
            this.node = data
            this.votes = data.votes || []
            this.asgardVault = data.asgardVault || data.vault
          } else {
            console.warn('Unexpected API response structure, using fallback')
            throw new Error('Invalid response structure')
          }
          this.setLocation()
        } else {
          throw new Error('Empty or invalid response')
        }
      })
      .catch((error) => {
        console.error('New API failed, falling back to old APIs:', error)

        return Promise.all([
          this.$api.getNode(this.nodeId),
          this.$api.getAsgard(),
          this.$api.getVotes(),
        ])
          .then(([nodeRes, asgardRes, votesRes]) => {
            this.node = nodeRes.data
            this.setLocation()
            this.votes = votesRes.data
            this.findAsgardVault(asgardRes.data)
          })
          .catch((fallbackError) => {
            console.error('Fallback APIs also failed:', fallbackError)
          })
      })
      .finally(() => {
        this.loading = false
      })
  },
  methods: {
    setLocation() {
      const n = this.node
      if (n && (n.countryCode || n.regionName || n.city)) {
        this.$set(n, 'location', {
          code: n.countryCode,
          region: n.regionName,
          city: n.city,
        })
      }
    },
    findAsgardVault(asgardList) {
      if (!this.node || !this.node.signer_membership) {
        return
      }

      for (const vault of asgardList) {
        const match =
          vault.pub_key && this.node.signer_membership.includes(vault.pub_key)

        if (match) {
          this.asgardVault = vault
          break
        }
      }
    },
    setProviderTab(tab) {
      this.providerTab = tab
      this.showAllProviders = false
    },
    // what happens to a provider's churn reward (bond yield, BONDYIELD memo)
    rewardsLabel(provider, bonded) {
      if (!bonded) {
        return {
          kind: 'idle',
          label: 'Not bonded',
          tooltip: 'Whitelisted, no bond',
        }
      }
      const y = providerYield(provider)
      if (!(y.rate > 0)) {
        return {
          kind: 'compound',
          label: 'Compounding',
          tooltip: 'Churn rewards are rebonded',
        }
      }
      const pct = `${+(y.rate * 100).toFixed(2)}%`
      const where = y.toOther ? ` to ${y.target}` : " to the provider's wallet"
      return {
        kind: 'wallet',
        label: `${pct} to ${y.toOther ? (y.targetIsName ? y.target : this.short(y.target, 6, 4)) : 'wallet'}`,
        tooltip:
          y.rate >= 1
            ? `Every churn reward is paid out${where}`
            : `${pct} of each churn reward is paid out${where}, the rest is rebonded`,
      }
    },
    // thor1nyq6…gejnlg
    short(addr, head = 6, tail = 6) {
      if (!addr || addr.length <= head + tail + 1) return addr
      return `${addr.slice(0, head)}…${addr.slice(-tail)}`
    },
    sharePct(v, digits = 1) {
      const min = 10 ** -(digits + 2)
      return v > 0 && v < min
        ? `<${(min * 100).toFixed(digits)}%`
        : this.ratePct(v, digits)
    },
    // bond in 1e8 units; the number filter gives NaN below 1e-6
    runeAmt(e8) {
      return (Number(e8) / 1e8 || 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    },
    usd(v) {
      return `$${this.$options.filters.number(v, v < 1000 ? '0,0' : '0.0a').toUpperCase()}`
    },
    ratePct(v, digits = 2) {
      return `${(Number(v || 0) * 100).toFixed(digits)}%`
    },
    formatVoteDate(date) {
      return moment(date).format('MM/DD/YYYY HH:mm:ss')
    },
    getHealthText(health) {
      if (health === true) return 'OK'
      if (health === false) return 'BAD'
      if (typeof health === 'string') return 'BAD'
      return '-'
    },
    getHealthTooltip(health) {
      const errorMessages = {
        ERR_BAD_RESPONSE: 'Unexpected response from the server',
        ECONNREFUSED: 'Connection Refused By Server',
        ECONNABORTED: 'Connection was interrupted',
      }

      if (typeof health === 'string') {
        return errorMessages[health] || health
      }
      return ''
    },
    getRPCUrl() {
      if (!this.node || !this.node.ip_address) return null
      return `http://${this.node.ip_address}:27147/health?`
    },
    getBFRUrl() {
      if (!this.node || !this.node.ip_address) return null
      return `http://${this.node.ip_address}:6040/p2pid`
    },
  },
}
</script>

<style lang="scss" scoped>
// Tints of the text colour, not --active-bg-color: that one equals
// --border-color in the dark and light themes, so borders and bar tracks
// vanish on top of it.
$row-hover-bg: color-mix(in srgb, var(--sec-font-color) 4%, transparent);
$track-bg: color-mix(in srgb, var(--sec-font-color) 12%, transparent);
$chip-bg: color-mix(in srgb, var(--sec-font-color) 9%, transparent);

.node-page {
  gap: $space-16 !important;
}

.mono {
  font-variant-numeric: tabular-nums;
}
.dim {
  color: var(--font-color);
}
.small {
  font-size: 0.8rem;
}
.strong {
  color: var(--sec-font-color);
  font-weight: 600;
}
.pos {
  color: var(--primary-color) !important;
}
.primary {
  color: var(--primary-color);
}
.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.sq {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}
.empty {
  text-align: center;
  color: var(--font-color);
  padding: $space-24 !important;
}

.np-crumbs {
  display: flex;
  gap: $space-8;
  font-size: 0.875rem;
  color: var(--sec-font-color);
  margin: $space-0 $space-8;
}

// cards
.np-card {
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background-color: var(--card-bg-color);
  margin: $space-0 $space-8;
  overflow: hidden;
  min-width: 0;

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: $space-12;
    padding: $space-16 $space-20;

    &--line {
      border-bottom: 1px solid var(--border-color);
    }
  }
  &__title {
    font-weight: 600;
    font-size: 1.05rem;
    color: var(--sec-font-color);
  }
  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $space-12;
    padding: $space-12 $space-20;
    border-top: 1px solid var(--border-color);
  }
}
.np-pad {
  padding: $space-0 $space-20 $space-16;
}
.np-pad-top {
  padding: $space-16 $space-20;
  display: flex;
  flex-direction: column;
  gap: $space-12;
  align-items: flex-start;
  .kv {
    width: 100%;
  }
}

.np-btn {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  color: var(--sec-font-color);
  padding: $space-10 $space-14;
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    border-color: var(--primary-color);
    color: var(--primary-color);
  }
  &--sm {
    padding: $space-6 $space-10;
    font-weight: 500;
  }
  &__icon {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
}

// hero
.np-hero {
  padding: $space-20;

  &__top {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: $space-16;
    margin-bottom: $space-20;
  }
  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: $space-8;
    align-items: stretch;
  }
}
.np-id {
  display: flex;
  align-items: center;
  gap: $space-14;
  min-width: 0;

  &__text {
    min-width: 0;
  }
  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-8;
  }
  &__name {
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--sec-font-color);
  }
  &__addr {
    display: flex;
    align-items: center;
    gap: $space-8;
    font-size: 0.8rem;
    margin-top: $space-8;
    min-width: 0;
    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
.np-avatar {
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: $radius-md;
  border: 1px solid color-mix(in srgb, var(--primary-color) 50%, transparent);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);

  svg {
    width: 22px;
    height: 22px;
    fill: var(--primary-color);
  }
}
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  font-size: 0.78rem;
  font-weight: 600;
  padding: $space-2 $space-8;
  border-radius: 999px;
  color: var(--font-color);
  background: $chip-bg;
  cursor: default;

  &.active {
    color: var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 14%, transparent);
  }
  &.standby {
    color: var(--warning-color);
    background: color-mix(in srgb, var(--warning-color) 14%, transparent);
  }
  &.disabled {
    color: var(--red);
    background: color-mix(in srgb, var(--red) 14%, transparent);
  }
  &.whitelisted {
    color: var(--sec-font-color);
  }
}
.np-tag {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-2 $space-8;
  font-size: 0.8rem;
  color: var(--sec-font-color);
  white-space: nowrap;

  &__flag ::v-deep img {
    width: 16px;
    height: auto;
    display: block;
  }
  &__cloud ::v-deep {
    .asset-icon,
    .asset-image {
      width: 14px;
      height: 14px;
    }
  }
}
.np-operator-chip {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-6 $space-12;
  font-size: 0.75rem;
  text-decoration: none;

  .mono {
    color: var(--primary-color);
    font-size: 0.85rem;
  }
  &:hover {
    border-color: var(--primary-color);
  }
}
// skeleton: inline, so each one keeps the line height of the text it replaces
.sk {
  display: inline-block;
  max-width: 100%;
  height: 0.7em;
  border-radius: 999px;
  background: $track-bg;
  animation: np-sk-pulse 1.6s ease-in-out infinite;

  &--chip {
    height: 22px;
  }
  &--bar {
    display: block;
    height: 12px;
  }
  &--btn {
    height: 28px;
    border-radius: $radius-md;
    vertical-align: middle;
  }
  &--control {
    height: 36px;
    border-radius: $radius-md;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}
@keyframes np-sk-pulse {
  50% {
    opacity: 0.45;
  }
}

.np-stats {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border: 1px solid var(--border-color);
  border-radius: $radius-md;

  @media (max-width: 1200px) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.np-stat {
  padding: $space-14 $space-16;
  border-right: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);
  margin-bottom: -1px;
  min-width: 0;

  &:last-child {
    border-right: none;
  }
  &__label {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  &__value {
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--sec-font-color);
    margin: $space-8 $space-0 $space-4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    @media (max-width: 639px) {
      font-size: clamp(0.9rem, 4vw, 1.2rem);
    }
  }
  &__of {
    font-size: 0.85rem;
    color: var(--font-color);
  }
  &__sub {
    font-size: 0.78rem;
    color: var(--font-color);
  }
}

// layout
.np-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: $space-16;

  @media (min-width: 1100px) {
    grid-template-columns: minmax(0, 1fr) 360px;
    align-items: start;
  }
}
.np-main,
.np-side {
  display: flex;
  flex-direction: column;
  gap: $space-16;
  min-width: 0;
}

// bond composition
.comp-bar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: 999px;
  overflow: hidden;
  background: $track-bg;

  &__seg {
    min-width: 2px;
    height: 100%;
    &:hover {
      filter: brightness(1.2);
    }
  }
}
.comp-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8 $space-16;
  margin-top: $space-12;
  font-size: 0.78rem;

  > span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
  b {
    color: var(--sec-font-color);
  }
}

// providers
.np-head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
  align-items: center;
}
.np-tabs {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;

  button {
    appearance: none;
    border: 0;
    border-radius: $radius-sm;
    padding: $space-6 $space-10;
    background: transparent;
    color: var(--sec-font-color);
    font: inherit;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;

    span {
      color: var(--font-color);
      font-weight: 500;
    }
    &.active {
      background: $chip-bg;
    }
    &:focus-visible {
      outline: 2px solid var(--primary-color);
    }
  }
}
.np-search {
  display: flex;
  align-items: center;
  gap: $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-8 $space-12;
  min-width: 200px;

  &__icon {
    width: 13px;
    height: 13px;
    fill: var(--font-color);
    flex-shrink: 0;
  }
  input {
    background: transparent;
    border: 0;
    outline: none;
    padding: 0;
    margin: 0;
    height: auto;
    min-height: 0;
    box-shadow: none;
    color: var(--sec-font-color);
    font: inherit;
    font-size: 0.85rem;
    width: 100%;
  }
  &:focus-within {
    border-color: var(--primary-color);
  }
}
.np-table-wrap {
  overflow-x: auto;
}
.np-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;

  th {
    text-align: left;
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--font-color);
    padding: $space-10 $space-12;
    border-top: 1px solid var(--border-color);
    border-bottom: 1px solid var(--border-color);
    white-space: nowrap;
  }
  td {
    padding: $space-8 $space-12;
    border-bottom: 1px solid var(--border-color);
    white-space: nowrap;
    color: var(--sec-font-color);
  }
  tbody tr:last-child td {
    border-bottom: none;
  }
  tbody tr:hover td {
    background: $row-hover-bg;
  }
  .num {
    text-align: center;
    width: 3rem;
  }
  .right {
    text-align: right;
  }
  th:first-child,
  td:first-child {
    padding-left: $space-20;
  }
  th:last-child,
  td:last-child {
    padding-right: $space-20;
  }
}
.provider-cell {
  display: inline-flex;
  align-items: center;
  gap: $space-8;

  a {
    color: var(--primary-color);
    text-decoration: none;
  }
}
.op-badge {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 1px $space-6;
  border-radius: $radius-sm;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 14%, transparent);
}
.share-cell {
  display: flex;
  align-items: center;
  gap: $space-8;
  font-size: 0.8rem;
}
.share-bar {
  width: 90px;
  height: 4px;
  border-radius: 999px;
  background: $track-bg;
  overflow: hidden;
  div {
    height: 100%;
    border-radius: 999px;
  }
}
.rw-badge {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 600;
  padding: 2px $space-8;
  border-radius: $radius-sm;
  cursor: default;

  &.compound {
    color: var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 14%, transparent);
  }
  &.wallet {
    color: #5b9cf6;
    background: color-mix(in srgb, #5b9cf6 16%, transparent);
  }
  &.idle {
    color: var(--font-color);
    background: $chip-bg;
  }
}

// chain sync
.sync-pill {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 2px $space-8;
  border-radius: 999px;
  color: var(--warning-color);
  background: color-mix(in srgb, var(--warning-color) 14%, transparent);

  &.ok {
    color: var(--primary-color);
    background: color-mix(in srgb, var(--primary-color) 14%, transparent);
  }
}
.sync-list {
  padding: $space-4 $space-20;
}
.sync-row {
  display: grid;
  grid-template-columns: 3.5rem 1fr auto;
  align-items: center;
  gap: $space-12;
  padding: $space-8 $space-0;
  border-bottom: 1px solid var(--divider-color);
  font-size: 0.8rem;

  &:last-child {
    border-bottom: none;
  }
  &__name {
    font-weight: 700;
    color: var(--sec-font-color);
  }
  &__bar {
    height: 4px;
    border-radius: 999px;
    background: $track-bg;
    overflow: hidden;
    div {
      height: 100%;
      border-radius: 999px;
      &.bad {
        background: #f87171;
      }
      &.warn {
        background: #fbbf24;
      }
      &.minor {
        background: var(--font-color);
      }
    }
  }
  &__val {
    text-align: right;
    min-width: 5.5rem;
    font-weight: 600;
    &.ok {
      color: var(--primary-color);
    }
    &.bad {
      color: #f87171;
    }
    &.warn {
      color: #fbbf24;
    }
    &.minor,
    &.none {
      color: var(--sec-font-color);
    }
  }
}
.sync-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6 $space-12;
  padding: $space-12 $space-20;
  border-top: 1px solid var(--border-color);
  font-size: 0.75rem;
  color: var(--font-color);

  &__item {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
  &__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    &.ok {
      background: var(--primary-color);
    }
    &.minor {
      background: var(--font-color);
    }
    &.warn {
      background: #fbbf24;
    }
    &.bad {
      background: #f87171;
    }
  }
}
.sync-checks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-6;
  padding: $space-12 $space-20 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: 0.8rem;
}
.check-badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 2px $space-8;
  border-radius: $radius-sm;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 14%, transparent);
  text-decoration: none;

  &.bad {
    color: #f87171;
    background: color-mix(in srgb, #f87171 14%, transparent);
  }
}
a.check-badge:hover {
  text-decoration: underline;
}

// operator / vault
.kv-list {
  display: flex;
  flex-direction: column;
  gap: $space-12;
  padding: $space-16 $space-20;
}
.kv {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: $space-12;
  font-size: 0.9rem;
  color: var(--sec-font-color);
}
.np-link {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  font-size: 0.875rem;
  margin-top: $space-4;
  text-decoration: none;

  &__icon {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
}
.vault-id {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
}
.key-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $space-6;
  width: 100%;
}
.key-chip {
  text-align: center;
  font-size: 0.75rem;
  padding: $space-4;
  border: 1px solid var(--border-color);
  border-radius: $radius-sm;
  color: var(--font-color);
  cursor: default;
}

// votes
.np-votes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: $space-8;
  padding: $space-0 $space-20 $space-16;
}
.np-vote {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-10 $space-12;
  word-break: break-all;

  .small {
    display: flex;
    gap: $space-6;
  }
}

// banners
.maintenance-banner {
  background-color: rgba(246, 198, 122, 0.2);
  border: 2px solid #f9b343;
  border-radius: 0.5rem;
  margin: $space-0 $space-8;
  padding: 10px 15px;

  .maintenance-content {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--sec-font-color);

    .maintenance-icon {
      width: 24px;
      height: 24px;
      fill: #f9a51e;
      flex-shrink: 0;
    }
    .maintenance-text {
      font-weight: 600;
      font-size: 14px;
    }
  }
}

.jail-banner {
  background: rgba(246, 122, 122, 0.2);
  border: 1px solid var(--red);
  border-radius: 0.5rem;
  margin: $space-0 $space-8;
  padding: 10px 15px;

  .jail-content {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--sec-font-color);

    .jail-icon {
      width: 24px;
      height: 24px;
      fill: var(--red);
      flex-shrink: 0;
    }

    .jail-text {
      font-weight: 500;
      font-size: 12px;
      flex-grow: 1;

      @include lg {
        font-size: 14px;
        font-weight: 600;
      }
    }

    .jail-details {
      background: rgba(197, 48, 48, 0.15);
      color: var(--sec-font-color);
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 8px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border: 1px solid rgba(197, 48, 48, 0.2);

      @include lg {
        font-size: 12px;
      }
    }
  }
}

.leave-banner {
  background-color: rgba(122, 205, 246, 0.2);
  border: 2px solid var(--highlight);
  border-radius: 0.5rem;
  margin: $space-0 $space-8;
  padding: 10px 15px;

  .leave-content {
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--sec-font-color);

    .leave-icon {
      width: 24px;
      height: 24px;
      fill: var(--highlight);
      flex-shrink: 0;
    }
    .leave-text {
      font-weight: 600;
      font-size: 14px;
    }
  }
}
</style>
