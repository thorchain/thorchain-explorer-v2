<template>
  <page class="address-page">
    <div v-if="isScamAddress" class="scam-warning">
      <alert-icon class="scam-warning-icon" />
      <span>This address has been reported as a scam.</span>
    </div>

    <template v-if="!isVault">
      <identity-card
        :address="address"
        :label="label"
        :activity="activity"
        :total="totalValue"
        :total-note="totalNote"
        :total-failed="cells.some((c) => c.failed)"
        :cells="cells"
        @open="openTab"
      >
        <template #chips>
          <template v-if="isNode">
            <span class="node-tag">
              <address-icon name="node" :size="12" />
              Node
            </span>
            <nuxt-link :to="`/node/${address}`" class="node-link">
              View node page
              <address-icon name="arrow" :size="12" />
            </nuxt-link>
          </template>
          <thorname-chip
            :address="address"
            :start-open="$route.query.tab === 'thorname'"
          />
        </template>
      </identity-card>

      <div v-if="showWallet" class="holdings" :class="{ single: !showHistory }">
        <balance
          :address="address"
          :rows="wallet"
          :loading="addressLoading"
          :failed="balancesFailed"
        />
        <balance-history
          v-if="showHistory"
          :key="address"
          :address="address"
          @negative-balance="showBalanceHistory = false"
        />
      </div>

      <section ref="sections" class="sections">
        <div ref="tabs" class="tabs" role="group" aria-label="Address sections">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            type="button"
            :aria-pressed="String(tab.value === activeMode)"
            @click="activeMode = tab.value"
          >
            <address-icon :name="tab.icon" :size="15" />
            {{ tab.label }}
            <span v-if="tab.count" class="tabs__count mono">{{
              tab.count
            }}</span>
            <NewBadge v-if="tab.value === 'bond'" feature="bond-portfolio" />
          </button>
        </div>

        <div
          v-if="isCsvExportModalVisible"
          class="csv-modal-overlay"
          tabindex="0"
          @click="closeCsvExportModal"
          @keydown.esc="closeCsvExportModal"
        >
          <div class="csv-modal-content" @click.stop @keydown.stop>
            <div class="csv-modal-header">
              <h3>Download CSV</h3>
              <cross-icon
                class="csv-modal-close"
                @click="closeCsvExportModal"
              />
            </div>
            <div class="csv-modal-fields">
              <div class="csv-input-group">
                <label for="csv-date-range">Date Range</label>
                <date-picker
                  id="csv-date-range"
                  v-model="csvExportFilters.dateRange"
                  placeholder="Select date range"
                  value-type="timestamp"
                  :range="true"
                  :disabled="isCsvExporting"
                  @keydown.stop
                />
              </div>
              <select-filter
                label="Assets"
                :options="csvAssetOptions"
                :default="csvExportFilters.assets"
                :disabled="isCsvExporting"
                @update:selectedOptions="setCsvAssetFilter"
              />
            </div>
            <div v-if="showCsvExportProgress" class="csv-progress">
              <div class="csv-progress__head">
                <span class="csv-progress__label">Preparing the CSV…</span>
                <span class="csv-progress__percent"
                  >{{ csvExportPercent }}%</span
                >
              </div>
              <div class="csv-progress__track">
                <div
                  class="csv-progress__fill"
                  :style="{ width: csvExportPercent + '%' }"
                />
              </div>
              <span class="csv-progress__count">{{
                csvExportProgressLabel
              }}</span>
            </div>
            <div class="csv-modal-actions">
              <button
                class="csv-modal-button secondary"
                type="button"
                :disabled="isCsvExporting"
                @click="closeCsvExportModal"
              >
                Cancel
              </button>
              <button
                class="csv-modal-button primary"
                type="button"
                :disabled="!isCsvExportReady || isCsvExporting"
                @click="downloadKoinlyCsv"
              >
                <span v-if="isCsvExporting" class="csv-modal-spinner" />
                <span>{{ csvExportButtonLabel }}</span>
              </button>
            </div>
          </div>
        </div>

        <keep-alive>
          <pools
            v-if="activeMode === 'pools'"
            :rows="liquidity"
            :loading="lp.loading || !pools"
            :failed="lp.failed"
          />
          <bonds
            v-else-if="activeMode === 'bond'"
            :address="address"
            :nodes="nodesData"
          />
          <distribution
            v-else-if="activeMode === 'distribution'"
            :address="address"
            :staked="tcy.staked"
            :earnings="earnings"
            :price="tcyPrice"
            :loading="tcy.loading"
            :failed="tcy.failed"
          />
        </keep-alive>
        <div v-show="activeMode === 'transactions'">
          <div class="table-bar">
            <tx-quick-filters class="table-bar__quick" />
            <advanced-filter :hide-address-filter="true" />
            <button
              v-tooltip="koinlyCsvTooltip"
              class="action-button"
              type="button"
              :disabled="isCsvExporting || !hasTransactionsForExport"
              @click="openCsvExportModal"
            >
              <download-icon class="action-button__icon" />
              <span>{{ csvExportButtonLabel }}</span>
            </button>
          </div>
          <transaction-table
            :actions="(addrTxs && addrTxs.actions) || []"
            :owner="address"
            :loading="loading"
            :failed="!addrTxs"
          />
          <div v-if="hasTransactionsForExport" class="table-foot">
            <span>{{ showingLabel }}</span>
            <NewPagination
              v-if="count > -1"
              :total-rows="+count"
              :per-page="limit"
              :current-page="currentPage"
              @change="onPageChange"
            />
            <pagination
              v-else
              :meta="addrTxs.actions"
              :loading="loading"
              @nextPage="goNext"
              @prevPage="goPrev"
            />
          </div>
        </div>
      </section>
    </template>

    <vault-view
      v-if="isVault && vaultInfo"
      :vault="vaultInfo"
      :address="address"
    />
  </page>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import DatePicker from 'vue2-datepicker'
import advancedFilter from '../txs/components/advancedFilter.vue'
import TxQuickFilters from './components/txQuickFilters.vue'
import AddressIcon from './components/addressIcon.vue'
import IdentityCard from './components/identityCard.vue'
import ThornameChip from './components/thornameChip.vue'
import Balance from './components/balance.vue'
import Pools from './components/pools.vue'
import Bonds from './components/bonds.vue'
import Distribution from './components/distribution.vue'
import BalanceHistory from './components/balanceHistory.vue'
import VaultView from './components/vaultView.vue'
import TransactionTable from '~/components/transactions/TransactionTable.vue'
import { actionsParams } from '~/utils/txFilters'
import { assetFromString, compactNumber } from '~/utils'
import {
  bondPosition,
  isThorAddress,
  liquidityRows,
  tcyEarnings,
  walletRows,
  transactionRows,
} from '~/utils/addressOverview'
import {
  KOINLY_CSV_TOOLTIP,
  buildKoinlyUniversalCsv,
  downloadCsv,
  makeKoinlyFilename,
} from '~/utils/koinlyCsv'
import { isScamAddress as checkScamAddress } from '~/const/scam-addresses'
import alertIcon from '~/assets/images/alert.svg?inline'
import downloadIcon from '~/assets/images/file-download.svg?inline'
import crossIcon from '~/assets/images/cross.svg?inline'
import addressMap from '~/utils/address'
import { getRujiraContractLabel } from '~/utils/rujiraContracts'
import { isContractAddress, userContractLabel } from '~/utils/userContracts'
import SelectFilter from '~/components/selectFilter.vue'

// `slug` is what shows in the URL as ?tab=<slug>; transactions is the default and has no tab param.
const PRESET_OPTIONS = [
  {
    label: 'Transactions',
    value: 'transactions',
    slug: 'transactions',
    title: 'Txs',
    icon: 'list',
  },
  {
    label: 'Liquidity',
    value: 'pools',
    slug: 'lp',
    title: 'LP',
    icon: 'liquidity',
  },
  { label: 'Bond', value: 'bond', slug: 'bond', title: 'Bond', icon: 'bond' },
  {
    label: 'TCY',
    value: 'distribution',
    slug: 'tcy',
    title: 'TCY',
    icon: 'tcy',
  },
]

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// An address without a position is answered with an error status
const isNone = (error) =>
  error?.response?.status === 404 ||
  /doesn't exist/i.test(error?.response?.data?.message ?? '')

export default {
  components: {
    AddressIcon,
    TransactionTable,
    IdentityCard,
    ThornameChip,
    Balance,
    BalanceHistory,
    Pools,
    Bonds,
    Distribution,
    advancedFilter,
    alertIcon,
    crossIcon,
    DatePicker,
    downloadIcon,
    SelectFilter,
    TxQuickFilters,
    VaultView,
  },
  data() {
    return {
      label: '',
      address: this.$route.params.adderid,
      addrTxs: null,
      count: undefined,
      // of the whole address, so only taken from an unfiltered first page
      txSummary: null,
      otherBalances: [],
      addressLoading: true,
      balancesFailed: false,
      lp: { loading: true, failed: false, members: [], savers: [] },
      tcy: { loading: true, failed: false, staked: 0, distribution: null },
      loading: true,
      nextPageToken: undefined,
      prevPageToken: undefined,
      isVault: false,
      vaultInfo: undefined,
      currentPage: 1,
      limit: 30,
      showBalanceHistory: true,
      isCsvExporting: false,
      csvExportProgress: { loaded: 0, total: 0 },
      csvExportMultiPage: false,
      isCsvExportModalVisible: false,
      csvExportFilters: {
        dateRange: [null, null],
        assets: [],
      },
    }
  },
  computed: {
    activeMode: {
      get() {
        const tab = this.$route.query.tab
        const option = PRESET_OPTIONS.find(
          (o) => o.slug === tab || o.value === tab
        )
        return option ? option.value : 'transactions'
      },
      set(mode) {
        if (mode === this.activeMode) return
        const option = PRESET_OPTIONS.find((o) => o.value === mode)
        const query = { ...this.$route.query }
        if (!option || option.value === 'transactions') {
          delete query.tab
        } else {
          query.tab = option.slug
        }
        this.$router.push({ path: this.$route.path, query })
      },
    },
    // Only the query params that change the transactions list; switching
    // tabs must not refetch transactions.
    txQueryKey() {
      return JSON.stringify({
        ...this.checkQuery(this.$route.query),
        page: this.$route.query.page,
      })
    },
    isThor() {
      return isThorAddress(this.address)
    },
    isNode() {
      return !!this.nodesData?.some((n) => n.node_address === this.address)
    },
    wallet() {
      return walletRows(this.otherBalances, this.pools, this.runePrice)
    },
    liquidity() {
      const { members, savers } = this.lp
      return liquidityRows(members, savers, this.pools, this.runePrice)
    },
    bond() {
      return bondPosition(this.address, this.nodesData)
    },
    earnings() {
      return tcyEarnings(this.tcy.distribution)
    },
    tcyPrice() {
      const pool = this.pools?.find((p) => p.asset === 'THOR.TCY')
      return Number(pool?.assetPriceUSD ?? 0)
    },
    // USD value of each part; null until it is known
    values() {
      const sum = (rows) => rows.reduce((t, r) => t + (r.value ?? 0), 0)
      const priced = !!this.pools && Number(this.runePrice) > 0
      const part = (known, value) => (known && priced ? value : null)
      return {
        wallet: part(
          !this.addressLoading && !this.balancesFailed,
          sum(this.wallet)
        ),
        liquidity: part(
          !this.lp.loading && !this.lp.failed,
          sum(this.liquidity)
        ),
        bond: part(
          !this.isThor || !!this.nodesData,
          this.bond.rune * this.runePrice
        ),
        tcy: part(
          !this.tcy.loading && !this.tcy.failed,
          this.tcy.staked * this.tcyPrice
        ),
      }
    },
    totalValue() {
      const known = Object.values(this.values).filter((v) => v !== null)
      return known.length ? known.reduce((sum, v) => sum + v, 0) : null
    },
    totalNote() {
      const failed = this.cells.filter((c) => c.failed).map((c) => c.label)
      if (failed.length) return `Without ${failed.join(', ')} (couldn't load)`
      if (Object.values(this.values).includes(null)) return 'Loading positions…'
      return this.isThor ? 'Wallet + positions' : 'Positions on THORChain'
    },
    cells() {
      const { values, bond, tcy } = this
      const usd = (v) =>
        v >= 10000 ? `$${compactNumber(v)}` : this.formatCurrency(+v.toFixed(2))
      const cell = (key, label, { failed, none, has, note, tab }) => ({
        key,
        label,
        failed: !!failed,
        loading: !failed && values[key] === null,
        value: has && values[key] !== null ? usd(values[key]) : null,
        note: failed
          ? "Couldn't load"
          : values[key] === null
            ? ''
            : has
              ? note
              : none,
        tab: tab && this.hasTab(tab) ? tab : null,
      })
      const active = this.liquidity.filter((r) => r.active)
      let noBond = 'Not bonded to any node'
      if (bond.operated) noBond = `Operates ${plural(bond.operated, 'node')}`
      else if (bond.whitelisted) {
        noBond = `Whitelisted on ${plural(bond.whitelisted, 'node')}`
      }
      return [
        cell('wallet', 'Wallet', {
          failed: this.balancesFailed,
          has: this.wallet.length > 0,
          note: plural(this.wallet.length, 'asset'),
          none: this.isThor ? 'No liquid balances' : 'See the chain explorers',
        }),
        cell('liquidity', 'Liquidity', {
          failed: this.lp.failed,
          has: active.length > 0,
          note: plural(new Set(active.map((r) => r.pool)).size, 'pool'),
          none: 'No LP positions',
          tab: 'pools',
        }),
        cell('bond', 'Bonded', {
          has: bond.bonded > 0,
          note: `${compactNumber(bond.rune)} RUNE · ${plural(bond.bonded, 'node')}`,
          none: noBond,
          tab: 'bond',
        }),
        cell('tcy', 'TCY staked', {
          failed: tcy.failed,
          has: tcy.staked > 0,
          note: `${compactNumber(tcy.staked)} TCY · earning ${this.$options.filters.percent(this.earnings.apr, 2)}`,
          none: 'No TCY staked',
          tab: 'distribution',
        }),
      ]
    },
    // Tabs with data, and the open one: a link can lead to a tab before its
    // data has loaded, or to the earnings of a bond that has ended
    tabs() {
      const pools = new Set(
        this.liquidity.filter((r) => r.active).map((r) => r.pool)
      )
      const counts = {
        transactions:
          this.txSummary?.count >= 0
            ? this.$options.filters.number(this.txSummary.count, '0,0')
            : '',
        pools: pools.size || '',
        bond: this.bond.bonded + this.bond.operated || '',
        distribution: this.tcy.staked ? compactNumber(this.tcy.staked) : '',
      }
      return PRESET_OPTIONS.filter(
        (o) => o.value === this.activeMode || this.hasTab(o.value)
      ).map((o) => ({ ...o, count: counts[o.value] }))
    },
    // Without balances the card above already says so. Other chains' addresses
    // have their explorer links here
    showWallet() {
      return (
        !this.isThor ||
        this.addressLoading ||
        this.balancesFailed ||
        this.wallet.length > 0
      )
    },
    showHistory() {
      return (
        this.isThor &&
        this.showBalanceHistory &&
        (this.addressLoading || this.wallet.length > 0)
      )
    },
    activePresetOption() {
      return (
        PRESET_OPTIONS.find((o) => o.value === this.activeMode) ??
        PRESET_OPTIONS[0]
      )
    },
    isScamAddress() {
      return checkScamAddress(this.address)
    },
    isWholeTxList() {
      const query = this.$route.query
      return !(+query.page > 1) && !Object.keys(this.checkQuery(query)).length
    },
    activity() {
      const { date, count } = this.txSummary ?? {}
      if (!date) return ''
      const last = `Last transaction ${moment(date / 1e6).fromNow()}`
      if (!(count >= 0)) return last
      const total = this.$options.filters.number(count, '0,0')
      return `${last} · ${total} ${+count === 1 ? 'transaction' : 'transactions'}`
    },
    showingLabel() {
      const shown = this.addrTxs.actions.length
      if (!(this.count > -1)) return `${shown} transactions · newest first`
      const start = (this.currentPage - 1) * this.limit
      const format = (v) => this.$options.filters.number(v, '0,0')
      const rows = transactionRows(this.addrTxs.actions, this.address).length
      const merged =
        rows < shown ? ` · grouped into ${format(rows)} transactions` : ''
      return `Showing ${format(start + 1)}–${format(start + shown)} of ${format(this.count)}${merged}`
    },
    hasTransactionsForExport() {
      return !!this.addrTxs?.actions?.length
    },
    csvExportButtonLabel() {
      return this.isCsvExporting ? 'Preparing CSV' : 'Download CSV'
    },
    showCsvExportProgress() {
      return this.isCsvExporting && this.csvExportMultiPage
    },
    csvExportPercent() {
      const { loaded, total } = this.csvExportProgress
      if (!total) {
        return 0
      }
      return Math.min(100, Math.round((loaded / total) * 100))
    },
    csvExportProgressLabel() {
      const { loaded, total } = this.csvExportProgress
      const format = (v) => this.$options.filters.number(v, '0,0')
      if (!total) {
        return 'Fetching transactions…'
      }
      return `${format(loaded)} of ${format(total)} transactions`
    },
    koinlyCsvTooltip() {
      return KOINLY_CSV_TOOLTIP
    },
    csvAssetOptions() {
      const poolAssets = (this.$store.state.pools || []).map(
        (pool) => pool.asset
      )
      const txAssets =
        this.addrTxs?.actions?.flatMap((action) => [
          ...(action.pools || []),
          ...(action.in || []).flatMap((entry) =>
            (entry.coins || []).map((coin) => coin.asset)
          ),
          ...(action.out || []).flatMap((entry) =>
            (entry.coins || []).map((coin) => coin.asset)
          ),
        ]) || []

      return [...new Set(['THOR.RUNE', ...poolAssets, ...txAssets])]
        .filter(Boolean)
        .sort()
    },
    isCsvExportReady() {
      return (
        !!this.csvExportFilters.dateRange?.[0] &&
        !!this.csvExportFilters.dateRange?.[1]
      )
    },
    ...mapGetters({
      runePrice: 'getRunePrice',
      nodesData: 'getNodesData',
      pools: 'getPools',
    }),
  },
  watch: {
    txQueryKey: {
      handler() {
        this.fetchData(this.$route.query)
      },
      immediate: true,
    },
    activeMode() {
      this.$nextTick(this.showActiveTab)
    },
  },
  mounted() {
    this.updateLabel(this.address)
    this.fetchBalances(this.address)
    this.fetchLiquidity()
    this.fetchTcy()
    this.checkIsVault(this.address)
    this.showActiveTab()
  },
  methods: {
    // On a phone the tabs scroll sideways; a link can open one out of view
    showActiveTab() {
      const tabs = this.$refs.tabs
      const active = tabs?.querySelector('[aria-pressed="true"]')
      if (!active) return
      tabs.scrollLeft +=
        active.getBoundingClientRect().left -
        tabs.getBoundingClientRect().left -
        (tabs.clientWidth - active.clientWidth) / 2
    },
    hasTab(tab) {
      if (tab === 'pools') return this.liquidity.length > 0
      if (tab === 'bond') return this.bond.listed > 0
      if (tab === 'distribution') {
        return this.tcy.staked > 0 || this.earnings.payouts.length > 0
      }
      return true
    },
    openTab(tab) {
      this.activeMode = tab
      this.$refs.sections.scrollIntoView({ behavior: 'smooth' })
    },
    // null when the address has none
    async fetchPosition(request) {
      try {
        return (await request).data
      } catch (e) {
        if (isNone(e)) return null
        throw e
      }
    },
    async fetchLiquidity() {
      try {
        const [members, savers] = await Promise.all([
          this.fetchPosition(this.$api.getMemberDetails(this.address)),
          this.fetchPosition(this.$api.getSaverDetails(this.address)),
        ])
        this.lp.members = members?.pools ?? []
        this.lp.savers = savers?.pools ?? []
      } catch (e) {
        console.error('LP positions fetch failed', e)
        this.lp.failed = true
      }
      this.lp.loading = false
    },
    async fetchTcy() {
      if (this.isThor) {
        try {
          const [staker, distribution] = await Promise.all([
            this.fetchPosition(this.$api.getTCYStaker(this.address)),
            this.fetchPosition(this.$api.getTCY(this.address)),
          ])
          this.tcy.staked = Number(staker?.amount ?? 0) / 1e8
          this.tcy.distribution = distribution
        } catch (e) {
          console.error('TCY fetch failed', e)
          this.tcy.failed = true
        }
      }
      this.tcy.loading = false
    },
    async updateLabel(address) {
      // exchanges, modules and treasuries; no need to ask the API for these
      this.label = addressMap[address.toLowerCase()] || ''
      if (this.label) return

      const { data: labels } = await this.$api
        .getContractsLabel()
        .catch(() => ({ data: [] }))
      const label = labels.find((l) => {
        if (l.address.toLowerCase() === address.toLowerCase()) {
          return l.label
        }
        return false
      })
      if (address !== this.address) return
      this.label = label?.label || getRujiraContractLabel(address) || ''
      if (this.label || !isContractAddress(address)) return

      // contracts an app made for one user are known by their creator
      const contract = await this.$api
        .getWasmContract(address)
        .catch(() => null)
      if (address !== this.address) return
      this.label = userContractLabel(contract?.data?.contract_info?.creator)
    },
    async fetchBalances(address) {
      if (!this.isThor) {
        this.addressLoading = false
        return
      }
      try {
        const [bank, trade] = await Promise.all([
          this.$api.getBalance(address),
          this.$api.getTradeAsset(address),
        ])
        const balances = (bank.data?.result ?? [])
          // ghost-vault shares are RUJI Money Market positions, not spendable
          .filter((b) => !b.denom.toLowerCase().startsWith('x/ghost-vault/'))
          .map((b) => ({
            asset: assetFromString(b.denom.toUpperCase()),
            quantity: Number(b.amount) / 1e8,
          }))
        const tradeBalances = (trade.data ?? []).map((b) => ({
          asset: assetFromString(b.asset),
          quantity: Number(b.units) / 1e8,
        }))
        this.otherBalances = [...balances, ...tradeBalances]
      } catch (e) {
        console.error(e)
        this.balancesFailed = true
      }
      this.addressLoading = false
    },
    onPageChange(newPage) {
      this.currentPage = newPage
      this.$router.push({
        path: this.$route.path,
        query: {
          ...this.$route.query,
          page: newPage,
        },
      })
    },
    goNext() {
      const query = {
        ...this.$route.query,
        nextPageToken: this.nextPageToken,
      }
      delete query.prevPageToken

      this.$router.push({
        path: `/address/${this.address}`,
        query,
      })
    },
    goPrev() {
      const query = {
        ...this.$route.query,
        prevPageToken: this.prevPageToken,
      }
      delete query.nextPageToken

      this.$router.push({
        path: `/address/${this.address}`,
        query,
      })
    },
    checkIsVault(address) {
      this.$api
        .getAsgard()
        .then(({ data }) => {
          const byKey = (data || []).find((v) => v.pub_key === address)
          const thorAddress = byKey?.addresses.find((a) => a.chain === 'THOR')
          if (thorAddress) {
            // balances and transactions are listed by address, not public key
            this.$router.replace(`/address/${thorAddress.address}`)
            return
          }
          const vault = (data || []).find((v) =>
            v.addresses.some(
              (a) => a.address.toUpperCase() === address.toUpperCase()
            )
          )
          if (!vault) return
          this.isVault = true
          this.vaultInfo = vault
        })
        .catch((e) => console.error(e))
    },
    fetchData(params) {
      this.loading = true

      const cleanParams = this.checkQuery(params)

      // No ?page= means page 1 (e.g. after pressing back to the first page).
      this.currentPage = +this.$route.query.page || 1
      const offset = (this.currentPage - 1) * this.limit

      this.$api
        .getActions({
          limit: this.limit,
          ...cleanParams,
          address: this.address,
          offset,
        })
        .then((res) => {
          this.addrTxs = res.data
          this.nextPageToken = res.data.meta.nextPageToken
          this.prevPageToken = res.data.meta.prevPageToken
          this.count = res.data.count
          if (this.isWholeTxList) {
            const { actions, count } = res.data
            this.txSummary = { date: actions?.[0]?.date, count }
          }
          this.error = false
          this.loading = false
        })
        .catch((error) => {
          if (error.message === 'cancel') {
            this.loading = true
            return
          }
          this.error = true
          // shows the error instead of rows of another filter
          this.addrTxs = null
          this.count = undefined
          this.loading = false
          console.error(error)
        })
    },
    openCsvExportModal() {
      if (this.isCsvExporting || !this.hasTransactionsForExport) {
        return
      }
      this.isCsvExportModalVisible = true
    },
    closeCsvExportModal() {
      if (this.isCsvExporting) {
        return
      }
      this.isCsvExportModalVisible = false
    },
    setCsvAssetFilter(assets) {
      this.csvExportFilters.assets = assets || []
    },
    async downloadKoinlyCsv() {
      if (
        this.isCsvExporting ||
        !this.hasTransactionsForExport ||
        !this.isCsvExportReady
      ) {
        return
      }

      this.isCsvExporting = true
      this.csvExportProgress = { loaded: 0, total: 0 }
      this.csvExportMultiPage = false

      try {
        const actions = await this.fetchAllAddressActionsForExport(
          this.getCsvExportQuery()
        )
        const csv = buildKoinlyUniversalCsv(actions, this.address)
        downloadCsv(makeKoinlyFilename(this.address), csv)
        this.isCsvExportModalVisible = false
      } catch (error) {
        console.error(error)
        this.showCsvExportError()
      } finally {
        this.isCsvExporting = false
      }
    },
    async fetchAllAddressActionsForExport(exportQuery = this.getExportQuery()) {
      const minLimit = 25
      let limit = 50
      let offset = 0
      let total = null
      const actions = []

      while (true) {
        const { data, limit: usedLimit } = await this.fetchAddressExportPage({
          params: {
            ...exportQuery,
            address: this.address,
          },
          limit,
          offset,
          minLimit,
        })
        limit = usedLimit
        const batch = data?.actions || []
        actions.push(...batch)

        if (
          total === null &&
          Number.isFinite(+data?.count) &&
          +data.count > -1
        ) {
          total = +data.count
        }

        const isLastPage =
          batch.length < limit || (total !== null && actions.length >= total)

        // Reveal the progress bar only once we know the export spans
        // more than a single request.
        if (!isLastPage) {
          this.csvExportMultiPage = true
        }

        this.csvExportProgress = {
          loaded: actions.length,
          total: total ?? 0,
        }

        if (isLastPage) {
          break
        }

        offset += batch.length
      }

      return actions
    },
    async fetchAddressExportPage({ params, limit, offset, minLimit }) {
      try {
        const { data } = await this.$api.getActionsNoCancel({
          ...params,
          limit,
          offset,
        })

        return { data, limit }
      } catch (error) {
        if (!this.isRequestTimeout(error) || limit <= minLimit) {
          throw error
        }

        const nextLimit = Math.max(minLimit, Math.floor(limit / 2))
        return this.fetchAddressExportPage({
          params,
          limit: nextLimit,
          offset,
          minLimit,
        })
      }
    },
    isRequestTimeout(error) {
      return (
        error?.code === 'ECONNABORTED' ||
        error?.message?.toLowerCase().includes('timeout')
      )
    },
    getExportQuery() {
      const query = this.checkQuery(this.$route.query)
      delete query.address
      delete query.nextPageToken
      delete query.prevPageToken
      return query
    },
    getCsvExportQuery() {
      const query = this.getExportQuery()
      const [fromTimestamp, toTimestamp] = this.csvExportFilters.dateRange

      query.fromTimestamp = Math.floor(fromTimestamp / 1000).toString()
      query.timestamp = Math.floor(toTimestamp / 1000).toString()

      if (this.csvExportFilters.assets.length > 0) {
        query.asset = this.csvExportFilters.assets.join(',')
      } else {
        delete query.asset
      }

      return query
    },
    showCsvExportError() {
      const message = 'Unable to prepare CSV export. Please try again later.'
      if (this.$bvToast) {
        this.$bvToast.toast(message, {
          title: 'CSV export',
          variant: 'danger',
          solid: true,
        })
        return
      }

      if (process.client) {
        window.alert(message)
      }
    },
    checkQuery(queries) {
      return actionsParams(queries)
    },
  },
  head() {
    // e.g. "THORChain Network Explorer | 2jnr - Txs (Page 4)"
    const short = (this.address || '').slice(-4)
    let section = this.isVault ? 'Vault' : this.activePresetOption.title
    if (!this.isVault && this.activeMode === 'transactions') {
      const page = +this.$route.query.page || 1
      if (page > 1) section += ` (Page ${page})`
    }
    return {
      title: `THORChain Network Explorer | ${short} - ${section}`,
    }
  },
}
</script>

<style lang="scss" scoped>
.address-page {
  gap: $space-16;
  padding: 0 $space-8;
}

.scam-warning {
  display: flex;
  align-items: center;
  gap: $space-8;
  padding: $space-8 $space-12;
  background-color: rgba(var(--bs-warning-rgb), 0.15);
  border: 1px solid rgba(var(--bs-warning-rgb), 0.5);
  border-radius: $radius-sm;
  font-size: $font-size-sm;
  color: var(--sec-font-color);
  width: 100%;
  box-sizing: border-box;

  .scam-warning-icon {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    fill: rgb(var(--bs-warning-rgb));
  }
}

.node-tag,
.node-link {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  border-radius: $radius-full;
  font-size: $font-size-xs;
}
.node-tag {
  padding: $space-3 $space-10;
  background: color-mix(in srgb, var(--hue-blue) 16%, transparent);
  color: var(--hue-blue);
  font-weight: 600;
}
.node-link {
  min-height: 32px;
  padding: 0 $space-12;
  border: 1px solid var(--border-color);
  color: var(--primary-color);
  text-decoration: none;

  &:hover {
    border-color: var(--text-faint-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
}

.holdings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $space-16;

  &.single {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
  }
  // as the other cards of the page
  > .card-container {
    margin: 0;
    border-radius: $radius-2lg;
  }
}

.sections {
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
  color: var(--font-color);
  scroll-margin-top: 80px;
}

.tabs {
  display: flex;
  gap: $space-2;
  min-width: 0;
  padding: 0 $space-12;
  border-bottom: 1px solid var(--border-color);
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: $space-8;
    min-height: 46px;
    margin: 0;
    padding: 0 $space-14;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    color: var(--font-color);
    font: inherit;
    font-size: $font-size-sm;
    font-weight: 500;
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }

    &[aria-pressed='true'] {
      border-bottom-color: var(--primary-color);
      color: var(--sec-font-color);
      font-weight: 600;
    }

    &:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
  }

  &__count {
    padding: $space-2 $space-7;
    border-radius: $radius-full;
    background: var(--active-bg-color);
    color: var(--sec-font-color);
    font-size: 11px;
    font-weight: 600;
  }
  [aria-pressed='true'] &__count {
    background: var(--chip-on-bg);
    color: var(--chip-on-text);
  }
}

.table-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8;
  padding: $space-12 $space-16;
  border-bottom: 1px solid var(--border-color);

  &__quick {
    margin-right: auto;
  }
}

.table-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: $space-8;
  padding: $space-8 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: $font-size-xs;
}

// Matches the "More filters" button it sits next to
.action-button {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  min-height: 40px;
  margin: 0;
  padding: 0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--bgl-color);
  color: var(--sec-font-color);
  font: inherit;
  font-size: $font-size-s;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--text-faint-color);
    color: var(--sec-font-color);
  }

  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }

  &__icon {
    flex: none;
    width: 1rem;
    height: 1rem;
    fill: currentColor;
  }
}

.csv-modal-overlay {
  align-items: center;
  background-color: rgba(0, 0, 0, 0.5);
  bottom: 0;
  display: flex;
  justify-content: center;
  left: 0;
  outline: none;
  position: fixed;
  right: 0;
  top: 0;
  z-index: 1000;
}

.csv-modal-content {
  background: var(--card-bg-color);
  border-radius: $radius-lg;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.6);
  color: var(--sec-font-color);
  display: flex;
  flex-direction: column;
  gap: $space-16;
  max-height: 85vh;
  overflow-y: auto;
  text-align: left;
  width: min(500px, calc(100vw - 32px));
}

.csv-modal-header,
.csv-modal-fields,
.csv-modal-actions {
  padding: $space-18;
}

.csv-modal-header {
  align-items: center;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  padding-bottom: $space-10;

  h3 {
    color: var(--sec-font-color);
    font-size: $font-size-md;
    margin: $space-0;
  }
}

.csv-modal-close {
  color: var(--sec-font-color);
  cursor: pointer;
  height: 2rem;
  width: 1.5rem;

  &:hover {
    color: var(--primary-color);
  }
}

.csv-modal-fields {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.csv-input-group {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  gap: 5px;
  min-width: 0;
  width: 100%;

  label {
    color: var(--sec-font-color);
    font-size: $font-size-desktop;
    font-weight: bold;
    margin-bottom: $space-8;
  }

  ::v-deep .mx-datepicker {
    width: 100%;
  }

  ::v-deep input {
    background-color: var(--bg-color) !important;
    border: 1px solid var(--border-color) !important;
    border-radius: $radius-lg;
    color: var(--sec-font-color) !important;
    font-size: $font-size-sm;
    height: 38px;
    outline: none;
    padding: $space-8;
    width: 100%;
  }
}

.csv-modal-actions {
  border-top: 1px solid var(--border-color);
  display: flex;
  gap: $space-10;
  justify-content: flex-end;
}

.csv-progress {
  display: flex;
  flex-direction: column;
  gap: $space-8;
  padding: $space-0 $space-18;
}

.csv-progress__head {
  align-items: baseline;
  display: flex;
  justify-content: space-between;
}

.csv-progress__label {
  color: var(--sec-font-color);
  font-size: $font-size-sm;
  font-weight: 500;
}

.csv-progress__percent {
  color: var(--green);
  font-size: $font-size-sm;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.csv-progress__track {
  background-color: var(--border-color);
  border-radius: 999px;
  height: 8px;
  overflow: hidden;
  position: relative;
  width: 100%;
}

.csv-progress__fill {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--green) 70%, transparent),
    var(--green)
  );
  border-radius: 999px;
  height: 100%;
  min-width: 8px;
  transition: width 0.4s ease;

  // animated sheen to convey ongoing activity
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      90deg,
      transparent,
      rgba(255, 255, 255, 0.25),
      transparent
    );
    transform: translateX(-100%);
    animation: csv-sheen 1.4s ease-in-out infinite;
  }
}

@keyframes csv-sheen {
  to {
    transform: translateX(100%);
  }
}

.csv-progress__count {
  color: var(--sec-font-color);
  font-size: $font-size-xs;
  font-variant-numeric: tabular-nums;
  opacity: 0.8;
}

.csv-modal-button {
  align-items: center;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  color: var(--sec-font-color);
  cursor: pointer;
  display: inline-flex;
  font-size: $font-size-sm;
  gap: $space-8;
  justify-content: center;
  min-height: 38px;
  padding: $space-10 $space-14;
  transition: 0.2s ease;

  &.primary {
    background-color: color-mix(in srgb, var(--green) 16%, transparent);
    border-color: color-mix(in srgb, var(--green) 60%, transparent);
    color: var(--green);
  }

  &.secondary {
    background-color: var(--bgl-color);
  }

  &:hover:not(:disabled) {
    background-color: color-mix(in srgb, var(--highlight) 8%, transparent);
    border-color: color-mix(in srgb, var(--green) 35%, var(--border-color));
    color: var(--green);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
}

.csv-modal-spinner {
  border: 2px solid color-mix(in srgb, currentColor 25%, transparent);
  border-radius: 50%;
  border-top-color: currentColor;
  display: inline-block;
  flex: 0 0 auto;
  height: 14px;
  width: 14px;
  animation: csv-spin 0.7s linear infinite;
}

@keyframes csv-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
