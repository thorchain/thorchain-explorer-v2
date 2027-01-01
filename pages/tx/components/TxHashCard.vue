<template>
  <section class="tx-info-card">
    <div class="tx-section-title">Transaction Hash</div>
    <div class="tx-hash-box">
      <div class="tx-asset-label">Full hash</div>
      <div class="tx-hash-full mono">{{ hash }}</div>
    </div>
    <div class="tx-hash-actions">
      <div class="tx-hash-action" @click="$refs.copyBtn.onlyCopy(hash)">
        <Copy ref="copyBtn" :str-copy="hash" :hide-toast="true" />
        <span>Copy</span>
      </div>
      <div class="tx-hash-action" @click="$refs.qrBtn.showQR = true">
        <QrBtn ref="qrBtn" :qrcode="hash" />
        <span>View QR</span>
      </div>
      <template v-for="action in actions">
        <v-dropdown v-if="action.menu" :key="action.label">
          <button type="button" class="tx-hash-action">
            <AssetIcon
              v-if="action.asset"
              :asset="action.asset"
              height="1rem"
            />
            <ExternalIcon v-else class="tx-hash-action-icon" />
            <span>{{ action.label }} ({{ action.menu.length }})</span>
          </button>
          <template #popper>
            <a
              v-for="item in action.menu"
              :key="item.to"
              class="tx-hash-menu-item mono"
              v-bind="linkProps({ ...item, external: true })"
              >{{ item.label }}</a
            >
          </template>
        </v-dropdown>
        <component
          :is="action.external ? 'a' : 'nuxt-link'"
          v-else
          :key="action.label"
          class="tx-hash-action"
          v-bind="linkProps(action)"
        >
          <AssetIcon v-if="action.asset" :asset="action.asset" height="1rem" />
          <ExternalIcon v-else class="tx-hash-action-icon" />
          <span>{{ action.label }}</span>
        </component>
      </template>
    </div>
  </section>
</template>

<script>
import { explorerLinkAttrs } from '~/utils'
import Copy from '~/components/Copy.vue'
import AssetIcon from '~/components/AssetIcon.vue'
import QrBtn from '~/components/QrBtn.vue'
import ExternalIcon from '~/assets/images/external.svg?inline'

// Transaction-hash rail card, shared by every hero screen. Reuses the
// shipped swap hero's own .tx-hash-box/.tx-hash-actions/.tx-hash-action
// classes verbatim. QR stays (user decision — diverges from the mockup,
// which drops it) alongside Copy; `actions` supplies the contextual links
// (Input Tx / Outbounds / Node page / Refund Tx) that vary per tx type.
export default {
  components: { AssetIcon, Copy, QrBtn, ExternalIcon },
  props: {
    hash: {
      type: String,
      required: true,
    },
    // [{ label, to, external?: boolean, asset?, menu?: [{ label, to }] }]
    // `asset` shows its logo in place of the external icon; `menu` lists
    // several external links under one button.
    actions: {
      type: Array,
      default: () => [],
    },
  },
  methods: {
    linkProps(action) {
      return action.external
        ? { ...explorerLinkAttrs(action.to), target: '_blank' }
        : { to: action.to }
    },
  },
}
</script>
