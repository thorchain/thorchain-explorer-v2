<template>
  <span v-if="tag" v-tooltip="tag.tip" :class="['lp-owner', owner]">
    {{ tag.name }}
  </span>
</template>

<script>
// Marks liquidity that belongs to the protocol or its treasury
const TAGS = {
  pol: {
    name: 'POL',
    tip: 'Protocol-owned liquidity',
  },
  reserve: {
    name: 'Reserve',
    tip: 'RUNEPool liquidity, held by the Reserve module',
  },
  treasury: { name: 'Treasury', tip: 'Held by the THORChain treasury' },
}

export default {
  props: { owner: { type: String, required: true } },
  computed: {
    tag() {
      return TAGS[this.owner]
    },
  },
}
</script>

<style lang="scss" scoped>
.lp-owner {
  --tag: #60a5fa;

  padding: 1px $space-6;
  border-radius: $radius-sm;
  background: color-mix(in srgb, var(--tag) 20%, transparent);
  color: var(--tag);
  font-family: Montserrat, sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;

  &.pol {
    --tag: #a78bfa;
  }
  &.treasury {
    --tag: #22d3ee;
  }
}
[theme='light'] .lp-owner {
  --tag: #1d4ed8;

  &.pol {
    --tag: #6d28d9;
  }
  &.treasury {
    --tag: #0e7490;
  }
}
</style>
