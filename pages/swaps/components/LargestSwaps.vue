<template>
  <section class="ov-card ls-card">
    <div class="ov-head ls-head">
      <div>
        <h2>Largest swaps</h2>
        <span class="label">{{ period.range }} · by value</span>
      </div>
      <div class="ls-controls">
        <span v-if="summary" class="ls-summary label">
          <template v-if="summary.affiliate">
            <b>{{ summary.affiliate.count }} of {{ rows.length }}</b>
            came through {{ summary.affiliate.key }}
          </template>
          <template v-if="summary.affiliate && summary.pair"> · </template>
          <template v-if="summary.pair">
            <b>
              {{ summary.pair.count }}
              <template v-if="!summary.affiliate">
                of {{ rows.length }}</template
              >
            </b>
            were {{ summary.pair.assets.map(ticker).join(' → ') }}
          </template>
        </span>
        <option-toggle
          label="Table period"
          :options="periods"
          :value="period.key"
          @input="$emit('period', $event)"
        />
        <button
          type="button"
          class="sw-icon-button"
          aria-label="Download the largest swaps as CSV"
          :disabled="!rows.length"
          @click="download"
        >
          <file-download />
        </button>
      </div>
    </div>

    <div v-if="loading" class="ls-loading" aria-hidden="true">
      <i v-for="i in 8" :key="i" class="sk" />
    </div>
    <p v-else-if="failed" class="ov-empty">
      The largest swaps are unavailable right now.
      <button type="button" class="ov-link sw-retry" @click="load">
        Try again
      </button>
    </p>
    <p v-else-if="!rows.length" class="ov-empty">No swaps in this period.</p>
    <template v-else>
      <div class="ls-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Transaction</th>
              <th scope="col">Swap</th>
              <th scope="col">From / to</th>
              <th scope="col">Affiliate</th>
              <th scope="col" class="r">Value</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="line in lines">
              <tr v-if="line.members" :key="line.key" class="ls-group">
                <td colspan="5">
                  <button
                    type="button"
                    :aria-expanded="String(!!open[line.key])"
                    @click="$set(open, line.key, !open[line.key])"
                  >
                    <angle-icon class="caret" />
                    <b class="title">
                      {{ line.members.length }} similar
                      {{ ticker(line.inAsset) }} →
                      {{ ticker(line.outAsset) }} swaps in {{ blocks(line) }}
                    </b>
                    <span class="coins">
                      <coin-amount
                        class="chip"
                        :asset="line.inAsset"
                        :amount="line.inAmount"
                      />
                      <span class="faint">→</span>
                      <coin-amount
                        v-if="line.outAmount !== null"
                        class="chip"
                        :asset="line.outAsset"
                        :amount="line.outAmount"
                      />
                      <span v-else class="chip streaming">
                        <i />{{ line.unfinished }} of {{ line.members.length }}
                        not paid out yet
                      </span>
                    </span>
                    <span
                      v-if="line.subSwaps.done < line.subSwaps.tried"
                      class="label"
                    >
                      <b :class="['mono rate', rateTone(line)]">{{
                        rate(line)
                      }}</b>
                      successful
                    </span>
                    <span class="label age">{{ age(line.time) }}</span>
                    <b class="mono value">{{ usd(line.value) }}</b>
                  </button>
                </td>
              </tr>
              <tr v-else :key="line.key" :class="{ member: line.member }">
                <th scope="row" class="c-hash">
                  <Hash :param="line.hash" :show-copy="false" />
                  <span class="mono sub">
                    <nuxt-link :to="`/block/${line.height}`"
                      >#{{ line.height | number('0,0') }}</nuxt-link
                    >
                    · <b class="when">{{ age(line.time) }}</b>
                  </span>
                </th>
                <td class="c-swap">
                  <span class="coins">
                    <coin-amount
                      class="chip"
                      :asset="line.inAsset"
                      :amount="line.inAmount"
                    />
                    <span class="faint">→</span>
                    <span v-if="line.streaming" class="chip streaming">
                      <i />Streaming to {{ ticker(line.outAsset) }} ·
                      <span class="mono"
                        >{{ line.streaming.count | number('0,0') }} of
                        {{ line.streaming.quantity | number('0,0') }}</span
                      >
                      sub-swaps
                    </span>
                    <coin-amount
                      v-else-if="line.outAmount !== null"
                      class="chip"
                      :asset="line.outAsset"
                      :amount="line.outAmount"
                    />
                    <span v-else class="chip streaming">
                      <i />{{ ticker(line.outAsset) }} not paid out yet
                    </span>
                  </span>
                  <span
                    v-if="
                      line.refunded || line.subSwaps.done < line.subSwaps.tried
                    "
                    class="sub refund"
                  >
                    <template v-if="line.refunded">
                      ↺
                      <span class="mono">{{ amount(line.refunded) }}</span>
                      {{ ticker(line.inAsset) }} returned · partial fill
                    </template>
                    <span
                      v-if="line.subSwaps.done < line.subSwaps.tried"
                      v-tooltip="subSwapsText(line)"
                      >(<b :class="['mono rate', rateTone(line)]">{{
                        rate(line)
                      }}</b>
                      successful)</span
                    >
                  </span>
                </td>
                <td class="c-ends">
                  <span class="side">
                    <span class="end">From</span>
                    <Address :address="line.from" :show-copy-icon="false" />
                  </span>
                  <span v-for="to in line.to" :key="to" class="side">
                    <span class="end">To</span>
                    <Address :address="to" :show-copy-icon="false" />
                  </span>
                </td>
                <td class="c-affiliate">
                  <span v-if="line.affiliate" class="affiliate">
                    <Affiliate :affiliate-address="line.affiliate" />
                    <span class="mono label">{{ line.affiliate }}</span>
                  </span>
                  <span v-else class="faint">None</span>
                </td>
                <td class="c-value r mono">{{ usd(line.value) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="ls-foot label">
        <span>{{ footer }}</span>
        <nuxt-link class="ov-link" to="/txs?type=swap">
          All swaps in Transactions
        </nuxt-link>
      </div>
    </template>
  </section>
</template>

<script>
import moment from 'moment'
import AngleIcon from '~/assets/images/angle-down.svg?inline'
import FileDownload from '~/assets/images/file-download.svg?inline'
import Address from '~/components/transactions/Address.vue'
import CoinAmount from '~/components/transactions/CoinAmount.vue'
import Hash from '~/components/transactions/Hash.vue'
import { resolveAffiliates } from '~/pages/tx/state/affiliates.js'
import { affiliateMap, assetFromString, compactNumber } from '~/utils'
import { downloadCsv } from '~/utils/koinlyCsv'
import {
  addSubSwaps,
  commonTraits,
  csvOf,
  groupSwaps,
  shortAge,
  successPercent,
  swapRow,
} from '~/utils/swapsOverview'

const REFRESH_MS = 60000

export const TABLE_PERIODS = [
  { key: 'day', text: '1 Day', range: 'Last 24 hours', request: 'getTopSwaps' },
  {
    key: 'week',
    text: '1 Week',
    range: 'Last 7 days',
    request: 'getTopSwapsWeekly',
  },
  {
    key: 'month',
    text: '1 Month',
    range: 'Last 30 days',
    request: 'getTopSwapsMonthly',
  },
]

export default {
  name: 'LargestSwaps',
  components: { Address, AngleIcon, CoinAmount, FileDownload, Hash },
  props: {
    // one of TABLE_PERIODS
    period: { type: Object, required: true },
  },
  data() {
    return {
      periods: TABLE_PERIODS,
      rows: [],
      loading: true,
      failed: false,
      open: {},
      now: Date.now(),
    }
  },
  computed: {
    entries() {
      return groupSwaps(this.rows)
    },
    // members of an open group follow it as rows of their own
    lines() {
      return this.entries.flatMap((entry) =>
        entry.members && this.open[entry.key]
          ? [
              entry,
              ...entry.members.map((m) => ({
                ...m,
                key: m.hash,
                member: true,
              })),
            ]
          : [entry]
      )
    },
    summary() {
      if (this.loading || this.rows.length < 3) return null
      const traits = commonTraits(this.rows, this.affiliateName)
      return traits.affiliate || traits.pair ? traits : null
    },
    footer() {
      const count = this.rows.length
      const total = addSubSwaps(this.rows)
      return [
        count === 1 ? '1 swap' : `${count} swaps`,
        this.entries.some((e) => e.members) &&
          'near-identical swaps in the same blocks are grouped',
        total.tried > count &&
          `${total.done.toLocaleString('en-US')} of ${total.tried.toLocaleString(
            'en-US'
          )} sub-swaps successful (${successPercent(total)}%)`,
        this.rows.every((r) => r.rapid) && 'all are rapid swaps',
      ]
        .filter(Boolean)
        .join(' · ')
    },
  },
  watch: {
    period() {
      this.loading = true
      this.open = {}
      this.load()
    },
  },
  mounted() {
    this.load()
    this.interval = setInterval(() => {
      if (!document.hidden) this.load()
    }, REFRESH_MS)
  },
  beforeDestroy() {
    clearInterval(this.interval)
  },
  methods: {
    async load() {
      const { period } = this
      try {
        const { data } = await this.$api[period.request]()
        if (period !== this.period) return
        this.rows = Object.freeze((data.actions ?? []).map(swapRow))
        this.now = Date.now()
        this.failed = false
        this.$emit('updated', this.now)
      } catch (error) {
        if (period !== this.period) return
        console.warn('Failed to load the largest swaps:', error)
        // a failed refresh keeps the rows that are there
        if (this.loading) this.rows = []
        this.failed = !this.rows.length
      }
      this.loading = false
    },
    affiliateName(codes) {
      const { list } = resolveAffiliates({ affiliate: codes }, affiliateMap)
      const names = list.map(({ name, code }) => name || code)
      return [...new Set(names)].join(' + ')
    },
    ticker(asset) {
      return assetFromString(asset)?.ticker ?? asset
    },
    blocks({ fromHeight, toHeight }) {
      const from = fromHeight.toLocaleString('en-US')
      return fromHeight === toHeight
        ? `block ${from}`
        : `blocks ${from}–${String(toHeight).slice(-3)}`
    },
    age(time) {
      return shortAge(time, this.now)
    },
    usd(value) {
      return value > 0 ? `$${compactNumber(value)}` : '—'
    },
    rate({ subSwaps }) {
      return `${successPercent(subSwaps)}%`
    },
    subSwapsText({ subSwaps: { tried, done } }) {
      const count = (n) => n.toLocaleString('en-US')
      return `${count(done)} of ${count(tried)} sub-swaps successful`
    },
    rateTone({ subSwaps }) {
      return successPercent(subSwaps) < 95 ? 'warn' : ''
    },
    amount(value) {
      return (value / 1e8).toLocaleString('en-US', {
        maximumSignificantDigits: 4,
      })
    },
    download() {
      const rows = this.rows.map((r) => ({
        hash: r.hash,
        date: moment.utc(r.time).format('YYYY-MM-DD HH:mm:ss'),
        block: r.height,
        valueUSD: r.value.toFixed(2),
        from: r.from,
        to: r.to.join(' '),
        inAsset: r.inAsset,
        inAmount: r.inAmount / 1e8,
        outAsset: r.outAsset,
        outAmount: r.outAmount === null ? '' : r.outAmount / 1e8,
        refunded: r.refunded / 1e8,
        affiliate: r.affiliate,
        subSwapsTried: r.subSwaps.tried,
        subSwapsSuccessful: r.subSwaps.done,
        successfulPercent: successPercent(r.subSwaps) ?? '',
        streaming: r.streaming ? 'yes' : 'no',
      }))
      const date = moment.utc().format('YYYY-MM-DD')
      downloadCsv(`largest-swaps-${this.period.key}-${date}.csv`, csvOf(rows))
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';
@import './swaps';

// the page's own card styles reach this one too
.ov-card.ls-card {
  gap: 0;
  padding: 0;
}
.ls-head {
  align-items: center;
  padding: $space-16 $space-18;
}
// the shared header stacks what is in it
.ov-head.ls-head > div.ls-controls.ls-controls {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-10;
}
.ls-summary {
  padding: $space-7 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
}
.ls-loading {
  display: flex;
  flex-direction: column;
  gap: $space-20;
  padding: $space-20 $space-18;
  border-top: 1px solid var(--border-color);
}
.ls-scroll {
  overflow-x: auto;
  border-top: 1px solid var(--border-color);
}
table {
  width: 100%;
  min-width: 940px;
  border-collapse: collapse;
}
th,
td {
  padding: $space-10;
  text-align: left;
  font-weight: 400;
  font-size: $font-size-s;

  &:first-child {
    padding-left: $space-18;
  }
  &:last-child {
    padding-right: $space-18;
  }
  &.r {
    text-align: right;
  }
}
thead th {
  color: var(--font-color);
  font-size: $font-size-xs;
  font-weight: 500;
}
tbody tr {
  border-top: 1px solid var(--divider-color);
}
.member {
  background: color-mix(in srgb, var(--sec-font-color) 4%, transparent);

  .c-hash {
    padding-left: $space-32;
  }
}
.sub {
  display: block;
  margin-top: $space-3;
  color: var(--font-color);
  font-size: $font-size-xs;
  white-space: nowrap;

  .when {
    color: var(--sec-font-color);
    font-weight: 600;
  }

  a {
    color: inherit;
    text-decoration: none;

    &:hover {
      color: var(--primary-color);
      text-decoration: underline;
    }
  }
}
.rate {
  color: var(--tone, var(--sec-font-color));
  font-weight: 600;
}
.refund {
  color: var(--font-color);
}
.coins {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8;
}
.chip {
  padding: $space-3 $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
}
.streaming {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-5;
  border: 1px dashed color-mix(in srgb, var(--hue-amber) 50%, transparent);
  color: var(--hue-amber);
  font-size: $font-size-xs;

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
    animation: ov-pulse 1.6s ease-in-out infinite;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }
}
// the hash is the only green link of a row
.c-ends {
  white-space: nowrap;

  .side {
    display: flex;
    align-items: baseline;
    gap: $space-4;

    & + .side {
      margin-top: $space-3;
    }
  }
  .end {
    flex: none;
    width: 2.6rem;
    color: var(--font-color);
    font-size: $font-size-xs;
  }
  ::v-deep .address {
    padding-left: 0;
    color: var(--sec-font-color);
    font-size: $font-size-xs;

    &:hover {
      color: var(--primary-color);
      text-decoration: underline;
    }
  }
}
.affiliate {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
}
.c-value {
  color: var(--sec-font-color);
  font-weight: 600;
}
.ls-group {
  background: color-mix(in srgb, var(--sec-font-color) 2%, transparent);

  td {
    padding: 0;
  }
  button {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-8 $space-12;
    width: 100%;
    padding: $space-12 $space-18;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-size: $font-size-s;
    text-align: left;
    cursor: pointer;

    &:focus-visible {
      outline-offset: -2px;
    }
  }
  .caret {
    flex: none;
    width: 12px;
    height: 12px;
    fill: var(--font-color);
    transform: rotate(-90deg);
  }
  [aria-expanded='true'] .caret {
    transform: none;
  }
  .age {
    margin-left: auto;
  }
}
.ls-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-8;
  padding: $space-12 $space-18;
  border-top: 1px solid var(--border-color);
}

// Cards: swap and value, hash and age, from and to, affiliate
@media (max-width: 640px) {
  table,
  tbody {
    display: block;
    min-width: 0;
  }
  thead {
    display: none;
  }
  tbody tr:not(.ls-group) {
    display: grid;
    grid-template:
      'swap value' auto
      'hash hash' auto
      'ends ends' auto
      'affiliate affiliate' auto / minmax(0, 1fr) auto;
    gap: $space-8 $space-12;
    padding: $space-14 $space-18;

    > * {
      padding: 0;
    }
  }
  .ls-group,
  .ls-group td {
    display: block;
  }
  .ls-group {
    button {
      min-height: 44px;
    }
    // beside the caret
    .title {
      flex: 1 1 200px;
    }
  }
  .member .c-hash {
    padding: 0;
  }
  .c-hash {
    grid-area: hash;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-8;

    .sub {
      margin: 0;
    }
  }
  .c-swap {
    grid-area: swap;
  }
  .c-value {
    grid-area: value;
  }
  .c-ends {
    grid-area: ends;
  }
  .c-affiliate {
    grid-area: affiliate;
  }
  .ov-head.ls-head > div.ls-controls.ls-controls {
    width: 100%;
  }
}
</style>
