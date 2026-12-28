<template>
  <Card class="affiliate-leaders">
    <template #title>
      <h2 class="al-title">Affiliates</h2>
      <span class="al-sub">Last 30 days · top {{ limit }}</span>
    </template>
    <template #header>
      <nuxt-link class="al-link" to="/insights/leaderboard?period=month">
        All affiliates
      </nuxt-link>
    </template>

    <div class="al-tabs" role="group" aria-label="Rank affiliates by">
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        :class="{ active: t.key === sortKey }"
        :aria-pressed="String(t.key === sortKey)"
        @click="sortKey = t.key"
      >
        {{ t.label }}
      </button>
    </div>

    <p v-if="affiliates && !leaders.length" class="al-empty">
      Affiliate figures are unavailable right now.
    </p>
    <ol v-else class="al-list">
      <template v-if="affiliates">
        <li v-for="(a, i) in leaders" :key="a.affiliate">
          <nuxt-link
            :class="['al-row', `rank-${i + 1}`]"
            :to="{
              path: '/charts/affiliates',
              query: { period: '14d', affiliate: a.affiliate },
            }"
          >
            <span class="al-rank mono">{{ i + 1 }}.</span>
            <img v-if="a.icon" class="al-icon" :src="a.icon" alt="" />
            <span
              v-else
              :class="['al-icon', { 'no-profile': !a.known }]"
              aria-hidden="true"
            >
              {{ a.initials }}
            </span>
            <span class="al-name">
              <b :class="{ mono: !a.known }">
                <span class="al-text">{{ a.name }}</span>
                <api-icon
                  v-if="a.multi"
                  v-tooltip="'Aggregator'"
                  class="al-agg"
                  role="img"
                  aria-label="Aggregator"
                />
              </b>
              <small v-if="!a.known">
                {{ a.isAddress ? 'Address' : 'THORName' }}, no profile
              </small>
            </span>
            <b class="al-value mono">{{ format(a[sortKey]) }}</b>
          </nuxt-link>
        </li>
      </template>
      <template v-else>
        <li v-for="i in limit" :key="i" class="al-row">
          <span class="al-rank mono">{{ i }}.</span>
          <skeleton-loader class="al-skel" width="26px" height="26px" />
          <skeleton-loader class="al-skel" width="7rem" height="0.7rem" />
          <skeleton-loader class="al-skel" width="4.5rem" height="0.7rem" />
        </li>
      </template>
    </ol>

    <template #footer>
      <div class="al-key">
        <span>
          <i class="al-icon no-profile" aria-hidden="true">Aa</i>
          No logo or profile yet
        </span>
        <span><api-icon class="al-agg" aria-hidden="true" />Aggregator</span>
      </div>
    </template>
  </Card>
</template>

<script>
import { mapGetters } from 'vuex'
import { orderBy } from 'lodash'
import { affiliateMap } from '~/utils'
import ApiIcon from '~/assets/images/api.svg?inline'

const TABS = [
  { key: 'total_volume_usd', label: 'Volume', format: '$0,0.00a' },
  { key: 'affiliate_fees_usd', label: 'Fees collected', format: '$0,0.00a' },
  { key: 'total_swaps', label: 'Swaps', format: '0,0' },
  { key: 'vc', label: 'Avg swap size', format: '$0,0' },
]

// Square logos only: the others are wordmarks, which would repeat the name
const squareLogos = require.context(
  '~/assets/images',
  false,
  /-no-name.*\.png$/
)

export default {
  name: 'AffiliateLeaders',
  components: { ApiIcon },
  props: {
    // null while loading, empty when it could not be loaded
    affiliates: {
      type: Array,
      default: null,
    },
    limit: {
      type: Number,
      default: 5,
    },
  },
  data() {
    return {
      tabs: TABS,
      sortKey: TABS[0].key,
    }
  },
  computed: {
    ...mapGetters({
      theme: 'getTheme',
    }),
    leaders() {
      const ranked = (this.affiliates ?? []).filter((a) => a[this.sortKey] > 0)
      return orderBy(ranked, [this.sortKey], ['desc'])
        .slice(0, this.limit)
        .map((a) => {
          const profile = affiliateMap[a.affiliate]
          const isAddress =
            !profile && /^s?thor1[a-z0-9]{38}$/.test(a.affiliate)
          const name = profile?.name ?? a.affiliate
          return {
            ...a,
            name: isAddress ? this.addressFormatV2(name) : name,
            isAddress,
            known: !!profile,
            icon: this.logo(profile?.icon),
            initials: this.initials(name),
          }
        })
    },
  },
  methods: {
    format(value) {
      const { format } = TABS.find((t) => t.key === this.sortKey)
      const text = this.$options.filters.number(value, format.replace('$', ''))
      return format.startsWith('$') ? `$${text}` : text
    },
    logo(icon) {
      if (!icon) return null
      const files = [`./${icon}-no-name.png`]
      if (this.theme !== 'light') files.unshift(`./${icon}-no-name-dark.png`)
      const file = files.find((f) => squareLogos.keys().includes(f))
      return file ? squareLogos(file) : null
    },
    // "Trust Wallet" → TW, "SwapKit" → SK, "uwm" → UW
    initials(name) {
      const parts = name.match(/[A-Z]?[a-z0-9]+|[A-Z]+/g) ?? [name]
      return (
        parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)
      ).toUpperCase()
    },
  },
}
</script>

<style lang="scss" scoped>
.affiliate-leaders ::v-deep {
  .card-header {
    border-bottom: none;
    padding-bottom: $space-8;
  }
  .card-body {
    padding: $space-0;
  }
}
.al-title {
  margin: $space-0;
  font-size: $font-size-desktop;
  font-weight: 700;
  color: var(--sec-font-color);

  @include lg {
    font-size: $font-size-md;
  }
}
.al-sub {
  margin-left: $space-10;
  font-size: $font-size-xs;
  color: var(--font-color);
}
.al-link {
  font-size: $font-size-s;
  color: var(--primary-color);
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.al-tabs {
  display: flex;
  overflow-x: auto;
  padding: $space-0 $space-12;
  border-bottom: 1px solid var(--border-color);
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    flex: none;
    min-height: 40px;
    padding: $space-0 $space-12;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    font-family: inherit;
    font-size: $font-size-s;
    color: var(--font-color);
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }
    &.active {
      border-bottom-color: var(--primary-color);
      font-weight: 600;
      color: var(--sec-font-color);
    }
    &:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
  }
}

.al-list {
  margin: $space-0;
  padding: $space-0;
  list-style: none;

  li + li {
    border-top: 1px solid var(--border-color);
  }
}
.al-row {
  --rank: var(--font-color);
  display: grid;
  grid-template-columns: 32px 26px minmax(0, 1fr) auto;
  align-items: center;
  gap: $space-10;
  min-height: 52px;
  padding: $space-6 $space-16;
  text-decoration: none;

  &.rank-1 {
    --rank: var(--warning-color);
  }
  &.rank-2 {
    --rank: var(--sec-font-color);
  }
  &.rank-3 {
    --rank: color-mix(in srgb, #fb923c 80%, var(--sec-font-color));
  }
  &[href]:hover {
    background: var(--active-bg-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
}
.al-rank,
.al-value {
  font-size: $font-size-sm;
  font-weight: 600;
  color: var(--rank);
}
.al-value {
  text-align: right;
}
.rank-4 .al-value,
.rank-5 .al-value {
  color: var(--sec-font-color);
}
.al-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--active-bg-color);
  font-size: 10px;
  font-style: normal;
  font-weight: 700;
  color: var(--sec-font-color);
  object-fit: contain;

  &.no-profile {
    border: 1px dashed var(--text-faint-color);
    color: var(--font-color);
  }
}
img.al-icon {
  background: none;
}
.al-name {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  min-width: 0;

  b {
    display: flex;
    align-items: center;
    gap: $space-6;
    font-size: $font-size-sm;
    font-weight: 600;
    color: var(--sec-font-color);
  }
  small {
    font-size: $font-size-xs;
    color: var(--text-faint-color);
  }
}
.al-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.al-agg {
  flex: none;
  width: 13px;
  height: 13px;
  fill: var(--font-color);
}
.al-skel {
  margin: $space-0;
}
.al-empty {
  margin: $space-0;
  padding: $space-20;
  text-align: center;
  font-size: $font-size-s;
}
.al-key {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6 $space-18;
  padding: $space-10 $space-16;
  font-size: $font-size-xs;
  color: var(--font-color);

  span {
    display: inline-flex;
    align-items: center;
    gap: $space-8;
  }
  .al-icon {
    width: 18px;
    height: 18px;
    font-size: 8px;
  }
}
</style>
