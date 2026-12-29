<template>
  <nuxt-link :to="link.to" class="tx-back-link">
    <ArrowIcon class="tx-back-icon" />
    {{ link.label }}
  </nuxt-link>
</template>

<script>
import ArrowIcon from '~/assets/images/arrow.svg?inline'
import { backLink } from '~/utils/txOrigin'

export default {
  components: { ArrowIcon },
  computed: {
    link() {
      return backLink(this.$txOrigin.path)
    },
  },
}
</script>
