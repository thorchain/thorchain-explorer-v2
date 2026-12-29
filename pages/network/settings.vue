<template>
  <div class="ov-page ns-page">
    <div class="ov-title">
      <div>
        <span class="ov-crumbs">
          <nuxt-link to="/network">Network</nuxt-link> / Network settings
        </span>
        <h1>Network settings</h1>
        <p>
          Every THORNode setting: the value in force now, and the default it
          replaced.
        </p>
      </div>
      <span v-if="height" class="ov-live">
        <i />Live · block <b class="mono">{{ height | number('0,0') }}</b>
      </span>
    </div>

    <p v-if="failed" class="ov-card ov-empty">
      Network settings are unavailable right now.
    </p>
    <template v-else>
      <div class="ns-controls">
        <label class="ns-search">
          <SearchIcon aria-hidden="true" />
          <input
            v-model="search"
            type="search"
            placeholder="e.g. ChurnInterval"
            aria-label="Search settings"
            @keydown.stop
          />
        </label>
        <div class="ns-area">
          <span class="label">Area</span>
          <Select
            :value="area"
            :options="areaOptions"
            label="Area"
            @input="setQuery('area', $event)"
          />
        </div>
        <div class="ov-options" role="group" aria-label="Show">
          <button
            v-for="s in shows"
            :key="s.key"
            type="button"
            :aria-pressed="String(show === s.key)"
            @click="setQuery('show', s.key === 'all' ? '' : s.key)"
          >
            {{ s.label }}
            <span v-if="loaded" class="mono">{{ s.count }}</span>
          </button>
        </div>
      </div>

      <section class="ov-card ns-card">
        <p v-if="loaded && !groups.length" class="ov-empty">
          No settings match.
        </p>
        <table v-else>
          <thead>
            <tr>
              <th scope="col">Setting</th>
              <th scope="col" class="num">In force</th>
              <th scope="col" class="num">Default</th>
              <th scope="col">Set by</th>
            </tr>
          </thead>
          <tbody v-if="!loaded">
            <tr v-for="i in 12" :key="i">
              <th scope="row"><i class="sk" style="width: 12rem" /></th>
              <td class="num"><i class="sk" style="width: 6rem" /></td>
              <td class="num"><i class="sk" style="width: 5rem" /></td>
              <td><i class="sk" style="width: 4rem" /></td>
            </tr>
          </tbody>
          <template v-else>
            <tbody v-for="g in groups" :key="g.key">
              <tr class="ns-group">
                <th colspan="4" scope="rowgroup">{{ g.label }}</th>
              </tr>
              <template v-for="e in g.entries">
                <tr v-if="e.members" :key="e.id">
                  <th scope="row">
                    <button
                      type="button"
                      class="ns-toggle"
                      :aria-expanded="String(isOpen(e))"
                      @click="toggle(e)"
                    >
                      <AngleIcon :class="{ open: isOpen(e) }" />
                      <span class="mono">{{ e.id }}</span>
                    </button>
                  </th>
                  <td class="num" data-label="In force">
                    <span
                      v-for="(s, i) in summary(e)"
                      :key="s.text"
                      :class="{ alert: s.alert, faint: s.quiet }"
                      >{{ i ? ' · ' : '' }}{{ s.text }}</span
                    >
                  </td>
                  <td class="num faint" data-label="Default">none</td>
                  <td data-label="Set by">Mimir</td>
                </tr>
                <template v-if="!e.members || isOpen(e)">
                  <tr
                    v-for="r in e.members || [e]"
                    :key="`row-${r.key}`"
                    :class="{ 'ns-member': e.members }"
                  >
                    <th scope="row">
                      <span
                        v-tooltip="r.label ? r.key : null"
                        class="mono ns-key"
                        >{{ r.label || r.key }}</span
                      >
                      <span
                        v-if="r.wrong"
                        v-tooltip="
                          'THORNode doesn’t read this key, so it changes nothing'
                        "
                        class="ns-tag"
                        >Not used</span
                      >
                    </th>
                    <td :class="['num mono', tone(r)]" data-label="In force">
                      <nuxt-link
                        v-if="isAddress(r.value)"
                        class="ns-address"
                        :to="`/address/${r.value}`"
                        >{{ shortAddress(r.value) }}</nuxt-link
                      >
                      <template v-else>
                        {{ describe(r, r.value).text }}
                        <small v-if="describe(r, r.value).note">{{
                          describe(r, r.value).note
                        }}</small>
                      </template>
                    </td>
                    <td class="num mono faint" data-label="Default">
                      <template v-if="r.fallback === undefined">none</template>
                      <template v-else-if="!r.changed">same</template>
                      <template v-else>{{
                        describe(r, r.fallback).text
                      }}</template>
                    </td>
                    <td data-label="Set by">
                      <nuxt-link
                        v-if="r.voted && votedKeys[r.key.toUpperCase()]"
                        class="ov-link"
                        :to="{
                          path: '/network/votes',
                          query: { search: r.key.toUpperCase() },
                        }"
                        >Mimir votes</nuxt-link
                      >
                      <template v-else-if="r.voted">Mimir</template>
                      <span v-else class="faint">Default</span>
                    </td>
                  </tr>
                </template>
              </template>
            </tbody>
          </template>
        </table>
        <p v-if="groups.length" class="label ns-foot">
          “Mimir” is a value the nodes voted in. Times assume 6-second blocks.
        </p>
      </section>
    </template>
  </div>
</template>

<script>
import { debounce } from 'lodash'
import { mapGetters } from 'vuex'
import AngleIcon from '~/assets/images/angle-down.svg?inline'
import SearchIcon from '~/assets/images/search.svg?inline'
import {
  AREAS,
  SHOWS,
  describeSetting,
  filterSettings,
  groupSettings,
  memberSummary,
  networkSettings,
} from '~/utils/networkSettings'

export default {
  name: 'NetworkSettings',
  components: { AngleIcon, SearchIcon },
  data() {
    return {
      rows: [],
      loaded: false,
      failed: false,
      search: this.$route.query.search || '',
      // keys the Votes page can show
      votedKeys: {},
      toggled: {},
    }
  },
  head: {
    title: 'THORChain Network Explorer | Network settings',
  },
  computed: {
    ...mapGetters({ chainsHeight: 'getChainsHeight' }),
    height() {
      return this.chainsHeight?.THOR
    },
    show() {
      const { show } = this.$route.query
      return show in SHOWS ? show : 'all'
    },
    area() {
      const { area } = this.$route.query
      return AREAS.some((a) => a.key === area) ? area : ''
    },
    areaOptions() {
      return [
        { value: '', label: 'All areas' },
        ...AREAS.map(({ key, label }) => ({ value: key, label })),
      ]
    },
    // Each count is what its button would show with the other filters on
    shows() {
      return [
        { key: 'all', label: 'All' },
        { key: 'changed', label: 'Changed from default' },
        { key: 'mimir', label: 'Mimir only' },
      ].map((s) => ({ ...s, count: this.filtered(s.key).length }))
    },
    groups() {
      return groupSettings(this.filtered(this.show))
    },
  },
  watch: {
    search() {
      this.syncSearch()
    },
    '$route.query.search'(search) {
      if ((search || '') === this.search.trim()) return
      this.syncSearch.cancel()
      this.search = search || ''
    },
  },
  created() {
    this.syncSearch = debounce(
      () => this.setQuery('search', this.search.trim()),
      300
    )
  },
  mounted() {
    this.load()
  },
  beforeDestroy() {
    this.syncSearch.cancel()
  },
  methods: {
    async load() {
      try {
        const [constants, mimir] = await Promise.all([
          this.$api.getConstants(),
          this.$api.getMimir(),
        ])
        this.rows = networkSettings(constants.data, mimir.data)
        this.loaded = true
      } catch (e) {
        console.error(e)
        this.failed = true
        return
      }
      // What the Votes page lists: keys voted on lately. It only adds links, so
      // the table doesn't wait for it.
      try {
        const { data } = await this.$api.getVotes()
        const keys = {}
        for (const { value, votes } of data ?? []) {
          if (votes?.length) keys[value.toUpperCase()] = true
        }
        this.votedKeys = Object.freeze(keys)
      } catch (e) {
        console.error(e)
      }
    },
    filtered(show) {
      const { area, search } = this
      return filterSettings(this.rows, { show, area, search })
    },
    setQuery(name, value) {
      const query = { ...this.$route.query }
      if ((query[name] || '') === value) return
      if (value) query[name] = value
      else delete query[name]
      this.$router.replace({ path: this.$route.path, query }).catch(() => {})
    },
    // A search shows what it found, also inside repeated settings
    isOpen(entry) {
      return this.toggled[entry.id] ?? !!this.search.trim()
    },
    toggle(entry) {
      this.$set(this.toggled, entry.id, !this.isOpen(entry))
    },
    describe(row, value) {
      return describeSetting(row.key, value, this.height)
    },
    summary(entry) {
      return memberSummary(entry.members, this.height)
    },
    tone(row) {
      const { alert, quiet } = this.describe(row, row.value)
      if (quiet || row.wrong) return 'faint'
      if (alert) return 'alert'
      return row.changed ? 'changed' : ''
    },
    isAddress(value) {
      return /^thor1[a-z0-9]{38,}$/.test(value)
    },
    shortAddress(address) {
      return `${address.slice(0, 6)}…${address.slice(-6)}`
    },
  },
}
</script>

<style lang="scss" scoped>
@import '~assets/styles/overview-cards';

.ns-page {
  display: flex;
  flex-direction: column;
}
.ns-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-12;
}
.ns-search {
  display: flex;
  flex: 1 1 220px;
  align-items: center;
  gap: $space-8;
  min-height: 40px;
  padding: $space-0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: var(--card-bg-color);

  &:focus-within {
    border-color: var(--primary-color);
  }
  svg {
    flex: none;
    width: 1rem;
    height: 1rem;
    fill: var(--font-color);
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 0;
    outline: none;
    background: none;
    color: var(--sec-font-color);
    font: inherit;

    &::placeholder {
      color: var(--text-faint-color);
    }
  }
}
.ns-area {
  display: flex;
  align-items: center;
  gap: $space-8;
}
.ov-options button {
  min-height: 40px;

  .mono {
    margin-left: $space-4;
  }
}
.ns-card {
  gap: 0;
  padding: 0;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: $font-size-s;
}
th,
td {
  padding: $space-9 $space-16;
  text-align: left;
  font-weight: 400;
  color: var(--sec-font-color);
}
tbody th {
  overflow-wrap: anywhere;
}
tbody tr {
  border-top: 1px solid var(--divider-color);
}
thead th {
  padding: $space-10 $space-16;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--font-color);
}
.num {
  text-align: right;
}
td.num {
  max-width: 340px;
  overflow-wrap: anywhere;
}
small {
  margin-left: $space-4;
  font-size: 11px;
  color: var(--font-color);
}
.faint {
  color: var(--text-faint-color);
}
.alert {
  color: var(--warning-color);
}
.changed {
  font-weight: 600;
}
.ns-group th {
  padding-top: $space-18;
  font-size: 15px;
  font-weight: 600;
}
.ns-member {
  background: var(--bgl-color);

  th {
    padding-left: 40px;
  }
}
.ns-toggle {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  min-height: 24px;
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  svg {
    flex: none;
    width: 1rem;
    height: 1rem;
    fill: var(--font-color);
    transform: rotate(-90deg);

    &.open {
      transform: none;
    }
  }
}
.ns-tag {
  display: inline-block;
  margin-left: $space-8;
  padding: $space-2 $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: 11px;
  color: var(--font-color);
}
.ns-address {
  color: inherit;
  text-decoration: none;

  &:hover {
    color: var(--primary-color);
    text-decoration: underline;
  }
}
.ns-foot {
  padding: $space-12 $space-16;
  border-top: 1px solid var(--divider-color);
}

@media (max-width: 640px) {
  .ns-search,
  .ov-options button {
    min-height: 44px;
  }
  .ns-search {
    flex-basis: 100%;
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: $space-8 $space-12;
    align-items: start;
    padding: $space-12 $space-14;
  }
  tbody th,
  tbody td,
  .ns-group th,
  .ns-member th,
  td.num {
    padding: 0;
    text-align: left;
  }
  tbody th {
    grid-column: 1 / -1;
  }
  .ns-member {
    padding-left: $space-32;
  }
  .ns-toggle {
    min-height: 44px;
    margin: -$space-8 0;
  }
  tbody td::before {
    content: attr(data-label);
    display: block;
    margin-bottom: $space-2;
    font-family: Montserrat, sans-serif;
    font-size: 11px;
    font-weight: 400;
    color: var(--font-color);
  }
}
</style>
