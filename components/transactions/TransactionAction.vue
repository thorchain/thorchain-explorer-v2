<template>
  <div v-if="row">
    <div
      v-if="what"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <info-icon
        v-if="failure"
        v-tooltip="failure"
        class="action-type red reason"
      />
      <div v-if="type === 'contract'" class="contract-action-stack">
        <product-badge
          v-if="getProductLabelForRow(row)"
          :label="getProductLabelForRow(row)"
          tone="purple"
        />
        <span v-if="getContractActionType(row)" class="contract-action-label">
          {{ getContractActionType(row) }}
        </span>
        <span
          v-else-if="!getProductLabelForRow(row) && !hasCoins"
          class="contract-msg"
        >
          {{ row.metadata.contract.msg }}
        </span>
      </div>

      <template v-if="what.source">
        <span v-if="what.source.node" class="asset-cell">
          <node-icon class="active-icon" />
          <nuxt-link class="node mono" :to="`/node/${what.source.node}`">
            {{ addressFormatV2(what.source.node) }}
          </nuxt-link>
        </span>
        <span v-else v-tooltip="placeName(what.source)" class="asset-cell">
          <asset-icon
            :asset="what.source.pool || 'THOR.RUNE'"
            height="1.2rem"
            chain-height="0.8rem"
          />
          <span v-if="what.source.share" class="share mono">
            {{ what.source.share | percent(2) }}
          </span>
          <span v-else class="word">{{ placeName(what.source) }}</span>
        </span>
      </template>

      <template v-for="(coin, i) in what.from">
        <span v-if="i" :key="`f+${i}`" class="word">+</span>
        <coin-amount
          :key="`f${i}`"
          :class="['asset-cell', { returned: type === 'refund' }]"
          v-bind="coin"
          :usd="usd(coin, 'in')"
          :inline-usd="showInlineUsd"
        >
          <component :is="leadIcon" v-if="leadIcon" class="active-icon" />
        </coin-amount>
      </template>

      <template v-if="hasResult">
        <stream-icon
          v-if="what.pending || what.note === 'target'"
          class="action-type"
        />
        <right-arrow
          v-else-if="what.from.length || what.source"
          class="action-type"
        />
        <template v-if="type === 'trade' || type === 'secure'">
          <vault-icon class="action-icon" />
          <right-arrow class="action-type" />
        </template>
      </template>

      <template v-for="(coin, i) in what.to">
        <span v-if="i" :key="`t+${i}`" class="word">+</span>
        <coin-amount
          :key="`t${i}`"
          class="asset-cell"
          v-bind="coin"
          :usd="usd(coin, 'out')"
          :inline-usd="showInlineUsd"
        />
      </template>

      <template v-if="what.target">
        <span v-if="what.target.node" class="asset-cell">
          <node-icon class="active-icon" />
          <nuxt-link class="node mono" :to="`/node/${what.target.node}`">
            {{ addressFormatV2(what.target.node) }}
          </nuxt-link>
        </span>
        <span v-else class="asset-cell">
          <asset-icon
            :asset="what.target.pool || 'THOR.RUNE'"
            height="1.2rem"
            chain-height="0.8rem"
          />
          <span class="word">{{ placeName(what.target) }}</span>
        </span>
      </template>

      <template v-if="showRecipients">
        <span v-for="(ops, i) in row.out" :key="'out-' + i" class="asset-cell">
          <wallet-icon class="active-icon" />
          <Address :address="ops.address" :show-copy-icon="false" />
        </span>
      </template>

      <span v-if="what.pending" class="pending-dots">
        <coin-amount
          v-if="estimatedOut"
          v-tooltip="'Estimated output'"
          v-bind="estimatedOut"
        />
        <asset-icon
          v-else-if="pendingOutAsset"
          :asset="pendingOutAsset"
          height="1.2rem"
          chain-height="0.8rem"
        />
        <span class="pending-text">Pending</span>
      </span>
      <span v-if="what.note" class="word">{{ what.note }}</span>

      <template v-if="affiliateAddress">
        <span class="separator">|</span>
        <div class="asset-cell">
          <affiliate
            :affiliate-address="affiliateAddress"
            :use-new-icons="true"
          />
        </div>
      </template>
    </div>

    <div
      v-else-if="type === 'leave' && row.metadata.leave"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <div class="asset-cell">
        <node-icon class="active-icon"></node-icon>
        <nuxt-link
          class="clickable mono"
          :to="`/node/${row.metadata.leave.nodeAddress}`"
        >
          {{ addressFormatV2(row.metadata.leave.nodeAddress) }}
        </nuxt-link>
      </div>
      <right-arrow class="action-type" />
      <div
        v-tooltip="'Node asked to leave the active set on churn'"
        class="asset-cell"
      >
        <exit-icon class="active-icon"></exit-icon>
        <span class="asset-name">Leave on churn</span>
      </div>
    </div>

    <div
      v-else-if="type === 'toggleMaintenance' && row.metadata.toggleMaintenance"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <div class="asset-cell">
        <node-icon class="active-icon"></node-icon>
        <nuxt-link
          class="clickable mono"
          :to="`/node/${row.metadata.toggleMaintenance.nodeAddress}`"
        >
          {{ addressFormatV2(row.metadata.toggleMaintenance.nodeAddress) }}
        </nuxt-link>
      </div>
      <right-arrow class="action-type" />
      <div class="asset-cell">
        <gear-icon class="active-icon"></gear-icon>
        <span class="asset-name">
          Maintenance
          {{ row.metadata.toggleMaintenance.maintenance ? 'on' : 'off' }}
        </span>
      </div>
    </div>

    <div
      v-else-if="type === 'setVersion' && row.metadata.setVersion"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <div class="asset-cell">
        <node-icon class="active-icon"></node-icon>
        <nuxt-link
          class="clickable mono"
          :to="`/node/${row.metadata.setVersion.nodeAddress}`"
        >
          {{ addressFormatV2(row.metadata.setVersion.nodeAddress) }}
        </nuxt-link>
      </div>
      <right-arrow class="action-type" />
      <div class="asset-cell">
        <span class="asset-name mono">
          v{{ row.metadata.setVersion.version }}
        </span>
      </div>
    </div>

    <div
      v-else-if="type === 'setIPAddress' && row.metadata.setIPAddress"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <div class="asset-cell">
        <node-icon class="active-icon"></node-icon>
        <nuxt-link
          class="clickable mono"
          :to="`/node/${row.metadata.setIPAddress.nodeAddress}`"
        >
          {{ addressFormatV2(row.metadata.setIPAddress.nodeAddress) }}
        </nuxt-link>
      </div>
      <right-arrow class="action-type" />
      <div class="asset-cell">
        <span class="asset-name mono">
          {{ row.metadata.setIPAddress.ipAddress }}
        </span>
      </div>
    </div>

    <div
      v-else-if="type === 'failed'"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <div v-if="row.metadata && row.metadata.failed" class="asset-cell">
        <span>
          {{ parseMemoToTxType(row.metadata.failed.memo) }}
        </span>
        <right-arrow class="action-type" />
        <info-icon
          v-tooltip="row.metadata.failed.reason"
          class="action-type reason"
        >
        </info-icon>
      </div>
    </div>

    <div
      v-else-if="type === 'thorname'"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <template v-if="row.metadata && row.metadata.thorname">
        <span class="asset-cell">
          {{ row.metadata.thorname.thorname }}
        </span>
        <right-arrow class="action-type" />
        <span class="asset-cell">
          <asset-icon
            :height="'1.2rem'"
            :asset="baseChainAsset(row.metadata.thorname.chain)"
          />
          <Address
            :address="row.metadata.thorname.address"
            :show-copy-icon="false"
            :use-custom-name="true"
          />
        </span>
      </template>
    </div>

    <div
      v-else-if="type === 'contract' && row.metadata.contract"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <info-icon
        v-if="failure"
        v-tooltip="failure"
        class="action-type red reason"
      />
      <div class="asset-cell">
        <asset-icon
          :height="'1.2rem'"
          :asset="parseCosmosAsset(row.metadata.contract.funds)"
        />
        <span class="asset-name">{{
          decimalFormat(row.metadata.contract.attributes.amount / 1e8)
        }}</span>
      </div>
      <right-arrow class="action-type" />
      <div class="asset-cell">
        <span style="margin-right: 0.5rem">Shares:</span>
        <span class="asset-name">{{
          decimalFormat(row.metadata.contract.attributes.shares / 1e8)
        }}</span>
      </div>
    </div>

    <div
      v-else-if="type === 'mimir' && row.metadata.mimir"
      :class="['action-cell', { 'no-border': noBorder, wrap: wrap }]"
    >
      <div class="asset-cell">
        <gear-icon class="active-icon"></gear-icon>
        <span class="asset-name mono">{{ row.metadata.mimir.key }}</span>
      </div>
      <right-arrow class="action-type" />
      <div class="asset-cell">
        <span class="mini-bubble info">{{ row.metadata.mimir.value }}</span>
      </div>
    </div>

    <div
      v-if="current.refund"
      :class="[
        'action-cell refund-line',
        { 'no-border': noBorder, wrap: wrap },
      ]"
    >
      <coin-amount
        v-for="(coin, i) in current.refund.coins"
        :key="i"
        class="asset-cell returned"
        v-bind="coin"
        :usd="usd(coin, 'in')"
      >
        <redo-icon class="active-icon" />
      </coin-amount>
      <span v-tooltip="current.refund.reason" class="word">
        returned<template v-if="current.refund.partial">
          · partial fill</template
        >
      </span>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import RightArrow from '~/assets/images/arrow-right.svg?inline'
import VaultIcon from '~/assets/images/safe.svg?inline'
import RedoIcon from '~/assets/images/refresh.svg?inline'
import InfoIcon from '~/assets/images/info.svg?inline'
import AddIcon from '~/assets/images/add.svg?inline'
import NodeIcon from '~/assets/images/node.svg?inline'
import ExitIcon from '~/assets/images/exit.svg?inline'
import WalletIcon from '~/assets/images/wallet.svg?inline'
import SubtractIcon from '~/assets/images/subtract.svg?inline'
import StreamIcon from '~/assets/images/stream.svg?inline'
import GearIcon from '~/assets/images/settings.svg?inline'
import { parseMemoToTxType } from '~/utils'
import { actionView } from '~/utils/addressOverview'
import { getRujiraContractProduct } from '~/utils/rujiraContracts'
import { contractActionType } from '~/utils/contractActions'
import Address from '~/components/transactions/Address.vue'
import CoinAmount from '~/components/transactions/CoinAmount.vue'
import ProductBadge from '~/components/ProductBadge.vue'

export default {
  components: {
    RightArrow,
    Address,
    CoinAmount,
    ProductBadge,
    VaultIcon,
    InfoIcon,
    AddIcon,
    NodeIcon,
    ExitIcon,
    WalletIcon,
    SubtractIcon,
    RedoIcon,
    StreamIcon,
    GearIcon,
  },
  props: {
    row: {
      type: Object,
      default: () => {},
    },
    // The result of `actionView`, when the table has it already
    view: {
      type: Object,
      default: null,
    },
    // For tables with a column that names the other side
    hideRecipient: {
      type: Boolean,
      default: false,
    },
    showMiniBubble: {
      type: Boolean,
      default: true,
    },
    noBorder: {
      type: Boolean,
      default: false,
    },
    wrap: {
      type: Boolean,
      default: false,
    },
    showInlineUsd: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapGetters({
      pools: 'getPools',
    }),
    current() {
      return this.view ?? actionView(this.row)
    },
    type() {
      return this.current.type
    },
    what() {
      return this.current.what
    },
    hasCoins() {
      return this.what.from.length + this.what.to.length > 0
    },
    showRecipients() {
      return this.type === 'send' && !this.hideRecipient
    },
    hasResult() {
      const { to, target, pending } = this.what
      return to.length > 0 || !!target || !!pending || this.showRecipients
    },
    leadIcon() {
      return {
        bond: AddIcon,
        rebond: AddIcon,
        tcyStake: AddIcon,
        tcyClaim: AddIcon,
        bondYield: AddIcon,
        tcyUnstake: SubtractIcon,
        refund: RedoIcon,
      }[this.type]
    },
    failure() {
      if (this.type === 'send' && this.row.status === 'failed') {
        return this.row.metadata?.send?.reason || 'The transfer failed'
      }
      return this.type === 'contract' && this.hasContractFailure(this.row)
        ? this.getContractFailureReason(this.row)
        : ''
    },
    affiliateAddress() {
      const { swap, addLiquidity } = this.row.metadata ?? {}
      return swap?.affiliateAddress || addLiquidity?.affiliateAddress || ''
    },
    // A pending swap has no out coin to draw yet, but its inbound memo names
    // the destination asset, so the row can still say what it is swapping to
    // instead of trailing off after the arrow.
    pendingOutAsset() {
      const memo = this.row?.metadata?.swap?.memo
      if (!memo || !this.pools) {
        return null
      }
      // Guard on the prefix: getOutAssetFromMemo trusts the second field to
      // be an asset, which only holds for a swap memo (`=:ASSET:DEST:…`).
      const prefix = memo.split(':')[0].toLowerCase()
      if (!['=', 's', 'swap'].includes(prefix)) {
        return null
      }
      return this.getOutAssetFromMemo(memo, this.pools)
    },
    estimatedOut() {
      const amount = Number(
        this.row.metadata?.swap?.streamingSwapMeta?.outEstimation ?? 0
      )
      const asset = this.pendingOutAsset
      return amount && asset ? { asset, amount } : null
    },
  },
  methods: {
    parseMemoToTxType(memo) {
      return parseMemoToTxType(memo)
    },
    placeName({ pool, text }) {
      return text || this.showAsset(pool)
    },
    /** Value at the time of the swap; Midgard only prices swaps. */
    usd(coin, side) {
      const { inPriceUSD, outPriceUSD } = this.row.metadata?.swap ?? {}
      const price = Number(side === 'in' ? inPriceUSD : outPriceUSD)
      return price
        ? this.$options.filters.currency((price * coin.amount) / 1e8)
        : null
    },
    hasContractFailure(row) {
      const code = +(row?.metadata?.contract?.code ?? 0)
      return code > 0 || !!this.getContractLogs(row)
    },
    getContractLogs(row) {
      const logs = row?.metadata?.contract?.logs

      if (Array.isArray(logs)) {
        return logs
          .map((log) =>
            typeof log === 'string' ? log : JSON.stringify(log, null, 2)
          )
          .filter(Boolean)
          .join('\n')
      }

      if (logs && typeof logs === 'object') {
        return JSON.stringify(logs, null, 2)
      }

      return typeof logs === 'string' ? logs.trim() : ''
    },
    getContractFailureReason(row) {
      return this.getContractLogs(row) || 'Contract call failed'
    },
    getContractActionType: contractActionType,
    getProductLabelForRow(row) {
      const addr = row?.out?.[0]?.address || ''
      const product = getRujiraContractProduct(addr) || ''
      const stakingTypes = [
        'Liquid Stake',
        'Liquid Unstake',
        'Yielding Stake',
        'Yielding Unstake',
        'Claim Rewards',
      ]
      if (
        product === 'Utilities' &&
        stakingTypes.includes(this.getContractActionType(row))
      ) {
        return 'Staking'
      }
      // Every FIN action belongs to RUJI Trade. The detail page defaults to
      // it unconditionally (getRujiraContractProduct(addr) || 'RUJI Trade'),
      // so the list must not leave the badge empty just because the pair
      // contract is not in the registry yet — new pairs get deployed ahead
      // of each registry refresh.
      const tradeTypes = [
        'Limit Order',
        'Scale Order',
        'Market Order',
        'CCL Range',
        'Claim Yield',
        'Transfer CCL',
      ]
      if (!product && tradeTypes.includes(this.getContractActionType(row))) {
        return 'RUJI Trade'
      }
      return product
    },
  },
}
</script>

<style lang="scss" scoped>
.no-bubble {
  display: flex;
  padding: $space-8 $space-0;
  gap: 5px;
  align-items: center;
}

.action-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  border-radius: $radius-sm;
  &.no-border,
  &.wrap {
    flex-wrap: wrap;
  }
  &.refund-line {
    margin-top: $space-6;
  }
  .action-type {
    box-sizing: content-box;
    height: 1rem;
    width: 1rem;
    fill: var(--sec-font-color);
    padding: $space-4;

    &.small {
      height: 0.8rem;
      width: 0.8re;
    }

    &.reason {
      cursor: pointer;

      &:hover {
        fill: var(--red);
      }
    }

    &.red {
      fill: var(--red);
    }
  }

  .action-icon {
    box-sizing: content-box;
    border-radius: $radius-s;
    height: 1.2rem;
    width: 1.2rem;
    padding: $space-4 $space-0;
    fill: #21c187;
  }

  .icon-box {
    display: flex;
    flex-direction: row;
    align-items: center;
    padding: $space-5;
    border: 1px solid var(--border-color);
    border-radius: $radius-2xl;
  }

  .asset-cell {
    display: flex;
    align-items: center;

    padding: $space-8;
    border-radius: $radius-sm;
    border: 1px solid var(--border-color);
    background-color: var(--bgl-color);

    .active-icon {
      height: 1rem;
      width: 1rem;
      fill: var(--sec-font-color);
      margin-right: $space-5;
    }

    .asset-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    &.returned {
      border-style: dashed;
      border-color: color-mix(in srgb, var(--hue-yellow) 45%, transparent);

      .active-icon {
        fill: var(--hue-yellow);
      }
    }

    &:hover {
      background-color: rgba(33, 193, 135, 0.04);
      border-color: rgba(33, 193, 135, 0.18);
    }
  }

  &.no-border {
    .asset-cell {
      border: none;
      background-color: transparent;
      padding: 0;
    }
  }

  .node {
    color: var(--sec-font-color);
    text-decoration: none;

    &:hover {
      color: var(--primary-color);
      text-decoration: underline;
    }
  }
  .word {
    font-size: $font-size-s;
    color: var(--font-color);
  }
  .share {
    font-size: 0.9rem;
    color: var(--sec-font-color);
  }
  .separator {
    color: var(--border-color);

    // the cells wrap there, which leaves it dangling at a line's end
    @media (max-width: 640px) {
      display: none;
    }
  }

  .executed {
    display: flex;
    align-items: center;
    color: var(--sec-font-color);
    border-color: var(--border-color);
    background-color: transparent;
    gap: 3px;
    img {
      height: 0.9rem;
    }
  }

  .pending-cell {
    display: flex;
    align-items: center;
    gap: $space-8;
    color: var(--sec-font-color);
    font-weight: bold;
  }

  .pending-text {
    font-weight: bold;
    color: var(--hue-amber);
  }

  .pending-dots {
    position: relative;
    padding: $space-5 $space-8;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    border: 1px solid var(--border-color);
    border-radius: $radius-sm;

    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      border: 1px solid var(--hue-amber);
      border-radius: $radius-sm;
      transition: all 0.5s;
      animation: clippath 3s infinite linear;
    }

    .pending-text {
      font-size: $font-size-xxs;
    }
  }

  @keyframes clippath {
    0%,
    100% {
      clip-path: inset(0 0 80% 0);
    }
    25% {
      clip-path: inset(0 80% 0 0);
    }
    50% {
      clip-path: inset(80% 0 0 0);
    }
    75% {
      clip-path: inset(0 0 0 80%);
    }
  }

  @keyframes sandTimerRotate {
    0% {
      transform: rotate(0deg);
    }
    50% {
      transform: rotate(180deg);
    }
    40% {
      transform: rotate(180deg);
    }
    100% {
      transform: rotate(360deg);
    }
  }

  .asset-name {
    font-size: 0.9rem;
    line-height: $font-size-sm;
  }

  .asset-usd {
    font-size: $font-size-xxs;
    color: var(--sec-font-color);
    opacity: 0.7;
    line-height: 1;
  }

  small.asset-name {
    font-size: $font-size-s;
    padding: $space-5;
    background-color: var(--bgt-color);
    border: 1px solid var(--border-color);
    border-radius: $radius-lg;
    transition: all 0.2s ease;
  }
}

.contract-action-stack {
  display: flex;
  flex-direction: column;
  gap: $space-4;
}

.contract-msg {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.contract-action-label {
  font-size: $font-size-xs;
  color: var(--sec-font-color);
  opacity: 0.8;
}
</style>
