<template>
  <Page>
    <div class="txs-explorer">
      <section class="title-row">
        <div>
          <h1>Transactions</h1>
          <p>
            Every action on THORChain and Rujira: swaps, trades, liquidity and
            more.
          </p>
        </div>
        <div class="title-row__side">
          <div v-if="latestBlock" class="live">
            <i class="live__dot" />
            Live · block
            <b class="mono">{{ latestBlock | number('0,0') }}</b>
          </div>
          <span v-if="count !== undefined && !loading" class="count">
            <b class="mono">{{ count | number('0,0') }}</b>
            {{
              count === 1
                ? 'transaction matches these filters'
                : 'transactions match these filters'
            }}
          </span>
        </div>
      </section>

      <section class="filters" aria-label="Filters">
        <div class="tabs" role="group" aria-label="Transaction type">
          <button
            v-for="g in groups"
            :key="g.key"
            type="button"
            :aria-pressed="String(g.key === active.group)"
            @click="go(selectTab($route.query, g.key))"
          >
            {{ g.label }}
          </button>
        </div>

        <div
          v-if="subs.length > 1"
          class="subs"
          role="group"
          aria-label="Subtype"
        >
          <button
            v-for="s in subs"
            :key="s.key"
            type="button"
            :aria-pressed="String(s.key === active.sub)"
            @click="go(selectTab($route.query, active.group, s.key))"
          >
            {{ s.label }}
          </button>
        </div>

        <div class="filter-row">
          <form class="search" role="search" @submit.prevent="search">
            <SearchIcon class="search__icon" />
            <input
              v-model="searchValue"
              type="search"
              placeholder="Filter by address, tx hash or affiliate"
              aria-label="Filter by address, tx hash or affiliate"
              @keydown.stop
            />
          </form>
          <label class="asset">
            <span>Asset</span>
            <Select
              :value="$route.query.asset || ''"
              :options="assetOptions"
              label="Asset"
              bare
              @input="go(setAsset($route.query, $event))"
            />
          </label>
          <advanced-filter />
        </div>

        <div v-if="applied.length" class="applied">
          <span class="applied__title">Filters</span>
          <span v-for="f in applied" :key="f.name" class="chip">
            <span class="chip__name">{{ f.name }}</span>
            {{ f.value }}
            <button
              type="button"
              :aria-label="`Remove ${f.name.toLowerCase()} filter`"
              @click="go(removeFilter($route.query, f))"
            >
              <CrossIcon />
            </button>
          </span>
          <button
            type="button"
            class="clear"
            @click="go(clearFilters($route.query))"
          >
            Clear all
          </button>
        </div>
      </section>

      <div v-if="error" class="error-container" role="alert">
        Couldn't load transactions for these filters. Try again, or change the
        filters.
      </div>

      <section v-else class="list" aria-label="Transactions">
        <transaction-table
          :actions="(txs && txs.actions) || []"
          :loading="loading"
        />
        <div v-if="!loading && txs && txs.actions.length" class="key">
          <span>Type colours</span>
          <span v-for="k in typeKey" :key="k.label" class="key__item">
            <i :style="{ background: `var(${k.hue})` }" />
            {{ k.label }}
          </span>
        </div>
      </section>

      <NewPagination
        v-if="txs && txs.actions && count <= 2000"
        :total-rows="count"
        :per-page="limit"
        :current-page="currentPage"
        @change="onPageChange"
      />
      <pagination
        v-else-if="txs && txs.actions"
        :loading="loading"
        :meta="txs && txs.actions"
        @nextPage="goNext"
        @prevPage="goPrev"
      />
    </div>
  </Page>
</template>

<script>
import advancedFilter from './components/advancedFilter.vue'
import NewPagination from '~/components/NewPagination.vue'
import Pagination from '~/components/Pagination.vue'
import TransactionTable from '~/components/transactions/TransactionTable.vue'
import SearchIcon from '~/assets/images/search.svg?inline'
import CrossIcon from '~/assets/images/cross.svg?inline'
import {
  ASSET_KINDS,
  TX_GROUPS,
  actionsParams,
  activeTab,
  appliedFilters,
  clearFilters,
  removeFilter,
  searchFilter,
  selectTab,
  setAsset,
} from '~/utils/txFilters'

// The colours of the badges in TransactionStatus
const TYPE_KEY = [
  { label: 'Swap', hue: '--type-green' },
  { label: 'Liquidity', hue: '--type-cyan' },
  { label: 'Transfer', hue: '--type-blue' },
  { label: 'Refund', hue: '--hue-yellow' },
  { label: 'Contract', hue: '--type-purple' },
  { label: 'TCY', hue: '--type-yellow' },
  { label: 'Bond', hue: '--type-pink' },
  { label: 'Withdrawn or cancelled', hue: '--type-orange' },
  { label: 'Failed', hue: '--type-red' },
]

export default {
  name: 'TxsPage',
  components: {
    advancedFilter,
    CrossIcon,
    NewPagination,
    Pagination,
    SearchIcon,
    TransactionTable,
  },
  data() {
    return {
      txs: undefined,
      loading: true,
      limit: 20,
      nextPageToken: undefined,
      prevPageToken: undefined,
      error: false,
      currentPage: 1,
      // undefined when the API gives no total, as for most busy filters
      count: undefined,
      fetchRequestId: 0,
      searchValue: '',
      typeKey: TYPE_KEY,
      groups: [{ key: 'all', label: 'All' }, ...TX_GROUPS],
    }
  },
  head: {
    title: 'THORChain Network Explorer | Transactions',
  },
  computed: {
    latestBlock() {
      return this.$store.getters.getChainsHeight?.THOR
    },
    active() {
      return activeTab(this.$route.query)
    },
    subs() {
      const group = TX_GROUPS.find((g) => g.key === this.active.group)
      if (!group) return []
      const all = group.key === 'swaps' ? 'All swaps' : 'All'
      return group.subs.length > 1
        ? [{ key: 'all', label: all }, ...group.subs]
        : []
    },
    applied() {
      return appliedFilters(this.$route.query)
    },
    assetOptions() {
      const { asset } = this.$route.query
      const options = [
        { value: '', label: 'Any' },
        ...Object.entries(ASSET_KINDS).map(([value, label]) => ({
          value,
          label,
        })),
      ]
      // one asset, picked in More filters
      if (asset && !ASSET_KINDS[asset]) {
        options.push({ value: asset, label: asset })
      }
      return options
    },
  },
  watch: {
    '$route.query': {
      handler: 'fetchData',
      deep: true,
    },
  },
  mounted() {
    // A plain visit starts on L1 swaps; the watcher then loads them
    if (Object.keys(this.$route.query).length === 0) {
      this.$router.replace({ query: { type: 'swap', asset: 'native' } })
    } else {
      this.fetchData(this.$route.query)
    }
  },
  methods: {
    clearFilters,
    removeFilter,
    selectTab,
    setAsset,
    go(query) {
      this.$router.push({ query })
    },
    search() {
      if (!this.searchValue.trim()) return
      this.go(searchFilter(this.$route.query, this.searchValue))
      this.searchValue = ''
    },
    goNext() {
      if (!this.nextPageToken) return
      this.$router.push({
        query: {
          ...this.$route.query,
          nextPageToken: this.nextPageToken,
          prevPageToken: undefined,
        },
      })
    },
    goPrev() {
      if (!this.prevPageToken) return
      this.$router.push({
        query: {
          ...this.$route.query,
          prevPageToken: this.prevPageToken,
          nextPageToken: undefined,
        },
      })
    },
    onPageChange(newPage) {
      this.currentPage = newPage
      this.$router.push({
        path: this.$route.path,
        query: { ...this.$route.query, page: newPage },
      })
    },
    fetchData(query) {
      const requestId = ++this.fetchRequestId
      this.loading = true

      this.currentPage = +query.page || 1
      const offset =
        this.currentPage > 1 ? (this.currentPage - 1) * this.limit : undefined

      this.$api
        .getActionsNoCancel({
          limit: this.limit,
          ...actionsParams(query),
          offset,
        })
        .then(({ data }) => {
          if (requestId !== this.fetchRequestId) return
          this.txs = data
          this.nextPageToken = data.meta.nextPageToken
          this.prevPageToken = data.meta.prevPageToken
          const count = parseInt(data.count)
          this.count = count >= 0 ? count : undefined
          this.error = false
          this.loading = false
        })
        .catch((error) => {
          if (requestId !== this.fetchRequestId) return
          this.count = undefined
          this.txs = undefined
          this.error = true
          this.loading = false
          console.error(error)
        })
    },
  },
}
</script>

<style lang="scss" scoped>
.txs-explorer {
  display: flex;
  flex-direction: column;
  gap: $space-16;
}

.title-row,
.filters {
  margin: 0 $space-10;

  @include md {
    margin: 0;
  }
}

button {
  margin: 0;
  font: inherit;
  cursor: pointer;
}

button:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: $space-12;

  h1 {
    margin: 0 0 $space-6;
    font-size: 24px;
    font-weight: 700;
    color: var(--sec-font-color);
  }

  p {
    margin: 0;
    font-size: $font-size-s;
    color: var(--font-color);
  }

  &__side {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: $space-6;

    @include md {
      align-items: flex-end;
    }
  }
}

.live,
.count {
  font-size: $font-size-xs;
  color: var(--font-color);

  b {
    font-weight: 600;
    color: var(--sec-font-color);
  }
}

.live {
  display: flex;
  align-items: center;
  gap: $space-8;
  min-height: 40px;
  padding: 0 $space-14;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--card-bg-color);

  &__dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--primary-color);
  }
}

.filters {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--card-bg-color);
}

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2;
  padding: 0 $space-12;
  border-bottom: 1px solid var(--border-color);

  button {
    min-height: 44px;
    margin-bottom: -1px;
    padding: 0 $space-14;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--font-color);
    font-size: $font-size-sm;
    font-weight: 500;

    &:hover {
      color: var(--sec-font-color);
    }

    &[aria-pressed='true'] {
      border-bottom-color: var(--primary-color);
      color: var(--sec-font-color);
      font-weight: 600;
    }

    &:focus-visible {
      outline-offset: -2px;
    }
  }
}

.subs {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6;
  padding: $space-12 $space-16 0;

  button {
    min-height: 32px;
    padding: 0 $space-12;
    border: 1px solid var(--border-color);
    border-radius: 999px;
    background: var(--bgl-color);
    color: var(--sec-font-color);
    font-size: $font-size-xs;
    font-weight: 600;

    &:hover {
      border-color: var(--text-faint-color);
    }

    &[aria-pressed='true'] {
      border-color: var(--chip-on-border);
      background: var(--chip-on-bg);
      color: var(--chip-on-text);
    }
  }
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8;
  padding: $space-12 $space-16;
}

.search,
.asset {
  display: flex;
  align-items: center;
  gap: $space-8;
  box-sizing: border-box;
  min-height: 40px;
  padding: 0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--bgl-color);
  font-size: $font-size-s;
  color: var(--font-color);
}

.search {
  flex: 1 1 280px;

  &:focus-within {
    border-color: var(--primary-color);
  }

  &__icon {
    flex: none;
    width: 1rem;
    height: 1rem;
    fill: var(--font-color);
  }

  input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--sec-font-color);
    font: inherit;

    &::placeholder {
      color: var(--text-faint-color);
    }
  }
}

.applied {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-6;
  padding: $space-10 $space-16;
  border-top: 1px solid var(--divider-color);
  font-size: $font-size-xs;

  &__title {
    margin-right: $space-4;
    color: var(--font-color);
  }

  .clear {
    min-height: 28px;
    padding: 0 $space-8;
    border: none;
    background: none;
    color: var(--primary-color);
  }
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  padding: $space-3 $space-4 $space-3 $space-10;
  border: 1px solid var(--chip-on-border);
  border-radius: 999px;
  background: var(--chip-on-bg);
  color: var(--sec-font-color);

  &__name {
    color: var(--font-color);
  }

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--chip-on-text);
  }

  svg {
    width: 0.6rem;
    height: 0.6rem;
  }
}

.list {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--card-bg-color);
  overflow: hidden;
}

.key {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8 $space-14;
  padding: $space-10 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: $font-size-xs;
  color: var(--font-color);

  &__item {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
    color: var(--sec-font-color);
  }

  i {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
}

.error-container {
  padding: $space-16;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--red-bg);
  color: var(--red);
  font-size: $font-size-s;
}
</style>
