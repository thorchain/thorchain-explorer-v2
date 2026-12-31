<template>
  <div class="vault-view">
    <!-- No QR code: funds sent straight to a vault without a memo are lost -->
    <identity-card
      :address="address"
      title="Asgard vault"
      :qr="false"
      :total="pools ? totalValue : null"
      total-label="Vault value"
      :total-note="
        unpricedCount ? `Without ${unpricedCount} unpriced assets` : ''
      "
      :cells="cells"
    >
      <template #avatar>
        <span class="badge" aria-hidden="true">AV</span>
      </template>
      <template #chips>
        <span class="status" :class="statusLabel.toLowerCase()">
          {{ statusLabel }}
        </span>
        <button
          v-for="p in panels"
          :key="p.key"
          type="button"
          class="chip-button"
          :aria-expanded="String(panel === p.key)"
          @click="togglePanel(p.key)"
        >
          {{ p.text }}
          <span class="caret" :class="{ open: panel === p.key }" />
        </button>
      </template>
      <template #details>
        <div class="pubkey">
          Public key
          <span v-tooltip="vault.pub_key" class="mono">
            {{ short(vault.pub_key, 14, 6) }}
          </span>
          <Copy :str-copy="vault.pub_key" size="small" />
        </div>
      </template>
    </identity-card>

    <section v-if="panel === 'members'" class="section">
      <div class="section-head">
        <h2>Node members</h2>
        <nuxt-link
          :to="{ path: '/nodes', query: { search: thorAddress } }"
          class="link hint"
        >
          View on the Nodes page
        </nuxt-link>
      </div>
      <div class="panel">
        <nuxt-link
          v-for="n in memberNodes"
          :key="n"
          :to="`/node/${n}`"
          class="panel__item mono"
        >
          {{ short(n, 8, 6) }}
        </nuxt-link>
        <span v-if="!memberNodes.length" class="hint">
          {{ nodes ? 'No node members found' : 'Loading node members…' }}
        </span>
      </div>
    </section>

    <section v-else-if="panel === 'routers'" class="section">
      <div class="section-head">
        <h2>Routers</h2>
      </div>
      <div class="panel">
        <nuxt-link
          v-for="r in vault.routers"
          :key="r.chain"
          :to="`/address/${r.router}`"
          class="panel__item"
        >
          <asset-icon :asset="baseChainAsset(r.chain)" height="1.2rem" />
          <b>{{ r.chain }}</b>
          <span class="mono">{{ short(r.router, 8, 6) }}</span>
        </nuxt-link>
      </div>
    </section>

    <div class="columns">
      <section class="section">
        <div class="section-head">
          <h2>Holdings by chain</h2>
          <div v-if="groups.length" class="actions">
            <button type="button" class="text-button" @click="setAll(true)">
              Expand all
            </button>
            <button type="button" class="text-button" @click="setAll(false)">
              Collapse all
            </button>
          </div>
        </div>

        <div v-if="totalValue > 0" class="split">
          <div class="split__bar">
            <span
              v-for="g in groups"
              :key="g.chain"
              v-tooltip="`${g.name} ${pct(g.share)}`"
              :style="{ background: g.color, width: g.share + '%' }"
            />
          </div>
          <div class="split__legend">
            <span v-for="g in groups.slice(0, 6)" :key="g.chain">
              <i :style="{ background: g.color }" />
              {{ g.name }}
              <b class="mono">{{ pct(g.share) }}</b>
            </span>
          </div>
        </div>

        <p v-if="!groups.length" class="section-empty">
          This vault holds no assets.
        </p>
        <div v-else>
          <table>
            <thead>
              <tr>
                <th scope="col">Chain · asset</th>
                <th scope="col" class="r wide">Balance</th>
                <th scope="col" class="r wide">Price</th>
                <th scope="col" class="r">Value</th>
                <th scope="col" class="r wide">Share</th>
              </tr>
            </thead>
            <tbody v-for="g in groups" :key="g.chain">
              <tr>
                <th scope="row">
                  <span class="asset">
                    <button
                      type="button"
                      class="toggle"
                      :aria-expanded="String(isOpen(g.chain))"
                      :aria-label="`${g.name} assets`"
                      @click="toggle(g.chain)"
                    >
                      <span class="caret" :class="{ open: isOpen(g.chain) }" />
                    </button>
                    <asset-icon :asset="baseChainAsset(g.chain)" />
                    <span>
                      <b>{{ g.name }}</b>
                      <span class="sub chain-sub">
                        {{ g.assets.length }}
                        {{ g.assets.length === 1 ? 'asset' : 'assets' }}
                        <template v-if="g.address">
                          <span v-tooltip="g.address" class="mono address">
                            {{ short(g.address, 6, 4) }}
                          </span>
                          <Copy :str-copy="g.address" size="small" />
                          <a
                            v-if="g.explorerUrl"
                            v-tooltip="'View on chain explorer'"
                            v-bind="
                              explorerLinkAttrs(g.explorerUrl, 'noopener')
                            "
                            target="_blank"
                            class="external"
                            :aria-label="`View ${g.name} address on its explorer`"
                          >
                            <external-icon aria-hidden="true" />
                          </a>
                        </template>
                      </span>
                    </span>
                  </span>
                </th>
                <td colspan="2" class="wide" />
                <td class="r mono strong">{{ usd0(g.value) }}</td>
                <td class="r mono strong wide">{{ pct(g.share) }}</td>
              </tr>
              <template v-if="isOpen(g.chain)">
                <tr v-for="a in g.assets" :key="a.asset" class="asset-row">
                  <th scope="row">
                    <span class="asset">
                      <asset-icon :asset="a.asset" height="1.3rem" />
                      <span>
                        <nuxt-link :to="`/pool/${a.asset}`" class="link">
                          {{ a.ticker }}
                        </nuxt-link>
                        <span
                          v-tooltip="a.contract"
                          class="sub wide-block mono"
                        >
                          {{ a.contract ? short(a.contract, 6, 4) : 'Native' }}
                        </span>
                        <span class="sub narrow-block mono">
                          {{ a.balance | number('0,0.0000') }}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td class="r mono wide">
                    {{ a.balance | number('0,0.0000') }}
                  </td>
                  <td class="r mono wide price">
                    {{ a.price ? usdPrice(a.price) : '—' }}
                  </td>
                  <td class="r mono">
                    <template v-if="a.price">{{ usd2(a.value) }}</template>
                    <span v-else class="faint">No price</span>
                  </td>
                  <td class="r mono wide" :class="{ faint: !a.value }">
                    {{ a.price ? pct(a.share) : '—' }}
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <h2>Ongoing outbounds</h2>
          <span class="hint">~6s blocks</span>
        </div>
        <div class="filter">
          <div class="tabs" role="group" aria-label="Outbounds">
            <button
              v-for="f in filters"
              :key="f.key"
              type="button"
              :aria-pressed="String(outFilter === f.key)"
              @click="outFilter = f.key"
            >
              {{ f.key }}
              <span class="mono">{{ f.count }}</span>
            </button>
          </div>
        </div>
        <p v-if="!queueLoaded" class="section-empty">Loading outbounds…</p>
        <p v-else-if="queueFailed" class="section-empty">
          Couldn't load the outbounds.
        </p>
        <p v-else-if="!outbounds.length" class="section-empty">
          No outbounds in this state
        </p>
        <ul v-else class="outs">
          <li v-for="o in outbounds" :key="o.key">
            <div class="out__top">
              <asset-icon :asset="o.asset" />
              <span class="out__amount">
                <span>
                  <b class="mono">{{
                    o.amount | number(o.amount < 100 ? '0,0.0000' : '0,0')
                  }}</b>
                  {{ o.ticker }}
                </span>
                <span v-if="o.usd" class="sub mono">≈ {{ usd0(o.usd) }}</span>
              </span>
              <span class="pill">{{ o.type }}</span>
              <span class="pill" :class="o.status.toLowerCase()">
                {{ o.status }}
              </span>
            </div>
            <div class="out__line">
              <span>
                To
                <a
                  v-if="o.toUrl"
                  v-tooltip="o.to"
                  v-bind="explorerLinkAttrs(o.toUrl, 'noopener')"
                  target="_blank"
                  class="link-2 mono"
                  >{{ short(o.to, 8, 6) }}</a
                >
                <span v-else v-tooltip="o.to" class="mono">{{
                  short(o.to, 8, 6)
                }}</span>
              </span>
              <span>
                In
                <nuxt-link :to="`/tx/${o.inHash}`" class="link mono">{{
                  short(o.inHash, 6, 6)
                }}</nuxt-link>
              </span>
            </div>
            <div v-if="o.status === 'Scheduled'" class="out__line">
              <span>
                Out at <b class="mono">{{ o.height | number('0,0') }}</b>
              </span>
              <span v-if="o.blocksLeft !== undefined">
                <b class="mono">{{ o.blocksLeft | number('0,0') }}</b>
                blocks · {{ eta(o.blocksLeft) }}
              </span>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import IdentityCard from './identityCard.vue'
import {
  assetFromString,
  compactNumber,
  explorerLinkAttrs,
  getExplorerAddressUrl,
} from '~/utils'
import ExternalIcon from '@/assets/images/external.svg?inline'

const QUEUE_POLL_MS = 30000
const BLOCK_SECONDS = 6

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

export default {
  name: 'VaultView',
  components: { ExternalIcon, IdentityCard },
  props: {
    // the one in the URL: any of the vault's chain addresses
    address: { type: String, required: true },
    vault: { type: Object, required: true },
  },
  data() {
    return {
      open: {},
      panel: null,
      outFilter: 'All',
      scheduled: [],
      outQueue: [],
      queueLoaded: false,
      queueFailed: false,
      pollId: undefined,
    }
  },
  computed: {
    ...mapGetters({
      pools: 'getPools',
      chainsHeight: 'getChainsHeight',
      nodes: 'getNodesData',
    }),
    memberNodes() {
      const members = new Set(this.vault.membership || [])
      return (this.nodes || [])
        .filter((n) => members.has(n?.pub_key_set?.secp256k1))
        .map((n) => n.node_address)
    },
    thorAddress() {
      return (this.vault.addresses || []).find((a) => a.chain === 'THOR')
        ?.address
    },
    panels() {
      const { membership, routers } = this.vault
      return [
        {
          key: 'members',
          text: plural(membership?.length ?? 0, 'node member'),
        },
        { key: 'routers', text: plural(routers?.length ?? 0, 'router') },
      ]
    },
    cells() {
      const { inbound_tx_count: ins, outbound_tx_count: outs } = this.vault
      const count = (v) => this.$options.filters.number(v, '0,0')
      const pending = this.outAll.length
      const age = this.chainsHeight?.THOR - this.vault.block_height
      return [
        {
          key: 'holdings',
          icon: 'wallet',
          label: 'Holdings',
          value: this.assetCount ? plural(this.assetCount, 'asset') : null,
          note: this.assetCount
            ? `On ${plural(this.groups.length, 'chain')}`
            : 'No assets left',
        },
        {
          key: 'outbound',
          icon: 'out',
          label: 'Pending outbound',
          loading: !this.queueLoaded || !this.pools,
          failed: this.queueFailed,
          value:
            pending && !this.queueFailed
              ? this.usdShort(this.pendingValue)
              : null,
          note: this.queueFailed
            ? "Couldn't load"
            : !this.queueLoaded
              ? ''
              : pending
                ? plural(pending, 'transaction')
                : 'Nothing to send out',
        },
        {
          key: 'transactions',
          icon: 'transfer',
          label: 'Transactions',
          value: count(+ins + +outs),
          note: `${count(ins)} in · ${count(outs)} out`,
        },
        {
          key: 'created',
          icon: 'clock',
          label: 'Created at block',
          value: count(this.vault.block_height),
          note:
            age > 0
              ? `≈ ${moment.duration(age * BLOCK_SECONDS, 'seconds').humanize()} ago`
              : '',
        },
      ]
    },
    statusLabel() {
      return (this.vault.status || '').replace(/Vault$/, '') || 'Unknown'
    },
    holdings() {
      // Same dust cut-off the old balance table used.
      return (this.vault.coins || [])
        .filter((c) => +c.amount >= 1e3)
        .map((c) => {
          const parsed = assetFromString(c.asset) || {}
          const price = this.amountToUSD(c.asset, 1e8, this.pools) || 0
          return {
            asset: c.asset,
            chain: parsed.chain || c.asset.split('.')[0],
            ticker: parsed.ticker || c.asset,
            contract: parsed.symbol?.includes('-')
              ? parsed.symbol.split('-').slice(1).join('-')
              : '',
            balance: +c.amount / 1e8,
            price,
            value: (+c.amount / 1e8) * price,
          }
        })
    },
    totalValue() {
      return this.holdings.reduce((s, a) => s + a.value, 0)
    },
    assetCount() {
      return this.holdings.length
    },
    unpricedCount() {
      return this.holdings.filter((a) => !a.price).length
    },
    groups() {
      const addrs = {}
      ;(this.vault.addresses || []).forEach((a) => {
        addrs[a.chain] = a.address
      })
      const byChain = {}
      this.holdings.forEach((a) => {
        ;(byChain[a.chain] = byChain[a.chain] || []).push(a)
      })
      const total = this.totalValue
      return Object.entries(byChain)
        .map(([chain, assets]) => {
          const value = assets.reduce((s, a) => s + a.value, 0)
          const address = addrs[chain]
          return {
            chain,
            name: this.chainName(chain),
            color: this.getChainColor(chain),
            address,
            explorerUrl: address
              ? getExplorerAddressUrl(chain, address)
              : undefined,
            assets: assets
              .map((a) => ({
                ...a,
                share: total ? (a.value / total) * 100 : 0,
              }))
              .sort((a, b) => b.value - a.value || b.balance - a.balance),
            value,
            share: total ? (value / total) * 100 : 0,
          }
        })
        .sort((a, b) => b.value - a.value)
    },
    outAll() {
      const mine = (q) =>
        q.filter((o) => o.vault_pub_key === this.vault.pub_key)
      const thorHeight = this.chainsHeight?.THOR
      const map = (o, status) => {
        const parsed = assetFromString(o.coin?.asset) || {}
        const amount = +(o.coin?.amount || 0) / 1e8
        return {
          key: `${status}-${o.in_hash}-${o.to_address}-${o.coin?.asset}-${o.height}`,
          status,
          asset: o.coin?.asset,
          ticker: parsed.ticker || o.coin?.asset,
          amount,
          usd: this.amountToUSD(o.coin?.asset, o.coin?.amount, this.pools),
          type: this.outType(o.memo),
          to: o.to_address,
          toUrl: o.to_address
            ? getExplorerAddressUrl(o.chain, o.to_address)
            : undefined,
          inHash: o.in_hash,
          height: o.height,
          blocksLeft:
            thorHeight && o.height
              ? Math.max(0, o.height - thorHeight)
              : undefined,
        }
      }
      const sched = mine(this.scheduled)
        .map((o) => map(o, 'Scheduled'))
        .sort((a, b) => a.height - b.height)
      const out = mine(this.outQueue).map((o) => map(o, 'Signing'))
      return [...out, ...sched]
    },
    pendingValue() {
      return this.outAll.reduce((s, o) => s + (o.usd || 0), 0)
    },
    filters() {
      return ['All', 'Scheduled', 'Signing'].map((key) => ({
        key,
        count:
          key === 'All'
            ? this.outAll.length
            : this.outAll.filter((o) => o.status === key).length,
      }))
    },
    outbounds() {
      if (this.outFilter === 'All') return this.outAll
      return this.outAll.filter((o) => o.status === this.outFilter)
    },
  },
  mounted() {
    this.fetchQueues()
    this.pollId = setInterval(this.fetchQueues, QUEUE_POLL_MS)
  },
  beforeDestroy() {
    clearInterval(this.pollId)
  },
  methods: {
    explorerLinkAttrs,
    async fetchQueues() {
      const [sched, out] = await Promise.allSettled([
        this.$api.getScheduled(),
        this.$api.getOutbound(),
      ])
      if (sched.status === 'fulfilled') this.scheduled = sched.value.data || []
      if (out.status === 'fulfilled') this.outQueue = out.value.data || []
      this.queueFailed = [sched, out].some((q) => q.status === 'rejected')
      this.queueLoaded = true
    },
    outType(memo = '') {
      const prefix = memo.split(':')[0].toUpperCase()
      return (
        {
          OUT: 'Out',
          REFUND: 'Refund',
          MIGRATE: 'Migrate',
          RAGNAROK: 'Ragnarok',
          CONSOLIDATE: 'Consolidate',
        }[prefix] ||
        prefix ||
        'Out'
      )
    },
    togglePanel(p) {
      this.panel = this.panel === p ? null : p
    },
    isOpen(chain) {
      return this.open[chain] !== false
    },
    toggle(chain) {
      this.$set(this.open, chain, !this.isOpen(chain))
    },
    setAll(v) {
      const o = {}
      this.groups.forEach((g) => {
        o[g.chain] = v
      })
      this.open = o
    },
    short(s, a, b) {
      if (!s) return ''
      return s.length > a + b + 1 ? `${s.slice(0, a)}…${s.slice(-b)}` : s
    },
    usd0(v) {
      return '$' + Math.round(v || 0).toLocaleString('en-US')
    },
    usdShort(v) {
      return v >= 10000 ? `$${compactNumber(v)}` : this.usd2(v)
    },
    usd2(v) {
      return (
        '$' +
        (v || 0).toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      )
    },
    usdPrice(p) {
      return p < 0.01 ? '$' + p.toFixed(5) : this.usd2(p)
    },
    pct(v) {
      if (!v) return '0%'
      if (v >= 10) return v.toFixed(1) + '%'
      if (v >= 0.1) return v.toFixed(2) + '%'
      return '<0.1%'
    },
    eta(blocks) {
      const secs = blocks * BLOCK_SECONDS
      if (secs >= 3600) return `~${(secs / 3600).toFixed(1)}h`
      if (secs >= 60) return `~${Math.round(secs / 60)}m`
      return `~${secs}s`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/address-sections';

.vault-view {
  display: flex;
  flex-direction: column;
  gap: $space-16;
  min-width: 0;
}
.section {
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
  color: var(--font-color);
}
.columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 400px;
  align-items: start;
  gap: $space-16;

  @media (max-width: 1300px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
// content starts at the same line as in the identity card
.section-head {
  min-height: 52px;
  padding-right: $space-18;
  padding-left: $space-18;
}
tr > :first-child {
  padding-left: $space-18;
}
tr > :last-child {
  padding-right: $space-18;
}
h2 {
  margin: 0;
  font-size: $font-size-smm;
  font-weight: 700;
  color: var(--sec-font-color);
}
.hint {
  font-size: $font-size-xs;
}
.strong {
  font-weight: 600;
}

.badge {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--chip-on-border);
  border-radius: $radius-lg;
  background: var(--chip-on-bg);
  color: var(--chip-on-text);
  font-size: $font-size-sm;
  font-weight: 700;
}
.status,
.pill {
  flex: none;
  padding: $space-3 $space-10;
  border-radius: $radius-full;
  background: var(--active-bg-color);
  color: var(--sec-font-color);
  font-size: $font-size-xs;
  font-weight: 600;
}
.status.active {
  background: var(--chip-on-bg);
  color: var(--chip-on-text);
}
.status.retiring,
.pill.scheduled {
  background: color-mix(in srgb, var(--hue-amber) 16%, transparent);
  color: var(--hue-amber);
}
.pill.signing {
  background: color-mix(in srgb, var(--hue-blue) 16%, transparent);
  color: var(--hue-blue);
}
.chip-button {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  min-height: 32px;
  margin: 0;
  padding: 0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  background: var(--bgl-color);
  color: var(--sec-font-color);
  font: inherit;
  font-size: $font-size-xs;
  cursor: pointer;

  &:hover,
  &[aria-expanded='true'] {
    border-color: var(--text-faint-color);
  }
}
.caret {
  width: 6px;
  height: 6px;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  transform: rotate(-45deg);
  transition: transform 0.15s;

  &.open {
    transform: translateY(-2px) rotate(45deg);
  }
}
.pubkey {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-6;
  font-size: $font-size-xs;

  .mono {
    color: var(--sec-font-color);
  }
}

.panel {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
  padding: $space-16 $space-18;

  &__item {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
    min-height: 32px;
    padding: 0 $space-12;
    border: 1px solid var(--border-color);
    border-radius: $radius-lg;
    color: var(--sec-font-color);
    font-size: $font-size-xs;
    text-decoration: none;

    &:hover {
      border-color: var(--text-faint-color);
      color: var(--primary-color);
    }
  }
}

.actions {
  display: flex;
  gap: $space-16;

  // the head keeps the height of the other cards
  .text-button {
    padding: 0;
  }
}
.split {
  display: flex;
  flex-direction: column;
  gap: $space-10;
  padding: $space-16 $space-18;
  border-bottom: 1px solid var(--border-color);

  &__bar {
    display: flex;
    gap: $space-2;
    height: 8px;
    overflow: hidden;
    border-radius: $radius-full;
  }
  &__legend {
    display: flex;
    flex-wrap: wrap;
    gap: $space-6 $space-16;
    font-size: $font-size-xs;

    span {
      display: flex;
      align-items: center;
      gap: $space-6;
    }
    i {
      width: 8px;
      height: 8px;
      border-radius: $radius-full;
    }
    b {
      font-weight: 600;
      color: var(--sec-font-color);
    }
  }
}

// The table has no sideways scroll, which would keep the header from sticking
// to the page: the columns that don't fit are left out instead
thead th {
  position: sticky;
  top: 51px; // below the site header
  z-index: 5;
  border-bottom: none;
  background: var(--card-bg-color);
  // a collapsed border would scroll away
  box-shadow: inset 0 -1px 0 var(--border-color);

  @include lg {
    top: 67px;
  }
}
// each chain is a tbody, so only the last one has no line under it
tbody:not(:last-child) tr:last-child > * {
  border-bottom: 1px solid var(--border-color);
}
th b {
  font-weight: 600;
  color: var(--sec-font-color);
}
.asset {
  display: flex;
  align-items: center;
  gap: $space-6;
}
.toggle {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: 0 0 0 (-$space-8);
  padding: 0;
  border: none;
  border-radius: $radius-md;
  background: none;
  color: var(--font-color);
  cursor: pointer;

  &:hover {
    background: var(--active-bg-color);
    color: var(--sec-font-color);
  }
}
.chain-sub {
  display: flex;
  align-items: center;
  gap: $space-6;

  .address {
    color: var(--sec-font-color);
  }
}
.external {
  display: inline-flex;
  color: var(--font-color);

  &:hover {
    color: var(--primary-color);
  }
  svg {
    width: 0.9rem;
    height: 0.9rem;
    fill: currentColor;
  }
}
.asset-row {
  background: var(--surface-3-color);

  > * {
    padding-top: $space-8;
    padding-bottom: $space-8;
  }
  > th {
    padding-left: 64px;
  }
  .price {
    color: var(--font-color);
  }
}
.narrow-block {
  display: none;
}
@media (max-width: 800px) {
  .wide,
  .wide-block {
    display: none;
  }
  .narrow-block {
    display: block;
  }
  // the last column shown
  tr > .r:not(.wide) {
    padding-right: $space-18;
  }
  .asset-row > th {
    padding-left: 42px;
  }
  .asset-row > td {
    padding-left: 0;
  }
  .chain-sub {
    flex-wrap: wrap;
    gap: $space-4;
  }
}

.filter {
  padding: $space-12 $space-18;
  border-bottom: 1px solid var(--border-color);
}
// Its own toggle instead of OptionToggle, on purpose
.tabs {
  display: flex;
  gap: $space-4;
  padding: $space-4;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--surface-3-color);

  button {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: $space-6;
    min-height: 32px;
    margin: 0;
    padding: $space-7 $space-8;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--text-dim-color);
    font: inherit;
    font-size: $font-size-xs;
    font-weight: 500;
    cursor: pointer;
    transition:
      background 0.15s,
      color 0.15s;

    span {
      font-size: 10.5px;
    }
    &:hover {
      color: var(--sec-font-color);
    }
    &[aria-pressed='true'] {
      background: var(--active-bg-color);
      color: var(--sec-font-color);
      font-weight: 600;

      span {
        color: var(--font-color);
      }
    }
  }
}
.outs {
  max-height: 720px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;

  li {
    display: flex;
    flex-direction: column;
    gap: $space-10;
    padding: $space-14 $space-18;
    border-bottom: 1px solid var(--border-color);

    &:last-child {
      border-bottom: none;
    }
  }
  b {
    font-weight: 600;
    color: var(--sec-font-color);
  }
}
.out__top {
  display: flex;
  align-items: center;
  gap: $space-8;
  font-size: $font-size-s;
}
.out__amount {
  flex: 1;
  min-width: 0;
}
.out__line {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-4 $space-12;
  font-size: $font-size-xs;
}
</style>
