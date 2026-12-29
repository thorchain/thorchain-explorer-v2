<template>
  <div>
    <p v-if="loading" class="section-empty">Loading liquidity positions…</p>
    <p v-else-if="failed" class="section-empty">
      Couldn't load the liquidity positions.
    </p>
    <p v-else-if="!rows.length" class="section-empty">
      No LP positions on this address.
    </p>
    <template v-else>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Pool</th>
              <th scope="col" class="r">Pool share</th>
              <th scope="col">Redeemable now</th>
              <th scope="col" class="r">Value</th>
              <th scope="col">Added</th>
              <th scope="col">Withdrawn</th>
              <th scope="col" class="r">First added</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.key">
              <th scope="row">
                <span class="pool">
                  <span class="logos">
                    <AssetIcon
                      :asset="row.pool"
                      height="1.4rem"
                      :chain="false"
                    />
                    <AssetIcon
                      v-if="!row.saver"
                      asset="THOR.RUNE"
                      height="1.4rem"
                      :chain="false"
                    />
                  </span>
                  <nuxt-link class="link mono" :to="`/pool/${row.pool}`">
                    {{ showAsset(row.pool) }}
                  </nuxt-link>
                  <span v-if="row.saver" class="tag">Saver</span>
                </span>
              </th>
              <td class="r mono">
                {{ row.share === null ? '—' : formatShare(row.share) }}
              </td>
              <td class="mono">
                {{ pair(row, row) }}
                <span v-if="row.overhang" class="sub">
                  Synths exceed the pool's capacity
                </span>
              </td>
              <td class="r mono">
                {{
                  row.value === null ? '—' : `≈ ${formatCurrency(row.value)}`
                }}
              </td>
              <td class="mono">{{ pair(row, row.added) }}</td>
              <td class="mono">{{ pair(row, row.withdrawn) }}</td>
              <td class="r">{{ date(row.firstAdded) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="section-foot">
        Values use current prices. Added and withdrawn are totals since the
        first deposit.
        <span v-if="rows.some((r) => r.overhang)">
          Where synths exceed a pool's capacity, THORChain redeems nothing for
          its LPs until that changes.
        </span>
      </div>
    </template>
  </div>
</template>

<script>
import moment from 'moment'

export default {
  name: 'Pools',
  props: {
    // from liquidityRows()
    rows: { type: Array, required: true },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
  },
  methods: {
    // "6,920.00 RUNE + 0.0731 BTC", without the sides that are 0
    pair(row, { rune, asset }) {
      if (rune === null) return '—'
      const format = (v) =>
        v >= 1
          ? this.$options.filters.number(v, '0,0.00')
          : new Intl.NumberFormat('en-US', {
              maximumSignificantDigits: 4,
            }).format(v)
      const sides = []
      if (rune > 0) sides.push(`${format(rune)} RUNE`)
      if (asset > 0) {
        sides.push(`${format(asset)} ${this.showAsset(row.pool, true)}`)
      }
      return sides.join(' + ') || '0'
    },
    formatShare(share) {
      return share > 0 && share < 0.000001
        ? '<0.0001%'
        : this.$options.filters.percent(share, 4)
    },
    date(seconds) {
      return seconds ? moment.unix(seconds).utc().format('MMM D, YYYY') : '—'
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/address-sections';

.pool {
  display: flex;
  align-items: center;
  gap: $space-8;
}
.logos {
  display: flex;

  ::v-deep .icon-asset-container {
    margin-right: 0;

    & + .icon-asset-container {
      margin-left: -7px;
    }
  }
}
.tag {
  padding: $space-2 $space-8;
  border-radius: $radius-full;
  background: var(--active-bg-color);
  color: var(--sec-font-color);
  font-size: 11px;
}
</style>
