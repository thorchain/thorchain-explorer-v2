<template>
  <Page class="ov-page va-page" :aria-busy="String(!loaded)">
    <div class="ov-title">
      <div>
        <h1>Vaults</h1>
        <p>
          Asgard vaults hold every asset on THORChain. Each one is a key shared
          by its node members.
        </p>
      </div>
      <span v-if="height" class="ov-live">
        <i />Live · block <b class="mono">{{ count(height) }}</b>
        <span class="faint">· <updated-ago :time="updatedAt" /></span>
      </span>
    </div>

    <p v-if="loaded && !rows.length" class="ov-card ov-empty">
      Vaults are unavailable right now.
    </p>
    <template v-else>
      <section class="ov-cells va-stats">
        <div
          v-for="s in stats"
          :key="s.label"
          :class="{ 'va-stats__busy': s.busy }"
        >
          <span class="label">{{ s.label }}</span>
          <span :class="['ov-value', 'mono', { warn: s.busy }]">
            <i v-if="pending(s.value)" class="sk" style="width: 6rem" />
            <template v-else>
              {{ s.value === null ? '—' : s.value }}
              <small v-if="s.unit && s.value !== null" class="unit">{{
                s.unit
              }}</small>
            </template>
          </span>
          <span class="label">
            <template v-for="(part, i) in s.note">
              <b
                v-if="part.value"
                :key="i"
                :class="['mono', 'va-figure', part.tone]"
                >{{ part.value }}</b
              >
              <template v-else>{{ part }}</template>
            </template>
          </span>
        </div>
      </section>

      <!-- Active and retiring vaults -->
      <section class="ov-card va-card">
        <div class="va-head">
          <span class="va-tile good"><shield-icon /></span>
          <div>
            <h2>
              Active vaults
              <span v-if="loaded" class="mono va-count">{{
                active.length
              }}</span>
              <span v-if="retiring.length" class="va-pill warn">
                {{ retiring.length }} retiring
              </span>
            </h2>
            <p v-if="activeSince" class="label">
              Active since block
              <nuxt-link class="va-link2 mono" :to="`/block/${activeSince}`">{{
                count(activeSince)
              }}</nuxt-link>
              · {{ ago(activeSince) }} ·
              <nuxt-link class="ov-link va-churn" to="/network#churn">{{
                churnText
              }}</nuxt-link>
            </p>
            <i v-else class="sk" style="width: 14rem" />
          </div>
          <div class="ov-legend label">
            <span><i class="va-key-line" />Bond (100%)</span>
            <span><i class="swatch good" />Under bond</span>
            <span><i class="swatch warn" />100–120%</span>
            <span><i class="swatch bad" />Over 120%</span>
          </div>
        </div>
        <div class="va-scroll">
          <table class="va-active">
            <thead>
              <tr>
                <th scope="col">Vault</th>
                <th scope="col">Assets vs bond</th>
                <th scope="col" class="num">Holds</th>
                <th scope="col" class="num">Bonded</th>
                <th scope="col" class="num">Ins / outs</th>
                <th scope="col" class="num">Queued</th>
              </tr>
            </thead>
            <tbody v-if="!loaded">
              <tr v-for="i in 5" :key="i">
                <td colspan="6"><i class="sk" style="width: 100%" /></td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr v-for="r in live" :key="r.key">
                <th scope="row">
                  <span class="va-vault">
                    <color-hash :name="r.key" />
                    <nuxt-link
                      v-tooltip="r.key"
                      class="ov-link mono"
                      :to="`/address/${r.address}`"
                      >{{ vaultKey(r.key) }}</nuxt-link
                    >
                    <button
                      type="button"
                      :class="['va-copy', { done: copied === r.key }]"
                      :aria-label="
                        copied === r.key ? 'Copied' : 'Copy vault public key'
                      "
                      @click="copyKey(r.key)"
                    >
                      <check-icon v-if="copied === r.key" />
                      <copy-icon v-else />
                    </button>
                    <span v-if="r.status === 'retiring'" class="va-pill warn"
                      >Retiring</span
                    >
                  </span>
                </th>
                <td class="va-risk-cell">
                  <i v-if="pending(r.ratio)" class="sk" style="width: 100%" />
                  <div
                    v-else
                    v-tooltip="riskTooltip(r)"
                    :class="['va-risk', tone(r.ratio)]"
                  >
                    <span class="va-track" aria-hidden="true">
                      <i :style="{ width: barWidth(r.ratio) }" />
                      <s />
                    </span>
                    <b class="mono">{{ pct(r.ratio) }}</b>
                  </div>
                </td>
                <td class="num mono" data-label="Holds">
                  <i v-if="pending(r.holds)" class="sk" style="width: 4rem" />
                  <template v-else>
                    <b>{{ compact(r.holds) }}</b>
                    <small class="unit">RUNE</small>
                    <small class="sub">{{ usd(r.holds) }}</small>
                  </template>
                </td>
                <td class="num mono" data-label="Bonded">
                  <i v-if="pending(r.bond)" class="sk" style="width: 4rem" />
                  <template v-else>
                    {{ compact(r.bond) }} <small class="unit">RUNE</small>
                    <small class="sub">{{ r.members.length }} nodes</small>
                  </template>
                </td>
                <td class="num mono" data-label="Ins / outs">
                  {{ count(r.ins) }} / {{ count(r.outs) }}
                </td>
                <td class="num mono" data-label="Queued">
                  <i
                    v-if="pending(queue && r.queued)"
                    class="sk"
                    style="width: 3rem"
                  />
                  <template v-else-if="!queue">—</template>
                  <span v-else-if="!r.queued" class="faint">0</span>
                  <template v-else>
                    <span :class="{ 'va-busy': r.queued.count > busyVault }">{{
                      count(r.queued.count)
                    }}</span>
                    <small class="sub">{{ queuedValue(r.queued) }}</small>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="label va-foot">
          Over 100% means a vault holds more than its members bonded. New
          deposits usually go to the vault with the most room.
        </p>
      </section>

      <!-- Chains against vaults -->
      <section v-if="!loaded || live.length" class="ov-card va-card">
        <div class="va-head">
          <span class="va-tile info"><grid-icon /></span>
          <div>
            <h2>Where each chain’s funds sit</h2>
            <p class="label">
              Value in RUNE · shade = share of that chain’s total
            </p>
          </div>
          <p v-if="warning" class="va-callout">
            <b>
              {{ warning.chain }} is concentrated in 2 of
              {{ live.length }} vaults.
            </b>
            <span class="mono">{{ pct(warning.topShare) }}</span> of it is in
            {{ warning.top.map(shortKey).join(' and ') }}.
          </p>
        </div>
        <div class="va-scroll">
          <table class="va-grid">
            <thead>
              <tr>
                <th scope="col">Chain</th>
                <th v-for="r in live" :key="r.key" scope="col">
                  <span class="va-vault">
                    <color-hash :name="r.key" />
                    <span class="mono">{{ shortKey(r.key) }}</span>
                  </span>
                </th>
                <th scope="col" class="num">Total</th>
                <th scope="col" class="num">In top 2 vaults</th>
              </tr>
            </thead>
            <tbody v-if="grid.length">
              <tr v-for="c in grid" :key="c.chain">
                <th scope="row">
                  <span class="va-chain">
                    <asset-icon
                      :asset="baseChainAsset(c.chain)"
                      :chain="false"
                      height="1.125rem"
                    />{{ c.chain }}
                  </span>
                </th>
                <td v-for="cell in c.cells" :key="cell.key">
                  <span v-if="!cell.value" class="va-cell faint">—</span>
                  <span
                    v-else
                    v-tooltip="cellTooltip(c.chain, cell)"
                    :class="['va-cell', 'mono', { most: cell.share >= 0.4 }]"
                    :style="{ '--shade': `${6 + 50 * cell.share}%` }"
                    >{{ compact(cell.value) }}</span
                  >
                </td>
                <td class="num mono">
                  <b>{{ compact(c.total) }}</b>
                </td>
                <td
                  :class="[
                    'num',
                    'mono',
                    'va-top',
                    { 'va-busy': isConcentrated(c.topShare) },
                  ]"
                >
                  {{ pct(c.topShare) }}
                </td>
              </tr>
              <tr class="va-sum">
                <th scope="row">All chains</th>
                <td v-for="r in live" :key="r.key" class="mono">
                  <b>{{ compact(r.holds) }}</b>
                </td>
                <td class="num mono">
                  <b>{{ compact(totals.holds) }}</b>
                </td>
                <td />
              </tr>
            </tbody>
            <tbody v-else-if="pending(null)">
              <tr v-for="i in 8" :key="i">
                <td :colspan="live.length + 3">
                  <i class="sk" style="width: 100%" />
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr>
                <td :colspan="live.length + 3" class="ov-empty">
                  Pool prices are unavailable right now.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="unpricedText" class="label va-foot">
          Excludes assets without a pool price ({{ unpricedText }} per vault).
          Open a vault for its full holdings.
        </p>
      </section>

      <!-- Retired vaults -->
      <section v-if="retired.length" class="ov-card va-card">
        <div class="va-head">
          <span class="va-tile"><archive-icon /></span>
          <div>
            <h2>
              Retired vaults
              <span class="mono va-count">{{ retired.length }}</span>
            </h2>
            <p class="label">
              Replaced at a churn.
              <template v-if="retiredStatus.tone === 'good'">
                All funds moved to the active vaults.
              </template>
            </p>
          </div>
          <span :class="['va-status', retiredStatus.tone]">
            <i />{{ retiredStatus.text }}
          </span>
        </div>
        <div class="va-scroll">
          <table class="va-retired">
            <thead>
              <tr>
                <th scope="col">Vault</th>
                <th scope="col" class="num">Members</th>
                <th scope="col" class="num">Ins / outs</th>
                <th scope="col" class="num">Created</th>
                <th scope="col" class="num">Retired</th>
                <th scope="col" class="num">Holds</th>
              </tr>
            </thead>
            <tbody id="retired-vaults">
              <tr v-for="r in shownRetired" :key="r.key">
                <th scope="row">
                  <span class="va-vault">
                    <color-hash :name="r.key" />
                    <nuxt-link
                      v-tooltip="r.key"
                      class="ov-link mono"
                      :to="`/address/${r.address}`"
                      >{{ vaultKey(r.key) }}</nuxt-link
                    >
                  </span>
                </th>
                <td class="num mono" data-label="Members">
                  {{ r.members.length }}
                </td>
                <td class="num mono" data-label="Ins / outs">
                  {{ count(r.ins) }} / {{ count(r.outs) }}
                </td>
                <td class="num mono" data-label="Created">
                  <nuxt-link class="va-link2" :to="`/block/${r.created}`">{{
                    count(r.created)
                  }}</nuxt-link>
                </td>
                <td class="num mono" data-label="Retired">
                  <nuxt-link class="va-link2" :to="`/block/${r.since}`">{{
                    count(r.since)
                  }}</nuxt-link>
                  <small class="sub">{{ ago(r.since) }}</small>
                </td>
                <td class="num mono" data-label="Holds">
                  <span v-if="r.empty" class="va-pill">Empty</span>
                  <span v-else-if="!r.holds" class="va-pill warn">
                    No price
                  </span>
                  <template v-else>
                    {{ compact(r.holds) }} <small class="unit">RUNE</small>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="label va-foot">
          <span>
            Showing {{ showAll ? 'all' : `${shownRetired.length} of` }}
            {{ retired.length }} · newest first
          </span>
          <button
            v-if="retired.length > retiredShown"
            type="button"
            class="va-btn"
            :aria-expanded="String(showAll)"
            aria-controls="retired-vaults"
            @click="showAll = !showAll"
          >
            {{ showAll ? 'Show fewer' : `Show all ${retired.length}` }}
          </button>
        </div>
      </section>
    </template>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import ShieldIcon from '~/assets/images/shield.svg?inline'
import GridIcon from '~/assets/images/apps-unselected.svg?inline'
import ArchiveIcon from '~/assets/images/safe.svg?inline'
import CopyIcon from '~/assets/images/clone.svg?inline'
import CheckIcon from '~/assets/images/check.svg?inline'
import { compactNumber } from '~/utils'
import { SECONDS_PER_BLOCK, churnState, plural } from '~/utils/networkOverview'
import {
  BAR_SCALE,
  BUSY_VAULT,
  chainGrid,
  concentratedChain,
  isConcentrated,
  queueByVault,
  riskTone,
  runePrices,
  vaultRows,
  vaultTotals,
} from '~/utils/vaultsOverview'

const REFRESH_MS = 60000
// Pools and nodes come from the layout, which doesn't say when they fail
const GIVE_UP_MS = 20000
const RETIRED_SHOWN = 5

const CHURN_TEXT = {
  paused: 'Churning paused',
  migrating: 'Vault migration in progress',
  keygen: 'Churn due',
}

export default {
  components: { ShieldIcon, GridIcon, ArchiveIcon, CopyIcon, CheckIcon },
  data() {
    return {
      loaded: false,
      // whatever is still missing by now isn't coming
      gaveUp: false,
      vaults: undefined,
      outbounds: undefined,
      mimir: undefined,
      updatedAt: undefined,
      showAll: false,
      copied: null,
      busyVault: BUSY_VAULT,
      retiredShown: RETIRED_SHOWN,
    }
  },
  head: {
    title: 'THORChain Network Explorer | Vaults',
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
      chainsHeight: 'getChainsHeight',
      pools: 'getPools',
      nodes: 'getNodesData',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    prices() {
      return runePrices(this.pools)
    },
    rows() {
      return vaultRows(this.vaults, { prices: this.prices, nodes: this.nodes })
    },
    queue() {
      return queueByVault(this.outbounds, this.prices)
    },
    active() {
      return this.rows.filter((r) => r.status === 'active')
    },
    retiring() {
      return this.rows.filter((r) => r.status === 'retiring')
    },
    // Vaults in use: retiring ones hold funds until their migration ends
    live() {
      return [...this.active, ...this.retiring].map((r) => ({
        ...r,
        queued: this.queue?.vaults[r.key],
      }))
    },
    retired() {
      return this.rows
        .filter((r) => r.status === 'retired')
        .sort((a, b) => b.since - a.since)
    },
    shownRetired() {
      return this.showAll ? this.retired : this.retired.slice(0, RETIRED_SHOWN)
    },
    retiredStatus() {
      if (this.retiring.length) {
        return { tone: 'warn', text: `${this.retiring.length} still migrating` }
      }
      const holding = this.retired.filter((r) => !r.empty).length
      return holding
        ? { tone: 'warn', text: `${holding} still holding funds` }
        : { tone: 'good', text: `All ${this.retired.length} empty` }
    },
    activeSince() {
      return Math.max(0, ...this.active.map((r) => r.since))
    },
    churnText() {
      const state = churnState({
        mimir: this.mimir,
        height: this.height,
        lastChurnHeight: this.activeSince,
        migrating: this.retiring.length > 0,
      })
      return CHURN_TEXT[state] ?? 'Churn on Network'
    },
    totals() {
      return vaultTotals(this.rows, this.nodes)
    },
    grid() {
      return this.prices ? chainGrid(this.live) : []
    },
    // While funds are moving between vaults their split is temporary
    warning() {
      return this.retiring.length ? null : concentratedChain(this.grid)
    },
    unpricedText() {
      const counts = this.live.map((r) => r.unpriced)
      const max = Math.max(0, ...counts)
      if (!this.prices || !max) return ''
      const min = Math.min(...counts)
      return min === max ? `${max}` : `${min}–${max}`
    },
    stats() {
      const t = this.totals
      const known = (value, format) => (value === null ? null : format(value))
      return [
        {
          label: 'Vault assets',
          value: known(t.holds, this.compact),
          unit: 'RUNE',
          note:
            t.holds === null
              ? []
              : [`${this.usd(t.holds)} · ${plural(t.chains, 'chain')}`],
        },
        {
          label: 'Bonded by members',
          value: known(t.bond, this.compact),
          unit: 'RUNE',
          note:
            t.bond === null
              ? []
              : [`${this.usd(t.bond)} · ${plural(t.members, 'node')}`],
        },
        {
          label: 'Assets ÷ bond',
          value: known(t.ratio, this.pct),
          note:
            t.min === null
              ? []
              : [
                  'Per vault ',
                  { value: this.pct(t.min) },
                  ' to ',
                  // green needs no attention here, so only risk is coloured
                  {
                    value: this.pct(t.max),
                    tone: t.max > 1 ? this.tone(t.max) : '',
                  },
                ],
        },
        {
          label: 'Ins / outs',
          value: this.active.length
            ? `${this.count(t.ins)} / ${this.count(t.outs)}`
            : null,
          note: this.active.length ? ['Since the last churn'] : [],
        },
        this.queueStat,
      ]
    },
    queueStat() {
      const q = this.queue
      const stat = { label: 'Outbound queue', value: null, note: [] }
      if (!q) return stat
      stat.value = this.count(q.count)
      stat.unit = q.count === 1 ? 'tx' : 'txs'
      stat.busy = q.busy
      if (q.busiest) {
        const { key, count, chain, only } = q.busiest
        const on = ` on ${this.shortKey(key)}`
        const mostly = only ? 'all' : 'mostly'
        stat.note = [
          { value: this.count(count), tone: q.busy ? 'warn' : '' },
          chain ? `${on}, ${mostly} ${chain}` : on,
        ]
      } else {
        stat.note = [
          q.count
            ? `Spread across ${plural(q.spread, 'vault')}`
            : 'Nothing waiting',
        ]
      }
      return stat
    },
  },
  mounted() {
    this.refresh()
    this.load('mimir', this.$api.getMimir())
    this.interval = setInterval(() => {
      if (!document.hidden) this.refresh()
    }, REFRESH_MS)
    this.giveUpTimer = setTimeout(() => (this.gaveUp = true), GIVE_UP_MS)
  },
  beforeDestroy() {
    clearInterval(this.interval)
    clearTimeout(this.giveUpTimer)
    clearTimeout(this.copyTimer)
  },
  methods: {
    isConcentrated,
    // Keeps the last data when a refresh fails
    async load(field, request) {
      try {
        const { data } = await request
        this[field] = data ?? []
        return true
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
        return false
      }
    },
    async refresh() {
      const results = await Promise.all([
        this.load('vaults', this.$api.getAsgard()).then((ok) => {
          this.loaded = true
          return ok
        }),
        this.load('outbounds', this.$api.getOutbound()),
      ])
      if (results.every(Boolean)) this.updatedAt = Date.now()
    },
    pending(value) {
      return !this.gaveUp && (value === null || !this.loaded)
    },
    count(value) {
      return value.toLocaleString('en-US')
    },
    compact(value) {
      if (value === null) return '—'
      return value > 0 && value < 1 ? '<1' : compactNumber(value)
    },
    usd(rune) {
      if (rune === null || !this.runePrice) return ''
      return `≈ $${compactNumber(rune * this.runePrice)}`
    },
    pct(share) {
      if (share === null) return '—'
      if (share > 0 && share < 0.005) return '<1%'
      return `${Math.round(share * 100)}%`
    },
    tone(ratio) {
      return riskTone(ratio)
    },
    barWidth(ratio) {
      return `${Math.min(1, (ratio ?? 0) / BAR_SCALE) * 100}%`
    },
    rune(value) {
      return value === null ? '—' : this.count(Math.round(value))
    },
    riskTooltip({ holds, bond }) {
      return `Holds ${this.rune(holds)} RUNE against ${this.rune(bond)} RUNE bonded`
    },
    cellTooltip(chain, { value, share }) {
      return `${chain} in this vault: ${this.rune(value)} RUNE, ${this.pct(share)} of all ${chain}`
    },
    queuedValue({ value, unpriced }) {
      if (!value) return unpriced ? 'No price' : ''
      return `${this.compact(value)} RUNE`
    },
    ago(block) {
      if (!this.height) return ''
      const hours =
        (Math.max(0, this.height - block) * SECONDS_PER_BLOCK) / 3600
      if (hours < 1) return 'under an hour ago'
      return hours < 48
        ? `${plural(Math.floor(hours), 'hour')} ago`
        : `${Math.round(hours / 24)} days ago`
    },
    shortKey(key) {
      return `…${key.slice(-6)}`
    },
    vaultKey(key) {
      return `${key.slice(0, 7)}${this.shortKey(key)}`
    },
    async copyKey(key) {
      try {
        await navigator.clipboard.writeText(key)
      } catch (error) {
        console.warn('Could not copy the public key:', error)
        return
      }
      this.copied = key
      clearTimeout(this.copyTimer)
      this.copyTimer = setTimeout(() => (this.copied = null), 2000)
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.warn {
  --tone: var(--hue-amber);
}
.bad {
  --tone: var(--hue-red);
}

small {
  font-size: 11px;
  font-weight: 400;
  color: var(--font-color);
}
.unit {
  margin-left: -$space-4;
  font-family: Montserrat, sans-serif;
}
.sub {
  display: block;
}

.va-stats {
  grid-template-columns: repeat(5, minmax(0, 1fr));
  border-radius: $radius-2lg;

  > div {
    padding: $space-14 $space-16;
  }
  .ov-value {
    font-size: 22px;
    line-height: 1.25;
  }
  .va-stats__busy {
    background: color-mix(in srgb, var(--hue-amber) 7%, var(--card-bg-color));
  }
  @media (max-width: 1150px) {
    grid-template-columns: repeat(6, minmax(0, 1fr));

    > div {
      grid-column: span 2;
    }
    > :nth-child(n + 4) {
      grid-column: span 3;
    }
  }
  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    > div,
    > :nth-child(n + 4) {
      grid-column: span 1;
    }
    > :nth-child(n + 4) {
      grid-column: 1 / -1;
    }
    > :nth-child(3) {
      grid-column: 1 / -1;
    }
  }
}
.va-figure {
  font-weight: 500;
  color: var(--tone, var(--sec-font-color));
}

.va-card {
  gap: 0;
  padding: 0;
  overflow: hidden;
}
.va-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-12;
  padding: $space-16 $space-18;
  border-bottom: 1px solid var(--border-color);

  // the text takes the free space, which puts the key on the right
  > div:not(.ov-legend) {
    display: flex;
    flex: 1 1 18rem;
    flex-direction: column;
    gap: $space-3;
  }
}
.va-tile {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: $radius-lg;
  background: color-mix(
    in srgb,
    var(--tone, var(--font-color)) 15%,
    transparent
  );

  svg {
    width: 16px;
    height: 16px;
    fill: var(--tone, var(--font-color));
  }
}
.va-count {
  font-size: $font-size-s;
  font-weight: 500;
  color: var(--font-color);
}
.va-link2 {
  color: var(--sec-font-color);
  text-decoration: none;

  &:hover {
    color: var(--primary-color);
    text-decoration: underline;
  }
}
.va-churn {
  font-size: inherit;
}
.va-key-line {
  width: 2px;
  height: 12px;
  background: var(--sec-font-color);
}
.swatch {
  background: var(--tone);
}
.va-pill {
  padding: 2px $space-8;
  border-radius: $radius-full;
  background: color-mix(
    in srgb,
    var(--tone, var(--font-color)) 14%,
    transparent
  );
  color: var(--tone, var(--font-color));
  font-family: Montserrat, sans-serif;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.va-callout {
  padding: $space-8 $space-12;
  border: 1px solid color-mix(in srgb, var(--hue-amber) 30%, transparent);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--hue-amber) 7%, transparent);
  font-size: $font-size-s;

  b {
    font-weight: 600;
    color: var(--hue-amber);
  }
}
.va-status {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  font-size: $font-size-s;
  color: var(--tone);

  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--tone);
  }
}
.va-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: $space-8;
  padding: $space-10 $space-18;
  border-top: 1px solid var(--border-color);
}
.va-btn {
  min-height: 32px;
  padding: $space-0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: none;
  color: var(--sec-font-color);
  font: inherit;
  cursor: pointer;

  &:hover {
    border-color: var(--text-faint-color);
  }
}

.va-scroll {
  overflow-x: auto;
}
table {
  width: 100%;
  min-width: 760px;
  border-collapse: collapse;
  font-size: $font-size-s;
}
.va-active {
  min-width: 960px;
}
th,
td {
  padding: $space-10;
  text-align: left;
  font-weight: 400;
  color: var(--sec-font-color);

  &:first-child {
    padding-left: $space-18;
  }
  &:last-child {
    padding-right: $space-18;
  }
}
td b {
  font-weight: 600;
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
}
.num {
  text-align: right;
  white-space: nowrap;
}
.va-busy {
  font-weight: 600;
  color: var(--hue-amber);
}

.va-vault {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  white-space: nowrap;

  .color-hash {
    flex: none;
  }
}
.va-copy {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: -$space-4;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;

  svg {
    width: 14px;
    height: 14px;
    fill: var(--text-faint-color);
  }
  &:hover svg,
  &.done svg {
    fill: var(--primary-color);
  }
}

.va-risk-cell {
  width: 34%;
}
.va-risk {
  display: flex;
  align-items: center;
  gap: $space-12;

  b {
    min-width: 3.2rem;
    text-align: right;
    font-size: 15px;
    font-weight: 700;
    color: var(--tone, var(--font-color));
  }
}
.va-track {
  position: relative;
  flex: 1;
  height: 12px;
  border-radius: $radius-full;
  background: var(--surface-4-color);

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--tone);
  }
  // the bond: 100% on a bar that runs to 140%
  s {
    position: absolute;
    top: -4px;
    bottom: -4px;
    left: calc(100% / 1.4 - 1px);
    width: 2px;
    border-radius: 1px;
    background: var(--sec-font-color);
  }
}

.va-grid {
  min-width: 900px;

  thead th:not(:first-child, .num),
  .va-sum td:not(.num) {
    text-align: center;
  }
  thead .mono {
    letter-spacing: 0;
    text-transform: none;
  }
  tbody tr:not(.va-sum) td:not(.num, [colspan]) {
    padding: 2px;
  }
  // chain names stay in view while the vaults scroll
  tr > :first-child:not([colspan]) {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--card-bg-color);
  }
}
.va-chain {
  display: inline-flex;
  align-items: center;
  font-weight: 500;
}
.va-cell {
  display: block;
  padding: $space-8 $space-6;
  border-radius: $radius-md;
  text-align: center;

  &:not(.faint) {
    background: color-mix(
      in srgb,
      var(--primary-color) var(--shade),
      transparent
    );
  }
  &.most {
    font-weight: 600;
  }
}
.va-top:not(.va-busy) {
  color: var(--font-color);
}
.va-sum th {
  font-weight: 600;
}

// Phones: each vault becomes a card, with column names beside the values. The
// grid keeps its shape and scrolls sideways.
@media (max-width: 640px) {
  .va-callout {
    width: 100%;
  }
  .va-btn {
    min-height: 44px;
  }
  .va-active,
  .va-retired {
    display: block;
    min-width: 0;

    thead {
      display: none;
    }
    tbody {
      display: block;
    }
    tr {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: $space-10 $space-12;
      padding: $space-12 $space-14;
      border-color: var(--border-color);
    }
    tr:first-child {
      border-top: 0;
    }
    th,
    td {
      width: auto;
      padding: 0;
      text-align: left;
    }
    th,
    .va-risk-cell,
    [colspan] {
      grid-column: 1 / -1;
    }
    td[data-label]::before {
      content: attr(data-label);
      display: block;
      margin-bottom: $space-2;
      font-family: Montserrat, sans-serif;
      font-size: 11px;
      color: var(--font-color);
    }
  }
  .va-copy {
    width: 44px;
    height: 44px;
    margin: -$space-10 -$space-8;
  }
}
</style>
