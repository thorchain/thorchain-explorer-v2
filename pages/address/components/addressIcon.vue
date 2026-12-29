<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="size < 12 ? 2.4 : 2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>

<script>
const PATHS = {
  wallet:
    'M3 7a2 2 0 0 1 2-2h13v4M3 7v10a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2zM16.5 14h.01',
  liquidity: 'M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z',
  bond: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z',
  tcy: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9 9h6M12 9v7',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  swap: 'M7 4l-4 4 4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  clock: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7v5l3 2',
  contract: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  transfer:
    'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  refund: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  tag: 'M20 12l-8 8-9-9V3h8l9 9zM7.5 7.5h.01',
  node: 'M5 4h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 13h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM7 7.5h.01M7 16.5h.01',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  out: 'M7 17L17 7M8 7h9v9',
  in: 'M17 7L7 17M16 17H7V8',
  self: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
}

export default {
  name: 'AddressIcon',
  props: {
    name: { type: String, required: true },
    size: { type: Number, default: 14 },
  },
  computed: {
    path() {
      return PATHS[this.name] ?? PATHS.list
    },
  },
}
</script>

<style lang="scss" scoped>
svg {
  flex: none;
}
</style>
