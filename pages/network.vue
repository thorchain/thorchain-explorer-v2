<template>
  <Page>
    <Header v-if="route && !route.ownTitle" :title="route.text" />
    <div>
      <nuxt-child />
    </div>
  </Page>
</template>

<script>
export default {
  data() {
    return {
      // ownTitle: the page draws its own title row
      routes: [
        {
          text: 'Network',
          link: '/network',
          ownTitle: true,
        },
        {
          text: 'Network settings',
          link: '/network/settings',
          ownTitle: true,
        },
        {
          text: 'Votes',
          link: '/network/votes',
        },
        {
          text: 'Pendulum',
          link: '/network/pendulum',
          ownTitle: true,
        },
        {
          text: 'Earnings',
          link: '/network/earnings',
          ownTitle: true,
        },
        {
          text: 'Outbound fees',
          link: '/network/outbound-fees',
          ownTitle: true,
        },
        {
          name: 'Map of Chains',
          link: '/network/mapofchains',
        }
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

<style lang="scss" scoped>
.nav-header {
  margin-bottom: $space-16;

  a {
    padding: $space-8 $space-12;
    margin: $space-0 0.1rem;
    color: var(--font-color);
    text-decoration: none;
    border-radius: $radius-s;

    &:first-of-type {
      margin-left: $space-0;
    }

    &:hover {
      background-color: var(--active-bg-color);
    }

    &.nuxt-link-exact-active {
      background-color: var(--active-bg-color);
      color: var(--sec-font-color);
    }
  }
}
</style>
