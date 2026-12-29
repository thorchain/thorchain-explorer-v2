<template>
  <div class="quick-filters">
    <div class="types" role="group" aria-label="Transaction type">
      <button
        v-for="f in filters"
        :key="f.key"
        type="button"
        :aria-pressed="String(f.key === active)"
        @click="go(selectQuickFilter($route.query, f.key))"
      >
        <address-icon v-if="icons[f.key]" :name="icons[f.key]" :size="13" />
        {{ f.label }}
      </button>
    </div>

    <div ref="date" class="date" @keydown.stop="onKeydown">
      <button
        ref="opener"
        type="button"
        class="date__button"
        :class="{ 'date__button--on': !!date.label }"
        :aria-expanded="String(open)"
        @click="toggle"
      >
        <CalendarIcon class="date__icon" />
        {{ date.label || 'Any date' }}
        <AngleIcon class="date__caret" :class="{ rotated: open }" />
      </button>

      <div v-if="open" class="menu">
        <button
          type="button"
          :aria-pressed="String(!date.label)"
          @click="pick(setDates($route.query))"
        >
          Any date
        </button>
        <button
          v-for="p in presets"
          :key="p.days"
          type="button"
          :aria-pressed="String(p.days === date.days)"
          @click="pick(setDates($route.query, daysAgo(p.days)))"
        >
          {{ p.label }}
        </button>
        <form class="menu__custom" @submit.prevent="applyCustom">
          <span class="menu__title">Custom range</span>
          <date-picker
            v-for="(side, i) in ['Start date', 'End date']"
            :key="side"
            v-model="custom[i]"
            value-type="timestamp"
            :placeholder="side"
            :input-attr="{ 'aria-label': side }"
            :append-to-body="false"
          />
          <span v-if="customError" class="menu__error" role="alert">
            {{ customError }}
          </span>
          <button
            type="submit"
            class="menu__apply"
            :disabled="!!customError || !(custom[0] || custom[1])"
          >
            Apply
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script>
import DatePicker from 'vue2-datepicker'
import AddressIcon from './addressIcon.vue'
import AngleIcon from '~/assets/images/angle-down.svg?inline'
import CalendarIcon from '~/assets/images/calendar.svg?inline'
import {
  DATE_PRESETS,
  QUICK_FILTERS,
  activeDates,
  activeQuickFilter,
  daysAgo,
  selectQuickFilter,
  setDates,
} from '~/utils/txFilters'

const ICONS = {
  swap: 'swap',
  limit: 'clock',
  contract: 'contract',
  lp: 'liquidity',
  bond: 'bond',
  send: 'transfer',
}

// One-click type and date filters; like the "More filters" dialog, the route
// query is their only state.
export default {
  name: 'TxQuickFilters',
  components: { AddressIcon, AngleIcon, CalendarIcon, DatePicker },
  data() {
    return {
      open: false,
      custom: [null, null],
      icons: ICONS,
      filters: QUICK_FILTERS,
      presets: DATE_PRESETS,
    }
  },
  computed: {
    active() {
      return activeQuickFilter(this.$route.query)
    },
    date() {
      return activeDates(this.$route.query)
    },
    customError() {
      const [from, to] = this.custom
      return from && to && from > to
        ? 'The start date is after the end date.'
        : ''
    },
  },
  mounted() {
    window.addEventListener('click', this.onOutsideClick)
  },
  beforeDestroy() {
    window.removeEventListener('click', this.onOutsideClick)
  },
  methods: {
    daysAgo,
    selectQuickFilter,
    setDates,
    go(query) {
      this.$router.push({ query })
    },
    toggle() {
      const { fromTimestamp, timestamp } = this.$route.query
      const day = (s) => (s ? new Date(s * 1000).setHours(0, 0, 0, 0) : null)
      this.custom = [day(fromTimestamp), day(timestamp)]
      this.open = !this.open
    },
    pick(query) {
      this.open = false
      this.$refs.opener.focus()
      this.go(query)
    },
    applyCustom() {
      if (this.customError) return
      this.pick(setDates(this.$route.query, ...this.custom))
    },
    onKeydown(event) {
      if (event.key !== 'Escape' || !this.open) return
      this.open = false
      this.$refs.opener.focus()
    },
    onOutsideClick(event) {
      // the path, as a clicked calendar cell can be gone from the page by now
      if (!event.composedPath().includes(this.$refs.date)) this.open = false
    },
  },
}
</script>

<style lang="scss" scoped>
.quick-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8;
  min-width: 0;
}

button {
  margin: 0;
  font: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
}

.types {
  display: flex;
  box-sizing: border-box;
  gap: $space-2;
  max-width: 100%;
  min-height: 40px;
  padding: $space-3;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--bgl-color);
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
    min-height: 32px;
    padding: 0 $space-12;
    border: none;
    border-radius: $radius-md;
    background: none;
    color: var(--font-color);
    font-size: $font-size-s;
    font-weight: 500;

    &:hover {
      color: var(--sec-font-color);
    }

    &[aria-pressed='true'] {
      background: var(--active-bg-color);
      color: var(--sec-font-color);
      font-weight: 600;
    }

    &:focus-visible {
      outline-offset: -2px;
    }
  }
}

.date {
  position: relative;

  &__button {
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
    }

    &--on {
      border-color: var(--chip-on-border);
      background: var(--chip-on-bg);
      color: var(--chip-on-text);
    }
  }

  &__icon {
    flex: none;
    width: 0.9rem;
    height: 0.9rem;
  }

  &__caret {
    flex: none;
    width: 1rem;
    height: 1rem;
    fill: currentColor;

    &.rotated {
      transform: rotate(180deg);
    }
  }
}

.menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 20; // above the sticky table header
  display: flex;
  flex-direction: column;
  width: 230px;
  padding: $space-6;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--card-bg-color);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);

  > button {
    min-height: 34px;
    padding: 0 $space-10;
    border: none;
    border-radius: $radius-md;
    background: none;
    color: var(--sec-font-color);
    font-size: $font-size-s;
    text-align: left;

    &:hover {
      background: var(--active-bg-color);
    }

    &[aria-pressed='true'] {
      color: var(--primary-color);
      font-weight: 600;
    }
  }

  &__custom {
    display: flex;
    flex-direction: column;
    gap: $space-8;
    margin-top: $space-6;
    padding: $space-10 $space-10 $space-6;
    border-top: 1px solid var(--border-color);

    ::v-deep .mx-datepicker {
      width: 100%;
    }
  }

  &__title,
  &__error {
    font-size: $font-size-xs;
    color: var(--font-color);
  }

  &__error {
    color: var(--red);
  }

  &__apply {
    min-height: 36px;
    border: 1px solid var(--chip-on-border);
    border-radius: $radius-lg;
    background: var(--chip-on-bg);
    color: var(--chip-on-text);
    font-size: $font-size-s;
    font-weight: 600;

    &:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }
  }
}
</style>
