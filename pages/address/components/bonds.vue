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
    <!-- Summary -->
    <div class="bond-stats">
      <div class="bond-stat">
        <div class="bond-stat__label">Bonded</div>
        <div class="bond-stat__value mono">
          {{ amt(summary.bonded) }}
          <small>RUNE</small>
        </div>
        <div class="bond-stat__sub">
          ≈ {{ formatCurrency(summary.bonded * (runePrice || 0)) }} ·
          {{ summary.bondedNodes }}
          {{ summary.bondedNodes === 1 ? 'node' : 'nodes' }}
        </div>
      </div>

      <div class="bond-stat">
        <div class="bond-stat__label">Earned · {{ windowDays }}</div>
        <template v-if="churnsLoading">
          <skeleton-item class="bond-stat__skeleton" />
        </template>
        <template v-else-if="churnsError">
          <div class="bond-stat__value">-</div>
          <div class="bond-stat__sub">Earnings unavailable</div>
        </template>
        <template v-else>
          <div
            class="bond-stat__value mono"
            :class="signClass(summary.earned.earned)"
          >
            {{ signed(summary.earned.earned) }}
          </div>
          <div class="bond-stat__sub">
            <span class="pos">{{ amt(summary.earned.reward, '0,0') }}</span>
            rewards ·
            <span class="fee">{{
              amt(summary.earned.operatorFee, '0,0')
            }}</span>
            op. fees
          </div>
        </template>
      </div>

      <div class="bond-stat">
        <div class="bond-stat__label">Pending · this churn</div>
        <template v-if="churnsLoading">
          <skeleton-item class="bond-stat__skeleton" />
        </template>
        <template v-else-if="summary.pending">
          <div class="bond-stat__value mono pending">
            {{ signed(summary.pending.net) }}
          </div>
          <div class="bond-stat__sub">
            {{ signed(summary.pending.earned) }} earned ·
            <span class="pending">-{{ amt(summary.pending.cost) }} cost</span>
          </div>
        </template>
        <div v-else class="bond-stat__value">-</div>
      </div>

      <div class="bond-stat">
        <div class="bond-stat__label">Roles</div>
        <div class="bond-roles">
          <span v-if="summary.roles.operator" class="role-badge operator">
            Operator · {{ summary.roles.operator }}
          </span>
          <span v-if="summary.roles.provider" class="role-badge provider">
            Provider · {{ summary.roles.provider }}
          </span>
          <span v-if="whitelistedNodes.length" class="role-badge whitelist">
            Whitelisted · {{ whitelistedNodes.length }}
          </span>
          <span
            v-if="
              !summary.roles.operator &&
              !summary.roles.provider &&
              !whitelistedNodes.length
            "
            class="bond-stat__sub"
          >
            None
          </span>
        </div>
        <div v-if="summary.lastChurn" class="bond-stat__sub">
          Last churn {{ shortDate(summary.lastChurn.date) }} · block
          {{ summary.lastChurn.height | number('0,0') }}
        </div>
      </div>
    </div>

    <!-- Nodes -->
    <card class="bond-card">
      <div class="bond-table-wrap">
        <table class="bond-table">
          <thead>
            <tr>
              <th>Node</th>
              <th class="r">Bonded</th>
              <th class="r">Fee</th>
              <th class="r">Earned · {{ summary.window.days }}d</th>
              <th class="r">Pending net</th>
              <th
                v-if="hasYield"
                v-tooltip="
                  'Bond yield: share of the reward sent to the wallet at each churn. The rest is added to the bond.'
                "
                class="r"
              >
                Bond Yield
              </th>
              <th>Node Operator</th>
              <th class="r">Last churn</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!currentNodes.length">
              <td :colspan="hasYield ? 8 : 7" class="empty">
                {{ churnsLoading ? 'Loading…' : 'No bonds for this address' }}
              </td>
            </tr>
            <tr v-for="row in currentNodes" :key="row.node">
              <td>
                <nuxt-link class="clickable mono" :to="`/node/${row.node}`">
                  {{ formatAddress(row.node) }}
                </nuxt-link>
              </td>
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
              <td class="r mono" :class="signClass(row.earned)">
                {{ row.hasHistory && row.earned ? signed(row.earned) : '-' }}
              </td>
              <td class="r mono" :class="{ neg: row.pendingNet < 0 }">
                <template v-if="row.pendingNet != null && row.pendingNet !== 0">
                  {{ signed(row.pendingNet) }}
                </template>
                <template v-else>-</template>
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
                    class="clickable mono"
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
          <nuxt-link class="clickable mono" :to="`/node/${row.node}`">
            {{ formatAddress(row.node) }}
          </nuxt-link>
          <span class="dim">{{ row.fee | percent(2) }} fee</span>
        </span>
      </div>
    </card>

    <!-- Recent churns -->
    <card
      v-if="churnsLoading || summary.churns.length || summary.pending"
      class="bond-card"
    >
      <div class="churns-header">
        <div>
          <div class="churns-header__title">Recent churns</div>
          <div class="dim small">
            All nodes combined · RUNE · last {{ windowDays }}
          </div>
        </div>
        <nuxt-link class="clickable view-all" :to="`/bond/${address}`">
          View full history →
        </nuxt-link>
      </div>
      <div class="bond-table-wrap">
        <table class="bond-table">
          <thead>
            <tr>
              <th>Churn</th>
              <th class="r">Reward</th>
              <th class="r">Op. fee</th>
              <th class="r">Cost</th>
              <th class="r">Net</th>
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
                -{{ amt(summary.pending.cost) }}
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
                <nuxt-link class="clickable mono" :to="`/block/${c.height}`">
                  {{ c.height | number('0,0') }}
                </nuxt-link>
                <span class="dim small">{{ longDate(c.date) }} UTC</span>
              </td>
              <td class="r mono pos">{{ signed(c.reward) }}</td>
              <td class="r mono fee">{{ signed(c.operatorFee) }}</td>
              <td class="r mono pending">
                -{{ amt(c.cost) }}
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
    </card>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import { buildBondSummary } from '~/utils/bondChurns'

export default {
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
    amt(v, format = '0,0.00') {
      return this.$options.filters.number(v, format)
    },
    signed(v) {
      if (v == null) return '-'
      const s = this.amt(Math.abs(v))
      return v < 0 ? `-${s}` : `+${s}`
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
.bond-view {
  display: flex;
  flex-direction: column;
  gap: $space-12;
}

// Same side gutter as the cards below
.nf-banner,
.bond-stats {
  margin: $space-0 $space-10;

  @include lg {
    margin: $space-0;
  }
}

.bond-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background-color: var(--card-bg-color);

  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.bond-stat {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-16 $space-20;
  border-right: 1px solid var(--border-color);
  min-width: 0;

  &:last-child {
    border-right: none;
  }
  @media (max-width: 900px) {
    border-bottom: 1px solid var(--border-color);
    &:nth-child(2n) {
      border-right: none;
    }
  }

  &__label {
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  &__value {
    font-size: 1.35rem;
    font-weight: 600;
    color: var(--sec-font-color);
    small {
      font-size: 0.75rem;
      color: var(--font-color);
      margin-left: $space-4;
    }
  }
  &__sub {
    font-size: 0.8rem;
    color: var(--font-color);
  }
  &__skeleton {
    height: 1.6rem;
    width: 60%;
  }
}

.bond-roles {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
  padding: $space-2 $space-0;
}

.role-badge {
  font-size: 0.78rem;
  font-weight: 600;
  padding: $space-2 $space-8;
  border-radius: $radius-sm;
  &.operator {
    color: var(--green);
    background-color: rgba(var(--bs-success-rgb), 0.15);
  }
  &.provider {
    color: var(--highlight, #03a9f4);
    background-color: var(--blue-bg);
  }
  &.whitelist {
    color: var(--sec-font-color);
    background-color: var(--border-color);
  }
}

.whitelisted {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8 $space-20;
  padding: $space-14 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: 0.8rem;

  &__label {
    color: var(--font-color);
    cursor: help;
  }
}

.bond-card {
  overflow: hidden;
}

.bond-table-wrap {
  overflow-x: auto;
}

.bond-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;

  th,
  td {
    padding: $space-14 $space-16;
    border-bottom: 1px solid var(--border-color);
    white-space: nowrap;
    text-align: left;
    vertical-align: middle;
  }
  th {
    color: var(--sec-font-color);
    font-weight: 600;
  }
  td {
    color: var(--sec-font-color);
  }
  tbody tr:last-child td {
    border-bottom: none;
  }
  .r {
    text-align: right;
  }
  .empty {
    text-align: center;
    color: var(--font-color);
  }
  .mono + .small,
  .clickable + .small {
    margin-left: $space-8;
  }
}

.churns-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $space-16;
  border-bottom: 1px solid var(--border-color);

  &__title {
    font-weight: 600;
    color: var(--sec-font-color);
  }
  .view-all {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 0.875rem;
  }
}

.pending-row td {
  background-color: rgba(var(--bs-warning-rgb), 0.04);
}
.pending-badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: $space-2 $space-8;
  border-radius: $radius-lg;
  color: var(--warning-color);
  border: 1px solid var(--warning-color);
  margin-right: $space-8;
}

.mono {
  font-variant-numeric: tabular-nums;
}
.dim {
  color: var(--font-color);
}
.small {
  font-size: 0.78rem;
}
.pos,
.bond-table .pos {
  color: var(--green);
}
.neg,
.bond-table .neg {
  color: var(--red);
}
.fee,
.bond-table .fee {
  color: var(--highlight, #03a9f4);
}
.pending,
.bond-table .pending {
  color: var(--warning-color);
}
// bond given back after a wrong slash; same colour as on the bond page
.refund-amt {
  color: #e0559a;
  background: color-mix(in srgb, #e0559a 14%, transparent);
  border-radius: $radius-sm;
  padding: 0 $space-4;
  font-weight: 700;
  white-space: nowrap;
}
.payout-target {
  font-size: 0.75rem;
  color: var(--font-color);
  opacity: 0.7;
}
</style>
