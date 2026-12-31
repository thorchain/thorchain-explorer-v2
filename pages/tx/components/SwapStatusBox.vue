<template>
  <div class="tx-status-box" role="status">
    <WaitingIcon class="tx-status-box__icon" aria-hidden="true" />
    <div>
      <div class="tx-status-box__title">{{ title }}</div>
      <div class="tx-status-box__body"><slot /></div>
    </div>
  </div>
</template>

<script>
import WaitingIcon from '~/assets/images/waiting.svg?inline'

// One plain sentence on what a pending swap is waiting for.
export default {
  components: { WaitingIcon },
  props: {
    title: { type: String, required: true },
  },
}
</script>
