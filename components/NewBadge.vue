<template>
  <span v-if="show" v-tooltip="tip" class="new-badge">{{ label }}</span>
</template>

<script>
import { isFeatureNew } from '~/utils/newFeatures'

// Small "New" pill for a feature listed in utils/newFeatures.js.
export default {
  props: {
    feature: { type: String, required: true },
    label: { type: String, default: 'New' },
    tip: { type: String, default: '' },
  },
  data() {
    return { mounted: false }
  },
  computed: {
    show() {
      return this.mounted && isFeatureNew(this.feature)
    },
  },
  mounted() {
    this.mounted = true
  },
}
</script>

<style lang="scss" scoped>
.new-badge {
  display: inline-flex;
  align-items: center;
  margin-left: 0.35rem;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  vertical-align: middle;
  color: var(--bubble-font-color, #0d0f12);
  background: var(--primary-color);
  cursor: default;
}
</style>
