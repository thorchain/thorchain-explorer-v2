<template>
  <Card class="chain-status">
    <template #title>
      <h2 class="cs-title">Network status</h2>
      <span v-if="chains.length" :class="['cs-pill', state.tone]">
        <i class="cs-dot" />{{ state.title }}
      </span>
    </template>
    <template #header>
      <nuxt-link class="cs-link" to="/network">Network page</nuxt-link>
    </template>

    <p v-if="chains.length" class="cs-summary">
      <span v-for="p in summary.paused" :key="p.chain">
        <b>{{ p.chain }}</b> {{ p.text }} ·
      </span>
      <span v-if="summary.more">{{ summary.more }} more paused · </span>
      <span>
        {{ summary.available }} of {{ chains.length }} chains fully available
      </span>
    </p>

    <div class="cs-scroll">
      <table class="cs-table">
        <thead>
          <tr>
            <th scope="col">Chain</th>
            <th v-for="f in statusFields" :key="f.field" scope="col">
              {{ f.label }}
            </th>
          </tr>
        </thead>
        <tbody v-if="chains.length">
          <tr v-for="c in chains" :key="c.chain" :class="{ halted: c.halted }">
            <th scope="row">
              <span class="cs-chain">
                <asset-icon :asset="baseChainAsset(c.chain)" height="20px" />
                {{ c.chain }}
              </span>
            </th>
            <td v-for="f in statusFields" :key="f.field">
              <i
                v-if="c.halts[f.field].status === 'ok'"
                class="cs-dot good"
                role="img"
                aria-label="Available"
              />
              <span
                v-else
                v-tooltip="c.halts[f.field].reason"
                :class="['cs-pill', cell(c.halts[f.field]).tone]"
              >
                <i class="cs-dot" />{{ cell(c.halts[f.field]).label }}
              </span>
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr v-for="i in 13" :key="i">
            <th scope="row">
              <span class="cs-chain">
                <skeleton-loader class="cs-skel" width="20px" height="20px" />
                <skeleton-loader class="cs-skel" width="3rem" height="0.6rem" />
              </span>
            </th>
            <td v-for="f in statusFields" :key="f.field">
              <skeleton-loader class="cs-skel" width="8px" height="8px" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #footer>
      <div class="cs-foot">
        <span class="cs-key">
          <span><i class="cs-dot good" />Available</span>
          <span><i class="cs-dot bad" />Paused</span>
        </span>
        <span v-if="latestChurn">
          Last churn
          <nuxt-link :to="`/block/${latestChurn.height}`">{{
            churnDate(latestChurn.date)
          }}</nuxt-link>
          · {{ churnAge(latestChurn.date) }}
        </span>
      </div>
    </template>
  </Card>
</template>

<script>
import moment from 'moment'
import { mapGetters } from 'vuex'
import { HALT_FIELDS, chainHalts, networkHaltStatus } from '~/utils/chainHalts'
import { haltBanner, pausedSummary } from '~/utils/networkOverview'

const CELLS = {
  halted: { label: 'Paused', tone: 'bad' },
  scheduled: { label: 'Scheduled', tone: 'warn' },
  unknown: { label: 'Unknown', tone: 'warn' },
}

export default {
  name: 'ChainStatus',
  props: {
    inboundData: {
      type: Array,
      default: () => [],
    },
    mimir: {
      type: Object,
      default: () => null,
    },
  },
  data() {
    return {
      latestChurn: null,
      statusFields: HALT_FIELDS,
    }
  },
  computed: {
    ...mapGetters({
      chainsHeight: 'getChainsHeight',
    }),
    // Chains with something paused first, then by name
    chains() {
      return (this.inboundData ?? [])
        .map((inbound) => {
          const halts = chainHalts(inbound, this.mimir, this.chainsHeight?.THOR)
          const halted = HALT_FIELDS.some(
            (f) => halts[f.field].status === 'halted'
          )
          return { chain: inbound.chain, halts, halted }
        })
        .sort((a, b) => b.halted - a.halted || a.chain.localeCompare(b.chain))
    },
    summary() {
      return pausedSummary(this.chains)
    },
    state() {
      const banner = haltBanner(
        this.chains.map((c) => ({
          name: c.chain,
          halts: c.halts,
          pausedAssets: [],
        }))
      )
      if (banner) return banner
      return networkHaltStatus(this.chains.map((c) => c.halts)) === 'Unknown'
        ? { title: 'Partly unknown', tone: 'warn' }
        : { title: 'All operational', tone: 'good' }
    },
  },
  mounted() {
    this.$api
      .getChurn()
      .then(({ data }) => {
        if (data && data.length > 0) {
          this.latestChurn = data.reduce((a, c) =>
            +c.height > +a.height ? c : a
          )
        }
      })
      .catch((error) => {
        console.error('Error fetching churns:', error)
      })
  },
  methods: {
    cell({ status }) {
      return CELLS[status]
    },
    churnDate(timestamp) {
      return moment.unix(timestamp / 1e9).format('MMM D, YYYY')
    },
    churnAge(timestamp) {
      const days = moment().diff(moment.unix(timestamp / 1e9), 'days')
      if (!days) return 'today'
      return `${days} day${days === 1 ? '' : 's'} ago`
    },
  },
}
</script>

<style lang="scss" scoped>
.chain-status ::v-deep {
  .card-body {
    padding: $space-0;
  }
  .header-title-section {
    flex-wrap: wrap;
    gap: $space-6 $space-10;
  }
}
.good {
  --tone: var(--green);
}
.warn {
  --tone: var(--warning-color);
}
.bad {
  --tone: var(--red);
}

.cs-title {
  margin: $space-0;
  font-size: $font-size-desktop;
  font-weight: 700;
  color: var(--sec-font-color);

  @include lg {
    font-size: $font-size-md;
  }
}
.cs-link {
  font-size: $font-size-s;
  color: var(--primary-color);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
.cs-dot {
  display: inline-block;
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tone);
}
.cs-pill {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  padding: $space-2 $space-9;
  border-radius: $radius-full;
  font-size: $font-size-xs;
  font-weight: 600;
  white-space: nowrap;
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) 15%, transparent);

  .cs-dot {
    width: 6px;
    height: 6px;
  }
}
.cs-summary {
  margin: $space-0;
  padding: $space-10 $space-16;
  border-bottom: 1px solid var(--border-color);
  font-size: $font-size-xs;
  line-height: 1.5;
  color: var(--font-color);

  b {
    color: var(--sec-font-color);
  }
}

.cs-scroll {
  overflow-x: auto;
}
.cs-table {
  width: 100%;
  border-collapse: collapse;
  font-size: $font-size-s;

  th,
  td {
    height: 37px;
    padding: $space-0 $space-8;
    text-align: center;
  }
  tr + tr,
  tbody tr {
    border-top: 1px solid var(--border-color);
  }
  thead th {
    height: 32px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  th:first-child {
    padding-left: $space-16;
    text-align: left;
  }
  @media (max-width: 600px) {
    th,
    td {
      padding: $space-0 $space-2;
    }
    thead th {
      font-size: 10px;
      letter-spacing: 0;
    }
    .cs-pill {
      padding: $space-2 $space-7;
    }
    .cs-pill .cs-dot {
      display: none;
    }
  }
  .halted {
    background: color-mix(in srgb, var(--red) 6%, transparent);
  }
}
.cs-chain {
  display: inline-flex;
  align-items: center;
  gap: $space-10;
  font-weight: 600;
  color: var(--sec-font-color);
}
.cs-skel {
  display: inline-block;
  margin: $space-0;
}

.cs-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-6 $space-16;
  padding: $space-10 $space-16;
  font-size: $font-size-xs;
  color: var(--font-color);

  a {
    font-weight: 600;
    color: var(--sec-font-color);
    text-decoration: none;

    &:hover {
      color: var(--primary-color);
    }
  }
}
.cs-key {
  display: inline-flex;
  gap: $space-12;

  span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
}
</style>
