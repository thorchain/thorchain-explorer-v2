<template>
  <div class="nav-headers">
    <span v-if="preText" class="pre-text">{{ preText }}</span>
    <option-toggle
      :label="preText || 'Show'"
      :options="navItems.map((n) => ({ key: n.mode, text: n.text }))"
      :value="activeMode"
      @input="$emit('update:activeMode', $event)"
    />
    <slot name="extra"></slot>
  </div>
</template>

<script>
// A toggle with a caption, above a page's cards
export default {
  props: {
    activeMode: { type: String, default: undefined },
    // { mode, text }
    navItems: { type: Array, required: true },
    preText: { type: String, default: '' },
  },
}
</script>

<style lang="scss" scoped>
.nav-headers {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-10;
  margin: $space-0 $space-10 $space-10;

  @include lg {
    margin: $space-0 $space-0 $space-10;
  }
}
.pre-text {
  color: var(--sec-font-color);
}
</style>
