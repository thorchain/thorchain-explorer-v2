<template>
  <div class="bond-view">
    <NewFeatureBanner
      v-if="summary.bondedNodes"
      feature="bond-portfolio"
      :to="`/bond/${address}`"
      link-text="Open bond portfolio"
    >
      <b>Bond portfolio</b>: churn-by-churn rewards, operator fees, payouts and
      APR for this address's bonds.
    </NewFeatureBanner>
    <dl class="cells">
      <div>
        <dt class="cell-label">Bonded</dt>
        <dd class="cell-value mono">
          {{ amt(summary.bonded) }} <small>RUNE</small>
        </dd>
        <dd>
          ≈ {{ formatCurrency(summary.bonded * (runePrice || 0)) }} ·
          {{ summary.bondedNodes }}
          {{ summary.bondedNodes === 1 ? 'node' : 'nodes' }}
        </dd>
      </div>

      <div>
        <dt class="cell-label">Earned, last {{ windowDays }}</dt>
        <template v-if="churnsLoading || churnsError">
          <dd class="cell-value">—</dd>
          <dd>{{ churnsError ? 'Earnings unavailable' : 'Loading…' }}</dd>
        </template>
        <template v-else>
          <dd class="cell-value mono" :class="signClass(earned)">
            {{ signed(earned) }} <small>RUNE</small>
          </dd>
          <dd>
            ≈ {{ formatCurrency(earned * (runePrice || 0)) }} · incl. pending
          </dd>
        </template>
      </div>

      <div>
        <dt class="cell-label">Pending, this churn</dt>
        <template v-if="summary.pending">
          <dd class="cell-value mono pending">
            {{ signed(summary.pending.earned) }} <small>RUNE</small>
          </dd>
          <dd>
            <template v-if="summary.pending.since">
              Churn running {{ running(summary.pending.since) }} ·
            </template>
            <span class="pending">−{{ amt(summary.pending.cost) }}</span> cost
          </dd>
        </template>
        <template v-else>
          <dd class="cell-value">—</dd>
          <dd v-if="churnsLoading">Loading…</dd>
        </template>
      </div>
    </dl>

    <!-- Nodes -->
    <section>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Node</th>
              <th scope="col" class="r">Bonded</th>
              <th scope="col" class="r">Fee</th>
              <th scope="col" class="r">Earned · {{ summary.window.days }}d</th>
              <th scope="col" class="r">Pending</th>
              <th
                v-if="hasYield"
                v-tooltip="
                  'Bond yield: share of the reward sent to the wallet at each churn. The rest is added to the bond.'
                "
                scope="col"
                class="r"
              >
                Bond Yield
              </th>
              <th scope="col">Node Operator</th>
              <th scope="col" class="r">Last churn</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!currentNodes.length">
              <td :colspan="hasYield ? 8 : 7" class="empty">
                {{ churnsLoading ? 'Loading…' : 'No bonds for this address' }}
              </td>
            </tr>
            <tr v-for="row in currentNodes" :key="row.node">
              <th scope="row">
                <span class="node">
                  <span class="node__icon"><address-icon name="node" /></span>
                  <nuxt-link class="link mono" :to="`/node/${row.node}`">
                    {{ formatAddress(row.node) }}
                  </nuxt-link>
                  <span
                    v-if="status(row.node)"
                    class="status"
                    :class="{ on: status(row.node) === 'Active' }"
                  >
                    {{ status(row.node) }}
                  </span>
                </span>
              </th>
              <td class="r mono">
                <template v-if="row.bond">
                  <b>{{ numberFormat(row.bond) }}</b>
                </template>
                <template v-else>-</template>
                <span class="dim">({{ row.share | percent(2) }})</span>
              </td>
              <td class="r mono">
                <template v-if="row.fee != null">
                  {{ row.fee | percent(2) }}
                </template>
                <template v-else>-</template>
              </td>
              <td
                class="r mono"
                :class="signClass(row.earned + row.pendingEarned)"
              >
                {{
                  row.earned + row.pendingEarned
                    ? signed(row.earned + row.pendingEarned)
                    : '—'
                }}
              </td>
              <td class="r mono" :class="{ pending: row.pendingEarned }">
                {{ row.pendingEarned ? signed(row.pendingEarned) : '—' }}
              </td>
              <td v-if="hasYield" class="r mono">
                <template v-if="row.yieldRate > 0">
                  {{ +(row.yieldRate * 100).toFixed(2) }}%
                  <div
                    v-if="row.payoutTarget"
                    v-tooltip="`Paid to ${row.payoutTarget}`"
                    class="payout-target"
                  >
                    to
                    {{
                      row.payoutTarget.length > 20
                        ? `…${row.payoutTarget.slice(-6)}`
                        : row.payoutTarget
                    }}
                  </div>
                </template>
                <template v-else>-</template>
              </td>
              <td>
                <template v-if="row.operator">
                  <nuxt-link
                    class="link-2 mono"
                    :to="`/address/${row.operator}`"
                  >
                    {{ formatAddress(row.operator) }}
                  </nuxt-link>
                  <div v-if="row.operatorIsYou" class="dim small">
                    this address
                  </div>
                </template>
                <span v-else class="dim">-</span>
              </td>
              <td class="r dim">
                <template v-if="row.lastChurn">
                  {{ shortDate(row.lastChurn.date) }}
                </template>
                <template v-else>-</template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="whitelistedNodes.length" class="whitelisted">
        <span
          v-tooltip="
            'The operators of these nodes list this address as a bond provider, but it has no bond in them.'
          "
          class="whitelisted__label"
        >
          Whitelisted, no bond
        </span>
        <span v-for="row in whitelistedNodes" :key="row.node">
          <nuxt-link class="link mono" :to="`/node/${row.node}`">
            {{ formatAddress(row.node) }}
          </nuxt-link>
          <span class="dim">{{ row.fee | percent(2) }} fee</span>
        </span>
      </div>
    </section>

    <!-- Recent churns -->
    <section
      v-if="churnsLoading || summary.churns.length || summary.pending"
      class="churns"
    >
      <div class="section-head">
        <h3>Recent churns</h3>
        <span class="dim small">All nodes combined · RUNE</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Churn</th>
              <th scope="col" class="r">Reward</th>
              <th scope="col" class="r">Op. fee</th>
              <th scope="col" class="r">Cost</th>
              <th scope="col" class="r">Net</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="churnsLoading">
              <td colspan="5" class="empty">Loading…</td>
            </tr>
            <tr v-if="summary.pending" class="pending-row">
              <td>
                <span class="pending-badge">Pending</span>
                <span v-if="summary.pending.since" class="dim small">
                  since {{ shortDate(summary.pending.since) }}
                </span>
              </td>
              <td class="r mono pos">{{ signed(summary.pending.reward) }}</td>
              <td class="r mono fee">
                {{ signed(summary.pending.operatorFee) }}
              </td>
              <td class="r mono pending">
                −{{ amt(summary.pending.cost) }}
                <div v-if="summary.pending.refund >= 0.005" class="dim small">
                  <span class="refund-amt">{{
                    signed(summary.pending.refund)
                  }}</span>
                  slash refunded
                </div>
              </td>
              <td class="r mono">
                <b>{{ signed(summary.pending.net) }}</b>
              </td>
            </tr>
            <tr v-for="c in visibleChurns" :key="c.height">
              <td>
                <nuxt-link class="link mono" :to="`/block/${c.height}`">
                  {{ c.height | number('0,0') }}
                </nuxt-link>
                <span class="dim small">{{ longDate(c.date) }} UTC</span>
              </td>
              <td class="r mono pos">{{ signed(c.reward) }}</td>
              <td class="r mono fee">{{ signed(c.operatorFee) }}</td>
              <td class="r mono pending">
                −{{ amt(c.cost) }}
                <div v-if="c.refund >= 0.005" class="dim small">
                  <span class="refund-amt">{{ signed(c.refund) }}</span>
                  slash refunded
                </div>
              </td>
              <td class="r mono">
                <b :class="{ neg: c.net < 0 }">{{ signed(c.net) }}</b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div class="section-foot">
      <span>
        Earned includes this churn's pending rewards. Earnings cover the last
        {{ windowDays }}, not lifetime.
      </span>
      <nuxt-link class="link" :to="`/bond/${address}`">
        Open bond portfolio
      </nuxt-link>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import AddressIcon from './addressIcon.vue'
import { buildBondSummary } from '~/utils/bondChurns'

export default {
  components: { AddressIcon },
  props: {
    nodes: { type: Array, default: () => [] },
    address: { type: String, required: true },
  },
  data() {
    return {
      churns: null,
      networkChurns: null,
      churnsLoading: false,
      churnsError: false,
      churnsPreview: 3,
    }
  },
  computed: {
    ...mapGetters({ runePrice: 'getRunePrice' }),
    summary() {
      return buildBondSummary({
        address: this.address,
        churns: this.churns,
        nodes: this.nodes,
        networkChurns: this.networkChurns,
      })
    },
    windowDays() {
      const { days } = this.summary.window
      return `${days} ${days === 1 ? 'day' : 'days'}`
    },
    // the churn in progress counts as earned, as on the bond portfolio
    earned() {
      const { earned, pending } = this.summary
      return earned.earned + (pending?.earned ?? 0)
    },
    // nodes without a bond are not rows; their earnings stay in the totals
    currentNodes() {
      return this.summary.nodes.filter((n) => n.current)
    },
    hasYield() {
      return this.currentNodes.some((n) => n.yieldRate > 0)
    },
    // no bond, but the node still lists this address as a provider: it can bond
    // there. Nodes it left are not in THORNode's list, so not isProvider.
    whitelistedNodes() {
      return this.summary.nodes.filter((n) => !n.current && n.isProvider)
    },
    visibleChurns() {
      return this.summary.churns.slice(0, this.churnsPreview)
    },
  },
  watch: {
    address() {
      this.fetchChurns()
    },
  },
  mounted() {
    this.fetchChurns()
  },
  methods: {
    async fetchChurns() {
      if (!this.address) return
      const address = this.address
      this.churnsLoading = true
      this.churnsError = false
      this.churns = null
      this.loadNetworkChurns()
      try {
        const { data } = await this.$api.getBondChurns(address)
        if (address === this.address) this.churns = data
      } catch (e) {
        console.error('bond churns fetch failed', e)
        if (address === this.address) this.churnsError = true
      } finally {
        if (address === this.address) this.churnsLoading = false
      }
    },
    // dates the current churn; without it only those labels are dropped
    async loadNetworkChurns() {
      try {
        const { data } = await this.$api.getNetworkChurns()
        this.networkChurns = data
      } catch (e) {
        console.warn('network churns fetch failed', e)
      }
    },
    status(address) {
      return this.nodes?.find((n) => n.node_address === address)?.status ?? ''
    },
    running(since) {
      const hours = Math.max(0, Math.floor((Date.now() - since) / 3600000))
      return `${Math.floor(hours / 24)}d ${hours % 24}h`
    },
    amt(v, format = '0,0.00') {
      return this.$options.filters.number(v, format)
    },
    signed(v) {
      if (v == null) return '—'
      const s = this.amt(Math.abs(v))
      return v < 0 ? `−${s}` : `+${s}`
    },
    signClass(v) {
      return { pos: v > 0, neg: v < 0 }
    },
    shortDate(ms) {
      return ms ? moment.utc(ms).format('MMM D') : '-'
    },
    longDate(ms) {
      return ms ? moment.utc(ms).format('MMM DD, HH:mm') : ''
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/address-sections';

.nf-banner {
  margin: $space-12 $space-16;
}
.cells {
  border-top: 1px solid var(--border-color);
}
.churns {
  border-top: 1px solid var(--border-color);
}
.empty {
  text-align: center;
  color: var(--font-color);
}
.node {
  display: flex;
  align-items: center;
  gap: $space-8;

  &__icon {
    display: inline-flex;
    padding: $space-6;
    border-radius: $radius-md;
    background: var(--active-bg-color);
    color: var(--sec-font-color);
  }
}
.status {
  padding: $space-2 $space-8;
  border-radius: $radius-full;
  background: var(--active-bg-color);
  color: var(--sec-font-color);
  font-size: 11px;
  font-weight: 600;

  &.on {
    background: var(--chip-on-bg);
    color: var(--chip-on-text);
  }
}
.whitelisted {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8 $space-20;
  padding: $space-14 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: $font-size-s;

  &__label {
    color: var(--font-color);
    cursor: help;
  }
}
.pending-row > * {
  background: color-mix(in srgb, var(--hue-amber) 4%, transparent);
}
.pending-badge {
  padding: $space-2 $space-8;
  margin-right: $space-8;
  border-radius: $radius-full;
  background: color-mix(in srgb, var(--hue-amber) 15%, transparent);
  color: var(--hue-amber);
  font-size: 11px;
  font-weight: 600;
}
.dim {
  color: var(--font-color);
}
.small {
  margin-left: $space-4;
  font-size: $font-size-xs;
}
td.pos {
  color: var(--primary-color);
}
td.neg {
  color: var(--red);
}
td.fee {
  color: var(--hue-blue);
}
.pending,
td.pending {
  color: var(--hue-amber);
}
// bond given back after a wrong slash; same colour as on the bond page
.refund-amt {
  padding: 0 $space-4;
  border-radius: $radius-sm;
  background: color-mix(in srgb, #e0559a 14%, transparent);
  color: #e0559a;
  font-weight: 700;
}
.payout-target {
  font-size: 11px;
  color: var(--font-color);
}
</style>
