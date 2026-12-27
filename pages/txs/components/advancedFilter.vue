<template>
  <div>
    <button
      ref="opener"
      type="button"
      class="advanced-filter"
      aria-haspopup="dialog"
      @click="open"
    >
      <FilterIcon class="filter-icon" />
      More filters
      <span v-if="applied" class="count mono">{{ applied }}</span>
    </button>

    <div
      v-if="visible"
      class="overlay"
      @mousedown.self="close"
      @keydown.stop="onKeydown"
    >
      <form
        ref="dialog"
        class="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="more-filters-title"
        @submit.prevent="apply"
      >
        <header class="head">
          <div>
            <h2 id="more-filters-title">More filters</h2>
            <p v-if="!hideAddressFilter" class="hint">
              These combine with the type tabs on the page.
            </p>
          </div>
          <button type="button" class="close" aria-label="Close" @click="close">
            <CrossIcon />
          </button>
        </header>

        <div class="fields">
          <div v-if="!hideAddressFilter">
            <input-filter
              :tags="draft.address"
              placeholder="Paste one or more, separated by commas"
              label="Addresses"
              @update:tags="draft.address = $event"
            />
            <span class="hint">Matches the sender or the receiver.</span>
          </div>

          <div class="pair">
            <input-filter
              :tags="draft.affiliate"
              placeholder="Name or address"
              label="Affiliate"
              @update:tags="draft.affiliate = $event"
            />
            <input-filter
              :tags="draft.asset"
              placeholder="e.g. BTC.BTC"
              label="Asset"
              :labels="assetKinds"
              :suggestions="assets"
              @update:tags="draft.asset = $event"
            />
          </div>

          <div class="pair">
            <div>
              <select-filter
                :options="Object.values(actionLabels)"
                :default="draft.type.map((t) => actionLabels[t] || t)"
                label="Type"
                @update:selectedOptions="pick('type', actionLabels, $event)"
              />
              <span class="hint">
                {{
                  hideAddressFilter
                    ? 'What happened.'
                    : 'What happened. Same as the tabs, with more types.'
                }}
              </span>
            </div>
            <div>
              <select-filter
                :options="Object.values(txLabels)"
                :default="draft.txType.map((t) => txLabels[t] || t)"
                label="Tx type"
                @update:selectedOptions="pick('txType', txLabels, $event)"
              />
              <span class="hint">
                What the sender asked for, e.g. a swap that was refunded.
              </span>
            </div>
          </div>

          <div class="range">
            <div class="range__head">
              <span class="field-label">Range</span>
              <div class="switch" role="group" aria-label="Range by">
                <button
                  v-for="r in ['Block height', 'Date']"
                  :key="r"
                  type="button"
                  :aria-pressed="String(rangeBy === r)"
                  @click="rangeBy = r"
                >
                  {{ r }}
                </button>
              </div>
            </div>
            <div v-if="rangeBy === 'Date'" class="range__row">
              <date-picker
                v-model="draft.fromDate"
                value-type="timestamp"
                placeholder="Start date"
                :input-attr="{ 'aria-label': 'Start date' }"
              />
              <span class="hint">to</span>
              <date-picker
                v-model="draft.toDate"
                value-type="timestamp"
                placeholder="End date"
                :input-attr="{ 'aria-label': 'End date' }"
              />
            </div>
            <div v-else class="range__row">
              <input
                v-model.trim="draft.fromHeight"
                class="mono"
                inputmode="numeric"
                placeholder="From block"
                aria-label="From block"
              />
              <span class="hint">to</span>
              <input
                v-model.trim="draft.toHeight"
                class="mono"
                inputmode="numeric"
                placeholder="To block"
                aria-label="To block"
              />
            </div>
            <span v-if="rangeError" class="hint error" role="alert">
              {{ rangeError }}
            </span>
            <span v-else-if="rangeBy === 'Date'" class="hint">
              Dates use the browser's local time.
            </span>
            <span v-else-if="latestBlock" class="hint">
              Latest block is {{ latestBlock | number('0,0') }}.
            </span>
          </div>
        </div>

        <footer class="foot">
          <button type="button" class="reset" @click="reset">Reset all</button>
          <button type="button" class="cancel" @click="close">Cancel</button>
          <button type="submit" class="apply" :disabled="!!rangeError">
            Apply{{ draftCount ? ` · ${draftCount}` : '' }}
            {{ draftCount ? (draftCount === 1 ? 'filter' : 'filters') : '' }}
          </button>
        </footer>
      </form>
    </div>
  </div>
</template>

<script>
import DatePicker from 'vue2-datepicker'
import CrossIcon from '~/assets/images/cross.svg?inline'
import FilterIcon from '~/assets/images/filter.svg?inline'
import {
  ACTION_TYPES,
  ASSET_KINDS,
  TX_TYPES,
  appliedFilters,
  clearFilters,
} from '~/utils/txFilters'
import { actionTypes } from '~/utils/actionTypes'

const LISTS = ['address', 'affiliate', 'asset', 'type', 'txType']
const DAY_SECONDS = 86400

export default {
  name: 'AdvancedFilterDialog',
  components: { CrossIcon, FilterIcon, DatePicker },
  props: {
    hideAddressFilter: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      visible: false,
      rangeBy: 'Block height',
      draft: {},
      actionLabels: ACTION_TYPES,
      txLabels: TX_TYPES,
      assetKinds: ASSET_KINDS,
    }
  },
  computed: {
    applied() {
      return appliedFilters(this.$route.query).length
    },
    draftCount() {
      return appliedFilters(this.draftQuery).length
    },
    latestBlock() {
      return this.$store.getters.getChainsHeight?.THOR
    },
    assets() {
      const pools = this.$store.state.pools ?? []
      return [
        ...pools.flatMap(({ asset }) => [
          asset,
          asset.replace('.', '/'),
          asset.replace('.', '~'),
          asset.replace('.', '-'),
        ]),
        'THOR.RUNE',
      ]
    },
    rangeError() {
      const d = this.draft
      if (this.rangeBy === 'Date') {
        return d.fromDate && d.toDate && d.fromDate > d.toDate
          ? 'The start date is after the end date.'
          : ''
      }
      if ([d.fromHeight, d.toHeight].some((h) => h && !/^\d+$/.test(h))) {
        return 'Block heights are whole numbers.'
      }
      return d.fromHeight && d.toHeight && +d.fromHeight > +d.toHeight
        ? 'The first block is after the last one.'
        : ''
    },
    draftQuery() {
      const d = this.draft
      const query = clearFilters(this.$route.query)
      if (this.$route.query.txid && d.txid) query.txid = d.txid
      LISTS.forEach((key) => {
        if (d[key]?.length) query[key] = d[key].join(',')
      })
      if (this.rangeBy === 'Date') {
        if (d.fromDate) query.fromTimestamp = String(d.fromDate / 1000)
        // the end date itself is part of the range
        if (d.toDate) {
          query.timestamp = String(d.toDate / 1000 + DAY_SECONDS - 1)
        }
      } else {
        if (d.fromHeight) query.fromHeight = d.fromHeight
        if (d.toHeight) query.toHeight = d.toHeight
      }
      return query
    },
  },
  methods: {
    readQuery(query) {
      const list = (key) => (query[key] ? query[key].split(',') : [])
      const day = (seconds) =>
        seconds ? new Date(seconds * 1000).setHours(0, 0, 0, 0) : null
      this.rangeBy =
        query.fromTimestamp || query.timestamp ? 'Date' : 'Block height'
      this.draft = {
        address: list('address'),
        affiliate: list('affiliate'),
        asset: list('asset'),
        type: actionTypes(query.type),
        txType: list('txType'),
        txid: query.txid,
        fromHeight: query.fromHeight ?? '',
        toHeight: query.toHeight ?? query.height ?? '',
        fromDate: day(query.fromTimestamp),
        toDate: day(query.timestamp),
      }
    },
    pick(key, labels, picked) {
      const known = Object.keys(labels).filter((k) =>
        picked.includes(labels[k])
      )
      const unknown = this.draft[key].filter(
        (v) => !labels[v] && picked.includes(v)
      )
      this.draft[key] = [...known, ...unknown]
    },
    open() {
      this.readQuery(this.$route.query)
      this.visible = true
      this.$nextTick(() => this.$refs.dialog.querySelector('input').focus())
    },
    close() {
      this.visible = false
      this.$nextTick(() => this.$refs.opener.focus())
    },
    reset() {
      this.readQuery({})
    },
    apply() {
      if (this.rangeError) return
      this.$router.push({ query: this.draftQuery })
      this.close()
    },
    onKeydown(event) {
      if (event.key === 'Escape') return this.close()
      if (event.key !== 'Tab') return
      // Keep the focus inside the dialog
      const items = [
        ...this.$refs.dialog.querySelectorAll(
          'button:not(:disabled), input, [tabindex="0"]'
        ),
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
button {
  margin: 0;
  font: inherit;
  cursor: pointer;
}

button:focus-visible,
input:focus-visible,
::v-deep [tabindex='0']:focus-visible,
::v-deep .remove-button:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}

.advanced-filter {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  min-height: 40px;
  padding: 0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--bgl-color);
  color: var(--sec-font-color);
  font-size: $font-size-s;
  white-space: nowrap;

  &:hover {
    border-color: var(--text-faint-color);
    color: var(--sec-font-color);
  }

  .filter-icon {
    width: 1rem;
    height: 1rem;
  }
}

.count {
  min-width: 18px;
  padding: $space-2 $space-5;
  border-radius: 999px;
  background: var(--chip-on-bg);
  color: var(--chip-on-text);
  font-size: 11px;
  font-weight: 700;
  text-align: center;
}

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
  width: 620px;
  max-width: 100%;
  max-height: 100%;
  border: 1px solid var(--border-color);
  border-radius: $radius-xl;
  background: var(--card-bg-color);
  color: var(--sec-font-color);
  text-align: left;
  white-space: normal;
}

.hint {
  display: block;
  margin: 0;
  font-size: $font-size-xs;
  color: var(--font-color);

  &.error {
    color: var(--red);
  }
}

.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: $space-12;
  padding: $space-18 $space-20;
  border-bottom: 1px solid var(--border-color);

  h2 {
    margin: 0 0 $space-4;
    font-size: 18px;
    font-weight: 700;
  }
}

.close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background: none;
  color: var(--sec-font-color);

  svg {
    width: 1rem;
    height: 1rem;
  }
}

.fields {
  display: flex;
  flex-direction: column;
  gap: $space-18;
  padding: $space-18 $space-20;
  overflow-y: auto;

  ::v-deep label,
  .field-label {
    margin-bottom: $space-6;
    font-size: $font-size-s;
    font-weight: 600;
    color: var(--sec-font-color);
  }

  ::v-deep .tags-input,
  ::v-deep .dropdown-button,
  ::v-deep .mx-input,
  .range__row > input {
    box-sizing: border-box;
    width: 100%;
    min-height: 42px;
    // !important: global input styles use it
    border: 1px solid var(--border-color) !important;
    border-radius: $radius-lg;
    background: var(--bgl-color) !important;
    color: var(--sec-font-color);
    font-size: $font-size-s;
    box-shadow: none;
  }

  ::v-deep .tags-input:focus-within {
    border-color: var(--primary-color) !important;
  }

  ::v-deep input::placeholder {
    color: var(--text-faint-color);
  }

  ::v-deep .mini-bubble {
    padding: $space-2 $space-4 $space-2 $space-8;
    border: 1px solid var(--chip-on-border);
    border-radius: 999px;
    background: var(--chip-on-bg);
    color: var(--sec-font-color);
    font-weight: 400;
  }

  ::v-deep .form-group + .hint {
    margin-top: $space-6;
  }
}

.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: $space-14;

  > * {
    min-width: 0;
  }
}

.range {
  display: flex;
  flex-direction: column;
  gap: $space-8;

  &__head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  &__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: $space-10;

    > input {
      padding: 0 $space-10;
    }

    ::v-deep .mx-datepicker {
      width: 100%;
    }
  }
}

.switch {
  display: flex;
  gap: $space-4;
  padding: $space-3;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;

  button {
    min-height: 30px;
    padding: 0 $space-10;
    border: none;
    border-radius: $radius-md;
    background: none;
    color: var(--font-color);
    font-size: $font-size-xs;
    font-weight: 600;

    &[aria-pressed='true'] {
      background: var(--active-bg-color);
      color: var(--sec-font-color);
    }
  }
}

.foot {
  display: flex;
  align-items: center;
  gap: $space-8;
  padding: $space-14 $space-20;
  border-top: 1px solid var(--border-color);

  button {
    min-height: 40px;
    padding: 0 $space-16;
    border-radius: $radius-lg;
    font-size: $font-size-s;
  }

  .reset {
    margin-right: auto;
    padding: 0 $space-6;
    border: none;
    background: none;
    color: var(--primary-color);
  }

  .cancel {
    border: 1px solid var(--border-color);
    background: var(--bgl-color);
    color: var(--sec-font-color);
  }

  .apply {
    border: none;
    background: var(--primary-color);
    color: #0d0f12;
    font-weight: 700;

    &:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }
}
</style>
