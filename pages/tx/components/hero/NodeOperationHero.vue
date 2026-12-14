<template>
  <TxHeroShell
    eyebrow="Node Operation · THORChain"
    :chips="[{ label: overview.label }]"
  >
    <template #title>
      <template v-if="overview.type === 'toggleMaintenance'">
        Node turned maintenance mode
        <span class="mono">{{ overview.value.toLowerCase() }}</span>
      </template>
      <template v-else>
        Node set its
        {{ overview.type === 'setVersion' ? 'version' : 'IP address' }} to
        <span class="mono">{{ overview.value }}</span>
      </template>
    </template>

    <template #main>
      <section class="tx-swap-card">
        <div class="tx-swap-head tx-swap-head--vote" :style="panelVars">
          <div class="tx-asset-panel">
            <div class="tx-asset-label">Node</div>
            <div class="tx-asset-primary tx-asset-primary--identity">
              <div class="tx-node-avatar">
                <NodeIcon />
              </div>
              <nuxt-link
                v-tooltip="overview.nodeAddress"
                class="tx-asset-address"
                :to="`/node/${overview.nodeAddress}`"
              >
                {{ addressFormatV2(overview.nodeAddress) }}
              </nuxt-link>
            </div>
            <div v-if="nodeStatus" class="tx-panel-chips">
              <span
                :class="[
                  'tx-chip',
                  nodeStatus === 'Active'
                    ? 'tx-chip--active'
                    : 'tx-chip--neutral',
                ]"
              >
                {{ nodeStatus }}
              </span>
            </div>
          </div>

          <div class="tx-connector-pill">Sets</div>

          <div class="tx-asset-panel tx-asset-panel--accent">
            <div class="tx-asset-label">{{ overview.setting }}</div>
            <div class="tx-asset-primary tx-asset-primary--compact">
              <span class="mono">{{ overview.value || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="tx-metric-strip">
          <div class="tx-metric-item">
            <div class="tx-asset-label">Set by this tx</div>
            <div class="tx-metric-value mono">{{ overview.value || '-' }}</div>
          </div>
          <div class="tx-metric-item">
            <div class="tx-asset-label">Node's current value</div>
            <div class="tx-metric-value mono">{{ currentValue || '-' }}</div>
          </div>
        </div>
      </section>

      <section class="tx-info-card">
        <div class="tx-section-title">Details</div>
        <div class="tx-detail-rows">
          <DetailRow label="Product">
            <ProductBadge label="THORChain" tone="green" />
          </DetailRow>
          <DetailRow label="Action" :value="overview.label" />
          <DetailRow label="Status">
            <span :class="['mini-bubble', statusToneClass]">
              {{ overview.status.label }}
            </span>
          </DetailRow>
          <DetailRow label="Time">
            {{ overview.timeDisplay }}
            <span v-if="overview.timeAgoDisplay" class="tx-detail-muted">
              {{ overview.timeAgoDisplay }}
            </span>
          </DetailRow>
          <DetailRow label="Block" :value="overview.heightDisplay" />
          <DetailRow
            label="Node address"
            :value="overview.nodeAddress"
            value-type="address"
          />
          <DetailRow :label="overview.setting" :value="overview.value || '-'" />
        </div>
      </section>
    </template>

    <template #rail>
      <TxHashCard :hash="overview.hash" :actions="hashActions" />

      <section class="tx-info-card">
        <div class="tx-section-title">Node snapshot</div>
        <div class="tx-detail-rows">
          <DetailRow label="Status" :value="nodeStatus || '-'" />
          <DetailRow label="Version" :value="setting('setVersion')" />
          <DetailRow label="IP address" :value="setting('setIPAddress')" />
          <DetailRow
            label="Maintenance"
            :value="setting('toggleMaintenance')"
          />
          <DetailRow label="Total bond" :value="totalBondDisplay" />
        </div>
      </section>
    </template>
  </TxHeroShell>
</template>

<script>
import TxHeroShell from '~/pages/tx/components/TxHeroShell.vue'
import TxHashCard from '~/pages/tx/components/TxHashCard.vue'
import DetailRow from '~/components/transactions/DetailRow.vue'
import ProductBadge from '~/components/ProductBadge.vue'
import NodeIcon from '~/assets/images/node.svg?inline'
import { currentNodeSetting } from '~/pages/tx/state/nodeOperation.js'

// Renders `nodeOperationOverview` from pages/tx/_txhash.vue: setVersion,
// setIPAddress and toggleMaintenance. nodeSnapshot is the node's state now,
// not at the time of the tx, so the two values can differ on an old tx.
export default {
  components: {
    TxHeroShell,
    TxHashCard,
    DetailRow,
    ProductBadge,
    NodeIcon,
  },
  props: {
    overview: {
      type: Object,
      required: true,
    },
    nodeSnapshot: {
      type: Object,
      default: null,
    },
  },
  computed: {
    panelVars() {
      return { '--right-border': 'var(--green)' }
    },
    hashActions() {
      return [{ label: 'Node page', to: `/node/${this.overview.nodeAddress}` }]
    },
    statusToneClass() {
      const map = { red: 'danger', blue: 'info', yellow: 'yellow' }
      return map[this.overview.status?.tone] || null
    },
    nodeStatus() {
      return this.nodeSnapshot?.status || null
    },
    currentValue() {
      return currentNodeSetting(this.overview.type, this.nodeSnapshot)
    },
    totalBondDisplay() {
      const total = this.nodeSnapshot?.total_bond
      if (total == null) return '-'
      return `${this.$options.filters.number(Number(total) / 1e8, '0.00a')} RUNE`
    },
  },
  methods: {
    setting(type) {
      return currentNodeSetting(type, this.nodeSnapshot) || '-'
    },
  },
}
</script>
