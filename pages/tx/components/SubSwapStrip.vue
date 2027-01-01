<template>
  <section class="tx-subswaps" aria-label="Sub-swaps, in order">
    <div class="tx-subswaps__head">
      <span class="tx-asset-label">Sub-swaps, in order</span>
      <span>
        <b class="mono">{{ normalFormat(fill.filled) }}</b> of
        <span class="mono">{{ normalFormat(fill.quantity) }}</span> filled ·
        <b class="mono">{{ fill.percent }}%</b>
      </span>
    </div>
    <svg
      class="tx-subswaps__strip"
      :viewBox="`0 0 ${fill.quantity} 28`"
      preserveAspectRatio="none"
      role="img"
      :aria-label="`${fill.quantity} sub-swaps in order: ${fill.filled} filled, ${fill.skipped} skipped`"
    >
      <rect
        v-for="s in fill.segments"
        :key="s.from"
        :class="{ skipped: s.skipped }"
        :x="s.from - 1"
        y="0"
        :width="s.to - s.from + 1"
        height="28"
      >
        <title>{{ segmentTitle(s) }}</title>
      </rect>
    </svg>
    <div class="tx-subswaps__ends mono">
      <span>
        #1<template v-if="startHeight">
          · block {{ normalFormat(startHeight) }}</template
        >
      </span>
      <span>
        #{{ normalFormat(fill.quantity)
        }}<template v-if="fill.lastHeight">
          · block {{ normalFormat(fill.lastHeight) }}</template
        >
      </span>
    </div>
    <div class="tx-subswaps__legend">
      <span>
        <i aria-hidden="true" />
        <b>{{ normalFormat(fill.filled) }} filled</b>
        <span class="mono"><slot name="filled" /></span>
      </span>
      <span>
        <i class="skipped" aria-hidden="true" />
        <b
          >{{ normalFormat(fill.skipped) }} skipped{{
            fill.atPriceLimit ? ' at the price limit' : ''
          }}</b
        >
      </span>
    </div>
    <p v-if="fill.pattern.commonFrom" class="tx-subswaps__pattern">
      Skips became common from sub-swap
      {{ normalFormat(fill.pattern.commonFrom) }}.
      <template v-if="fill.pattern.tail">
        <b
          >{{ normalFormat(fill.pattern.tail.count) }} of the
          {{ normalFormat(fill.skipped) }}</b
        >
        came in the last {{ normalFormat(fill.pattern.tail.length) }} sub-swaps.
      </template>
    </p>
  </section>
</template>

<script>
// Every sub-swap of a partly filled swap in order, filled or skipped. Takes
// the result of resolvePartialFill when its `segments` are known.
export default {
  props: {
    fill: { type: Object, required: true },
    startHeight: { type: Number, default: null },
  },
  methods: {
    segmentTitle({ from, to, skipped }) {
      const range =
        from === to
          ? `Sub-swap ${this.normalFormat(from)}`
          : `Sub-swaps ${this.normalFormat(from)}–${this.normalFormat(to)}`
      return `${range}: ${skipped ? 'skipped' : 'filled'}`
    },
  },
}
</script>

<style lang="scss" scoped>
.tx-subswaps {
  color: var(--font-color);
  display: flex;
  flex-direction: column;
  font-size: $font-size-sm;
  gap: $space-10;
  margin-top: $space-20;

  b {
    color: var(--sec-font-color);
    font-weight: 600;
  }
}

.tx-subswaps__head,
.tx-subswaps__ends {
  align-items: baseline;
  display: flex;
  flex-wrap: wrap;
  gap: $space-4 $space-12;
  justify-content: space-between;

  .tx-asset-label {
    margin-bottom: 0;
  }
}

.tx-subswaps__strip {
  border-radius: 4px;
  display: block;
  height: 28px;
  width: 100%;

  rect {
    fill: var(--primary-color);

    &.skipped {
      fill: var(--hue-amber);
    }
  }
}

.tx-subswaps__ends {
  color: var(--text-faint-color);
  font-size: $font-size-xxs;
}

.tx-subswaps__legend {
  display: flex;
  flex-wrap: wrap;
  font-size: $font-size-xs;
  gap: $space-6 $space-24;

  > span {
    align-items: center;
    display: inline-flex;
    flex-wrap: wrap;
    gap: $space-4 $space-8;
  }

  i {
    background: var(--primary-color);
    border-radius: 2px;
    height: 10px;
    width: 10px;

    &.skipped {
      background: var(--hue-amber);
    }
  }
}

.tx-subswaps__pattern {
  line-height: 1.5;
  margin: 0;
}
</style>
