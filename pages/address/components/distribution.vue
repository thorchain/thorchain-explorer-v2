<template>
  <div>
    <p v-if="loading" class="section-empty">Loading TCY…</p>
    <p v-else-if="failed" class="section-empty">Couldn't load TCY.</p>
    <p v-else-if="!staked && !earnings.payouts.length" class="section-empty">
      No TCY staked by this address.
    </p>
    <template v-else>
      <dl class="cells">
        <div>
          <dt class="cell-label">Staked</dt>
          <dd class="cell-value mono">
            {{ staked | number('0,0.00') }} <small>TCY</small>
          </dd>
          <dd>
            ≈ {{ formatCurrency(staked * price)
            }}<template v-if="shareOfStaked">
              · {{ shareOfStaked | percent(2) }} of all staked
            </template>
          </dd>
        </div>
        <div>
          <dt class="cell-label">Earned, last 30 days</dt>
          <dd class="cell-value mono pos">
            {{ earnings.last30.rune | number('0,0.00') }} <small>RUNE</small>
          </dd>
          <dd>
            ≈ {{ formatCurrency(earnings.last30.value) }} ·
            {{ earnings.apr | percent(2) }} APR
          </dd>
        </div>
        <div>
          <dt class="cell-label">Earned since staking</dt>
          <dd class="cell-value mono">
            {{ earnings.total.rune | number('0,0.00') }} <small>RUNE</small>
          </dd>
          <dd>≈ {{ formatCurrency(earnings.total.value) }} when paid</dd>
        </div>
      </dl>

      <div class="section-head">
        <h3>Payouts to this address</h3>
        <button
          type="button"
          class="text-button"
          :disabled="!earnings.payouts.length"
          @click="download"
        >
          Download CSV
        </button>
      </div>
      <p v-if="!earnings.payouts.length" class="section-empty">
        No payouts yet.
      </p>
      <div v-else class="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Block</th>
              <th scope="col" class="r">Received</th>
              <th scope="col" class="r">Value then</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in visible" :key="p.height">
              <th scope="row">{{ date(p.date) }}</th>
              <td class="mono">
                <nuxt-link class="link-2" :to="`/block/${p.height}`">
                  {{ p.height | number('0,0') }}
                </nuxt-link>
              </td>
              <td class="r mono">
                {{ p.rune | number('0,0.00') }} <small>RUNE</small>
              </td>
              <td class="r mono">{{ formatCurrency(p.value) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="section-foot">
        <span>
          Daily RUNE payouts from the TCY fund ·
          <nuxt-link class="link" to="/thorfi/tcy">How TCY works</nuxt-link>
        </span>
        <button
          v-if="visible.length < earnings.payouts.length"
          type="button"
          class="text-button"
          @click="showAll = true"
        >
          Show all {{ earnings.payouts.length }}
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import moment from 'moment'
import { downloadCsv } from '~/utils/koinlyCsv'

const PREVIEW = 10

export default {
  name: 'Distribution',
  props: {
    address: { type: String, required: true },
    staked: { type: Number, default: 0 },
    // from tcyEarnings()
    earnings: { type: Object, required: true },
    price: { type: Number, default: 0 },
    loading: { type: Boolean, default: false },
    failed: { type: Boolean, default: false },
  },
  data() {
    return { showAll: false, totalStaked: 0 }
  },
  computed: {
    shareOfStaked() {
      return this.totalStaked > 0 ? this.staked / this.totalStaked : 0
    },
    visible() {
      const { payouts } = this.earnings
      return this.showAll ? payouts : payouts.slice(0, PREVIEW)
    },
  },
  async mounted() {
    // only for the share, which is left out without it
    try {
      const { data } = await this.$api.getTcyInfo()
      this.totalStaked = Number(data?.staker_info?.total ?? 0) / 1e8
    } catch (e) {
      console.warn('TCY totals fetch failed', e)
    }
  },
  methods: {
    date(seconds) {
      return moment.unix(seconds).utc().format('MMM D, YYYY')
    },
    download() {
      const rows = this.earnings.payouts.map((p) =>
        [moment.unix(p.date).toISOString(), p.height, p.rune, p.value].join(',')
      )
      downloadCsv(
        `tcy-payouts-${this.address.slice(-6)}.csv`,
        ['date,block,rune,value_usd', ...rows].join('\n')
      )
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/address-sections';
</style>
