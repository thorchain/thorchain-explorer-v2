<template>
  <Page class="ov-page" :aria-busy="String(!loaded)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/thorfi">THORFi</nuxt-link> / Synths
        </nav>
        <h1>Synths</h1>
        <p>
          Synthetic assets on THORChain, backed by the liquidity in its pools.
        </p>
      </div>
      <div class="tc-chips">
        <span v-if="mimir" :class="['tc-chip', off.length ? 'warn' : 'on']">
          <i class="dot" />{{ statusText }}
        </span>
        <span v-if="height" class="tc-chip">
          <i class="dot" />Live · block
          <b class="mono">{{ height | number('0,0') }}</b>
        </span>
      </div>
    </div>

    <p v-if="thorPools === null" class="ov-card ov-empty">
      Synth figures are unavailable right now.
      <button type="button" class="tc-text-btn" @click="loadPools">
        Try again
      </button>
    </p>

    <template v-else>
      <!-- Key figures -->
      <div class="ov-cells tc-hero">
        <div v-for="s in hero" :key="s.label">
          <span class="label">{{ s.label }}</span>
          <span :class="['tc-hero__value mono', s.tone]">
            <i v-if="!s.value" class="sk" style="width: 8rem" />
            <template v-else>
              {{ s.value }} <small v-if="s.unit">{{ s.unit }}</small>
            </template>
          </span>
          <span class="label">
            <i v-if="!s.value" class="sk" style="width: 11rem" />
            <template v-else>{{ s.note }}</template>
          </span>
        </div>
      </div>

      <!-- Supply by asset -->
      <section class="ov-card tc-flush">
        <div class="tc-pad">
          <div class="ov-head">
            <div>
              <h2>Supply by asset</h2>
              <span class="label">
                Each synth is priced at its native asset’s pool price
              </span>
            </div>
          </div>
          <div v-if="split" class="tc-split" aria-hidden="true">
            <div
              v-for="s in split"
              :key="s.key"
              :class="{ dimmed: active && active !== s.key }"
              :style="{ flexGrow: s.share, background: s.color }"
              v-on="hover(s.key)"
            />
          </div>
          <div v-else class="tc-split sk" />
        </div>
        <div class="tc-table-wrap">
          <table class="tc-table">
            <thead>
              <tr>
                <th
                  v-for="c in columns"
                  :key="c.field"
                  scope="col"
                  :class="{ num: c.num, wide: c.wide }"
                  :aria-sort="ariaSort(c.field)"
                >
                  <button
                    v-tooltip="c.tip"
                    type="button"
                    class="sy-sort"
                    @click="sortBy(c.field)"
                  >
                    {{ c.label
                    }}<span aria-hidden="true">{{ sortMark(c.field) }}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody v-if="ready">
              <tr
                v-for="r in sortedRows"
                :key="r.asset"
                :class="{ dimmed: active && active !== r.part }"
                v-on="hover(r.part)"
              >
                <th scope="row">
                  <span class="tc-name">
                    <i class="swatch" :style="{ background: r.color }" />
                    <asset-icon
                      :asset="r.asset"
                      height="1.25rem"
                      chain-height="0.55rem"
                    />
                    <nuxt-link
                      v-tooltip="r.asset"
                      class="ov-link mono"
                      :to="`/pool/${r.asset}`"
                      >{{ showAsset(r.asset) }}</nuxt-link
                    >
                  </span>
                </th>
                <td v-tooltip="exact(r)" class="num mono strong">
                  {{ amount(r.supply) }}
                </td>
                <td class="num mono wide">
                  {{ r.usd === null ? '—' : `≈ ${usd(r.usd)}` }}
                </td>
                <td :class="['num mono', { faint: !r.savers }]">
                  {{ pct(r.savers) }}
                </td>
                <td class="num">
                  <span v-if="r.depth === null" class="faint">—</span>
                  <span v-else :class="['sy-depth', tone(r.depth)]">
                    <span class="sy-depth__track wide" aria-hidden="true">
                      <i :style="{ width: onScale(r.depth) }" />
                      <u v-if="cap" :style="{ left: onScale(cap) }" />
                    </span>
                    <span class="mono">{{ pct(r.depth) }}</span>
                  </span>
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr v-for="i in 10" :key="i">
                <td
                  v-for="c in columns"
                  :key="c.field"
                  :class="{ num: c.num, wide: c.wide }"
                >
                  <i class="sk" style="width: 5rem" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="ready && !rows.length" class="ov-empty">
          No synths in the pools
        </p>
        <div class="tc-foot">
          <span class="label">
            Share of pool depth is the synth supply over both sides of the pool.
            <template v-if="cap">
              The mark is the {{ pct(cap, 0) }} cap: amber near it, red past it.
            </template>
          </span>
        </div>
      </section>
    </template>

    <div class="tc-row">
      <section class="ov-card tc-flush">
        <div class="ov-head tc-pad">
          <div>
            <h2>Synths without a pool</h2>
            <span class="label">
              Still in the supply, but their pool is gone, so they have no price
            </span>
          </div>
          <button
            v-if="stranded && stranded.length > STRANDED_SHOWN"
            type="button"
            class="tc-text-btn"
            :aria-expanded="String(allStranded)"
            @click="allStranded = !allStranded"
          >
            {{ allStranded ? 'Show fewer' : `Show all ${stranded.length}` }}
          </button>
        </div>
        <p v-if="supply === null || thorPools === null" class="ov-empty">
          This list is unavailable right now.
        </p>
        <p v-else-if="stranded && !stranded.length" class="ov-empty">
          Every synth has a pool
        </p>
        <div v-else class="tc-table-wrap">
          <table class="tc-table">
            <thead>
              <tr>
                <th scope="col">Synth</th>
                <th scope="col" class="num">Supply</th>
              </tr>
            </thead>
            <tbody v-if="stranded">
              <tr v-for="s in shownStranded" :key="s.synth">
                <th v-tooltip="s.synth" scope="row" class="mono strong">
                  {{ shortSynth(s.synth) }}
                </th>
                <td v-tooltip="exact(s)" class="num mono">
                  {{ amount(s.supply) }}
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr v-for="i in STRANDED_SHOWN" :key="i">
                <td><i class="sk" style="width: 7rem" /></td>
                <td class="num"><i class="sk" style="width: 5rem" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="ov-card">
        <div class="ov-head">
          <h2>Functions and settings</h2>
          <nuxt-link class="ov-link" to="/network/votes">See Mimir</nuxt-link>
        </div>
        <p v-if="mimir === null" class="label">
          Settings are unavailable right now.
        </p>
        <template v-else>
          <ul v-if="mimir" class="tc-functions">
            <li
              v-for="f in functions"
              :key="f.name"
              :class="['tc-chip small', f.off ? 'warn' : 'on']"
            >
              <i class="dot" />{{ f.name
              }}<template v-if="f.off"> · off</template>
            </li>
          </ul>
          <i v-else class="sk" style="width: 14rem" />
          <dl class="tc-list">
            <div v-for="s in settingRows" :key="s.label">
              <dt>{{ s.label }}</dt>
              <dd class="mono">
                <i v-if="!settled" class="sk" style="width: 4rem" />
                <template v-else>{{ s.value }}</template>
              </dd>
            </div>
          </dl>
        </template>
      </section>
    </div>
  </Page>
</template>

<script>
import { orderBy } from 'lodash'
import { mapGetters } from 'vuex'
import { compactNumber } from '~/utils'
import { networkSetting } from '~/utils/pendulum'
import {
  capTone,
  synthRows,
  synthSplit,
  synthTotals,
  synthsWithoutPool,
} from '~/utils/synths'

const STRANDED_SHOWN = 6
const COLORS = [
  '#2cbe8c',
  '#60a5fa',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#22d3ee',
]
const OTHERS_COLOR = '#94a3b8'

const COLUMNS = [
  { field: 'asset', label: 'Asset' },
  { field: 'supply', label: 'Supply', num: true },
  { field: 'usd', label: 'Value', num: true, wide: true },
  {
    field: 'savers',
    label: 'In savers',
    num: true,
    tip: 'Savers depth over the synth supply',
  },
  {
    field: 'depth',
    label: 'Share of pool depth',
    num: true,
    tip: 'Synth supply over both sides of the pool',
  },
]

export default {
  data() {
    return {
      STRANDED_SHOWN,
      columns: COLUMNS,
      // undefined while loading, null when the request failed
      thorPools: undefined,
      supply: undefined,
      mimir: undefined,
      constants: undefined,
      sort: { field: 'usd', dir: 'desc' },
      allStranded: false,
      // the part hovered in the bar or its rows; the others dim
      active: null,
    }
  },
  head: {
    title: 'THORChain Network Explorer | Synths',
  },
  computed: {
    ...mapGetters({
      chainsHeight: 'getChainsHeight',
      pools: 'getPools',
    }),
    height() {
      return this.chainsHeight?.THOR
    },
    loaded() {
      return this.thorPools !== undefined
    },
    // values need the prices of the pools in the store
    ready() {
      return !!this.thorPools && !!this.pools?.length
    },
    settled() {
      return this.mimir !== undefined && this.constants !== undefined
    },
    settings() {
      const get = (name) =>
        networkSetting(name, this.mimir, this.constants)?.value
      return {
        cap: get('MaxSynthPerPoolDepth'),
        polTarget: get('POLTargetSynthPerPoolDepth'),
        polBuffer: get('POLBuffer'),
        minSlip: get('SynthSlipMinBps'),
      }
    },
    cap() {
      const { cap } = this.settings
      return cap === undefined ? undefined : cap / 10_000
    },
    settingRows() {
      const { polTarget, polBuffer, minSlip } = this.settings
      const share = (bps, decimals = 0) =>
        bps === undefined ? '—' : this.pct(bps / 10_000, decimals)
      return [
        {
          label: 'Cap per pool, share of depth',
          value: share(this.settings.cap),
        },
        { label: 'POL target, share of depth', value: share(polTarget) },
        { label: 'POL buffer around the target', value: share(polBuffer) },
        { label: 'Minimum slip on synth swaps', value: share(minSlip, 2) },
      ]
    },
    functions() {
      return [
        { name: 'Minting', off: this.mimir?.MINTSYNTHS > 0 },
        { name: 'Burning', off: this.mimir?.BURNSYNTHS > 0 },
      ]
    },
    off() {
      return this.functions.filter((f) => f.off).map((f) => f.name)
    },
    statusText() {
      if (!this.off.length) return 'Minting and burning on'
      return this.off.length === 2
        ? 'Minting and burning off'
        : `${this.off[0]} off`
    },
    rows() {
      if (!this.ready) return []
      const prices = Object.fromEntries(
        this.pools.map((p) => [p.asset, p.assetPriceUSD])
      )
      return synthRows(this.thorPools, prices).map((r, i) => ({
        ...r,
        part: i < COLORS.length ? r.asset : 'others',
        color: COLORS[i] ?? OTHERS_COLOR,
      }))
    },
    sortedRows() {
      const { field, dir } = this.sort
      // rows without the value go last either way
      return orderBy(this.rows, [(r) => r[field] === null, field], ['asc', dir])
    },
    totals() {
      return synthTotals(this.rows)
    },
    split() {
      if (!this.totals) return null
      return synthSplit(this.rows, this.totals.usd, COLORS.length).map(
        (s, i) => ({ ...s, color: COLORS[i] ?? OTHERS_COLOR })
      )
    },
    overCap() {
      return this.rows.filter((r) => this.tone(r.depth) === 'bad')
    },
    // the track ends at the fullest pool, or the cap when none gets there
    scale() {
      return Math.max(
        this.cap ?? 0,
        ...this.rows.map((r) => r.depth ?? 0),
        0.01
      )
    },
    hero() {
      const { totals: t, ready, rows, overCap, cap } = this
      const show = (value) => (ready ? value : '')
      const names = [...overCap]
        .sort((a, b) => b.depth - a.depth)
        .map((r) => this.showAsset(r.asset, true))
      const more = names.length > 4 ? ` +${names.length - 4}` : ''
      return [
        {
          label: 'Synth supply',
          value: show(t ? this.usd(t.usd) : '—'),
          note: `${rows.length} assets with a pool`,
        },
        {
          label: 'Held in savers',
          value: show(t ? this.pct(t.savers) : '—'),
          note: t ? `≈ ${this.usd(t.saversUsd)} of the supply` : '—',
        },
        {
          label: 'Share of pool depth',
          value: show(t?.depth ? this.pct(t.depth) : '—'),
          note: 'Across the pools with synths',
        },
        {
          label: 'Pools over the cap',
          value:
            ready && this.settled ? (cap ? String(overCap.length) : '—') : '',
          unit: cap ? `of ${rows.length}` : '',
          note: names.length
            ? names.slice(0, 4).join(', ') + more
            : cap
              ? `Cap is ${this.pct(cap, 0)} of depth`
              : 'The cap is unknown right now',
          tone: overCap.length ? 'bad' : '',
        },
      ]
    },
    stranded() {
      if (!this.supply || !this.thorPools) return undefined
      return synthsWithoutPool(this.supply, this.thorPools)
    },
    shownStranded() {
      return this.allStranded
        ? this.stranded
        : this.stranded.slice(0, STRANDED_SHOWN)
    },
  },
  mounted() {
    this.loadPools()
    this.load(
      'supply',
      this.$api.getAssets().then(({ data }) => ({ data: data.supply }))
    )
    this.load('mimir', this.$api.getMimir())
    this.load('constants', this.$api.getConstants())
  },
  methods: {
    async load(field, request) {
      try {
        this[field] = Object.freeze((await request).data)
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
        this[field] = null
      }
    },
    loadPools() {
      this.thorPools = undefined
      this.load('thorPools', this.$api.getThorPools())
    },
    hover(key) {
      return {
        mouseenter: () => (this.active = key),
        mouseleave: () => (this.active = null),
      }
    },
    sortBy(field) {
      const flip = { asc: 'desc', desc: 'asc' }
      const dir =
        this.sort.field === field
          ? flip[this.sort.dir]
          : field === 'asset'
            ? 'asc'
            : 'desc'
      this.sort = { field, dir }
    },
    ariaSort(field) {
      if (this.sort.field !== field) return 'none'
      return this.sort.dir === 'asc' ? 'ascending' : 'descending'
    },
    sortMark(field) {
      if (this.sort.field !== field) return ''
      return this.sort.dir === 'asc' ? ' ↑' : ' ↓'
    },
    tone(depth) {
      return capTone(depth, this.cap)
    },
    onScale(depth) {
      return `${(depth / this.scale) * 100}%`
    },
    usd(value) {
      return `$${compactNumber(value)}`
    },
    pct(share, decimals = 1) {
      if (!share) return '0%'
      if (share < 0.0005 && decimals === 1) return '<0.1%'
      return `${(share * 100).toFixed(decimals)}%`
    },
    amount(value) {
      return value < 1 ? String(+value.toPrecision(3)) : compactNumber(value)
    },
    exact({ asset, supply }) {
      return `${supply.toLocaleString('en-US', { maximumFractionDigits: 8 })} ${this.showAsset(asset, true)}`
    },
    // Without the contract address
    shortSynth(synth) {
      return synth.split('-')[0]
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';
@import '~assets/styles/thorfi';

.sy-sort {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;

  &:hover {
    color: var(--sec-font-color);
  }
}
th[aria-sort='ascending'] .sy-sort,
th[aria-sort='descending'] .sy-sort {
  color: var(--sec-font-color);
}

.sy-depth {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: $space-10;

  .mono {
    min-width: 3.8rem;
    color: var(--tone, inherit);

    @media (max-width: 600px) {
      min-width: 0;
    }
  }
  &__track {
    position: relative;
    width: min(180px, 60%);
    height: 6px;
    border-radius: $radius-sm;
    background: var(--divider-color);

    i {
      display: block;
      min-width: 1px;
      height: 100%;
      border-radius: inherit;
      background: var(--tone, var(--font-color));
    }
    // the cap
    u {
      position: absolute;
      top: -3px;
      width: 2px;
      height: 12px;
      background: var(--sec-font-color);
    }
  }
}
</style>
