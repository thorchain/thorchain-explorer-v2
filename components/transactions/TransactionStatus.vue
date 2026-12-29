<template>
  <div
    class="customized"
    @mouseover="emitHovered"
    @mouseleave="emitRemoveHovered"
  >
    <div
      v-if="row"
      :class="[
        'type-class',
        kind,
        {
          highlighted: hoveredType === row.type,
        },
      ]"
    >
      <span class="type-name">{{ typeName(type) }}</span>
    </div>
  </div>
</template>

<script>
import { actionKind, actionType, isLimitCancel } from '~/utils/addressOverview'

// Types that undo another one (bond, add LP, stake) by taking the funds out
const EXITS = ['unbond', 'leave', 'withdraw', 'runePoolWithdraw', 'tcyUnstake']

export default {
  props: {
    row: {
      type: Object,
      default: () => {},
    },
    hoveredType: {
      type: String,
      default: '',
    },
  },
  computed: {
    type() {
      return actionType(this.row)
    },
    kind() {
      return EXITS.includes(this.type) || isLimitCancel(this.row)
        ? 'exit'
        : actionKind(this.type)
    },
  },
  methods: {
    typeName(type) {
      switch (type) {
        case 'swap':
          if (this.isRapidSwap(this.row)) {
            return 'Rapid Swap'
          }
          return this.$options.filters?.capitalize(type) || type
        case 'addLiquidity':
          return this.detailedType(type)
        case 'withdraw':
          return this.detailedType(type)
        case 'runePoolDeposit':
          return 'RUNEPool Deposit'
        case 'runePoolWithdraw':
          return 'RUNEPool Withdraw'
        case 'tcyClaim':
          return 'TCY Claim'
        case 'tcyStake':
          return 'TCY Stake'
        case 'tcyUnstake':
          return 'TCY Unstake'
        case 'limitSwap':
          return 'Limit Swap'
        case 'limitSwapMod':
          return isLimitCancel(this.row) ? 'Cancel Limit' : 'Modify Limit'
        case 'toggleMaintenance':
          return 'Maintenance'
        case 'setVersion':
          return 'Set Version'
        case 'operatorRotate':
          return 'Rotate Operator'
        case 'bondYield':
          return 'Bond Yield'
        case 'setIPAddress':
          return 'Set IP'
        default:
          return this.$options.filters?.capitalize(type) || type
      }
    },
    emitHovered() {
      if (this.row?.type) {
        this.$emit('setHoveredType', this.row.type)
      }
    },
    emitRemoveHovered() {
      this.$emit('removeHoveredType')
    },
    detailedType(type) {
      switch (type) {
        case 'addLiquidity':
          if (this.row.pools?.some((pool) => pool?.includes('/'))) {
            return 'Savers Deposit'
          }
          return 'Add LP'
        case 'withdraw':
          if (this.row.pools?.some((pool) => pool?.includes('/'))) {
            return 'Savers Withdraw'
          }
          return 'Withdraw LP'

        default:
          return type
      }
    },
    isRapidSwap(row) {
      const interval = row?.metadata?.swap?.streamingSwapMeta?.interval
      const height = Number(row?.height || 0)
      return (interval === 0 || interval === '0') && height > 25400000
    },
  },
}
</script>

<style lang="scss" scoped>
.customized {
  display: flex;
  align-items: center;
}

// One hue per kind of transaction, darker in the light theme so the label
// stays readable.
.customized {
  --type-green: #00f5a0;
  --type-blue: #3d9bff;
  --type-cyan: #00e0ff;
  --type-pink: #ff5cc8;
  --type-purple: #b57bff;
  --type-yellow: #ffe01a;
  --type-orange: #ff8a26;
  --type-red: #ff5a5a;
  --type-grey: #a3b4bd;
}
[theme='light'] .customized {
  --type-green: #007a4d;
  --type-blue: #0b5fff;
  --type-cyan: #007089;
  --type-pink: #c2127f;
  --type-purple: #7a1fe0;
  --type-yellow: #7a6200;
  --type-orange: #b84300;
  --type-red: #d0021b;
  --type-grey: #4d5f6b;
}

.type-class {
  --hue: var(--type-grey);

  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 96px;
  padding: $space-5 $space-8;
  border: 1px solid color-mix(in srgb, var(--hue) 55%, transparent);
  border-radius: $radius-sm;
  background-color: color-mix(in srgb, var(--hue) 16%, transparent);
  // a little of the text colour, to reach 4.5:1 on the tinted background
  color: color-mix(in srgb, var(--hue) 88%, var(--sec-font-color));
  transition: all 0.2s ease;
  cursor: default;

  &.swap {
    --hue: var(--type-green);
  }
  &.transfer {
    --hue: var(--type-blue);
  }
  &.liquidity {
    --hue: var(--type-cyan);
  }
  &.bond {
    --hue: var(--type-pink);
  }
  &.contract {
    --hue: var(--type-purple);
  }
  &.tcy {
    --hue: var(--type-yellow);
  }
  &.exit {
    --hue: var(--type-orange);
  }
  // the coins went back, which isn't an error
  &.refund {
    --hue: var(--hue-yellow);
  }
  &.failed {
    --hue: var(--type-red);
  }

  // every row of the type under the pointer
  &.highlighted {
    border-style: dashed;
    border-color: var(--hue);
  }
}

.type-name {
  font-weight: bold;
  font-size: $font-size-xxs;
  line-height: 0.875rem;
  white-space: nowrap;
}
</style>
