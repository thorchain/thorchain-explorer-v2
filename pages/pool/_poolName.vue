<template>
  <Page class="ov-page">
    <span class="ov-crumbs">
      <nuxt-link to="/pools">Pools</nuxt-link> / {{ name }}
    </span>
    <header class="ph-card">
      <div class="ph-main">
        <asset-icon :asset="poolName" height="2.75rem" />
        <div class="ph-title">
          <h1>
            {{ name }}
            <span v-if="pool" :class="['ph-status', statusTone]">
              {{ pool.status }}
            </span>
          </h1>
          <p>{{ ticker }} paired with RUNE</p>
        </div>
        <ul class="ph-switches">
          <li v-for="s in switches" :key="s.text" :class="s.tone">
            <i />{{ s.text }}
          </li>
        </ul>
      </div>
      <nav class="ph-tabs" aria-label="Pool sections">
        <nuxt-link :to="`/pool/${poolName}`">Overview</nuxt-link>
        <nuxt-link :to="`/pool/${poolName}/lp`">
          LP positions
          <span v-if="members" class="mono ph-count">{{
            members | number('0,0')
          }}</span>
        </nuxt-link>
        <nuxt-link :to="`/pool/${poolName}/txs`">Transactions</nuxt-link>
      </nav>
    </header>
    <nuxt-child
      :key="$route.path"
      keep-alive
      :keep-alive-props="{ max: 3 }"
      :pool-name="poolName"
      :pool="pool"
      :inbound="inbound"
      :stats="stats"
      :failed="failed"
    />
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import { poolSwitches } from '~/utils/poolOverview'
import { shortAsset, tickerOf } from '~/utils/poolsOverview'

const STATUS_TONES = { available: 'good', staged: 'warn', suspended: 'bad' }

export default {
  asyncData({ params }) {
    return { poolName: params.poolName }
  },
  data() {
    return {
      // THORNode's pool, its chain's inbound address and Midgard's 30-day stats
      pool: undefined,
      inbound: undefined,
      stats: undefined,
      mimir: undefined,
      failed: false,
    }
  },
  head() {
    return { title: `THORChain Network Explorer | ${this.name} pool` }
  },
  computed: {
    ...mapGetters({ chainsHeight: 'getChainsHeight' }),
    name() {
      return shortAsset(this.poolName)
    },
    ticker() {
      return tickerOf(this.poolName)
    },
    members() {
      return +this.stats?.uniqueMemberCount || 0
    },
    statusTone() {
      return STATUS_TONES[this.pool.status.toLowerCase()]
    },
    switches() {
      const { trading, deposits, withdrawals } = poolSwitches({
        pool: this.pool,
        inbound: this.inbound,
        mimir: this.mimir,
        height: +this.chainsHeight?.THOR,
      })
      const row = (label, on, word) => ({
        text: `${label} ${on === null ? '—' : on ? word : 'paused'}`,
        tone: on === null ? '' : on ? 'good' : 'bad',
      })
      return [
        row('Trading', trading, 'on'),
        row('Deposits', deposits, 'open'),
        row('Withdrawals', withdrawals, 'open'),
      ]
    },
  },
  watch: {
    poolName: 'load',
  },
  mounted() {
    this.load()
  },
  methods: {
    async load() {
      const { poolName } = this
      const chain = poolName.split('.')[0]
      this.pool = this.inbound = this.stats = undefined
      this.failed = false
      const get = async (request, apply) => {
        try {
          const { data } = await request
          // another pool was opened while this one loaded
          if (poolName === this.poolName) apply(data)
        } catch (error) {
          console.warn(`Failed to load a part of ${poolName}:`, error)
          return error
        }
      }
      const [error] = await Promise.all([
        get(this.$api.getPoolDetail(poolName), (d) => (this.pool = d)),
        get(this.$api.getPoolStats(poolName, '30d'), (d) => (this.stats = d)),
        get(this.$api.getInboundAddresses(), (d) => {
          this.inbound = d.find((x) => x.chain === chain)
        }),
        get(this.$api.getMimir(), (d) => (this.mimir = d)),
      ])
      if (error && poolName === this.poolName) this.failed = true
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.ph-card {
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
}
.ph-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-14;
  padding: $space-18;
}
.ph-title {
  flex: 1 1 14rem;

  h1 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-10;
  }
  p {
    font-size: $font-size-s;
  }
}
.ph-status {
  padding: $space-2 $space-8;
  border-radius: $radius-full;
  background: color-mix(in srgb, var(--tone, gray) 16%, transparent);
  color: var(--tone, inherit);
  font-size: $font-size-xs;
  font-weight: 600;
}
.ph-switches {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: inline-flex;
    align-items: center;
    gap: $space-8;
    padding: $space-6 $space-12;
    border: 1px solid var(--border-color);
    border-radius: $radius-full;
    color: var(--sec-font-color);
    font-size: $font-size-xs;
  }
  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--tone, var(--text-faint-color));
  }
}
.ph-tabs {
  display: flex;
  overflow-x: auto;
  padding: $space-0 $space-12;
  border-top: 1px solid var(--border-color);

  a {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: $space-6;
    min-height: 44px;
    padding: $space-0 $space-12;
    border-bottom: 2px solid transparent;
    color: var(--font-color);
    font-size: $font-size-s;
    font-weight: 500;
    text-decoration: none;

    &:hover {
      color: var(--sec-font-color);
    }
    &:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    &.nuxt-link-exact-active {
      border-color: var(--primary-color);
      color: var(--sec-font-color);
      font-weight: 600;
    }
  }
}
.ph-count {
  padding: $space-2 $space-6;
  border-radius: $radius-full;
  background: var(--divider-color);
  font-size: 11px;
}
</style>
