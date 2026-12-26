<template>
  <div class="tx-delivery">
    <div class="tx-delivery-caption tx-delivery-caption--delivered">
      <span class="tx-asset-label">Delivered</span>
      <span class="tx-delivered-readout mono">
        <span class="tx-delivered-readout__amounts">
          {{ deliveredDisplay }} of {{ totalDisplay }}
        </span>
        <span class="tx-delivered-readout__percent">
          {{ (percent * 100).toFixed(1) }}%
        </span>
      </span>
    </div>
    <div class="tx-delivery-bar">
      <div
        class="tx-delivery-bar__fill"
        :style="{ width: `${Math.min(percent, 1) * 100}%` }"
      />
      <div
        v-if="percent < 1"
        :class="[
          'tx-delivery-bar__pending',
          overdue ? 'tx-delivery-bar__pending--overdue' : null,
        ]"
        :style="{ width: `${(1 - Math.min(percent, 1)) * 100}%` }"
      />
    </div>
  </div>
</template>

<script>
// Two-segment delivery progress for a multi-leg outbound — solid green for
// what's landed, an amber hatched fill for what hasn't; once at least one
// leg is past its scheduled height that hatch starts drifting rather than
// turning red, since the leg is still queued and retrying (a wait, not a
// failure). No swap-hero equivalent (a swap only ever has one outbound, so
// it has no concept of partial delivery) — genuinely new. Percent is of the original withdrawn amount,
// not just of what's been scheduled to go out (matches the mockup: 11.4%
// = delivered / withdrawn, not delivered / sum-of-outbound-legs) — see
// resolveTxOutboundTotals.
export default {
  props: {
    percent: {
      type: Number,
      required: true,
    },
    deliveredDisplay: {
      type: String,
      required: true,
    },
    totalDisplay: {
      type: String,
      required: true,
    },
    overdue: {
      type: Boolean,
      default: false,
    },
  },
}
</script>
