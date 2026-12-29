<template>
  <div v-if="names.length" ref="root" class="thorname" @keydown.esc="close">
    <button
      ref="opener"
      type="button"
      class="chip"
      :aria-expanded="String(open)"
      @click="toggle"
    >
      <address-icon name="tag" :size="12" />
      THORName
      <span class="mono chip__name">{{ names[0] }}</span>
      <span v-if="names.length > 1" class="mono">+{{ names.length - 1 }}</span>
    </button>

    <div
      v-if="open"
      class="popover"
      role="dialog"
      aria-label="THORName details"
    >
      <label v-if="names.length > 1" class="pick">
        THORName
        <select v-model="selected">
          <option v-for="name in names" :key="name" :value="name">
            {{ name }}
          </option>
        </select>
      </label>
      <p v-if="failed" class="message">Couldn't load {{ selected }}.</p>
      <p v-else-if="!details" class="message">Loading…</p>
      <dl v-else>
        <dt>Name</dt>
        <dd class="mono">{{ details.name }}</dd>
        <dt>Owner</dt>
        <dd><Address :address="details.owner" /></dd>
        <dt>Expires at block</dt>
        <dd class="mono">{{ details.expire_block_height | number('0,0') }}</dd>
        <dt>Preferred asset</dt>
        <dd>{{ preferredAsset }}</dd>
        <dt>Affiliate collector</dt>
        <dd class="mono">{{ formatRune(details.affiliate_collector_rune) }}</dd>
        <dt>Aliases</dt>
        <dd>
          <div
            v-for="alias in details.aliases || []"
            :key="alias.chain"
            class="alias"
          >
            <asset-icon :asset="baseChainAsset(alias.chain)" height="1.1rem" />
            <Address :address="alias.address" />
          </div>
          <template v-if="!(details.aliases || []).length">None</template>
        </dd>
      </dl>
    </div>
  </div>
</template>

<script>
import AddressIcon from './addressIcon.vue'
import Address from '~/components/transactions/Address.vue'

// The THORNames that point at an address. Details are fetched when shown, one
// name at a time.
export default {
  name: 'ThornameChip',
  components: { Address, AddressIcon },
  props: {
    address: { type: String, required: true },
    startOpen: { type: Boolean, default: false },
  },
  data() {
    return { names: [], loaded: {}, selected: null, open: false, failed: false }
  },
  computed: {
    details() {
      return this.loaded[this.selected] ?? null
    },
    preferredAsset() {
      const asset = this.details.preferred_asset
      // THORNode writes "." when none is set
      return asset && asset !== '.' ? this.showAsset(asset) : 'None'
    },
  },
  watch: {
    selected: 'fetchDetails',
  },
  async mounted() {
    window.addEventListener('click', this.onOutsideClick)
    try {
      const { data } = await this.$api.getRevThorname(this.address)
      this.names = Array.isArray(data) ? data : []
      if (this.startOpen && this.names.length) this.toggle()
    } catch (e) {
      // 404: the address has none
      if (e?.response?.status !== 404) console.error(e)
    }
  },
  beforeDestroy() {
    window.removeEventListener('click', this.onOutsideClick)
  },
  methods: {
    toggle() {
      this.open = !this.open
      if (!this.open) return
      if (this.selected) this.fetchDetails()
      else this.selected = this.names[0]
    },
    close() {
      if (!this.open) return
      this.open = false
      this.$refs.opener.focus()
    },
    async fetchDetails() {
      const name = this.selected
      this.failed = false
      if (this.loaded[name]) return
      try {
        const { data } = await this.$api.getThorname(name)
        this.$set(this.loaded, name, data)
      } catch (e) {
        console.error(e)
        if (name === this.selected) this.failed = true
      }
    },
    onOutsideClick(event) {
      if (this.open && !event.composedPath().includes(this.$refs.root)) {
        this.open = false
      }
    },
  },
}
</script>

<style lang="scss" scoped>
.thorname {
  position: relative;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  min-height: 32px;
  margin: 0;
  padding: 0 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  background: none;
  color: var(--font-color);
  font: inherit;
  font-size: $font-size-xs;
  cursor: pointer;

  &:hover {
    border-color: var(--text-faint-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  &__name {
    color: var(--primary-color);
    font-weight: 600;
  }
}
.popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  width: min(380px, calc(100vw - 60px));
  max-height: 420px;
  padding: $space-14 $space-16;
  overflow-y: auto;
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--card-bg-color);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  font-size: $font-size-s;

  // the chip can wrap under the title, away from the left edge
  @media (max-width: 640px) {
    left: -60px;
  }
}
.pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-12;
  margin-bottom: $space-12;

  select {
    min-height: 32px;
    min-width: 0;
    padding: 0 $space-8;
    border: 1px solid var(--border-color);
    border-radius: $radius-md;
    background: var(--bgl-color);
    color: var(--sec-font-color);
    font: inherit;
  }
}
.message {
  margin: 0;
}
dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: $space-8 $space-16;
  margin: 0;
}
dd {
  margin: 0;
  color: var(--sec-font-color);
}
.alias {
  display: flex;
  align-items: center;
  margin-bottom: $space-6;
}
</style>
