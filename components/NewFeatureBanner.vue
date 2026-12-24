<template>
  <div v-if="show" class="nf-banner" role="status">
    <span class="nf-banner__badge">New</span>
    <span class="nf-banner__text"><slot /></span>
    <nuxt-link v-if="to" :to="to" class="nf-banner__link" @click.native="seen">
      {{ linkText }} →
    </nuxt-link>
    <button
      v-if="!pinned"
      class="nf-banner__close"
      type="button"
      aria-label="Dismiss"
      @click="seen"
    >
      ×
    </button>
  </div>
</template>

<script>
import {
  isFeatureNew,
  isFeaturePinned,
  markFeatureSeen,
} from '~/utils/newFeatures'

// Dismissible announcement for a feature listed in utils/newFeatures.js.
// Dismissing it (or following the link) marks the feature seen, which also
// hides its <NewBadge>s. A pinned feature's banner can't be dismissed.
export default {
  props: {
    feature: { type: String, required: true },
    to: { type: [String, Object], default: null },
    linkText: { type: String, default: 'Open' },
  },
  data() {
    return { mounted: false }
  },
  computed: {
    show() {
      return this.mounted && isFeatureNew(this.feature)
    },
    pinned() {
      return isFeaturePinned(this.feature)
    },
  },
  mounted() {
    this.mounted = true
  },
  methods: {
    seen() {
      markFeatureSeen(this.feature)
    },
  },
}
</script>

<style lang="scss" scoped>
.nf-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8 $space-12;
  padding: $space-10 $space-16;
  border: 1px solid color-mix(in srgb, var(--primary-color) 45%, transparent);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--primary-color) 7%, transparent);
  color: var(--sec-font-color);
  font-size: 0.875rem;

  &__badge {
    padding: 1px 7px;
    border-radius: 999px;
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--bubble-font-color, #0d0f12);
    background: var(--primary-color);
  }
  &__text {
    flex: 1 1 16rem;
  }
  &__link {
    color: var(--primary-color);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    &:hover {
      text-decoration: underline;
    }
  }
  &__close {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--font-color);
    font-size: 1.2rem;
    line-height: 1;
    padding: 0 $space-4;
    cursor: pointer;
    &:hover {
      color: var(--sec-font-color);
    }
  }
}
</style>
