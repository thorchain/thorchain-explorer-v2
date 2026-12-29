<template>
  <span
    v-tooltip="tip"
    :class="['lp-sides', { sym }]"
    role="img"
    :aria-label="tip"
  >
    <asset-icon
      v-for="a in assets"
      :key="a"
      :asset="a"
      height="1.15rem"
      chain-height="0.5rem"
      aria-hidden="true"
    />
    {{ sym ? 'Sym' : 'Asym' }}
  </span>
</template>

<script>
import { tickerOf } from '~/utils/poolsOverview'

// Which sides of a pool a position was deposited in
export default {
  props: {
    pool: { type: String, required: true },
    // both, asset or rune
    type: { type: String, required: true },
  },
  computed: {
    assets() {
      const { pool, type } = this
      return [type !== 'rune' && pool, type !== 'asset' && 'THOR.RUNE'].filter(
        Boolean
      )
    },
    sym() {
      return this.type === 'both'
    },
    tip() {
      const names = this.assets.map(tickerOf)
      return this.sym
        ? `Symmetrical: ${names.join(' and ')}`
        : `Asymmetrical: ${names[0]} only`
    },
  },
}
</script>

<style lang="scss" scoped>
.lp-sides {
  display: inline-flex;
  align-items: center;
  gap: $space-4;
  padding: $space-3 $space-10 $space-3 $space-4;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  color: var(--font-color);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  vertical-align: middle;

  &.sym {
    border-color: var(--chip-on-border);
    background: var(--chip-on-bg);
    color: var(--chip-on-text);
  }
  ::v-deep .icon-asset-container {
    margin: 0;
  }
}
</style>
