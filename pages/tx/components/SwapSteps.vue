<template>
  <div class="tx-steps">
    <div class="tx-steps__caption">
      <span class="tx-asset-label">Progress</span>
      <span v-if="currentNumber" class="tx-steps__count mono">
        Step {{ currentNumber }} of {{ steps.length }}
      </span>
    </div>
    <ol class="tx-steps__list" aria-label="Progress">
      <li
        v-for="(step, i) in steps"
        :key="step.key"
        :class="['tx-step', `tx-step--${step.state}`]"
        :aria-current="step.state === 'current' ? 'step' : undefined"
      >
        <span class="tx-step__marker mono" aria-hidden="true">
          <CheckIcon v-if="step.state === 'done'" class="tx-step__check" />
          <span v-else-if="step.state === 'current'" class="tx-pulse-dot" />
          <template v-else>{{ i + 1 }}</template>
        </span>
        <span class="tx-step__copy">
          <span class="tx-step__title">{{ step.title }}</span>
          <span v-if="step.note" class="tx-step__note mono">{{
            step.note
          }}</span>
        </span>
      </li>
    </ol>
  </div>
</template>

<script>
import CheckIcon from '~/assets/images/check.svg?inline'

// Horizontal step tracker, vertical on phones.
export default {
  components: { CheckIcon },
  props: {
    // [{ key, state: 'done'|'current'|'upcoming', title, note? }]
    steps: { type: Array, required: true },
  },
  computed: {
    currentNumber() {
      return this.steps.findIndex((step) => step.state === 'current') + 1
    },
  },
}
</script>
