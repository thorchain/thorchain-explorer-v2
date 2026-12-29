<template>
  <Page class="ov-page" :aria-busy="String(!loaded)">
    <div class="ov-title">
      <div>
        <nav class="ov-crumbs" aria-label="Breadcrumb">
          <nuxt-link to="/network">Network</nuxt-link> / Pendulum
        </nav>
        <h1>Incentive pendulum</h1>
        <p>
          How rewards split between nodes, who secure the network, and liquidity
          providers.
        </p>
      </div>
      <span v-if="p && height" class="pd-live">
        <i class="dot" />
        <span>
          Live · block <b class="mono">{{ height | number('0,0') }}</b>
        </span>
        <span class="faint">· <updated-ago :time="updatedAt" /></span>
      </span>
    </div>

    <p v-if="loaded && nodes && !p" class="ov-card ov-empty">
      Pendulum figures are unavailable right now.
    </p>

    <template v-else-if="!p">
      <div class="ov-card">
        <i class="sk" style="width: 16rem; height: 1.6rem" />
        <i class="sk" style="width: 100%; height: 12px" />
        <i class="sk" style="width: 100%; height: 24px" />
        <i class="sk" style="width: 60%" />
      </div>
      <div class="pd-row">
        <div class="ov-card">
          <i v-for="i in 6" :key="i" class="sk" style="height: 3.6rem" />
        </div>
        <div class="ov-card">
          <i v-for="i in 4" :key="i" class="sk" style="height: 3.6rem" />
        </div>
      </div>
    </template>

    <template v-else>
      <!-- Where it sits now -->
      <section :class="['ov-card', 'pd-hero', p.state.tone]">
        <div class="pd-hero__top">
          <div class="pd-hero__state">
            <span class="pd-pill"><i class="dot" />{{ p.state.name }}</span>
            <h2>
              Nodes earn <span class="mono">{{ pct(p.node) }}</span> of rewards
            </h2>
            <span class="label">{{ p.state.why(names.secured) }}</span>
          </div>
          <div class="ov-cells pd-shares">
            <div>
              <span class="label">Node reward share</span>
              <span class="mono nodes">{{ pct(p.node) }}</span>
              <span class="label">To bonded nodes</span>
            </div>
            <div>
              <span class="label">Pool reward share</span>
              <span class="mono pools">{{ pct(p.pool) }}</span>
              <span class="label">To liquidity providers</span>
            </div>
          </div>
        </div>
        <div class="pd-split" aria-hidden="true">
          <div class="nodes" :style="{ width: `${p.node * 100}%` }" />
          <div class="pools" :style="{ width: `${p.pool * 100}%` }" />
        </div>

        <div class="pd-spectrum">
          <span
            class="mono pd-spectrum__ratio"
            :style="{ left: `${p.pool * 100}%`, transform: markerShift }"
          >
            {{ times(p.ratio) }}
          </span>
          <div class="pd-spectrum__bar">
            <span class="under">
              <span>Underbonded</span>
              <span class="more">· rewards swing to nodes</span>
            </span>
            <span class="over">
              <span>Overbonded</span>
              <span class="more">· rewards swing to LPs</span>
            </span>
          </div>
          <i
            class="pd-spectrum__marker"
            :style="{ left: `${p.pool * 100}%` }"
          />
        </div>
        <div class="pd-marks">
          <div
            v-for="m in marks"
            :key="m.ratio"
            :class="{ first: m.x === 0, balance: m.balance }"
            :style="{ left: `${m.x * 100}%` }"
          >
            <span class="mono"
              >{{ m.balance ? balance : `${m.ratio}×`
              }}<span v-if="m.x === 0" class="word"> or less</span></span
            >
            <span><span class="word">Nodes </span>{{ pct(m.node, 0) }}</span>
          </div>
        </div>
        <span class="label">
          Top: {{ names.securing }} ÷ {{ names.secured }}. Under each mark: the
          nodes’ share. Dashed: balance (50 / 50), at {{ balance }} today.
        </span>
      </section>

      <div class="pd-row">
        <!-- The sums -->
        <section class="ov-card pd-calc">
          <div class="ov-head">
            <div>
              <h2>How the split is worked out</h2>
              <span class="label">
                Three steps, run every block by THORNode (<span class="mono"
                  >getPoolShare</span
                >)
              </span>
            </div>
          </div>

          <div class="pd-scale">
            <svg viewBox="0 0 360 200" role="img" :aria-label="scale.label">
              <line x1="180" y1="58" x2="180" y2="182" class="beam" />
              <rect x="150" y="182" width="60" height="10" rx="3" />
              <line
                :x1="scale.left.x"
                :y1="scale.left.y"
                :x2="scale.right.x"
                :y2="scale.right.y"
                class="beam"
              />
              <circle cx="180" cy="58" r="6" />
              <g
                v-for="pan in [scale.left, scale.right]"
                :key="pan.name"
                :transform="`translate(${pan.x} ${pan.y})`"
              >
                <path d="M-26 44 L0 0 L26 44" class="rope" />
                <path d="M-34 44 Q0 70 34 44 Z" class="pan" />
                <text y="78" class="amount">{{ pan.amount }}</text>
                <text y="95" :class="pan.tone">{{ pan.name }}</text>
              </g>
            </svg>
            <div>
              <h3>Security against what it secures</h3>
              <span class="label">
                Level at balance (50 / 50); the lighter side rises and pulls
                rewards toward it.
              </span>
            </div>
          </div>

          <div v-for="(step, i) in steps" :key="step.title" class="pd-step">
            <h3>
              <span class="mono">{{ i + 1 }}</span
              >{{ step.title }}
            </h3>
            <div v-for="(row, r) in step.rows" :key="r" class="pd-sum">
              <template v-for="(box, b) in row.boxes">
                <span
                  v-if="b"
                  :key="`op${b}`"
                  class="mono pd-sum__op"
                  aria-hidden="true"
                  >{{ row.ops[b - 1] }}</span
                >
                <div :key="b" class="pd-box">
                  <span class="label">{{ box.label }}</span>
                  <span :class="['ov-value', 'mono', box.tone]">{{
                    box.value
                  }}</span>
                  <span class="label">{{ box.note }}</span>
                </div>
              </template>
            </div>
          </div>

          <div class="pd-settings">
            <h3>Settings in use</h3>
            <div>
              <div v-for="s in settingCards" :key="s.label" class="pd-box">
                <div class="pd-setting__top">
                  <span class="label">{{ s.label }}</span>
                  <span :class="['pd-pill', 'small', { off: !s.on }]">{{
                    s.pill
                  }}</span>
                </div>
                <b>{{ s.value }}</b>
                <span class="label">{{ s.effect }}</span>
                <div class="pd-setting__key">
                  <span class="mono">{{ s.setting.name }}</span>
                  <span>
                    <span class="mono value">{{
                      s.setting.value | number('0,0')
                    }}</span>
                    · {{ s.setting.source }}
                  </span>
                </div>
              </div>
            </div>
            <span class="label">
              LPs get nothing when the {{ names.securing }} is at or below
              {{ names.secured }}.
              <template v-if="deductions">
                The split applies after rev-share, {{ deductions }} come off.
              </template>
              <nuxt-link class="ov-link" to="/network/earnings">
                See where earnings go
              </nuxt-link>
            </span>
          </div>
        </section>

        <div class="pd-side">
          <section :class="['ov-card', p.state.tone]">
            <div class="ov-head">
              <div>
                <h2>Distance to balance</h2>
                <span class="label">
                  How far the {{ names.securing }} is from a 50 / 50 split
                </span>
              </div>
            </div>
            <div class="pd-distance">
              <span class="label">{{ distance.label }}</span>
              <span class="mono">{{ distance.value }} <small>RUNE</small></span>
              <span class="label">{{ distance.note }}</span>
            </div>
            <div class="pd-gauge">
              <div class="pd-gauge__bar">
                <div :style="{ width: `${distance.bar}%` }" />
                <i :style="{ left: `${distance.target}%` }" />
              </div>
              <div class="label">
                <span>0</span><span>Dashed: balance point</span
                ><span class="mono">{{ distance.max }}</span>
              </div>
            </div>
            <span class="label">{{ distance.alt }}</span>
            <span v-if="useEffective" class="label faint">
              Assumes bond stays spread across nodes the way it is now.
            </span>
          </section>

          <section v-if="capacity" class="ov-card">
            <div class="ov-head">
              <div>
                <h2>Deposit capacity</h2>
                <span class="label">
                  Deposits are refused once vault liquidity would pass the cap
                </span>
              </div>
              <nuxt-link class="ov-link" to="/vaults">See vaults</nuxt-link>
            </div>
            <div class="ov-cells pd-capacity">
              <div>
                <span class="label">Deposit cap</span>
                <span class="ov-value mono">{{ compact(capacity.cap) }}</span>
                <span class="label">{{ capNote }}</span>
              </div>
              <div>
                <span class="label">Vault liquidity</span>
                <span class="ov-value mono">{{ compact(vaultLiquidity) }}</span>
                <span class="label">RUNE{{ usd(vaultLiquidity) }}</span>
              </div>
              <div>
                <span class="label">Room left</span>
                <span :class="['ov-value', 'mono', capacity.tone]">{{
                  compact(capacity.room)
                }}</span>
                <span class="label">RUNE{{ usd(capacity.room) }}</span>
              </div>
            </div>
            <div :class="['pd-gauge', capacity.tone]">
              <div class="pd-gauge__bar">
                <div
                  :style="{ width: `${Math.min(1, capacity.used) * 100}%` }"
                />
              </div>
              <div class="label">
                <span>0</span>
                <span class="mono">{{ pct(capacity.used, 1) }} used</span>
                <span>Cap</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </template>
  </Page>
</template>

<script>
import { mapGetters } from 'vuex'
import { compactNumber } from '~/utils'
import {
  activeBond,
  depositCapacity,
  networkSetting,
  pendulum,
  spectrumMarks,
} from '~/utils/pendulum'
import { ALLOCATIONS } from '~/utils/systemEarnings'

const REFRESH_MS = 60_000
const MAX_TILT = 14

export default {
  data() {
    return {
      loaded: false,
      updatedAt: undefined,
      thorNetwork: undefined,
      mimir: undefined,
      constants: undefined,
    }
  },
  head: {
    title: 'THORChain Network Explorer | Pendulum',
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
      nodes: 'getNodesData',
      chainsHeight: 'getChainsHeight',
    }),
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    bond() {
      return activeBond(this.nodes)
    },
    pooled() {
      return +this.thorNetwork?.available_pools_rune / 1e8
    },
    vaultLiquidity() {
      return +this.thorNetwork?.vaults_liquidity_rune / 1e8
    },
    securityBond() {
      return +this.thorNetwork?.effective_security_bond / 1e8
    },
    settings() {
      const get = (name) => networkSetting(name, this.mimir, this.constants)
      return {
        security: get('PendulumUseEffectiveSecurity'),
        vaults: get('PendulumUseVaultAssets'),
        bps: get('PendulumAssetsBasisPoints'),
        cap: get('TVLCapBasisPoints'),
      }
    },
    useEffective() {
      return this.settings.security?.value > 0
    },
    useVaults() {
      return this.settings.vaults?.value > 0
    },
    p() {
      const { security, vaults, bps } = this.settings
      if (!this.bond || !security || !vaults || !bps) return null
      return pendulum({
        securityBond: this.securityBond,
        effectiveBond: this.bond.effective,
        pooled: this.pooled,
        vaults: this.vaultLiquidity,
        useEffectiveSecurity: this.useEffective,
        useVaultAssets: this.useVaults,
        assetsBps: bps.value,
      })
    },
    names() {
      return {
        securing: this.useEffective
          ? 'effective security bond'
          : 'total effective bond',
        secured: this.useVaults ? 'vault liquidity' : 'pooled RUNE',
      }
    },
    balance() {
      return this.times(this.p.balance)
    },
    marks() {
      return spectrumMarks(this.p)
    },
    // keeps the ratio inside the card at either end
    markerShift() {
      const { pool } = this.p
      if (pool < 0.03) return 'none'
      return `translateX(${pool > 0.97 ? '-100%' : '-50%'})`
    },
    scale() {
      const { node, securing, secured, state } = this.p
      const tilt = Math.max(-1, Math.min(1, (node - 0.5) / 0.5)) * MAX_TILT
      const angle = (tilt * Math.PI) / 180
      const dx = 120 * Math.cos(angle)
      const dy = 120 * Math.sin(angle)
      return {
        label: `Balance scale: security ${this.compact(securing)} against liquidity ${this.compact(secured)}, ${state.name.toLowerCase()}`,
        left: {
          x: 180 - dx,
          y: 58 - dy,
          name: 'Security',
          tone: 'nodes',
          amount: this.compact(securing),
        },
        right: {
          x: 180 + dx,
          y: 58 + dy,
          name: 'Liquidity',
          tone: 'pools',
          amount: this.compact(secured),
        },
      }
    },
    steps() {
      const { p, compact, pct } = this
      // shares as plain weights, so they can be added up in step 3
      const weight = (v) => (v * 100).toFixed(2)
      const capital = (s) => s[0].toUpperCase() + s.slice(1)
      const securing = capital(this.names.securing)
      const secured = capital(this.names.secured)
      const scaled = this.settings.bps.value !== 10_000

      const adjust = [
        {
          ops: ['×', '='],
          boxes: [
            {
              label: 'Base node share',
              value: pct(p.baseNode),
              note: 'From step 1',
            },
            {
              label: 'Total effective bond ÷ effective security bond',
              value: `×${p.nodeFactor.toFixed(2)}`,
              note: this.useEffective
                ? `${compact(this.bond.effective)} ÷ ${compact(this.securityBond)}`
                : 'Off, so nothing changes',
            },
            {
              label: 'Node weight',
              value: weight(p.nodeWeight),
              note: this.useVaults
                ? ''
                : `LP weight stays ${weight(p.poolWeight)}`,
            },
          ],
        },
      ]
      if (this.useVaults) {
        adjust.push({
          ops: ['×', '='],
          boxes: [
            {
              label: 'Base LP share',
              value: pct(p.basePool),
              note: 'From step 1',
            },
            {
              label: 'Pooled RUNE ÷ vault liquidity',
              value: `×${p.poolFactor.toFixed(2)}`,
              note: `${compact(this.pooled)} ÷ ${compact(this.vaultLiquidity)}`,
            },
            { label: 'LP weight', value: weight(p.poolWeight), note: '' },
          ],
        })
      }

      return [
        {
          title: 'Base split',
          rows: [
            {
              ops: ['÷', '='],
              boxes: [
                {
                  label: secured,
                  value: compact(p.secured),
                  note: scaled
                    ? `Counted at ${this.settings.bps.value / 100}%`
                    : 'What the bond secures',
                },
                {
                  label: securing,
                  value: compact(p.securing),
                  note: this.useEffective
                    ? 'Bond of the lowest ⅔ of nodes'
                    : 'Every node, capped at the ⅔ mark',
                },
                {
                  label: 'Base node share',
                  value: pct(p.baseNode),
                  note:
                    p.ratio <= 1 ? 'Capped at 100%' : `LPs: ${pct(p.basePool)}`,
                },
              ],
            },
          ],
        },
        {
          title: this.useVaults ? 'Adjustments' : 'Node adjustment',
          rows: adjust,
        },
        {
          title: 'Final split',
          rows: [
            {
              ops: ['÷', '='],
              boxes: [
                {
                  label: 'LP weight',
                  value: weight(p.poolWeight),
                  note: this.useVaults ? 'From step 2' : 'From step 1',
                },
                {
                  label: 'Node weight + LP weight',
                  value: weight(p.nodeWeight + p.poolWeight),
                  note: `${weight(p.nodeWeight)} + ${weight(p.poolWeight)}`,
                },
                {
                  label: 'Pool reward share',
                  value: pct(p.pool),
                  note: 'Nodes get the rest',
                  tone: 'pools',
                },
              ],
            },
          ],
        },
      ]
    },
    settingCards() {
      const { security, vaults, bps } = this.settings
      const scaled = bps.value !== 10_000
      return [
        {
          label: 'Securing side',
          on: this.useEffective,
          pill: this.useEffective ? 'On' : 'Off',
          value: this.useEffective
            ? 'Effective security bond'
            : 'Total effective bond',
          effect: this.useEffective
            ? 'Bond of the lowest ⅔ of nodes, and step 2 applies.'
            : 'All bond counts, so there’s no node adjustment.',
          setting: security,
        },
        {
          label: 'Secured side',
          on: this.useVaults,
          pill: this.useVaults ? 'On' : 'Off',
          value: this.useVaults ? 'Vault liquidity' : 'Pooled RUNE',
          effect: this.useVaults
            ? 'Everything in the vaults counts, and LPs are adjusted.'
            : 'Vault liquidity isn’t used, so there’s no pool adjustment.',
          setting: vaults,
        },
        {
          label: 'Secured value at',
          on: scaled,
          pill: scaled ? 'Scaled' : 'No scaling',
          value: `${bps.value / 100}%`,
          effect: scaled
            ? `The secured value is weighted ${bps.value > 10_000 ? 'up' : 'down'}.`
            : 'The secured value isn’t weighted up or down.',
          setting: bps,
        },
      ]
    },
    // "TCY (10%), dev fund (5%) and burn (1%)", from the live settings
    deductions() {
      const names = {
        pol: 'POL reserve',
        tcy: 'TCY',
        dev: 'dev fund',
        marketing: 'marketing',
        burn: 'burn',
      }
      const parts = ALLOCATIONS.map(({ key, setting }) => {
        const bps = networkSetting(setting, this.mimir, this.constants)?.value
        return bps > 0 && `${names[key]} (${bps / 100}%)`
      }).filter(Boolean)
      if (parts.length < 2) return parts[0] ?? ''
      return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
    },
    distance() {
      const { securing, bondAtBalance, securedAtBalance, state } = this.p
      const { compact, names } = this
      const gap = securing - bondAtBalance
      const max = Math.max(securing, bondAtBalance) * 1.1
      const shared = {
        bar: (securing / max) * 100,
        target: (bondAtBalance / max) * 100,
        max: compact(max),
      }
      // counted at less than 100%, the raw figure would have to move further
      const other = compact(
        securedAtBalance / (this.settings.bps.value / 10_000)
      )
      const move = `From ${compact(securing)} to ${compact(bondAtBalance)}, with ${names.secured} unchanged`
      if (state.key === 'over') {
        return {
          ...shared,
          label: 'Bond above the balance point',
          value: `+${compact(gap)}`,
          note: `${compact(securing)} bonded, ${compact(bondAtBalance)} needed`,
          alt: `Or ${names.secured} could grow to ${other} before balance.`,
        }
      }
      if (state.key === 'balanced') {
        return {
          ...shared,
          label: 'Off balance by',
          value: `${gap < 0 ? '−' : '+'}${compact(Math.abs(gap))}`,
          note: 'Nodes are within 5 points of 50%',
          alt: 'Small moves in bond or liquidity tip it either way.',
        }
      }
      return {
        ...shared,
        label: 'More bond needed',
        value: `+${compact(-gap)}`,
        note: move,
        alt: `Or ${names.secured} would have to fall to ${other}.`,
      }
    },
    capacity() {
      const { cap } = this.settings
      return (
        cap &&
        depositCapacity({
          totalBond: this.bond.total,
          securityBond: this.securityBond,
          vaults: this.vaultLiquidity,
          capBps: cap.value,
        })
      )
    },
    capNote() {
      const { value } = this.settings.cap
      return value > 0
        ? `RUNE · total bond (${this.compact(this.bond.total)}) × ${value / 100}%`
        : 'RUNE · effective security bond'
    },
  },
  async mounted() {
    // Nodes, RUNE price and block height come from the store, which the layout
    // fills
    await Promise.all([
      this.load('constants', this.$api.getConstants()),
      this.refresh(),
    ])
    if (this._isDestroyed) return
    this.loaded = true
    this.refreshInterval = setInterval(() => {
      if (!document.hidden) this.refresh()
    }, REFRESH_MS)
  },
  beforeDestroy() {
    clearInterval(this.refreshInterval)
  },
  methods: {
    compact: compactNumber,
    pct(share, decimals = 2) {
      return `${(share * 100).toFixed(decimals)}%`
    },
    times(ratio) {
      return `${ratio.toFixed(2)}×`
    },
    usd(rune) {
      return this.runePrice
        ? ` · ≈ $${compactNumber(rune * this.runePrice)}`
        : ''
    },
    // A failed refresh keeps the last good data
    async load(field, request) {
      try {
        this[field] = (await request).data
        return true
      } catch (error) {
        console.warn(`Failed to load ${field}:`, error)
        return false
      }
    },
    async loadNodes() {
      try {
        const { data } = await this.$api.getNodes()
        this.$store.commit('setNodesData', data)
      } catch (error) {
        console.warn('Failed to load nodes:', error)
      }
    },
    async refresh() {
      const results = await Promise.all([
        this.load('thorNetwork', this.$api.getThorNetwork()),
        this.load('mimir', this.$api.getMimir()),
      ])
      if (results.every(Boolean)) this.updatedAt = Date.now()
      if (!this.loaded) return
      // The node list is large and only changes with bond, so it is fetched
      // again only when it is missing or no longer matches the network's own sum
      const off = Math.abs(this.bond?.security / this.securityBond - 1)
      if (!this.bond || off > 0.0001) await this.loadNodes()
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.nodes {
  --tone: var(--c-nodes);
}
.pools {
  --tone: var(--c-pools);
}

.dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--tone, var(--primary-color));
}
.pd-live {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  padding: $space-7 $space-14;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: $font-size-xs;
}
.pd-pill {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: $space-6;
  padding: $space-3 $space-10;
  border-radius: $radius-full;
  font-size: $font-size-xs;
  font-weight: 600;
  white-space: nowrap;
  color: var(--tone, var(--primary-color));
  background: color-mix(
    in srgb,
    var(--tone, var(--primary-color)) 15%,
    transparent
  );

  &.small {
    padding: $space-2 $space-8;
    font-size: 11px;
  }
  &.off {
    --tone: var(--font-color);
  }
}

.pd-hero__top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: $space-16;
}
.pd-hero__state {
  display: flex;
  flex-direction: column;
  flex: 1 1 280px;
  gap: $space-6;

  h2 {
    font-size: 22px;
  }
}
.pd-shares {
  grid-template-columns: repeat(2, auto);

  .mono {
    font-size: 30px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--tone);
  }
  @media (max-width: 600px) {
    flex: 1 1 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));

    .mono {
      font-size: $font-size-xl;
    }
  }
}
.pd-split {
  display: flex;
  gap: 2px;
  height: 12px;
  overflow: hidden;
  border-radius: $radius-full;

  div {
    background: var(--tone);
  }
}

.pd-spectrum {
  position: relative;
  padding-top: $space-22;

  &__ratio {
    position: absolute;
    top: 0;
    font-size: $font-size-xs;
    font-weight: 700;
    white-space: nowrap;
    color: var(--tone);
  }
  &__bar {
    position: relative;
    display: flex;
    height: 24px;
    overflow: hidden;
    border: 1px solid var(--border-color);
    border-radius: $radius-full;

    > span {
      display: flex;
      flex: 1;
      align-items: center;
      justify-content: center;
      gap: $space-4;
      font-size: 11px;
      white-space: nowrap;
    }
    .under {
      color: var(--warning-color);
      background: linear-gradient(
        90deg,
        color-mix(in srgb, var(--red) 32%, transparent),
        color-mix(in srgb, var(--warning-color) 24%, transparent) 12%,
        color-mix(in srgb, var(--primary-color) 16%, transparent)
      );
    }
    .over {
      color: var(--c-nodes);
      background: linear-gradient(
        90deg,
        color-mix(in srgb, var(--primary-color) 20%, transparent),
        color-mix(in srgb, var(--c-nodes) 16%, transparent)
      );
    }
    &::after {
      content: '';
      position: absolute;
      inset: 0 auto 0 50%;
      border-left: 2px dashed var(--primary-color);
      transform: translateX(-50%);
    }
  }
  &__marker {
    position: absolute;
    top: 18px;
    width: 2px;
    height: 30px;
    border-radius: 1px;
    background: var(--tone);
    transform: translateX(-50%);
  }
  @media (max-width: 600px) {
    .more {
      display: none;
    }
  }
}
.pd-marks {
  position: relative;
  height: 34px;
  margin-top: -$space-6;

  > div {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: $space-2;
    font-size: 11px;
    white-space: nowrap;
    transform: translateX(-50%);
  }
  .first {
    align-items: flex-start;
    transform: none;
  }
  .mono {
    font-size: $font-size-xs;
    color: var(--sec-font-color);
  }
  .balance .mono {
    color: var(--primary-color);
  }
  .word {
    white-space: pre;
  }
  @media (max-width: 600px) {
    .word {
      display: none;
    }
  }
}

.pd-row {
  display: grid;
  grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr);
  align-items: start;
  gap: $space-16;

  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.pd-side {
  display: flex;
  flex-direction: column;
  gap: $space-16;
  min-width: 0;
}
.pd-calc {
  gap: $space-18;
}
.pd-scale {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-16;
  padding: $space-8 $space-0;
  border: solid var(--divider-color);
  border-width: 1px 0;

  > div {
    display: flex;
    flex: 1 1 240px;
    flex-direction: column;
    gap: $space-6;
  }
  svg {
    flex: none;
    width: 250px;
    max-width: 100%;
  }
  .beam {
    stroke: var(--primary-color);
    stroke-width: 6;
    stroke-linecap: round;
  }
  rect {
    fill: var(--border-color);
  }
  circle {
    fill: var(--primary-color);
  }
  .rope,
  .pan {
    fill: none;
    stroke: var(--primary-color);
    stroke-width: 2;
  }
  .pan {
    fill: var(--surface-4-color);
  }
  text {
    fill: var(--tone);
    font-size: 13px;
    font-weight: 600;
    text-anchor: middle;
  }
  .amount {
    fill: var(--sec-font-color);
    font-weight: 700;
  }
}

.pd-step {
  display: flex;
  flex-direction: column;
  gap: $space-10;

  h3 {
    display: flex;
    align-items: center;
    gap: $space-10;

    .mono {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      font-size: $font-size-xs;
      background: var(--surface-4-color);
    }
  }
}
.pd-sum {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 1fr);
  gap: $space-10;

  &__op {
    align-self: center;
    justify-self: center;
    font-size: $font-size-lg;
    color: var(--text-faint-color);
  }
  @media (max-width: 600px) {
    grid-template-columns: minmax(0, 1fr);
    gap: $space-4;
  }
}
.pd-box {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  min-width: 0;
  padding: $space-12 $space-14;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
}

.pd-settings {
  display: flex;
  flex-direction: column;
  gap: $space-10;
  padding-top: $space-14;
  border-top: 1px solid var(--divider-color);

  > div {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: $space-10;
  }
  .pd-box {
    gap: $space-8;
  }
  b {
    font-size: $font-size-desktop;
  }
  .ov-link {
    font-size: inherit;
  }
}
.pd-setting__top,
.pd-setting__key {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: $space-4 $space-8;
}
.pd-setting__key {
  margin-top: auto;
  padding-top: $space-8;
  border-top: 1px solid var(--divider-color);
  font-size: 11px;

  .value {
    color: var(--sec-font-color);
  }
}

.pd-distance {
  display: flex;
  flex-direction: column;
  gap: $space-4;

  .mono {
    font-size: 26px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--tone);
  }
  small {
    font-size: $font-size-s;
    font-weight: 400;
    color: var(--font-color);
  }
}
.pd-gauge {
  display: flex;
  flex-direction: column;
  gap: $space-6;

  &__bar {
    position: relative;
    height: 8px;
    border-radius: $radius-full;
    background: var(--surface-4-color);

    div {
      height: 100%;
      border-radius: inherit;
      background: var(--tone);
    }
    i {
      position: absolute;
      top: -4px;
      bottom: -4px;
      border-left: 2px dashed var(--primary-color);
    }
  }
  .label {
    display: flex;
    justify-content: space-between;
  }
}
.pd-capacity {
  @media (max-width: 600px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
