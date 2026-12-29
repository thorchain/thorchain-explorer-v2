<template>
  <div>
    <p v-if="loading" class="section-empty">Loading transactions…</p>
    <p v-else-if="failed" class="section-empty">
      Couldn't load the transactions. Please try again later.
    </p>
    <p v-else-if="!rows.length" class="section-empty">
      No transactions match these filters.
    </p>
    <div v-else class="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Transaction</th>
            <th scope="col">Type</th>
            <th scope="col">What happened</th>
            <th scope="col">With</th>
            <th scope="col" class="r">Block</th>
            <th scope="col" class="r">Age</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key" :class="{ scam: isScam(row) }">
            <th scope="row" class="c-hash">
              <Hash :param="row.hash" />
            </th>
            <td class="c-type">
              <span class="badge" :class="row.kind">
                <address-icon :name="icon(row)" :size="12" />
                {{ row.label }}
              </span>
            </td>
            <td class="c-what">
              <div v-if="row.what" class="what">
                <span
                  v-if="failure(row)"
                  v-tooltip="failure(row)"
                  class="badge refund"
                >
                  Failed
                </span>
                <span v-if="row.what.verb" class="word">{{
                  row.what.verb
                }}</span>
                <template v-if="row.what.source">
                  <nuxt-link
                    v-if="row.what.source.node"
                    class="link-2 mono"
                    :to="`/node/${row.what.source.node}`"
                    >{{ addressFormatV2(row.what.source.node) }}</nuxt-link
                  >
                  <span v-else class="word">
                    <template v-if="row.what.source.share">
                      {{ row.what.source.share | percent(2) }} of
                    </template>
                    {{
                      row.what.source.text || showAsset(row.what.source.pool)
                    }}
                  </span>
                </template>
                <template v-for="(coin, i) in row.what.from">
                  <span v-if="i" :key="`f+${i}`" class="word">+</span>
                  <coin-amount :key="`f${i}`" v-bind="coin" />
                </template>
                <template v-if="hasResult(row)">
                  <span v-if="row.what.joiner" class="word">
                    {{ row.what.joiner }}
                  </span>
                  <address-icon
                    v-else-if="row.what.from.length || row.what.source"
                    name="arrow"
                    class="arrow"
                  />
                </template>
                <template v-for="(coin, i) in row.what.to">
                  <span v-if="i" :key="`t+${i}`" class="word">+</span>
                  <coin-amount :key="`t${i}`" v-bind="coin" />
                </template>
                <template v-if="row.what.target">
                  <nuxt-link
                    v-if="row.what.target.node"
                    class="link-2 mono"
                    :to="`/node/${row.what.target.node}`"
                    >{{ addressFormatV2(row.what.target.node) }}</nuxt-link
                  >
                  <span v-else class="word">
                    {{
                      row.what.target.text || showAsset(row.what.target.pool)
                    }}
                  </span>
                </template>
                <template v-if="row.what.pending">
                  <span v-if="!row.what.to.length" class="word">
                    {{ pendingAsset(row) }}
                  </span>
                  <span class="badge pending">Pending</span>
                </template>
                <span v-if="row.what.note" class="word">{{
                  row.what.note
                }}</span>
                <span v-if="product(row)" class="word"
                  >{{ hasCoins(row) ? '· ' : '' }}{{ product(row) }}</span
                >
                <span v-if="affiliate(row)" class="word via">
                  · via
                  <affiliate :affiliate-address="affiliate(row)" />
                </span>
              </div>
              <transaction-action v-else :row="row.action" :no-border="true" />
              <div v-if="row.reason" v-tooltip="row.reason" class="why">
                {{ row.reason }}
              </div>
              <div v-if="row.refund" class="what refunded">
                <span v-tooltip="row.refund.reason" class="badge refund">
                  <address-icon name="refund" :size="12" />
                  Refund
                </span>
                <coin-amount
                  v-for="(coin, i) in row.refund.coins"
                  :key="i"
                  v-bind="coin"
                />
                <span class="word">
                  returned<template v-if="row.refund.partial">
                    · partial fill</template
                  >
                </span>
              </div>
            </td>
            <td class="c-with">
              <span class="with">
                <span v-if="isScam(row)" class="badge refund">Scam</span>
                <span v-else class="dir" :class="row.direction.toLowerCase()">
                  <address-icon
                    :name="row.direction.toLowerCase()"
                    :size="11"
                  />
                  {{ row.direction }}
                </span>
                <span v-if="row.direction === 'SELF'" class="word">
                  This address
                </span>
                <nuxt-link
                  v-else-if="row.other"
                  v-tooltip="row.other"
                  class="link-2 mono"
                  :to="`/address/${row.other}`"
                  >{{ name(row.other) }}</nuxt-link
                >
              </span>
            </td>
            <td class="r mono c-block">
              <nuxt-link class="link-2" :to="`/block/${row.height}`">
                {{ row.height | number('0,0') }}
              </nuxt-link>
            </td>
            <td v-tooltip="time(row.date)" class="r c-age">
              {{ since(row.date) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
import moment from 'moment'
import { mapGetters } from 'vuex'
import AddressIcon from './addressIcon.vue'
import CoinAmount from './coinAmount.vue'
import Hash from '~/components/transactions/Hash.vue'
import TransactionAction from '~/components/transactions/TransactionAction.vue'
import { isScamAddress } from '~/const/scam-addresses'
import addressMap from '~/utils/address'
import { poisonedTxs, transactionRows } from '~/utils/addressOverview'
import { getRujiraContractProduct } from '~/utils/rujiraContracts'

const ICONS = {
  swap: 'swap',
  liquidity: 'liquidity',
  transfer: 'transfer',
  refund: 'refund',
  contract: 'contract',
  tcy: 'tcy',
  bond: 'bond',
}

export default {
  name: 'AddressTransactions',
  components: { AddressIcon, CoinAmount, Hash, TransactionAction },
  props: {
    actions: { type: Array, default: () => [] },
    owner: { type: String, required: true },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
  },
  computed: {
    ...mapGetters({ pools: 'getPools' }),
    rows() {
      return transactionRows(this.actions, this.owner)
    },
    poisoned() {
      return new Set(poisonedTxs(this.actions, this.owner))
    },
  },
  methods: {
    icon(row) {
      if (/order$/i.test(row.label)) return 'clock'
      return ICONS[row.kind] ?? 'list'
    },
    isScam(row) {
      return this.poisoned.has(row.hash) || isScamAddress(row.other ?? '')
    },
    hasCoins({ what }) {
      return what.from.length + what.to.length > 0
    },
    hasResult({ what }) {
      return what.to.length > 0 || !!what.target || !!what.pending
    },
    failure({ action, type }) {
      if (type === 'send' && action.status === 'failed') {
        return action.metadata?.send?.reason || 'The transfer failed'
      }
      return type === 'contract' && Number(action.metadata.contract.code)
        ? 'The contract call failed'
        : ''
    },
    pendingAsset({ action }) {
      const memo = action.metadata?.swap?.memo ?? ''
      const isSwapMemo = ['=', 's', 'swap'].includes(
        memo.split(':')[0].toLowerCase()
      )
      return isSwapMemo && this.pools
        ? this.showAsset(this.getOutAssetFromMemo(memo, this.pools), true)
        : ''
    },
    product(row) {
      if (row.type !== 'contract') return ''
      const product = getRujiraContractProduct(row.action.out?.[0]?.address)
      if (product) return product === 'Utilities' ? '' : product
      // new pairs are deployed ahead of the contract registry
      return /order$/i.test(row.label) ? 'RUJI Trade' : ''
    },
    affiliate({ action }) {
      const { swap, addLiquidity } = action.metadata ?? {}
      return swap?.affiliateAddress || addLiquidity?.affiliateAddress || ''
    },
    name(address) {
      return addressMap[address] || this.addressFormatV2(address)
    },
    since(date) {
      return moment(date).fromNow()
    },
    time(date) {
      return moment(date).format('MMMM DD YYYY, hh:mm:ss A (GMTZ)')
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/address-sections';

th,
td {
  vertical-align: top;
}
.what,
.with {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-4 $space-6;
}
.refunded {
  margin-top: $space-6;
}
.word {
  color: var(--font-color);
}
.via {
  display: inline-flex;
  align-items: center;
  gap: $space-4;
}
.arrow {
  color: var(--text-faint-color);
}
.why {
  max-width: 420px;
  margin-top: $space-4;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: $font-size-xs;
  color: var(--font-color);
}

// one hue per type; the mix keeps the text readable in the light theme too
.badge,
.dir {
  --hue: var(--text-faint-color);

  display: inline-flex;
  align-items: center;
  gap: $space-5;
  padding: $space-3 $space-8;
  border-radius: $radius-md;
  background: color-mix(in srgb, var(--hue) 15%, transparent);
  color: color-mix(in srgb, var(--hue) 70%, var(--sec-font-color));
  font-size: $font-size-xs;
  font-weight: 600;

  &.swap,
  &.bond {
    --hue: var(--hue-blue);
  }
  &.liquidity,
  &.in {
    --hue: var(--primary-color);
  }
  &.refund {
    --hue: var(--hue-red);
  }
  &.contract {
    --hue: var(--hue-purple);
  }
  &.tcy,
  &.pending,
  &.out {
    --hue: var(--hue-amber);
  }
}
.dir {
  justify-content: center;
  min-width: 54px;
  font-size: 11px;
}
.scam .c-what,
.scam .c-hash {
  opacity: 0.45;
}

// Cards on a phone: hash and type; amounts; the other side; block and age
@media (max-width: 640px) {
  table,
  tbody {
    display: block;
  }
  thead {
    display: none;
  }
  tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: $space-10 $space-12;
    align-items: center;
    padding: $space-14 $space-16;
    border-bottom: 1px solid var(--border-color);

    &:last-child {
      border-bottom: none;
    }
    > * {
      padding: 0;
      border: none;
      white-space: normal;
    }
  }
  .c-what,
  .c-with {
    grid-column: 1 / -1;
  }
  .c-block {
    text-align: left;

    &::before {
      content: 'Block ';
      color: var(--font-color);
    }
  }
}
</style>
