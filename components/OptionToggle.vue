<template>
  <div class="option-toggle" role="group" :aria-label="label">
    <button
      v-for="o in options"
      :key="String(o.key)"
      type="button"
      :aria-pressed="String(o.key === value)"
      :disabled="o.disabled"
      @click="o.key !== value && $emit('input', o.key)"
    >
      {{ o.text }}
      <span v-if="o.count !== undefined" class="mono">{{
        o.count | number('0,0')
      }}</span>
    </button>
  </div>
</template>

<script>
// Picks one of a few options: a unit, a period, a short filter. Tabs that open
// a section and long rows of filter chips have their own styles.
export default {
  name: 'OptionToggle',
  props: {
    // { key, text, count, disabled }
    options: { type: Array, required: true },
    // key of the chosen option
    value: { type: [String, Number, Boolean], default: undefined },
    // what is being chosen, for screen readers
    label: { type: String, required: true },
  },
}
</script>

<style lang="scss" scoped>
.option-toggle {
  display: inline-flex;
  flex: none;
  box-sizing: border-box;
  max-width: 100%;
  padding: 3px;
  overflow-x: auto;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  background: var(--card-bg-color);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}
button {
  appearance: none;
  flex: 1 0 auto;
  min-height: 28px;
  margin: 0;
  padding: $space-4 $space-12;
  border: 0;
  border-radius: $radius-full;
  background: transparent;
  color: var(--font-color);
  font: inherit;
  font-size: $font-size-xs;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;

  &:hover:not(:disabled) {
    color: var(--sec-font-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  &[aria-pressed='true'],
  &[aria-pressed='true']:hover {
    background: color-mix(in srgb, var(--primary-color) 18%, transparent);
    color: var(--primary-color);
  }
  .mono {
    margin-left: $space-4;
    font-weight: 500;
  }
  @media (max-width: 640px) {
    min-height: 38px;
  }
}
</style>
