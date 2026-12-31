<template>
  <span v-if="affiliates.list.length" class="tx-affiliates">
    <template v-for="(item, i) in affiliates.list">
      <span v-if="i" :key="`plus-${i}`" class="tx-affiliates__plus">+</span>
      <nuxt-link
        :key="`${item.code}-${i}`"
        v-tooltip="item.name || item.code.length > 12 ? item.code : undefined"
        :to="`/txs?type=swap&affiliate=${searchCodes(item.code)}`"
        :class="['tx-affiliates__name', { mono: !item.name }]"
        >{{ item.name || shortCode(item.code) }}</nuxt-link
      >
    </template>
    <span v-if="showFees && affiliates.bps" class="tx-affiliates__bps mono">{{
      affiliates.bps
    }}</span>
  </span>
</template>

<script>
import { affiliateMap, nameMapping } from '~/utils'
import { resolveAffiliates } from '~/pages/tx/state/affiliates.js'

// The swap's affiliates by name ("THORChain interface + x3"), each linking to
// its transactions. Codes without a known name stay as codes.
export default {
  props: {
    // From the parsed memo: "sto/x3" and "0/1"
    affiliate: { type: String, default: '' },
    fee: { type: [String, Number], default: '' },
    showFees: { type: Boolean, default: false },
  },
  computed: {
    affiliates() {
      return resolveAffiliates(
        { affiliate: this.affiliate, fee: this.fee },
        affiliateMap
      )
    },
  },
  methods: {
    // An interface can use several codes; its page lists them all.
    searchCodes(code) {
      const group = Object.values(nameMapping).find((codes) =>
        codes.includes(code)
      )
      return (group ?? [code]).join(',')
    },
    // An affiliate can also be a full THORChain address.
    shortCode(code) {
      return code.length > 12 ? this.addressFormatV2(code) : code
    },
  },
}
</script>
