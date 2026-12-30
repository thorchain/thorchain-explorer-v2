<template>
  <div>
    <label class="at-sort">
      Sort by
      <Select
        v-model="sortKey"
        :options="columns.map((c) => ({ value: c.key, label: c.label }))"
        label="Sort by"
        @input="descending = isNumber($event)"
      />
    </label>
    <!-- The header can't stick to the page from inside a box that scrolls
      sideways, so a copy above that box does -->
    <div>
      <div
        v-for="part in layout ? ['copy', 'body'] : ['body']"
        :key="part"
        :ref="part"
        :class="part === 'copy' ? 'at-copy' : 'at-scroll'"
        :style="part === 'copy' ? layout.box : null"
        :aria-hidden="part === 'copy' ? 'true' : null"
        @scroll="part === 'body' && syncScroll()"
      >
        <table
          :style="{
            '--min-width': minWidth,
            ...(part === 'copy' && layout.table),
          }"
        >
          <thead>
            <tr>
              <th scope="col" class="rank" :style="cellStyle(part, 0)">#</th>
              <th
                v-for="(c, i) in columns"
                :key="c.key"
                scope="col"
                :class="{ num: c.num }"
                :style="cellStyle(part, i + 1)"
                :aria-sort="ariaSort(c.key)"
              >
                <button
                  v-tooltip="c.tip"
                  type="button"
                  :tabindex="part === 'copy' ? -1 : null"
                  @click="sortBy(c)"
                >
                  {{ c.label }}
                  <span aria-hidden="true" class="arrow">{{
                    c.key === sortKey ? (descending ? '▾' : '▴') : ''
                  }}</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody v-if="part === 'body'">
            <tr
              v-for="(row, i) in shown"
              :key="row.asset"
              :class="{ marked: row.asset === marked }"
              @mouseenter="$emit('hover', row)"
              @mouseleave="$emit('hover', null)"
            >
              <td class="rank mono">{{ i + 1 }}</td>
              <component
                :is="c.num ? 'td' : 'th'"
                v-for="c in columns"
                :key="c.key"
                :scope="c.num ? null : 'row'"
                :class="{ num: c.num, mono: c.num }"
                :data-label="c.label"
              >
                <div class="at-cell">
                  <i
                    v-if="row[c.key] === undefined && loading"
                    class="sk"
                    style="width: 4rem"
                  />
                  <span
                    v-else-if="row[c.key] === undefined || row[c.key] === null"
                    v-tooltip="row[c.key] === null ? c.noneTip : null"
                    class="faint"
                    >—</span
                  >
                  <slot v-else :name="c.key" :row="row" />
                </div>
              </component>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div class="at-foot">
      <span>
        {{
          shown.length < rows.length
            ? `Showing ${shown.length} of ${rows.length}`
            : `All ${rows.length}`
        }}
        {{ noun }} · sorted by {{ sortLabel }}
      </span>
      <button
        v-if="shown.length < rows.length"
        type="button"
        class="at-more"
        @click="showMore"
      >
        {{ step ? `Show ${step} more` : `Show all ${rows.length}` }}
      </button>
      <slot name="note" />
    </div>
  </div>
</template>

<script>
import { nextSort, sortRows } from '~/utils/poolsOverview'

export default {
  props: {
    // { key, label, num, tip, noneTip }; each key has a slot that draws it
    columns: { type: Array, required: true },
    rows: { type: Array, required: true },
    initialSort: { type: String, required: true },
    noun: { type: String, required: true },
    // rows shown before "Show all"; 0 shows everything
    limit: { type: Number, default: 0 },
    // rows added per click, for lists too long to show at once
    step: { type: Number, default: 0 },
    // the asset whose row is highlighted
    marked: { type: String, default: null },
    minWidth: { type: String, default: '0' },
    loading: Boolean,
  },
  data() {
    return {
      sortKey: this.initialSort,
      descending: true,
      extra: 0,
      // sizes of the header, for its copy; null until measured
      layout: null,
    }
  },
  computed: {
    shown() {
      const sorted = sortRows(this.rows, this.sortKey, this.descending)
      return this.limit ? sorted.slice(0, this.limit + this.extra) : sorted
    },
    sortLabel() {
      const { label } = this.columns.find((c) => c.key === this.sortKey)
      // "Pool depth" in a sentence is "pool depth", but TVL stays TVL
      return label.replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase())
    },
  },
  mounted() {
    this.measure()
    this.observer = new ResizeObserver(this.measure)
    // the cells, as a new value can move the columns without resizing the table
    const table = this.$refs.body[0].querySelector('table')
    for (const el of [table, ...table.tHead.rows[0].cells]) {
      this.observer.observe(el)
    }
    // the site header has another height on phones
    window.addEventListener('resize', this.measure, { passive: true })
  },
  beforeDestroy() {
    this.observer?.disconnect()
    window.removeEventListener('resize', this.measure)
  },
  methods: {
    measure() {
      const table = this.$refs.body?.[0]?.querySelector('table')
      if (!table) return
      const px = (el, side) => `${el.getBoundingClientRect()[side]}px`
      const site = document.getElementById('header')
      const layout = {
        box: {
          top: site ? px(site, 'height') : '0px',
          marginBottom: `-${px(table.tHead, 'height')}`,
        },
        table: { width: px(table, 'width') },
        cells: [...table.tHead.rows[0].cells].map((c) => px(c, 'width')),
      }
      if (JSON.stringify(layout) !== JSON.stringify(this.layout)) {
        this.layout = layout
        this.$nextTick(this.syncScroll)
      }
    },
    syncScroll() {
      const { copy, body } = this.$refs
      if (copy?.[0]) copy[0].scrollLeft = body[0].scrollLeft
    },
    cellStyle(part, i) {
      return part === 'copy' ? { width: this.layout.cells[i] } : null
    },
    showMore() {
      this.extra += this.step || this.rows.length
    },
    isNumber(key) {
      return !!this.columns.find((c) => c.key === key).num
    },
    sortBy(column) {
      const { key, descending } = nextSort(
        { key: this.sortKey, descending: this.descending },
        column,
        { key: this.initialSort, descending: true }
      )
      this.sortKey = key
      this.descending = descending
    },
    ariaSort(key) {
      if (key !== this.sortKey) return 'none'
      return this.descending ? 'descending' : 'ascending'
    },
  },
}
</script>

<style lang="scss" scoped>
.at-scroll {
  overflow-x: auto;
}
.at-copy {
  position: sticky;
  z-index: 5;
  overflow: hidden;
  background: var(--card-bg-color);
  box-shadow: 0 1px 0 var(--divider-color);

  table {
    table-layout: fixed;
    min-width: 0;
  }
  // the focus ring is on the real header underneath
  &:has(+ .at-scroll thead :focus-visible) {
    visibility: hidden;
  }
}
table {
  width: 100%;
  min-width: var(--min-width);
  border-collapse: collapse;
  font-size: $font-size-s;
}
th,
td {
  padding: $space-9 $space-8;
  text-align: left;
  font-weight: 400;
  color: var(--sec-font-color);

  &:first-child {
    padding-left: $space-16;
  }
  &:last-child {
    padding-right: $space-16;
  }
}
tbody tr {
  border-top: 1px solid var(--divider-color);

  &.marked {
    background: color-mix(in srgb, var(--primary-color) 6%, transparent);
  }
}
.num {
  text-align: right;
  white-space: nowrap;
}
.rank,
.faint {
  color: var(--text-faint-color);
}
thead th {
  font-size: 11px;
  color: var(--font-color);

  button {
    padding: $space-4 $space-0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    letter-spacing: 0.05em;
    text-align: inherit;
    text-transform: uppercase;
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }
  }
  &[aria-sort='ascending'] button,
  &[aria-sort='descending'] button {
    color: var(--sec-font-color);
  }
}
.at-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: $space-8;
  padding: $space-10 $space-16;
  border-top: 1px solid var(--border-color);
  font-size: $font-size-xs;
}
.at-more,
select {
  min-height: 32px;
  padding: $space-0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: var(--card-bg-color);
  color: var(--sec-font-color);
  font: inherit;
  cursor: pointer;
}
button:focus-visible,
select:focus-visible {
  outline: 2px solid var(--primary-color);
  outline-offset: 2px;
}
.sk {
  display: inline-block;
  height: 0.75em;
  border-radius: $radius-sm;
  background: color-mix(in srgb, var(--sec-font-color) 10%, transparent);
}
.at-sort {
  display: none;
}

// Phones: each row becomes a card, with its column names beside the values
@media (max-width: 640px) {
  .at-copy {
    display: none;
  }
  .at-sort {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: $space-8;
    padding: $space-10 $space-14;
    font-size: $font-size-xs;
  }
  .at-more {
    min-height: 44px;
  }
  table {
    min-width: 0;
  }
  table,
  tbody {
    display: block;
  }
  thead,
  .rank {
    display: none;
  }
  tbody tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: $space-10 $space-12;
    padding: $space-14;
    border-color: var(--border-color);
  }
  tbody th,
  tbody .num {
    padding: 0 !important;
    text-align: left;
    white-space: normal;
  }
  tbody th {
    grid-column: 1 / -1;
  }
  tbody td::before {
    content: attr(data-label);
    display: block;
    margin-bottom: $space-2;
    font-family: Montserrat, sans-serif;
    font-size: 11px;
    color: var(--font-color);
  }
}
</style>
