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
            <th scope="col">{{ owner ? 'With' : 'From / to' }}</th>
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
              <template v-if="!owner">
                <span
                  v-for="side in ends(row)"
                  :key="side.key"
                  :class="['with with--end', side.label.toLowerCase()]"
                >
                  <span class="end">{{ side.label }}</span>
                  <span v-if="side.same" class="word">Same address</span>
                  <Address
                    v-else
                    :address="side.address"
                    :hovered-address="hoveredAddress"
                    :use-custom-name="true"
                    :show-copy-icon="!isScam(row)"
                    copy-size="small"
                    @setHovered="hoveredAddress = $event"
                    @removeHovered="hoveredAddress = ''"
                  />
                </span>
              </template>
              <span
                v-for="side in owner ? sides(row) : []"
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
                <!-- no copying a lookalike address off a scam row -->
                <Address
                  v-else-if="side.address"
                  :address="side.address"
                  :use-custom-name="true"
                  :show-copy-icon="!isScam(row)"
                  copy-size="small"
                />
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
import AddressIcon from '~/pages/address/components/addressIcon.vue'
import Address from '~/components/transactions/Address.vue'
import Hash from '~/components/transactions/Hash.vue'
import ActionSteps from '~/components/transactions/ActionSteps.vue'
import TransactionStatus from '~/components/transactions/TransactionStatus.vue'
import { isScamAddress } from '~/const/scam-addresses'
import {
  poisonedTxs,
  stepTypes,
  transactionEnds,
  transactionRows,
  visibleSteps,
} from '~/utils/addressOverview'

export default {
  name: 'TransactionTable',
  components: { ActionSteps, Address, AddressIcon, Hash, TransactionStatus },
  props: {
    actions: { type: Array, default: () => [] },
    // the address the list is about; without one, rows name both sides
    owner: { type: String, default: undefined },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
  },
  data() {
    return { hoveredType: '', hoveredAddress: '', expanded: {} }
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
      const sides = this.owner
        ? this.sides(row, row.steps)
        : this.ends(row, row.steps)
      return (
        this.poisoned.has(row.hash) ||
        sides.some((s) => isScamAddress(s.address ?? ''))
      )
    },
    ends(row, steps = visibleSteps(row.steps, this.expanded[row.key])) {
      const { from, to } = transactionEnds(steps)
      const side = (label) => (address) => ({
        key: label + address,
        label,
        address,
        same: label === 'To' && from.length === 1 && from[0] === address,
      })
      return [...from.map(side('From')), ...to.map(side('To'))]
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
// The two ends as a route: a ring for the sender, a line to the receiver
.with--end {
  position: relative;
  flex-wrap: nowrap;
  min-height: 24px;
  padding-left: $space-20;

  &::before {
    content: '';
    position: absolute;
    top: calc(50% - 4px);
    left: 0;
    box-sizing: border-box;
    width: 9px;
    height: 9px;
    border: 2px solid var(--text-faint-color);
    border-radius: 50%;
  }
  &.to::before {
    border-color: var(--primary-color);
    background: var(--primary-color);
  }
  // up to the dot before it
  & + &::after {
    content: '';
    position: absolute;
    bottom: calc(50% + 7px);
    left: 4px;
    width: 1px;
    height: 10px;
    background: var(--text-faint-color);
  }
  & + & {
    margin-top: 0;
  }

  // the hash is the row's green link
  ::v-deep .address:not(:hover):not(.hovered) {
    color: var(--sec-font-color);
  }
  // in line with an address, which has a border and padding
  .word {
    padding-left: 5px;
    font-size: $font-size-xs;
  }
  // quiet until the pointer is on the address
  ::v-deep .copy-icon {
    opacity: 0.45;
    transition: opacity 0.2s ease;
  }
  &:hover ::v-deep .copy-icon {
    opacity: 1;
  }
}
.end {
  flex: none;
  width: 32px;
  font-size: 11px;
  color: var(--font-color);
}
.type + .type {
  margin-top: $space-4;
}
.dir {
  justify-content: center;
  min-width: 54px;
  font-size: 11px;
}
.scam {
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
