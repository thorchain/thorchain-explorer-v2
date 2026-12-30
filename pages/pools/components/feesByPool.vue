<template>
  <section class="ov-card">
    <div class="ov-head">
      <div>
        <h2>Where the fees came from</h2>
        <span class="label">
          Swap fees by pool{{ range ? `, ${range}` : '' }} · change vs the
          {{ before }} before
        </span>
      </div>
      <p v-if="!loading && summary" class="fp-summary">
        <b>{{ summary.lead }}</b> {{ summary.rest }}
      </p>
    </div>
    <div v-if="loading" class="fp-loading sk" />
    <p v-else-if="!ranking.top.length" class="ov-empty">
      No swap fees in this period.
    </p>
    <div v-else class="fp-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Pool</th>
            <td class="fp-bar" />
            <th scope="col" class="num">Fees</th>
            <th scope="col" class="num">Share</th>
            <th scope="col" class="num">Change</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in ranking.top"
            :key="row.asset"
            :class="{ on: row.asset === marked }"
            @mouseenter="$emit('hover', row.asset)"
            @mouseleave="$emit('hover', null)"
          >
            <td :class="['mono fp-rank', `rank-${i + 1}`]">{{ i + 1 }}</td>
            <th scope="row">
              <span class="fp-pool">
                <asset-icon :asset="row.asset" height="1.4rem" />
                <nuxt-link v-tooltip="row.asset" :to="`/pool/${row.asset}`">
                  {{ row.name }}
                </nuxt-link>
              </span>
            </th>
            <td class="fp-bar" aria-hidden="true">
              <div>
                <i
                  :class="{ lead: i < 2 }"
                  :style="{ width: `${row.width * 100}%` }"
                />
              </div>
            </td>
            <td class="num mono strong">{{ usd(row.fees) }}</td>
            <td class="num mono">{{ pct(row.share) }}</td>
            <td :class="['num mono fp-change', tone(row.feesChange)]">
              {{ row.feesChange == null ? '—' : signed(row.feesChange) }}
            </td>
          </tr>
          <tr v-if="ranking.rest" class="fp-rest">
            <td />
            <th scope="row">
              Other {{ ranking.rest.count }} pool{{
                ranking.rest.count > 1 ? 's' : ''
              }}
            </th>
            <td class="fp-bar" aria-hidden="true">
              <div>
                <i :style="{ width: `${ranking.rest.width * 100}%` }" />
              </div>
            </td>
            <td class="num mono">{{ usd(ranking.rest.fees) }}</td>
            <td class="num mono">{{ pct(ranking.rest.share) }}</td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script>
import { feesSummary } from '~/utils/poolEarnings'

export default {
  props: {
    // from feesRanking
    ranking: { type: Object, required: true },
    range: { type: String, default: '' },
    before: { type: String, required: true },
    marked: { type: String, default: null },
    loading: { type: Boolean, default: false },
    // the page's formatters
    usd: { type: Function, required: true },
    signed: { type: Function, required: true },
    tone: { type: Function, required: true },
  },
  computed: {
    summary() {
      return feesSummary(this.ranking)
    },
  },
  methods: {
    pct(share) {
      return `${(share * 100).toFixed(1)}%`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.fp-summary {
  padding: $space-6 $space-12;
  border: 1px solid color-mix(in srgb, var(--primary-color) 45%, transparent);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  font-size: $font-size-s;
  color: var(--sec-font-color);

  b {
    font-weight: 600;
    color: var(--primary-color);
  }
}
.fp-loading {
  width: 100%;
  height: 370px;
}
.fp-scroll {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: $font-size-s;
}
th,
td {
  height: 37px;
  padding: $space-0 $space-0 $space-0 $space-14;
  font-weight: 400;
  text-align: left;
  white-space: nowrap;

  &:first-child {
    width: 1.5rem;
    padding-left: 0;
  }
}
thead > tr > * {
  height: 28px;
  border-bottom: 1px solid var(--divider-color);
  font-size: $font-size-xs;
  color: var(--font-color);
}
.num {
  text-align: right;
}
tbody .num {
  color: var(--sec-font-color);
}
.strong {
  font-weight: 700;
}
tbody .fp-change {
  font-size: $font-size-xs;
  color: var(--tone, var(--font-color));
}
.fp-rank {
  font-weight: 600;
  color: var(--text-faint-color);

  &.rank-1 {
    color: var(--hue-amber);
  }
  &.rank-2 {
    color: var(--sec-font-color);
  }
  &.rank-3 {
    // bronze; the mix keeps it readable in the light theme
    color: color-mix(in srgb, #fb923c 75%, var(--sec-font-color));
  }
}
.fp-pool {
  display: inline-flex;
  align-items: center;
  gap: $space-8;

  a {
    font-weight: 600;
    color: var(--sec-font-color);
    text-decoration: none;

    &:hover {
      color: var(--primary-color);
      text-decoration: underline;
    }
    &:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
      border-radius: $radius-sm;
    }
  }
}
.fp-bar {
  width: 100%;
  min-width: 90px;

  div {
    height: 14px;
    border-radius: $radius-xs;
    background: color-mix(in srgb, var(--sec-font-color) 6%, transparent);
  }
  i {
    display: block;
    height: 100%;
    min-width: 2px;
    border-radius: $radius-xs;
    background: var(--primary-color);
    opacity: 0.7;

    &.lead {
      opacity: 1;
    }
  }
}
.on > * {
  background: color-mix(in srgb, var(--sec-font-color) 5%, transparent);
}
.fp-rest {
  > * {
    border-top: 1px dashed var(--border-color);
  }
  th {
    color: var(--font-color);
  }
  i {
    background: var(--text-faint-color);
  }
}
@media (max-width: 640px) {
  .fp-bar {
    display: none;
  }
}
</style>
