<template>
  <div class="transaction-hash">
    <span
      v-if="internal"
      v-tooltip="'Made by the network itself, so it has no transaction page'"
      class="internal"
      >Internal Tx</span
    >
    <template v-else-if="param">
      <nuxt-link
        class="clickable mono"
        :to="{
          path: `/tx/${param}`,
        }"
      >
        {{ addressFormatV2(param) }}
      </nuxt-link>
      <copy v-if="showCopy" :str-copy="param"></copy>
    </template>
    <span v-else>-</span>
  </div>
</template>

<script>
import { isInternalTx } from '~/utils'

export default {
  props: {
    param: {
      type: String,
      default: null,
    },
    showCopy: {
      type: Boolean,
      default: true,
    },
  },
  computed: {
    // Every action without an inbound tx has the same all-zero hash
    internal() {
      return !!this.param && isInternalTx(this.param)
    },
  },
}
</script>

<style lang="scss" scoped>
.transaction-hash {
  display: flex;
  align-items: center;
  gap: 8px;
}
.internal {
  color: var(--font-color);
  white-space: nowrap;
}
</style>
