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
              <transaction-status
                v-for="step in stepTypes(row.steps)"
                :key="step.type"
                :row="step.action"
                :hovered-type="hoveredType"
                class="type"
                @setHoveredType="hoveredType = $event"
                @removeHoveredType="hoveredType = ''"
              />
            </td>
            <td class="c-what">
              <action-steps
                :steps="row.steps"
                :expanded="!!expanded[row.key]"
                :hide-recipient="true"
                :wrap="true"
                @toggle="$set(expanded, row.key, !expanded[row.key])"
              />
            </td>
            <td class="c-with">
              <span v-if="isScam(row)" class="badge refund">Scam</span>
              <span
                v-for="side in sides(row)"
                :key="side.direction + side.address"
                class="with"
              >
                <span
                  v-if="!isScam(row)"
                  class="dir"
                  :class="side.direction.toLowerCase()"
                >
                  <address-icon
                    :name="side.direction.toLowerCase()"
                    :size="11"
                  />
                  {{ side.direction }}
                </span>
                <span v-if="side.direction === 'SELF'" class="word">
                  This address
                </span>
                <nuxt-link
                  v-else-if="side.address"
                  v-tooltip="side.address"
                  class="link-2 mono"
                  :to="`/address/${side.address}`"
                  >{{ name(side.address) }}</nuxt-link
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
import AddressIcon from './addressIcon.vue'
import Hash from '~/components/transactions/Hash.vue'
import ActionSteps from '~/components/transactions/ActionSteps.vue'
import TransactionStatus from '~/components/transactions/TransactionStatus.vue'
import { isScamAddress } from '~/const/scam-addresses'
import addressMap from '~/utils/address'
import {
  poisonedTxs,
  stepTypes,
  transactionRows,
  visibleSteps,
} from '~/utils/addressOverview'

export default {
  name: 'AddressTransactions',
  components: { ActionSteps, AddressIcon, Hash, TransactionStatus },
  props: {
    actions: { type: Array, default: () => [] },
    owner: { type: String, required: true },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
  },
  data() {
    return { hoveredType: '', expanded: {} }
  },
  computed: {
    rows() {
      return transactionRows(this.actions, this.owner)
    },
    poisoned() {
      return new Set(poisonedTxs(this.actions, this.owner))
    },
  },
  methods: {
    stepTypes,
    isScam(row) {
      return (
        this.poisoned.has(row.hash) ||
        this.sides(row, row.steps).some((s) => isScamAddress(s.address ?? ''))
      )
    },
    sides(row, steps = visibleSteps(row.steps, this.expanded[row.key])) {
      const sides = new Map()
      for (const { direction, other, recipient } of steps) {
        sides.set(direction + other, { direction, address: other })
        if (recipient) {
          sides.set('OUT' + recipient, { direction: 'OUT', address: recipient })
        }
      }
      return [...sides.values()]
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

tbody th,
tbody td {
  vertical-align: middle;
}
.with {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-4 $space-6;
}
.word {
  color: var(--font-color);
}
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

  &.in {
    --hue: var(--primary-color);
  }
  &.refund {
    --hue: var(--hue-red);
  }
  &.out {
    --hue: var(--hue-amber);
  }
}
.with + .with {
  margin-top: $space-6;
}
.type + .type {
  margin-top: $space-4;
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
