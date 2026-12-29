<template>
  <div :class="{ group: steps.length > 1 }">
    <div v-if="steps.length > 1" class="group__title">
      {{ steps.length }} actions in one transaction
    </div>
    <div v-for="step in visible" :key="step.key" class="step">
      <transaction-action
        :row="step.action"
        :view="step"
        :hide-recipient="hideRecipient"
        :show-inline-usd="showInlineUsd"
        :wrap="wrap"
      />
      <div v-if="step.reason" v-tooltip="step.reason" class="why">
        {{ step.reason }}
      </div>
    </div>
    <button
      v-if="visible.length < steps.length || expanded"
      type="button"
      class="more"
      :aria-expanded="String(expanded)"
      @click="$emit('toggle')"
    >
      {{
        expanded ? 'Show less' : `Show ${steps.length - visible.length} more`
      }}
    </button>
  </div>
</template>

<script>
import TransactionAction from './TransactionAction.vue'
import { visibleSteps } from '~/utils/addressOverview'

// What one transaction did. `steps` come from `transactionRows`; more than one
// is drawn as a group, so they read as parts of the same transaction.
export default {
  name: 'ActionSteps',
  components: { TransactionAction },
  props: {
    steps: { type: Array, required: true },
    // kept by the table, whose address column follows it
    expanded: { type: Boolean, default: false },
    hideRecipient: { type: Boolean, default: false },
    showInlineUsd: { type: Boolean, default: false },
    wrap: { type: Boolean, default: false },
  },
  computed: {
    visible() {
      return visibleSteps(this.steps, this.expanded)
    },
  },
}
</script>

<style lang="scss" scoped>
.group {
  width: fit-content;
  max-width: 100%;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;

  &__title {
    padding: $space-6 $space-10;
    font-size: 11px;
    color: var(--font-color);
  }
  .step {
    // the line and dot tie the steps together
    position: relative;
    padding: $space-8 $space-10 $space-8 $space-24;
    border-top: 1px solid var(--border-color);

    &::before {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: 11px;
      width: 1px;
      background: var(--text-faint-color);
      opacity: 0.5;
    }
    &::after {
      content: '';
      position: absolute;
      top: calc(50% - 3px);
      left: 8px;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--text-faint-color);
    }
  }
}
.why {
  max-width: 420px;
  margin-top: $space-4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: $font-size-xs;
  color: var(--font-color);
}
.more {
  width: 100%;
  min-height: 32px;
  margin: 0;
  padding: $space-6 $space-10;
  border: none;
  border-top: 1px solid var(--border-color);
  background: none;
  color: var(--primary-color);
  font: inherit;
  font-size: $font-size-xs;
  text-align: left;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
}
</style>
