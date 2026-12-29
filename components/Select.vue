<template>
  <div
    :class="['select', { 'select--bare': bare }]"
    @keydown.esc="onEscape"
    @keydown.tab="onTab"
  >
    <button
      ref="opener"
      type="button"
      class="select__button"
      aria-haspopup="listbox"
      :aria-expanded="String(open)"
      :aria-label="label && `${label}: ${current.label}`"
      @click="open ? close() : show()"
      @keydown.down.prevent="show"
      @keydown.up.prevent="show"
    >
      <slot name="option" :option="current">
        <asset-icon v-if="current.asset" :asset="current.asset" height="20px" />
        <span class="select__text">{{ current.label }}</span>
      </slot>
      <angle-icon :class="['select__caret', { 'select__caret--up': open }]" />
    </button>

    <!-- .prevent: inside a <label>, a click here would press the button again -->
    <div
      v-if="open"
      ref="panel"
      :class="['select__panel', { 'to-left': toLeft, 'to-top': toTop }]"
      @click.prevent
      @keydown="onKey"
    >
      <input
        v-if="searchable"
        ref="search"
        v-model.trim="query"
        class="select__search"
        type="text"
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        autocomplete="off"
        spellcheck="false"
        :aria-controls="`${uid}-list`"
        :aria-activedescendant="activeId"
        :aria-label="`Search ${label || 'options'}`"
        placeholder="Search"
      />
      <ul
        :id="`${uid}-list`"
        ref="list"
        class="select__list"
        role="listbox"
        tabindex="-1"
        :aria-label="label"
        :aria-activedescendant="activeId"
      >
        <li
          v-for="(o, i) in shown"
          :id="`${uid}-${i}`"
          :key="o.value"
          role="option"
          :aria-selected="String(o.value === value)"
          :class="['select__option', { active: i === active }]"
          @mousemove="active = i"
          @click="pick(o)"
        >
          <slot name="option" :option="o">
            <asset-icon v-if="o.asset" :asset="o.asset" height="20px" />
            <span class="select__text">{{ o.label }}</span>
          </slot>
          <check-icon v-if="o.value === value" class="select__check" />
        </li>
      </ul>
      <p v-if="!shown.length" class="select__none">No match</p>
    </div>
  </div>
</template>

<script>
import AngleIcon from '~/assets/images/angle-down.svg?inline'
import CheckIcon from '~/assets/images/check.svg?inline'

// Picks one of `options`: [{ value, label, asset }]. An option with an `asset`
// shows its icon. Long lists get a search box.
export default {
  name: 'Select',
  components: { AngleIcon, CheckIcon },
  props: {
    value: { type: [String, Number], default: '' },
    options: { type: Array, default: () => [] },
    /** What is being picked, for screen readers. */
    label: { type: String, default: '' },
    /** No border or background, for use inside a bordered control. */
    bare: { type: Boolean, default: false },
  },
  emits: ['input'],
  data() {
    return {
      open: false,
      query: '',
      active: 0,
      typed: '',
      toLeft: false,
      toTop: false,
    }
  },
  computed: {
    uid() {
      return `select-${this._uid}`
    },
    current() {
      return (
        this.options.find((o) => o.value === this.value) ?? {
          value: this.value,
          label: String(this.value),
        }
      )
    },
    searchable() {
      return this.options.length > 10
    },
    shown() {
      const query = this.query.toLowerCase()
      if (!query) return this.options
      return this.options.filter((o) =>
        `${o.label} ${o.value}`.toLowerCase().includes(query)
      )
    },
    activeId() {
      return this.shown[this.active] ? `${this.uid}-${this.active}` : undefined
    },
  },
  watch: {
    query() {
      this.active = 0
    },
  },
  mounted() {
    window.addEventListener('click', this.onOutsideClick)
  },
  beforeDestroy() {
    window.removeEventListener('click', this.onOutsideClick)
    clearTimeout(this.typing)
  },
  methods: {
    async show() {
      if (this.open) return
      this.query = ''
      this.toLeft = false
      this.toTop = false
      this.open = true
      await this.$nextTick()
      if (!this.$refs.panel) return
      this.active = Math.max(this.options.indexOf(this.current), 0)
      this.place()
      const target = this.$refs.search ?? this.$refs.list
      target.focus({ preventScroll: true })
      this.reveal()
    },
    // Open towards the side of the window that has room
    place() {
      const button = this.$refs.opener.getBoundingClientRect()
      const panel = this.$refs.panel.getBoundingClientRect()
      const below = window.innerHeight - button.bottom
      this.toLeft = button.left + panel.width > window.innerWidth - 8
      this.toTop = below < panel.height + 8 && button.top > below
    },
    close(refocus = true) {
      if (!this.open) return
      this.open = false
      if (refocus) this.$refs.opener.focus()
    },
    pick(option) {
      this.close()
      if (option.value !== this.value) this.$emit('input', option.value)
    },
    async reveal() {
      await this.$nextTick()
      const list = this.$refs.list
      const item = list?.children[this.active]
      if (!item) return
      const top = item.offsetTop - list.offsetTop
      if (top < list.scrollTop) list.scrollTop = top
      else if (top + item.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = top + item.offsetHeight - list.clientHeight
      }
    },
    onKey(event) {
      // keep the page's own shortcuts out of the search box
      if (!['Escape', 'Tab'].includes(event.key)) event.stopPropagation()
      const last = this.shown.length - 1
      const moves = {
        ArrowDown: Math.min(this.active + 1, last),
        ArrowUp: Math.max(this.active - 1, 0),
      }
      if (!this.searchable) Object.assign(moves, { Home: 0, End: last })
      if (event.key in moves) {
        event.preventDefault()
        this.active = moves[event.key]
        this.reveal()
      } else if (
        event.key === 'Enter' ||
        (event.key === ' ' && !this.searchable)
      ) {
        event.preventDefault()
        const option = this.shown[this.active]
        if (option) this.pick(option)
      } else if (!this.searchable && event.key.length === 1) {
        this.jump(event.key)
      }
    },
    // Short lists: typing goes to the option that starts with it
    jump(key) {
      clearTimeout(this.typing)
      this.typed += key.toLowerCase()
      this.typing = setTimeout(() => (this.typed = ''), 600)
      const i = this.options.findIndex((o) =>
        o.label.toLowerCase().startsWith(this.typed)
      )
      if (i < 0) return
      this.active = i
      this.reveal()
    },
    onEscape(event) {
      if (!this.open) return
      // only this list, not the dialog around it
      event.stopPropagation()
      this.close()
    },
    onTab() {
      // focus moves on from the button, not from the list that goes away
      this.close()
    },
    onOutsideClick(event) {
      // a click on the label around it already presses the button
      const area = this.$el.closest('label') ?? this.$el
      if (!event.composedPath().includes(area)) this.close(false)
    },
  },
}
</script>

<style lang="scss" scoped>
.select {
  position: relative;
  display: inline-block;
  min-width: 0;
  max-width: 100%;
  font-size: $font-size-sm;
}
.select__button {
  display: flex;
  align-items: center;
  gap: $space-8;
  width: 100%;
  min-height: 40px;
  margin: 0;
  padding: $space-0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: var(--card-bg-color);
  color: var(--sec-font-color);
  font: inherit;
  font-weight: 600;
  cursor: pointer;

  &:hover,
  &[aria-expanded='true'] {
    border-color: var(--text-faint-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  @media (max-width: 640px) {
    min-height: 44px;
  }
}
.select--bare {
  font-size: inherit;

  .select__button {
    min-height: 0;
    padding: 0;
    border: none;
    border-radius: $radius-s;
    background: none;
  }
}
.select__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.select__caret {
  flex: none;
  width: 1rem;
  height: 1rem;
  margin-left: auto;
  fill: var(--font-color);
  transition: transform 0.2s ease;

  &--up {
    transform: rotate(180deg);
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
}
.select__panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 100;
  width: max-content;
  min-width: max(100%, 160px);
  max-width: min(320px, calc(100vw - 32px));
  padding: $space-6;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--card-bg-color);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  color: var(--sec-font-color);
  font-size: $font-size-sm;
  font-weight: 400;
  cursor: default;

  &.to-left {
    right: 0;
    left: auto;
  }
  &.to-top {
    top: auto;
    bottom: calc(100% + 6px);
  }
}
.select__search {
  box-sizing: border-box;
  width: 100%;
  height: 36px;
  margin: 0 0 $space-6;
  padding: $space-0 $space-10;
  // base.scss takes the border off every input
  border: 1px solid var(--border-color) !important;
  border-radius: $radius-md;
  outline: none;
  background: var(--bgl-color);
  color: var(--sec-font-color);
  font: inherit;

  &:focus {
    border-color: var(--primary-color) !important;
  }
  &::placeholder {
    color: var(--text-faint-color);
  }
  @media (max-width: 640px) {
    height: 44px;
    // iOS zooms the page into anything smaller
    font-size: 16px;
  }
}
.select__list {
  max-height: 280px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  outline: none;
  list-style: none;
  scrollbar-width: thin;
  scrollbar-color: var(--border-color) transparent;
}
.select__option {
  display: flex;
  align-items: center;
  gap: $space-8;
  min-height: 36px;
  padding: $space-0 $space-10;
  border-radius: $radius-md;
  cursor: pointer;

  &.active {
    background: var(--active-bg-color);
  }
  &[aria-selected='true'] {
    font-weight: 600;
  }
  @media (max-width: 640px) {
    min-height: 44px;
  }
}
.select__check {
  flex: none;
  width: 0.8rem;
  height: 0.8rem;
  margin-left: auto;
  fill: var(--primary-color);
}
.select__none {
  margin: 0;
  padding: $space-10;
  color: var(--font-color);
}
</style>
