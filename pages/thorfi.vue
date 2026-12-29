<template>
  <Page>
    <Header v-if="route && !route.ownTitle" :title="route.text" />
    <div>
      <nuxt-child keep-alive />
    </div>
  </Page>
</template>

<script>
export default {
  data() {
    return {
      // ownTitle: the page draws its own title row
      routes: [
        ...(process.env.NETWORK !== 'chainnet'
          ? [{ link: '/thorfi/tcy', text: 'TCY', ownTitle: true }]
          : []),
        {
          link: '/thorfi/synths',
          text: 'Synths',
          ownTitle: true,
        },
        {
          name: 'Denoms',
          link: '/thorfi/denom',
        },
      ],
    }
  },
  computed: {
    route() {
      const path = this.$route.path.replace(/\/+$/, '')
      return this.routes.find((e) => e.link === path)
    },
  },
}
</script>
