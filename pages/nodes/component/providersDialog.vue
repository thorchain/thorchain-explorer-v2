<template>
  <div
    class="overlay"
    @mousedown.self="$emit('close')"
    @keydown.stop="onKeydown"
  >
    <section
      ref="dialog"
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="providers-title"
    >
      <header class="head">
        <div>
          <h2 id="providers-title">Bond providers</h2>
          <p>
            Node
            <nuxt-link class="mono" :to="`/node/${node.address}`">{{
              short(node.address)
            }}</nuxt-link>
          </p>
        </div>
        <button
          ref="close"
          type="button"
          class="close"
          aria-label="Close"
          @click="$emit('close')"
        >
          <CrossIcon />
        </button>
      </header>

      <dl class="strip">
        <div>
          <dt>Total bond</dt>
          <dd class="mono">{{ node.total_bond | number('0,0') }} RUNE</dd>
        </div>
        <div>
          <dt>Operator fee</dt>
          <dd class="mono">{{ feeText }}</dd>
        </div>
        <div>
          <dt>Operator</dt>
          <dd class="mono">
            <nuxt-link
              v-tooltip="node.operator"
              :to="`/address/${node.operator}`"
              >{{ short(node.operator) }}</nuxt-link
            >
          </dd>
        </div>
      </dl>

      <div class="controls">
        <option-toggle v-model="tab" label="Providers" :options="tabs" />
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col" class="num">Bond (RUNE)</th>
              <th scope="col" class="num">Share</th>
              <th v-if="hasYield" v-tooltip="yieldHelp" scope="col" class="num">
                Bond yield
              </th>
              <th scope="col" class="num">
                Portfolio<NewBadge
                  feature="bond-portfolio"
                  tip="New: open an address's bond portfolio"
                />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in shown" :key="p.bond_address">
              <th scope="row">
                <span class="provider">
                  <nuxt-link
                    v-tooltip="p.bond_address"
                    class="mono"
                    :to="`/address/${p.bond_address}`"
                    >{{ short(p.bond_address) }}</nuxt-link
                  >
                  <copy
                    :str-copy="p.bond_address"
                    size="small"
                    :hide-toast="true"
                  />
                  <img
                    v-if="p.bond_address === bRuneContract"
                    v-tooltip="'bRUNE Contract'"
                    src="@/assets/images/assets/brune.png"
                    alt="bRUNE Contract"
                  />
                  <span v-if="p.bond_address === node.operator" class="operator"
                    >Operator</span
                  >
                </span>
              </th>
              <td class="num">
                <span v-if="p.bonded" class="mono"
                  >{{ (p.bond / 1e8) | number('0,0')
                  }}<span class="unit"> RUNE</span></span
                >
                <span
                  v-else
                  v-tooltip="'Allowed to bond; less than 1 RUNE bonded'"
                  class="whitelisted"
                  >Whitelisted</span
                >
              </td>
              <td class="num mono" data-label="Share">
                <template v-if="p.bonded && node.total_bond">{{
                  (p.bond / 1e8 / node.total_bond) | percent(2)
                }}</template>
                <span v-else class="none">—</span>
              </td>
              <td v-if="hasYield" class="num mono" data-label="Yield">
                <span v-if="p.yieldText" v-tooltip="p.yieldTip">
                  {{ p.yieldText }}
                  <small v-if="p.yieldTo">→ {{ p.yieldTo }}</small>
                </span>
                <span v-else class="none">—</span>
              </td>
              <td class="num">
                <nuxt-link
                  class="view"
                  :to="`/bond/${p.bond_address}`"
                  :aria-label="`Bond portfolio of ${short(p.bond_address)}`"
                >
                  <ChartIcon aria-hidden="true" /> View
                </nuxt-link>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="!shown.length" class="empty">No providers in this list</p>
      </div>
    </section>
  </div>
</template>

<script>
import ChartIcon from '~/assets/images/chart.svg?inline'
import CrossIcon from '~/assets/images/cross.svg?inline'

export default {
  name: 'ProvidersDialog',
  components: { ChartIcon, CrossIcon },
  props: {
    // row of the nodes table
    node: { type: Object, required: true },
    // largest bond first: { bond_address, bond, bonded, yieldText, yieldTo, yieldTip }
    providers: { type: Array, required: true },
    bRuneContract: { type: String, default: '' },
    yieldHelp: { type: String, default: '' },
  },
  data() {
    return {
      tab: this.providers.some((p) => p.bonded) ? 'bonded' : 'all',
    }
  },
  computed: {
    bonded() {
      return this.providers.filter((p) => p.bonded)
    },
    whitelisted() {
      return this.providers.filter((p) => !p.bonded)
    },
    shown() {
      return (
        { bonded: this.bonded, whitelisted: this.whitelisted }[this.tab] ??
        this.providers
      )
    },
    tabs() {
      const tab = (key, text, { length }) => ({
        key,
        text,
        count: length,
        disabled: !length,
      })
      return [
        tab('bonded', 'Bonded', this.bonded),
        tab('whitelisted', 'Whitelisted', this.whitelisted),
        tab('all', 'All', this.providers),
      ]
    },
    feeText() {
      const fee = Number(this.node.fee)
      return Number.isFinite(fee) ? `${+(fee * 100).toFixed(2)}%` : '—'
    },
    hasYield() {
      return this.providers.some((p) => p.yieldText)
    },
  },
  mounted() {
    this.opener = document.activeElement
    this.$refs.close.focus()
  },
  beforeDestroy() {
    this.opener?.focus?.()
  },
  methods: {
    // thor1nyq6…gejnlg
    short(address) {
      return address ? `${address.slice(0, 6)}…${address.slice(-6)}` : '—'
    },
    onKeydown(event) {
      if (event.key === 'Escape') return this.$emit('close')
      if (event.key !== 'Tab') return
      // Keep the focus inside the dialog
      const items = [
        ...this.$refs.dialog.querySelectorAll('button:not(:disabled), a[href]'),
      ]
      const edge = event.shiftKey ? items[0] : items[items.length - 1]
      if (document.activeElement !== edge) return
      event.preventDefault()
      ;(event.shiftKey ? items[items.length - 1] : items[0]).focus()
    },
  },
}
</script>

<style lang="scss" scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1001;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $space-12;
  background: rgba(6, 7, 9, 0.8);
}
.dialog {
  display: flex;
  flex-direction: column;
  width: 720px;
  max-width: 100%;
  max-height: min(720px, 100%);
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: $radius-xl;
  background: var(--card-bg-color);
  color: var(--sec-font-color);
  text-align: left;
  white-space: normal;
}
a {
  color: var(--sec-font-color);
  text-decoration: none;

  &:hover {
    color: var(--primary-color);
    text-decoration: underline;
  }
}
a:focus-visible,
button:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: $space-12;
  padding: $space-18 $space-20;

  h2 {
    margin: 0 0 $space-4;
    font-size: 18px;
    font-weight: 700;
    color: var(--sec-font-color);
  }
  p {
    margin: 0;
    font-size: $font-size-xs;
    color: var(--font-color);
  }
}
.close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  margin: 0;
  border: none;
  background: none;
  color: var(--sec-font-color);
  cursor: pointer;

  svg {
    width: 1rem;
    height: 1rem;
  }
}

.strip {
  display: grid;
  grid-template-columns: 1.3fr 1fr 1.3fr;
  gap: 1px;
  margin: 0;
  border: solid var(--border-color);
  border-width: 1px 0;
  background: var(--border-color);

  > div {
    padding: $space-12 $space-20;
    background: var(--card-bg-color);
  }
  dt {
    margin-bottom: $space-4;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  dd {
    margin: 0;
    font-size: 16px;
    white-space: nowrap;
  }
}

.controls {
  padding: $space-14 $space-20;
}

.table-wrap {
  overflow: auto;
  border-top: 1px solid var(--border-color);
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
th,
td {
  padding: $space-8 $space-12;
  border-bottom: 1px solid var(--divider-color);
  font-weight: 400;
  text-align: left;
  white-space: nowrap;

  &:first-child {
    padding-left: $space-20;
  }
  &:last-child {
    padding-right: $space-20;
  }
}
tbody tr:last-child > * {
  border-bottom: none;
}
thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--card-bg-color);
  box-shadow: inset 0 -1px 0 var(--border-color);
  border-bottom: none;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--font-color);
}
.num {
  text-align: right;
}
.provider {
  display: flex;
  align-items: center;
  gap: $space-8;

  a {
    color: var(--primary-color);
  }
  img {
    width: 1rem;
    height: 1rem;
  }
}
.operator,
.whitelisted {
  padding: 1px $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: 11px;
  color: var(--font-color);
}
.operator {
  border-color: var(--chip-on-border);
  background: var(--chip-on-bg);
  color: var(--chip-on-text);
}
// in the column header, except on phones
.unit {
  display: none;
}
.none {
  color: var(--text-faint-color);
}
small {
  display: block;
  max-width: 130px;
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 11px;
  color: var(--font-color);
}
.view {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  min-height: 32px;
  padding: 0 $space-10;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  font-size: 12px;

  &:hover {
    border-color: var(--text-faint-color);
    text-decoration: none;
  }
  svg {
    width: 0.8rem;
    height: 0.8rem;
    fill: currentcolor;
  }
}
.empty {
  margin: 0;
  padding: $space-20;
  text-align: center;
  font-size: $font-size-s;
  color: var(--font-color);
}

@media (max-width: 640px) {
  .overlay {
    align-items: flex-end;
    padding: 0;
  }
  .dialog {
    max-height: 88%;
    border-width: 1px 0 0;
    border-radius: $radius-xl $radius-xl 0 0;
  }
  .close {
    width: 44px;
    height: 44px;
  }
  .strip {
    grid-template-columns: 1fr 1fr;

    > div:last-child {
      grid-column: 1 / -1;
    }
  }
  // each provider is a card: who and the portfolio, then the figures
  thead {
    display: none;
  }
  tbody tr {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-6 $space-16;
    padding: $space-10 $space-20;
    border-bottom: 1px solid var(--divider-color);

    &:last-child {
      border-bottom: none;
    }
    > * {
      padding: 0 !important;
      border: none;
    }
    > th {
      flex: 1;
    }
    > td:last-child {
      order: 1;
    }
    > td:not(:last-child) {
      order: 2;
    }
    // the figures start on their own line
    &::after {
      content: '';
      order: 1;
      width: 100%;
    }
  }
  td[data-label]::before {
    content: attr(data-label) ' ';
    font-family: 'Montserrat', sans-serif;
    font-size: 11px;
    color: var(--font-color);
  }
  td small {
    display: inline;
  }
  .unit {
    display: inline;
  }
  .view {
    min-height: 44px;
  }
}
</style>
