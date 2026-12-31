<template>
  <div class="tx-memo-row">
    <button
      type="button"
      class="tx-memo-row__head"
      :aria-expanded="`${open}`"
      @click="open = !open"
    >
      <span class="tx-detail-key">Memo</span>
      <span class="tx-memo-row__value">
        <span class="tx-memo-row__raw mono">{{
          reference ? reference.raw : memo
        }}</span>
        <span v-if="reference" class="tx-memo-row__tag">Reference</span>
        <AngleIcon
          :class="['tx-memo-row__caret', { 'tx-memo-row__caret--open': open }]"
          aria-hidden="true"
        />
      </span>
    </button>
    <div v-if="open" class="tx-memo-row__panel">
      <span v-if="reference">
        The sender used a short reference instead of a full memo. It resolves
        to:
      </span>
      <span class="tx-memo-row__full">
        <code class="mono">{{ reference ? reference.memo : memo }}</code>
        <Copy :str-copy="reference ? reference.memo : memo" />
      </span>
      <span
        v-if="reference && reference.height"
        class="tx-memo-row__registration"
      >
        Registered at block
        <nuxt-link :to="`/block/${reference.height}`" class="tx-link mono">{{
          normalFormat(reference.height)
        }}</nuxt-link>
        <template v-if="reference.registeredBy">
          by
          <nuxt-link
            v-tooltip="reference.registeredBy"
            :to="`/address/${reference.registeredBy}`"
            class="tx-link mono"
            >{{ addressFormatV2(reference.registeredBy) }}</nuxt-link
          >
        </template>
      </span>
    </div>
  </div>
</template>

<script>
import Copy from '~/components/Copy.vue'
import AngleIcon from '~/assets/images/angle-down.svg?inline'

// Details row with the raw memo, opening to the full text. A reference memo
// (`r:<number>`) opens to the memo registered for it.
export default {
  components: { Copy, AngleIcon },
  props: {
    memo: { type: String, required: true },
    // { raw, memo, height, registeredBy } | null
    reference: { type: Object, default: null },
  },
  data() {
    return { open: false }
  },
}
</script>
