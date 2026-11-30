<template>
  <div
    class="address-container"
    @mouseover="emitHovered"
    @mouseleave="emitRemoveHovered"
  >
    <template v-if="address">
      <component
        :is="disable ? 'span' : 'nuxt-link'"
        v-tooltip="address"
        :class="[
          'mono address',
          { clickable: !disable, hovered: hoveredAddress === address },
        ]"
        :to="!disable ? { path: `/address/${address}` } : undefined"
      >
        {{ displayText }}
      </component>
      <copy
        v-if="!disable && showCopyIcon"
        :str-copy="address"
        :size="copySize"
        style="margin-left: 0.2rem"
      />
      <a
        v-if="explorerUrl"
        v-tooltip="'Open in block explorer'"
        v-bind="explorerLinkAttrs(explorerUrl)"
        class="address-explorer"
        :class="{ 'address-explorer--small': copySize === 'small' }"
        target="_blank"
        aria-label="Open address in block explorer (new tab)"
      >
        <ExternalIcon aria-hidden="true" />
      </a>
    </template>
    <span v-else class="mono no-hover">-</span>
  </div>
</template>

<script>
import { validate } from '@swyftx/api-crypto-address-validator'
import ExternalIcon from '~/assets/images/external.svg?inline'
import { getExplorerAddressUrl, explorerLinkAttrs } from '~/utils'
import addressMap from '~/utils/address'

const explorerCurrencies = {
  btc: 'BTC',
  eth: 'ETH',
  doge: 'DOGE',
  bch: 'BCH',
  ltc: 'LTC',
  atom: 'GAIA',
  xrp: 'XRP',
  trx: 'TRON',
}

export default {
  components: { ExternalIcon },
  props: {
    address: {
      type: String,
      default: '',
    },
    disable: {
      type: Boolean,
      default: false,
    },
    hoveredAddress: {
      type: String,
      default: undefined,
    },
    useCustomName: {
      type: Boolean,
      default: false,
    },
    copySize: {
      type: String,
      default: 'normal',
      validator: (value) => ['small', 'normal'].includes(value),
    },
    showCopyIcon: {
      type: Boolean,
      default: true,
    },
  },
  computed: {
    explorerUrl() {
      if (
        !this.$route.params.txhash ||
        this.disable ||
        !this.showCopyIcon ||
        !this.address
      ) {
        return undefined
      }

      const address = this.address
      const currency = Object.keys(explorerCurrencies).find((symbol) =>
        validate(address, symbol)
      )
      if (currency) {
        return getExplorerAddressUrl(explorerCurrencies[currency], address)
      }
      if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
        return getExplorerAddressUrl('SOL', address)
      }
      return undefined
    },
    displayText() {
      if (!this.address) return ''

      if (this.useCustomName && addressMap[this.address]) {
        return addressMap[this.address]
      }
      return this.addressFormatV2
        ? this.addressFormatV2(this.address)
        : this.address
    },
  },
  methods: {
    explorerLinkAttrs,
    emitHovered() {
      if (this.address) this.$emit('setHovered', this.address)
    },
    emitRemoveHovered() {
      this.$emit('removeHovered')
    },
  },
}
</script>

<style lang="scss" scoped>
.address-container {
  display: inline-flex;
  align-items: center;

  .address {
    border: 1px solid transparent;
    padding: $space-0 $space-4;

    &.hovered {
      border: 1px dashed var(--highlight);
      color: var(--active-primary-color) !important;
      border-radius: $radius-xs;
    }
  }

  .no-hover {
    pointer-events: none;
  }

  .address-explorer {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 1rem;
    height: 1rem;
    margin-left: 0.35rem;
    color: var(--sec-font-color);

    &--small {
      width: 0.92rem;
      height: 0.92rem;
    }

    &:hover,
    &:focus-visible {
      color: var(--active-primary-color);
    }

    svg {
      width: 100%;
      height: 100%;
      fill: currentColor;
    }
  }
}
</style>
