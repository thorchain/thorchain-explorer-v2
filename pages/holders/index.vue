<template>
  <Page class="ov-page ho-page">
    <div class="ov-title">
      <div>
        <h1>{{ ticker }} holders</h1>
        <p>
          {{
            isRune
              ? 'Who holds RUNE, from protocol modules to the largest wallets.'
              : `The addresses with the largest ${ticker} balances.`
          }}
        </p>
      </div>
      <span v-if="height" class="ho-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <p v-if="loaded && !rows.length" class="ov-card ov-empty">
      {{
        failed
          ? 'Holders are unavailable right now.'
          : `No holders found for ${asset}.`
      }}
    </p>
    <template v-else>
      <template v-if="detailed">
        <section class="ov-cells ho-stats">
          <div v-for="s in stats" :key="s.label">
            <span class="label">{{ s.label }}</span>
            <span :class="['mono', 'ho-stat', s.tone]">
              <i v-if="!loaded" class="sk" style="width: 6rem" />
              <template v-else>{{ s.value }}</template>
            </span>
            <span class="label">{{ loaded ? s.note : '' }}</span>
          </div>
        </section>

        <div class="ho-row">
          <section class="ov-card ho-sits">
            <div class="ho-sits__top">
              <div class="ov-head">
                <div>
                  <h2>Where RUNE sits</h2>
                  <span class="label">
                    All RUNE in existence, by who holds it
                  </span>
                </div>
                <nuxt-link class="ov-link" to="/network#supply">
                  RUNE supply on Network
                </nuxt-link>
              </div>
              <div v-if="!loaded" class="ho-bar sk" />
              <template v-else-if="segments.length">
                <div class="ho-bar" aria-hidden="true">
                  <div
                    v-for="s in segments"
                    :key="s.key"
                    v-tooltip="`${s.name}: ${amount(s.amount)} RUNE`"
                    :class="{ dimmed: active && active !== s.type }"
                    :style="{
                      width: `${s.share * 100}%`,
                      background: s.color,
                    }"
                    @mouseenter="active = s.type"
                    @mouseleave="active = null"
                  />
                </div>
                <div class="ho-legend label">
                  <span v-for="m in modules" :key="m.key">
                    <i class="swatch" :style="{ background: m.color }" />{{
                      m.name
                    }}
                    <b class="mono">{{ compact(m.amount) }}</b>
                  </span>
                </div>
              </template>
              <p v-else class="label">
                Shares are unavailable: the total supply didn’t load.
              </p>
            </div>
            <div class="ho-cells">
              <div
                v-for="c in cells"
                :key="c.key"
                :class="{ dimmed: active && active !== c.key }"
                @mouseenter="active = c.key"
                @mouseleave="active = null"
              >
                <span class="ho-cells__name">
                  <i :class="['swatch', `t-${c.key}`]" />{{ c.plural }}
                </span>
                <span class="ov-value mono">
                  {{ compact(c.amount) }} <small>RUNE</small>
                </span>
                <span class="label">
                  <b class="mono">{{ pct(c.share, 1) }}</b> · {{ c.note }}
                </span>
              </div>
            </div>
          </section>

          <section class="ov-card">
            <div class="ov-head">
              <div>
                <h2>Wallet concentration</h2>
                <span class="label">
                  Share of all RUNE held by the largest wallets
                </span>
              </div>
            </div>
            <div class="ho-bars">
              <div v-for="c in concentration" :key="c.count">
                <span>{{
                  c.count === 1
                    ? 'Largest wallet'
                    : `Top ${count(c.count)} wallets`
                }}</span>
                <span class="ho-track" aria-hidden="true">
                  <i class="t-wallet" :style="{ width: c.width }" />
                </span>
                <span class="mono">
                  <b>{{ pct(c.share, 1) }}</b>
                  <small>{{ compact(c.amount) }}</small>
                </span>
              </div>
            </div>
            <p class="label ho-foot-note">
              Protocol modules, exchanges, treasury and contracts aren’t counted
              as wallets.
            </p>
          </section>
        </div>
      </template>

      <section ref="table" class="ov-card ho-table">
        <div class="ho-table__head">
          <h2>{{ listed }}</h2>
          <div
            v-if="filters.length > 2"
            class="ho-filters"
            role="group"
            aria-label="Holder type"
          >
            <button
              v-for="f in filters"
              :key="f.key"
              type="button"
              :aria-pressed="String(type === f.key)"
              @click="type = f.key"
            >
              <i v-if="f.key !== 'all'" :class="['swatch', `t-${f.key}`]" />{{
                f.plural
              }}
              <span class="mono">{{ count(f.count) }}</span>
            </button>
          </div>
        </div>
        <div class="ho-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Holder</th>
                <th scope="col" class="num">Balance</th>
                <th scope="col" class="num">Share of {{ ticker }}</th>
                <th scope="col" class="num">Running total</th>
              </tr>
            </thead>
            <tbody v-if="!loaded">
              <tr v-for="i in 10" :key="i">
                <td colspan="5"><i class="sk" style="width: 100%" /></td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr v-for="r in paged" :key="r.address">
                <td class="rank mono">{{ r.rank }}</td>
                <th scope="row">
                  <div class="ho-holder">
                    <span
                      v-if="r.name"
                      :class="['ho-badge', 'mono', `t-${r.type}`]"
                      aria-hidden="true"
                      >{{ r.name.slice(0, 2) }}</span
                    >
                    <avatar v-else :name="r.address" class="ho-avatar" />
                    <nuxt-link
                      v-tooltip="r.address"
                      :class="['ov-link', { mono: !r.name }]"
                      :to="`/address/${r.address}`"
                    >
                      {{ r.name || addressFormatV2(r.address) }}
                    </nuxt-link>
                    <span
                      v-if="r.type !== 'wallet'"
                      :class="['ho-type', `t-${r.type}`]"
                      >{{ typeNames[r.type] }}</span
                    >
                    <button
                      type="button"
                      :class="['ho-copy', { done: copied === r.address }]"
                      :aria-label="
                        copied === r.address ? 'Copied' : 'Copy address'
                      "
                      @click="copyAddress(r.address)"
                    >
                      <CheckIcon v-if="copied === r.address" />
                      <CopyIcon v-else />
                    </button>
                  </div>
                </th>
                <td class="num mono" data-label="Balance">
                  <b>{{ amount(r.amount) }}</b>
                  <small class="unit">{{ ticker }}</small>
                  <small v-if="price" class="usd">
                    {{ usd(r.amount * price) }}
                  </small>
                </td>
                <td class="num mono" :data-label="`Share of ${ticker}`">
                  <span class="ho-share">
                    <span class="ho-track" aria-hidden="true">
                      <i
                        :class="`t-${r.type}`"
                        :style="{ width: relative(r.amount) }"
                      />
                    </span>
                    <span>{{ pct(r.share, 2) }}</span>
                  </span>
                </td>
                <td class="num mono" data-label="Running total">
                  {{ pct(r.running, 1) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="loaded" class="ho-foot">
          <span>
            {{ count(first + 1) }}–{{ count(first + paged.length) }} of
            {{ count(shown.length) }} · sorted by balance
            <template v-if="type !== 'all'">
              · together {{ pct(shown[shown.length - 1].running, 1) }} of all
              {{ ticker }}
            </template>
          </span>
          <span v-if="supply">
            Share and running total are of all {{ compact(supply) }}
            {{ ticker }}
          </span>
        </div>
        <NewPagination
          v-if="shown.length > perPage"
          class="ho-pages"
          :total-rows="shown.length"
          :per-page="perPage"
          :current-page="page"
          @change="goToPage"
        />
      </section>
    </template>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import CopyIcon from '~/assets/images/clone.svg?inline'
import CheckIcon from '~/assets/images/check.svg?inline'
import { compactNumber } from '~/utils'
import {
  HOLDER_TYPES,
  RUNE,
  everyoneElse,
  filterHolders,
  holderPrice,
  holderRows,
  holderTotals,
  walletConcentration,
} from '~/utils/holders'

const PER_PAGE = 50
// The most holders the endpoint is asked for
const LIMIT = 2000
// Protocol modules, largest first
const MODULE_SHADES = ['#7c3aed', '#a78bfa', '#c4b5fd', '#ddd6fe']

const lowerCase = (_, name) => name.toLowerCase()

export default {
  components: { CopyIcon, CheckIcon },
  data() {
    return {
      loaded: false,
      failed: false,
      holders: undefined,
      supply: undefined,
      circulating: undefined,
      type: 'all',
      page: 1,
      perPage: PER_PAGE,
      // the holder type hovered in the bar or its cells; the others dim
      active: null,
      copied: null,
      typeNames: Object.fromEntries(HOLDER_TYPES.map((t) => [t.key, t.name])),
    }
  },
  head() {
    return { title: `THORChain Network Explorer | ${this.ticker} holders` }
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
      pools: 'getPools',
      chainsHeight: 'getChainsHeight',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    asset() {
      const asset = String(this.$route.query.asset || RUNE).toUpperCase()
      return asset === 'RUNE' ? RUNE : asset
    },
    isRune() {
      return this.asset === RUNE
    },
    // Only mainnet's modules, exchanges and treasury are labelled
    detailed() {
      return this.isRune && this.isMainnet()
    },
    ticker() {
      // trade, secured and synth assets keep their chain: BTC-BTC isn't BTC
      return (
        this.asset.match(/^(?!X\/)\w+[-~/][^-]+/)?.[0] ??
        (this.showAsset(this.asset, true) || this.asset)
      )
    },
    price() {
      return holderPrice(this.asset, this.pools, this.runePrice)
    },
    rows() {
      return holderRows(this.holders, this.asset, this.supply)
    },
    shown() {
      return filterHolders(this.rows, this.type, this.supply)
    },
    // Holders before the current page
    first() {
      return (this.page - 1) * PER_PAGE
    },
    // The running total comes from the whole list, so it carries on over pages
    paged() {
      return this.shown.slice(this.first, this.first + PER_PAGE)
    },
    listed() {
      if (!this.loaded) return 'Holders'
      const count = this.count(this.rows.length)
      // a list shorter than the limit has every holder in it
      return this.rows.length < LIMIT
        ? `All ${count} holders`
        : `Top ${count} holders`
    },
    totals() {
      return holderTotals(this.rows, this.supply)
    },
    filters() {
      return [
        { key: 'all', plural: 'All', count: this.rows.length },
        ...this.totals,
      ]
    },
    rest() {
      return everyoneElse(this.rows, this.supply)
    },
    modules() {
      return this.rows
        .filter((r) => r.type === 'module')
        .map((r, i) => ({
          key: r.address,
          type: r.type,
          name: r.name,
          amount: r.amount,
          share: r.share,
          color: MODULE_SHADES[Math.min(i, MODULE_SHADES.length - 1)],
        }))
    },
    // Modules first, then the other types, then what the list doesn't cover
    cells() {
      const order = ['module', 'exchange', 'treasury', 'contract', 'protocol']
      const rank = ({ key }) => order.indexOf(key) + 1 || order.length + 1
      const names = (type) =>
        this.rows
          .filter((r) => r.type === type)
          .map((r) => r.name)
          .join(', ')
      const notes = {
        module: () => 'held by the protocol, not a person',
        contract: (t) => `${t.count} smart contract${t.count > 1 ? 's' : ''}`,
        wallet: (t) => `${this.count(t.count)} individual addresses`,
      }
      const cells = [...this.totals]
        .sort((a, b) => rank(a) - rank(b))
        .map((t) => ({ ...t, note: notes[t.key]?.(t) ?? names(t.key) }))
      if (this.rest) {
        cells.push({
          key: 'rest',
          plural: 'Everyone else',
          note: `outside the top ${this.count(this.rows.length)}`,
          ...this.rest,
        })
      }
      return cells
    },
    segments() {
      if (!this.rest) return []
      return [
        ...this.modules,
        ...this.cells
          .filter((c) => c.key !== 'module')
          .map((c) => ({
            ...c,
            type: c.key,
            name: c.plural,
            color: `var(--t-${c.key})`,
          })),
      ]
    },
    concentration() {
      const list = walletConcentration(this.rows, this.supply)
      const most = list[list.length - 1]?.amount
      return list.map((c) => ({ ...c, width: `${(c.amount / most) * 100}%` }))
    },
    stats() {
      const modules = this.totals.find((t) => t.key === 'module')
      const wallet = this.rows.find((r) => r.type === 'wallet')
      const top10 = this.concentration.find((c) => c.count === 10)
      const amount = (item) => (item ? this.compact(item.amount) : '—')
      return [
        {
          label: 'RUNE in existence',
          value: this.supply ? this.compact(this.supply) : '—',
          note: this.circulating
            ? `Total supply · ${this.compact(this.circulating)} circulating`
            : 'Total supply',
        },
        {
          label: 'Held by protocol modules',
          value: amount(modules),
          note: modules
            ? `${this.pct(modules.share, 1)} · ${this.modules
                .map((m) => m.name.replace(/^(\w+) Module$/, lowerCase))
                .join(', ')}`
            : '',
          tone: 'module',
        },
        {
          label: 'Largest wallet',
          value: amount(wallet),
          note: wallet
            ? `${this.pct(wallet.share, 1)} of RUNE · ${this.addressFormatV2(wallet.address)}`
            : '',
        },
        {
          label: 'Top 10 wallets',
          value: this.pct(top10?.share, 1),
          note: top10
            ? `${this.compact(top10.amount)} RUNE · modules and exchanges excluded`
            : '',
          tone: 'good',
        },
      ]
    },
  },
  watch: {
    asset: 'load',
    type() {
      this.page = 1
    },
  },
  mounted() {
    this.load()
  },
  beforeDestroy() {
    clearTimeout(this.copyTimer)
  },
  methods: {
    async load() {
      const { asset } = this
      Object.assign(this, {
        loaded: false,
        failed: false,
        holders: undefined,
        supply: undefined,
        circulating: undefined,
        type: 'all',
        page: 1,
      })
      const [holders, supply] = await Promise.allSettled([
        this.$api.getHolders(asset, LIMIT),
        this.detailed
          ? this.$api.getThorSupply()
          : this.$api.getSupply(asset === RUNE ? 'rune' : asset.toLowerCase()),
      ])
      // another asset was opened while this one loaded
      if (asset !== this.asset) return
      this.failed = holders.status === 'rejected'
      this.holders = holders.value?.data
      const total = supply.value?.data
      this.supply = +total?.total || +total?.amount?.amount / 1e8 || undefined
      this.circulating = +total?.circulating || undefined
      this.loaded = true
    },
    async goToPage(page) {
      this.page = page
      await this.$nextTick()
      this.$refs.table.scrollIntoView()
    },
    count(value) {
      return value.toLocaleString('en-US')
    },
    compact(value) {
      return compactNumber(value)
    },
    pct(share, decimals) {
      if (share === null || share === undefined) return '—'
      const least = 10 ** -decimals
      // small holders have a little, not 0%
      if (share > 0 && share * 100 < least / 2) return `<${least}%`
      return `${(share * 100).toFixed(decimals)}%`
    },
    // Whole coins for large balances, all the digits for a fraction of one
    amount(value) {
      return value.toLocaleString('en-US', {
        maximumFractionDigits: value >= 1000 ? 0 : value >= 1 ? 4 : 8,
      })
    },
    usd(value) {
      if (value < 0.01) return '<$0.01'
      return value >= 1000
        ? `≈ $${compactNumber(value)}`
        : `≈ ${this.$options.filters.currency(value)}`
    },
    // Bar lengths compare with the largest holder
    relative(amount) {
      return `${Math.max(1, (amount / this.rows[0].amount) * 100)}%`
    },
    async copyAddress(address) {
      try {
        await navigator.clipboard.writeText(address)
      } catch (error) {
        console.warn('Could not copy the address:', error)
        return
      }
      this.copied = address
      clearTimeout(this.copyTimer)
      this.copyTimer = setTimeout(() => (this.copied = null), 2000)
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.ho-page {
  --t-wallet: var(--primary-color);
  --t-module: #a78bfa;
  --t-exchange: #fbbf24;
  --t-treasury: #22d3ee;
  --t-contract: #60a5fa;
  --t-protocol: #fb923c;
  --t-rest: #37474f;
}
[theme='light'] .ho-page {
  --t-module: #7c3aed;
  --t-exchange: #a16207;
  --t-treasury: #0e7490;
  --t-contract: #2563eb;
  --t-protocol: #c2410c;
  --t-rest: #b8c2c9;
}
[theme='BlueElectra'] .ho-page {
  --t-rest: #546672;
}
@each $type in wallet, module, exchange, treasury, contract, protocol, rest {
  .t-#{$type} {
    --type: var(--t-#{$type});
  }
}
.swatch {
  background: var(--type);
}

small {
  font-size: 11px;
  color: var(--font-color);
}
.ho-live {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  padding: $space-7 $space-14;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: $font-size-xs;

  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--primary-color);
  }
}

.ho-stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-radius: $radius-2lg;

  > div {
    padding: $space-14 $space-16;
  }
  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.ho-stat {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  color: var(--tone, var(--sec-font-color));

  &.module {
    --tone: var(--t-module);
  }
}

.ho-row {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 5fr);
  gap: $space-16;

  @media (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.ho-sits {
  gap: 0;
  padding: 0;
  overflow: hidden;

  &__top {
    display: flex;
    flex-direction: column;
    gap: $space-14;
    padding: $space-18;
  }
}
.ho-bar {
  display: flex;
  gap: 2px;
  width: 100%;
  height: 14px;
  overflow: hidden;
  border-radius: $radius-full;

  > div {
    min-width: 2px;
    transition: opacity 0.2s;
  }
  .dimmed {
    opacity: 0.2;
  }
}
.ho-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6 $space-18;
  margin-top: -$space-4;

  span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
}
.ho-cells {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  border-top: 1px solid var(--border-color);
  background: var(--divider-color);

  > div {
    display: flex;
    flex-direction: column;
    gap: $space-4;
    padding: $space-12 $space-16;
    background: var(--card-bg-color);

    > * {
      transition: opacity 0.2s;
    }
    &.dimmed > * {
      opacity: 0.45;
    }
  }
  &__name {
    display: flex;
    align-items: center;
    gap: $space-8;
    font-size: $font-size-s;
  }
  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.ho-bars {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-evenly;
  gap: $space-14;

  > div {
    display: grid;
    grid-template-columns: 8rem minmax(0, 1fr) 7.5rem;
    align-items: center;
    gap: $space-12;
    font-size: $font-size-s;

    > :last-child {
      text-align: right;
      white-space: nowrap;
    }
  }
  .ho-track {
    height: 10px;
  }
}
.ho-track {
  display: block;
  height: 6px;
  overflow: hidden;
  border-radius: $radius-full;
  background: var(--surface-4-color);

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--type);
  }
}
.ho-foot-note {
  padding-top: $space-12;
  border-top: 1px solid var(--divider-color);
}

.ho-table {
  gap: 0;
  padding: 0;

  &__head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: $space-10;
    padding: $space-14 $space-16;
    border-bottom: 1px solid var(--border-color);
  }
}
.ho-filters {
  display: flex;
  gap: $space-6;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
  button {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: $space-6;
    min-height: 36px;
    padding: $space-0 $space-12;
    border: 1px solid var(--border-color);
    border-radius: $radius-md;
    background: none;
    color: var(--font-color);
    font: inherit;
    font-size: $font-size-s;
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }
    &:focus-visible {
      outline-offset: -2px;
    }
    .mono {
      font-size: $font-size-xs;
    }
    &[aria-pressed='true'] {
      border-color: var(--chip-on-border);
      background: var(--chip-on-bg);
      color: var(--chip-on-text);
      font-weight: 600;
    }
  }
}

.ho-scroll {
  overflow-x: auto;
}
table {
  width: 100%;
  min-width: 820px;
  border-collapse: collapse;
  font-size: $font-size-s;
}
th,
td {
  padding: $space-9 $space-10;
  text-align: left;
  font-weight: 400;
  color: var(--sec-font-color);

  &:first-child {
    width: 56px;
    padding-left: $space-16;
  }
  &:last-child {
    padding-right: $space-16;
  }
}
thead th {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--font-color);
}
tbody tr {
  border-top: 1px solid var(--divider-color);
}
.num {
  text-align: right;
  white-space: nowrap;
}
.rank {
  color: var(--text-faint-color);
}
.usd {
  display: block;
}
.unit {
  font-family: Montserrat, sans-serif;
}

.ho-holder {
  display: flex;
  align-items: center;
  gap: $space-10;

  .ov-link:not(.mono) {
    font-weight: 600;
  }
}
.ho-badge,
.ho-avatar {
  flex: none;
  box-sizing: border-box;
  width: 24px;
  height: 24px;
}
.ho-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--type);
  border-radius: $radius-md;
  color: var(--type);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
}
.ho-avatar {
  border-width: 1px;
}
.ho-type {
  padding: 1px $space-8;
  border-radius: $radius-full;
  background: color-mix(in srgb, var(--type) 14%, transparent);
  color: color-mix(in srgb, var(--type) 88%, var(--sec-font-color));
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.ho-copy {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: -$space-4;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;

  svg {
    width: 14px;
    height: 14px;
    fill: var(--text-faint-color);
  }
  &:hover svg,
  &.done svg {
    fill: var(--primary-color);
  }
}
.ho-share {
  display: inline-flex;
  align-items: center;
  gap: $space-12;

  .ho-track {
    width: 110px;
  }
  // same width on every row, so the bars line up
  > :last-child {
    min-width: 3.6rem;
  }
}
.ho-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-8;
  padding: $space-10 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: $font-size-xs;
}

.ho-pages {
  padding: $space-0 $space-8;
  border-top: 1px solid var(--divider-color);
}

// Phones: each holder becomes a card, with column names beside the values
@media (max-width: 640px) {
  .ho-filters button {
    min-height: 44px;
  }
  .ho-bars > div {
    grid-template-columns: 7rem minmax(0, 1fr) 6.6rem;
    gap: $space-8;
  }
  table {
    min-width: 0;
  }
  table,
  tbody {
    display: block;
  }
  thead {
    display: none;
  }
  tbody tr {
    display: grid;
    grid-template-columns: 1.5fr 1fr 1fr;
    gap: $space-8 $space-12;
    padding: $space-8 $space-14 $space-12;
    border-color: var(--border-color);
  }
  tbody th,
  tbody td,
  tbody .num {
    width: auto !important;
    padding: 0 !important;
    text-align: left;
  }
  // the rank sits in front of the holder, on the same line
  tbody th {
    grid-area: 1 / 1 / 2 / -1;
    padding-left: 2.6rem !important;
  }
  .rank {
    grid-area: 1 / 1;
    align-self: center;
  }
  .unit {
    display: none;
  }
  tbody td[data-label]::before {
    content: attr(data-label);
    display: block;
    margin-bottom: $space-2;
    font-family: Montserrat, sans-serif;
    font-size: 11px;
    color: var(--font-color);
  }
  tbody td[colspan] {
    grid-column: 1 / -1;
  }
  .ho-share > :last-child {
    min-width: 0;
  }
  .ho-type {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .ho-holder .ov-link {
    white-space: nowrap;
  }
  .ho-share .ho-track {
    display: none;
  }
  .ho-copy {
    width: 44px;
    height: 44px;
    margin: (-$space-4) 0 (-$space-4) auto;
  }
}
</style>
