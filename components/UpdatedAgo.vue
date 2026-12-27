<template>
  <span>{{ text }}</span>
</template>

<script>
// Ticks on its own, so the page around it isn't re-rendered every second
export default {
  props: {
    // ms timestamp of the last successful refresh
    time: { type: Number, default: undefined },
  },
  data() {
    return { now: Date.now() }
  },
  computed: {
    text() {
      if (!this.time) return 'updating…'
      const seconds = Math.max(0, Math.floor((this.now - this.time) / 1000))
      return seconds < 60
        ? `updated ${seconds}s ago`
        : `updated ${Math.floor(seconds / 60)}m ago`
    },
  },
  watch: {
    time() {
      this.now = Date.now()
    },
  },
  mounted() {
    this.interval = setInterval(() => {
      this.now = Date.now()
    }, 1000)
  },
  beforeDestroy() {
    clearInterval(this.interval)
  },
}
</script>
