<template>
  <div>
    <vue-good-table v-if="rows" :key="1" :columns="cols" :rows="rows"
      style-class="vgt-table net-table bordered condensed node-table sticky-header" :fixed-header="true" :line-numbers="true"
      :row-style-class="rowClassCallback" :search-options="{
        enabled: true,
        externalQuery: searchTerm,
        searchFn: matchesSearch,
      }" :sort-options="{
        enabled: true,
        initialSortBy: sortColumn
          ? [{ field: sortColumn, type: sortOrder }]
          : [],
      }" @on-sort-change="handleSortChange">
      <template slot="table-column" slot-scope="props">
        <div v-if="props.column.field.includes('behind')" class="table-asset">
          <img class="asset-chain" :src="assetImage(`${props.column.label}.${props.column.label}`)" />
        </div>
        <span v-else-if="props.column.field == 'highlight'">
          <HighlightList class="table-icon"></HighlightList>
        </span>
        <div v-else-if="props.column.field == 'location'" v-tooltip="'Node Location'">
          <MarkerIcon class="table-icon" />
        </div>
        <div v-else-if="props.column.field == 'churn'">
          <recycle-icon class="table-icon" />
        </div>
        <div v-else-if="props.column.field == 'vault'" class="table-asset">
          <vault-icon class="table-icon" />
        </div>
        <div v-else-if="props.column.field == 'missing_blocks'" class="table-asset">
          <missingblock class="table-icon" />
        </div>
        <span
          v-else-if="props.column.bRuneTooltip"
          class="brune-heading"
        >
          {{ props.column.label }}
        </span>
        <span v-else>
          {{ props.column.label }}
        </span>
      </template>
      <template slot="table-row" slot-scope="props">
        <span :class="rowClassCallback(props.row)" :style="getHighlightStyle(props.row.address)">
          <span v-if="props.column.field == 'address'">
            <div class="table-wrapper-row">
              <nuxt-link v-tooltip="props.row.address" class="clickable" :style="getHighlightStyle(props.row.address)"
                :to="`/address/${props.row.address}`">
                {{ addressFormatV2(props.row.address, 4, true) }}
              </nuxt-link>
              <Copy :str-copy="props.row.address" />
              <nuxt-link :style="getHighlightStyle(props.row.address)" :to="`/node/${props.row.address}`"
                target="_blank">
                <info-icon class="table-icon item-link" />
              </nuxt-link>
              <a :style="getHighlightStyle(props.row.address)" style="height: 1rem"
                :href="`http://${props.row.ip}:6040/status/scanner`" target="_blank">
                <JsonIcon class="table-icon item-link" />
              </a>
              <Ip v-tooltip="props.row.ip" :str-copy="props.row.ip" />
              <a :style="getHighlightStyle(props.row.address)" style="height: 1rem"
                :href="`https://gateway.liquify.com/chain/thorchain_api/thorchain/node/${props.row.address}`" target="_blank">
                <NodeIcon class="table-icon item-link" />
              </a>
            </div>
          </span>
          <span v-else-if="props.column.field == 'highlight'">
            <StaredIcon v-if="isFav(props.row.address)" class="table-icon" :style="getHighlightStyle(props.row.address)"
              @click="delFav(props.row.address)" />
            <StarIcon v-else class="table-icon" @click="addFav(props.row.address, props.row.rank)" />
          </span>
          <span v-else-if="props.column.field == 'age'">
            <span v-if="props.row.age" v-tooltip="props.row.age.info" style="cursor: pointer">{{ props.row.age.number |
              number('0,0.00') }}</span>
            <span v-else>-</span>
          </span>
          <span v-else-if="props.column.field == 'isp'">
            <cloud-image v-if="props.row.isp" :name="[props.row.isp, props.row.org]" />
            <span v-else>-</span>
          </span>
          <span v-else-if="props.column.field == 'location'">
            <div v-if="props.row.location" v-tooltip="`${props.row.location.code}, ${props.row.location.city}`
              " class="countries">
              <VFlag :flag="props.row.location.code" />
            </div>
          </span>
          <span v-else-if="props.column.field == 'total_bond'" class="hoverable">
            <span v-tooltip="formatCurrency(runePrice * props.row.total_bond)" class="currency-value">
              {{ normalFormat(props.row.total_bond) }}
              <RuneAsset height="0.7rem" :style="getHighlightStyle(props.row.address)" />
            </span>
          </span>
          <span v-else-if="props.column.field == 'award'" class="hoverable">
            <span v-tooltip="formatCurrency(runePrice * props.row.award)" class="currency-value">
              {{ props.row.award }}
              <RuneAsset height="0.7rem" :style="getHighlightStyle(props.row.address)" />
            </span>
          </span>
          <div v-else-if="props.column.field == 'vault'" class="vault-wrapper">
            <color-hash v-tooltip="props.row.vault" :name="props.row.vault" />
          </div>
          <span v-else-if="props.column.field == 'status'">
            <div v-tooltip="props.row.preflight && props.row.preflight.reason" :class="[
              'mini-bubble hoverable',
              {
                yellow: props.row.status == 'Standby',
                danger: props.row.status == 'Disabled',
                white: props.row.status == 'Whitelisted',
              },
            ]" :style="getHighlightStyle(props.row.address)">
              <span>{{ props.row.status }}</span>
            </div>
          </span>
          <span v-else-if="props.column.field == 'ip'">
            <div v-if="props.row.ip" class="table-wrapper-row">
              <span>{{ props.row.ip }}</span>
              <Copy :str-copy="props.row.ip" />
            </div>
            <span v-else>-</span>
          </span>
          <span v-else-if="props.column.field == 'leave'">
            <div class="table-wrapper-row" style="justify-content: center">
              <ExitIcon v-if="props.row.leave == true" class="table-icon" style="fill: var(--red)" />
            </div>
          </span>
          <span v-else-if="props.column.field == 'fee'">
            <span>{{ props.formattedRow[props.column.field] }}</span>
          </span>
          <span v-else-if="props.column.field == 'score'">
            <span>{{
              props.formattedRow[props.column.field] | number('0,0.00')
              }}</span>
          </span>
          <span v-else-if="props.column.field == 'operator'">
            <div v-if="props.row.providers && props.row.providers.length > 10" style="cursor: pointer">
              <v-menu>
                <div class="hoverable">
                  <nuxt-link class="clickable mono" target="_blank" :to="`/address/${props.row.operator}`"
                    :style="getHighlightStyle(props.row.address)">{{ props.row.operator.slice(-4) }}</nuxt-link>
                  <div class="bubble-container grey" @click="openModal(props.row)">
                    {{ props.row.providers.length }}
                  </div>
                </div>
                <template #popper>
                  <div>Click to see more</div>
                </template>
              </v-menu>
            </div>
            <v-menu v-else popper-class="providers-popper">
              <div class="hoverable">
                <nuxt-link class="clickable mono" target="_blank" :to="`/address/${props.row.operator}`"
                  :style="getHighlightStyle(props.row.address)">{{ props.row.operator.slice(-4) }}</nuxt-link>
                <div v-if="props.row.providers && props.row.providers.length !== 1" class="bubble-container grey">
                  {{ props.row.providers ? props.row.providers.length : 0 }}
                </div>
              </div>
              <template #popper>
                <table class="provider-table">
                  <tr>
                    <th style="text-align: left">Address<NewBadge feature="bond-portfolio" tip="New: click the chart icon for an address's bond portfolio" /></th>
                    <th>Bond</th>
                    <th style="text-align: right">Share</th>
                    <th v-if="hasYield(props.row.providers)" v-tooltip="yieldHelp" style="text-align: right">
                      Bond Yield
                    </th>
                  </tr>
                  <tr v-for="(p, i) in filterProviders(props.row.providers)" :key="i">
                    <td style="display: flex">
                      <nuxt-link class="hoverable mono external-link" target="_blank"
                        :to="`/address/${p.bond_address}`">
                        {{ addressFormatV2(p.bond_address, 4, true) }}
                        <external-icon class="asset-icon" />
                      </nuxt-link>
                      <copy :str-copy="p.bond_address" size="small" :hide-toast="true"></copy>
                      <nuxt-link v-tooltip="'Bond portfolio'" class="bond-page-link" :to="`/bond/${p.bond_address}`"
                        target="_blank" aria-label="Open bond portfolio">
                        <chart-icon />
                      </nuxt-link>
                      <img v-if="p.bond_address === bRuneContract" v-tooltip="'bRUNE Contract'" class="provider-icon"
                        src="@/assets/images/assets/brune.png" alt="bRUNE Contract" />
                    </td>
                    <td class="mono">
                      <template v-if="p.bonded">
                        <RuneAsset height="0.7rem" :style="getHighlightStyle(props.row.address)" />
                        {{ $options.filters.number(p.bond / 10 ** 8, '0,0') }}
                      </template>
                      <span
                        v-else
                        v-tooltip="'Allowed to bond; less than 1 RUNE bonded'"
                        class="whitelisted-pill"
                        >Whitelisted</span
                      >
                    </td>
                    <td style="text-align: right">
                      <span v-if="p.bonded" class="mono">
                        {{
                          (p.bond / 10 ** 8 / props.row.total_bond) | percent(2)
                        }}
                      </span>
                      <span v-else class="mono">—</span>
                    </td>
                    <td v-if="hasYield(props.row.providers)" class="mono" style="text-align: right">
                      <span v-if="p.yield.rate > 0" v-tooltip="yieldTip(p)">
                        {{ ratePct(p.yield.rate) }}
                        <span v-if="p.yield.toOther" class="payout-to">→ {{ shortTarget(p.yield.target) }}</span>
                      </span>
                      <span v-else>-</span>
                    </td>
                  </tr>
                </table>
                <hr />
                <div style="margin-top: 5px">
                  <strong>Operator: </strong>
                  <span class="mono">{{ props.row.operator.slice(-4) }} -
                    {{ props.formattedRow['fee'] }}</span>
                  <nuxt-link v-tooltip="'Bond portfolio'" class="bond-page-link" :to="`/bond/${props.row.operator}`"
                    target="_blank" aria-label="Open operator bond portfolio">
                    <chart-icon />
                  </nuxt-link>
                </div>
              </template>
            </v-menu>
            <div v-else class="hoverable">
              <nuxt-link class="clickable mono" target="_blank" :to="`/address/${props.row.operator}`"
                :style="getHighlightStyle(props.row.address)">{{ props.row.operator.slice(-4) }}</nuxt-link>
            </div>
          </span>
          <div v-else-if="props.column.field == 'churn'" class="churn-wrapper">
            <div v-for="(churnItem, index) in rows[props.row.originalIndex].churn" :key="index" class="churn-item">
              <component :is="churnItem.link ? 'a' : 'a'" :href="churnItem.link" target="_blank" style="height: 1rem; display: flex; align-items: center;">
                <v-menu class="churn-icon-menu">
                  <img v-if="churnItem.iconSrc" :src="churnItem.iconSrc" class="table-icon brune-icon" alt="bRUNE" />
              <component v-else :is="churnItem.icon" class="table-icon" />
                  <template #popper>
                    <span v-if="churnItem.type === 'runebond'">
                      <strong>Rune Bond Node</strong>
                      <hr class="hr-space"/>
                       <div style="margin-top: 0.5rem; padding: 4px">
                        <div>
                          <span>Capacity:</span>
                          <span class="mono" :style="{ color: churnItem.maxRune < 0 ? 'red' : 'var(--primary-color)'}">{{
                            churnItem.maxRune / 1e8 | number('0,0')
                            }} {{ runeCur() }}</span>
                        </div>
                        <div>
                          <span>Min:</span>
                          <span class="mono">{{
                            churnItem.minRune / 1e8 | number('0,0')
                            }} {{ runeCur() }}</span>
                        </div>
                      </div>
                      <hr class="hr-space"/>
                      <small>Click to view on RuneBond</small>
                    </span>
                    <span v-else-if="churnItem.type === 'brune'">
                      <strong>bRUNE</strong>
                      <span :class="['mini-bubble', bRuneStage(churnItem).cls]" style="margin-left: 6px">{{ bRuneStage(churnItem).label }}</span>
                      <hr class="hr-space"/>
                      <div style="margin-top: 0.5rem; padding: 4px">
                        <div>
                          <span>Capacity:</span>
                          <span class="mono" style="color: var(--primary-color)">{{ churnItem.bRuneCapacity | number('0,0') }} {{ runeCur() }}</span>
                        </div>
                        <div>
                          <span>Bonded:</span>
                          <span class="mono" style="color: var(--primary-color)">{{ churnItem.bRuneBond | number('0,0.00') }} {{ runeCur() }}</span>
                        </div>
                      </div>
                      <hr class="hr-space"/>
                      <small>{{ bRuneStage(churnItem).description }}</small>
                    </span>
                    <span v-else-if="churnItem.type !== 'jail'">
                      {{ churnItem.name }}
                    </span>
                    <div v-else>
                      <strong>{{ churnItem.name.reason | capitalize }}</strong>
                      <div style="margin-top: 0.5rem; padding: 4px">
                        <div>
                          <span>Released Height:</span>
                          <span>{{
                            churnItem.name.release_height | number('0,0')
                            }}</span>
                        </div>
                        <div v-if="churnItem.name.releaseTime">
                          <span>Release Time:</span>
                          <span>{{ churnItem.name.releaseTime }}</span>
                        </div>
                      </div>
                    </div>
                  </template>
                </v-menu>
              </component>
            </div>
            <span v-if="
              rows[props.row.originalIndex].churn &&
              rows[props.row.originalIndex].churn.length === 0 &&
              !isFav(props.row.address)
            ">-</span>
            <div v-if="isFav(props.row.address) && name === 'active-nodes'" class="rank-wrap">
              <span>
                {{ props.row.rank }}
              </span>
              <progress-icon :data-number="rankChange(props.row.address, props.row.rank)"
                :is-down="rankChange(props.row.address, props.row.rank) < 0" />
            </div>
          </div>
          <span v-else-if="props.column.field === 'version'">
            <span :class="[{ upgraded: isUpgrading(props.row.version) }]">
              {{ props.formattedRow[props.column.field] }}
            </span>
          </span>
          <span v-else-if="props.column.field.includes('behind.')">
            <UnhealthyIcon v-if="isChainUnhealthy(props)" v-tooltip="chainHealthTooltip(props)" class="table-icon"
              style="fill: #ef5350" />
            <span v-else-if="parseInt(props.formattedRow[props.column.field]) == 0"
              :style="getHighlightStyle(props.row.address)" class="version">OK</span>
            <span v-else-if="props.formattedRow[props.column.field] === ''">-</span>
            <span v-else-if="
              0 < props.formattedRow[props.column.field] &&
              props.formattedRow[props.column.field] < 10000
            " :style="getHighlightStyle(props.row.address)" class="number">-{{
              props.formattedRow[props.column.field] | number('0a')
              }}</span>
            <DangerIcon v-else-if="
              0 > props.formattedRow[props.column.field] &&
              props.formattedRow[props.column.field] > -10000
            " v-tooltip="'Disabled'" class="table-icon" style="color: #ef5350" />
            <DangerIcon v-else-if="props.formattedRow[props.column.field] > 10000"
              v-tooltip="`${props.formattedRow[props.column.field]}`" class="table-icon" style="fill: #ffc107" />
            <DangerIcon v-else v-tooltip="`${props.formattedRow[props.column.field]}`" class="table-icon"
              style="fill: #ef5350" />
          </span>
          <span v-else-if="props.column.field === 'missing_blocks'">
            <span v-if="props.row.missing_blocks === 0" :style="getHighlightStyle(props.row.address)"
              class="version">OK</span>
            <span v-else-if="props.row.missing_blocks !== null && props.row.missing_blocks !== undefined"
              :style="getHighlightStyle(props.row.address)" class="number">
              {{ -props.row.missing_blocks | number('0,0') }}
            </span>
            <span v-else>-</span>
          </span>
          <span v-else-if="
            props.column.field === 'rpcHealth' ||
            props.column.field === 'bifrostHealth'
          " :style="getHighlightStyle(props.row.address)">
            <template v-if="getHealth(props).text !== '-'">
              <a v-tooltip="getHealth(props).title" :class="[
                'clickable',
                'hoverable',
                { 'bad-link': getHealth(props).text === 'BAD' },
              ]" :href="getHealth(props).url" target="_blank" style="text-decoration: none"
                :style="getHighlightStyle(props.row.address)">
                {{ getHealth(props).text }}
              </a>
            </template>
            <template v-else> - </template>
          </span>
          <span v-else>
            {{ props.formattedRow[props.column.field] }}
          </span>
        </span>
      </template>
    </vue-good-table>
    <div v-if="showModal" class="modal-overlay">
      <div class="modal-content">
        <div class="modal-header">
          <h3>Operator Details</h3>
          <CrossIcon class="close-btn" @click="closeModal" />
        </div>
        <table class="modal-table">
          <tr>
            <th style="text-align: left">Address<NewBadge feature="bond-portfolio" tip="New: click the chart icon for an address's bond portfolio" /></th>
            <th>Bond</th>
            <th style="text-align: right">Share</th>
            <th v-if="hasYield(selectedRow.providers)" v-tooltip="yieldHelp" style="text-align: right">
              Bond Yield
            </th>
          </tr>
          <tr v-for="(p, i) in filterProviders(selectedRow.providers)" :key="i">
            <td style="display: flex">
              <nuxt-link class="hoverable mono external-link" target="_blank" :to="`/address/${p.bond_address}`">
                {{ addressFormatV2(p.bond_address, 4, true) }}
                <external-icon class="asset-icon" />
              </nuxt-link>
              <copy :str-copy="p.bond_address" size="small" :hide-toast="true"></copy>
              <nuxt-link v-tooltip="'Bond portfolio'" class="bond-page-link" :to="`/bond/${p.bond_address}`"
                target="_blank" aria-label="Open bond portfolio">
                <chart-icon />
              </nuxt-link>
              <img v-if="p.bond_address === bRuneContract" v-tooltip="'bRUNE Contract'" class="provider-icon"
                src="@/assets/images/assets/brune.png" alt="bRUNE Contract" />
            </td>
            <td class="mono">
              <template v-if="p.bonded">
                <RuneAsset height="0.7rem" :style="getHighlightStyle(selectedRow.address)" />
                {{ $options.filters.number(p.bond / 10 ** 8, '0,0') }}
              </template>
              <span
                v-else
                v-tooltip="'Allowed to bond; less than 1 RUNE bonded'"
                class="whitelisted-pill"
                >Whitelisted</span
              >
            </td>
            <td style="text-align: right">
              <span v-if="p.bonded" class="mono">
                {{ (p.bond / 10 ** 8 / selectedRow.total_bond) | percent(2) }}
              </span>
              <span v-else class="mono">—</span>
            </td>
            <td v-if="hasYield(selectedRow.providers)" class="mono" style="text-align: right">
              <span v-if="p.yield.rate > 0" v-tooltip="yieldTip(p)">
                {{ ratePct(p.yield.rate) }}
                <span v-if="p.yield.toOther" class="payout-to">→ {{ shortTarget(p.yield.target) }}</span>
              </span>
              <span v-else>-</span>
            </td>
          </tr>
        </table>
        <div class="footer-table">
          <strong>Operator:</strong>
          <span class="mono" style="margin-left: 5px">
            <nuxt-link class="clickable" :to="`/address/${selectedRow.operator}`" target="_blank">
              {{ selectedRow.operator.slice(-4) }}
            </nuxt-link>
            - {{ selectedRow.fee }}
            <nuxt-link v-tooltip="'Bond portfolio'" class="bond-page-link" :to="`/bond/${selectedRow.operator}`"
              target="_blank" aria-label="Open operator bond portfolio">
              <chart-icon />
            </nuxt-link>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
import { mapGetters } from 'vuex'
import { remove, orderBy } from 'lodash'
import { rcompare } from 'semver'

import JsonIcon from '@/assets/images/json.svg?inline'
import InfoIcon from '@/assets/images/info.svg?inline'
import StarIcon from '@/assets/images/bookmark.svg?inline'
import StaredIcon from '@/assets/images/bookmarked.svg?inline'
import ExitIcon from '@/assets/images/arrow-down-square.svg?inline'
import VoteIcon from '@/assets/images/vote.svg?inline'
import DangerIcon from '@/assets/images/danger.svg?inline'
import UnhealthyIcon from '@/assets/images/unhealthy.svg?inline'
import MarkerIcon from '@/assets/images/marker.svg?inline'
import RecycleIcon from '@/assets/images/recycle.svg?inline'
import ExternalIcon from '@/assets/images/external.svg?inline'
import VaultIcon from '@/assets/images/safe.svg?inline'
import HighlightList from '@/assets/images/highlight-list.svg?inline'
import CrossIcon from '~/assets/images/cross.svg?inline'
import NodeIcon from '~/assets/images/node.svg?inline'
import missingblock from '~/assets/images/missingblock.svg?inline'
import ChartIcon from '~/assets/images/chart.svg?inline'
import { providerYield } from '~/utils/bondChurns'
import stickyHeaderScrollSync from '~/mixins.js/stickyHeaderScrollSync'

export default {
  components: {
    CrossIcon,
    JsonIcon,
    InfoIcon,
    StarIcon,
    StaredIcon,
    ExitIcon,
    VoteIcon,
    RecycleIcon,
    MarkerIcon,
    DangerIcon,
    UnhealthyIcon,
    HighlightList,
    ExternalIcon,
    VaultIcon,
    NodeIcon,
    missingblock,
    ChartIcon,
  },
  mixins: [stickyHeaderScrollSync],
  props: [
    'rows',
    'cols',
    'name',
    'searchTerm',
    'sortColumn',
    'sortOrder',
    'bRuneContract',
  ],
  data() {
    return {
      yieldHelp:
        'Bond yield (BONDYIELD memo): share of the provider reward paid out at each churn instead of rebonded',
      favs: [],
      showModal: false,
      selectedRow: null,
    }
  },
  computed: {
    ...mapGetters({
      runePrice: 'getRunePrice',
    }),
  },
  watch: {
    favs(array) {
      localStorage.setItem(this.name, JSON.stringify(array))
    },
  },
  mounted() {
    this.favs = JSON.parse(localStorage.getItem(this.name)) || []
    this.loadRank()
    window.addEventListener('visibilitychange', this.unloadRank)
  },
  methods: {
    // Match the raw value as well as the formatted one, so a full node
    // address (e.g. from /nodes?search=thor1...) matches a shortened cell.
    matchesSearch(row, col, formattedValue, searchTerm) {
      const term = String(searchTerm || '')
        .trim()
        .toLowerCase()
      if (!term) return true
      const raw = row[col.field]
      return [formattedValue, raw].some(
        (v) =>
          v !== undefined &&
          v !== null &&
          typeof v !== 'object' &&
          String(v).toLowerCase().includes(term)
      )
    },
    bRuneStage(churnItem) {
      const capacity = churnItem.bRuneCapacity || 0
      const bond = churnItem.bRuneBond || 0
      if (capacity > 0) {
        return {
          cls: '',
          label: 'Accepting bond',
          description:
            'The contract still has capacity to bond more RUNE to this node.',
        }
      }
      if (bond > 0) {
        return {
          cls: 'info',
          label: 'Fully bonded',
          description:
            "This node has reached the contract's max bond allocation, so no capacity remains.",
        }
      }
      if (churnItem.bRuneIsLeaving) {
        return {
          cls: 'orange',
          label: 'Leaving',
          description:
            'This node is leaving the active set; any bonded RUNE will be unbonded at the next churn.',
        }
      }
      return {
        cls: 'yellow',
        label: 'Not yet eligible',
        description:
          "This node is whitelisted but isn't currently eligible to receive bond (e.g. still awaiting Standby preflight, or below the network's minimum bond).",
      }
    },
    getHighlightStyle(address) {
      return {
        color: this.isFav(address) ? this.vaultColor(address, true) : '',
        fill: this.isFav(address) ? this.vaultColor(address, true) : '',
        fontWeight: this.isFav(address) ? 'bold' : 'normal',
      }
    },
    getHealthStatus(value, row, column) {
      if (value === null || value === undefined) {
        return { text: '-', url: '', title: '' }
      }

      const field = column.label
      const ip = row.ip
      let url = ''
      if (field === 'BFR') {
        url = `http://${ip}:6040/p2pid`
      } else if (field === 'RPC') {
        url = `http://${ip}:27147/health?`
      }

      const errorMessages = {
        ERR_BAD_RESPONSE: 'Unexpected response from the server',
        ECONNREFUSED: 'Connection Refused By Server',
        ECONNABORTED: 'Connection was interrupted',
      }

      if (value === true) {
        return { text: 'OK', url, title: '' }
      }

      if (value === false) {
        return { text: 'BAD', url, title: '' }
      }

      if (typeof value === 'string') {
        return { text: 'BAD', url, title: errorMessages[value] || value }
      }

      return { text: '-', url: '', color: '', title: '' }
    },

    getHealth(props) {
      return this.getHealthStatus(
        props.row[props.column.field],
        props.row,
        props.column
      )
    },
    isChainUnhealthy(props) {
      const chain = props.column.label
      return props.row.healthy?.[chain] === false
    },
    chainHealthTooltip(props) {
      const lag = parseInt(props.formattedRow[props.column.field])
      return lag ? `Unhealthy (${lag} behind)` : 'Unhealthy'
    },
    rankChange(address, rank) {
      const na = this.favs.find((f) => f.address === address)
      return na.rank - rank
    },
    openModal(row) {
      this.selectedRow = row
      this.showModal = true
    },
    closeModal() {
      this.showModal = false
      this.selectedRow = null
    },
    loadRank() {
      const value = this.rows
      if (this.name === 'active-nodes' && this.favs.length > 0) {
        for (let na = 0; na < value.length; na++) {
          this.favs.forEach((f, i) => {
            if (f.address === value[na].address) {
              if (!this.favs[i].lastRank) {
                this.favs[i].lastRank = this.favs[i].rank
              }
              this.favs[i].rank = this.favs[i].lastRank
            }
          })
        }
      }
    },
    unloadRank() {
      const value = this.rows
      if (this.name === 'active-nodes' && this.favs.length > 0) {
        let changed = false
        for (let na = 0; na < value.length; na++) {
          this.favs.forEach((f, i) => {
            if (f.address === value[na].address && f.lastRank !== na + 1) {
              this.favs[i].lastRank = na + 1
              changed = true
            }
          })
        }
        if (changed) {
          localStorage.setItem(this.name, JSON.stringify(this.favs))
        }
      }
    },
    isUpgrading(ver) {
      if (this.name !== 'active-nodes' || !this.rows) {
        return false
      }

      const onlyUnique = (value, index, array) => {
        return array.indexOf(value) === index
      }

      const nodesVersion = this.rows.map((r) => r.version).sort(rcompare)
      const versions = nodesVersion.filter(onlyUnique)
      if (versions.length > 1 && ver === versions[0]) {
        return true
      }
      return false
    },
    // a provider on this node set a BONDYIELD payout rate
    hasYield(arr) {
      return (arr || []).some((p) => providerYield(p).rate > 0)
    },
    ratePct(v) {
      return `${+(v * 100).toFixed(2)}%`
    },
    // THORNames as they are, addresses by their last characters
    shortTarget(t) {
      return t.length > 20 ? `…${t.slice(-4)}` : t
    },
    yieldTip(p) {
      const to = p.yield.toOther
        ? `${p.yield.targetIsName ? 'THORName ' : ''}${p.yield.target}`
        : 'the provider wallet'
      return `Bond yield: ${this.ratePct(p.yield.rate)} of each churn reward is paid to ${to}, the rest is rebonded`
    },
    filterProviders(arr) {
      if (!arr) {
        return []
      }
      return orderBy(
        arr?.map((a) => ({
          ...a,
          bond: +a.bond,
          // below 1 RUNE the address is shown as whitelisted only
          bonded: +a.bond >= 1e8,
          yield: providerYield(a),
        })),
        ['bond'],
        ['desc']
      )
    },
    rowClassCallback(row) {
      const classes = ['table-row']
      if (row.churn?.length > 0) {
        if (
          row.churn.some((e) => e.type === 'churn-out' || e.type === 'leave')
        ) {
          classes.push('churning-out')
        }

        if (row.churn.some((e) => e.type === 'churn-in')) {
          classes.push('churning-in')
        }
      }

      return classes.join(' ')
    },
    addFav(address, rank) {
      if (address) {
        this.favs = [...this.favs, { address, rank, lastRank: rank }]
      }
    },
    delFav(address) {
      const favs = this.favs
      remove(favs, (n) => {
        return n.address === address
      })
      this.favs = [...favs]
    },
    isFav(address) {
      if (this.favs && this.favs.map((f) => f.address).includes(address)) {
        return true
      }
      return false
    },
    handleSortChange(params) {
      if (!params || !params[0] || !params[0].field) {
        console.error('Sorting parameters are undefined or invalid:', params)
        return
      }
      this.$emit('sort-changed', {
        column: params[0].field,
        order: params[0].type,
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.bad-link {
  color: var(--red) !important;

  &:hover {
    color: var(--active-primary-color) !important;
  }
}
.number {
  color: #ffc107;
}
.version {
  color: var(--primary-color);
}

.currency-value {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.brune-icon {
  width: 1rem;
  height: 1rem;
  object-fit: contain;
  display: block;
}
.brune-heading {
  line-height: 1.1;
}
.asset-chain {
  height: 1.2rem;
  border-radius: $radius-full;
}
.popover-table {
  display: flex;
  justify-content: space-between;
  gap: 20px;

  > * {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 5px;
  }

  .text {
    color: var(--font-color);
  }

  .vote-value {
    justify-content: end;
  }
}

.countries {
  display: flex;
  cursor: pointer;
  gap: 10px;
  align-items: center;
  justify-content: center;
}
.grid-network {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(auto, 1fr));
  grid-gap: 0.5rem;
  gap: 0.5rem;
}

.extra {
  font-size: $font-size-xs;
}

.node-table {
  font-size: 80% !important;
}

.item-link {
  text-decoration: none;
  color: inherit;
  &:hover {
    color: var(--primary-color);
  }
}

.provider-table {
  border-collapse: collapse;

  th,
  td {
    white-space: nowrap;
    padding: 0.2rem 0 0.2rem $space-16;

    &:first-child {
      padding-left: 0;
    }
  }

  th {
    text-align: left;
  }
}

.churn-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.whitelisted-pill {
  padding: 1px $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  color: var(--font-color);
  font-family: 'Montserrat', sans-serif;
  font-size: 0.7rem;
}
.provider-icon {
  align-self: center;
  width: 1rem;
  height: 1rem;
  margin-left: $space-8;
  object-fit: contain;
}
.bond-page-link {
  display: inline-flex;
  align-items: center;
  margin-left: 0.3rem;

  svg {
    width: 0.8rem;
    height: 0.8rem;
    fill: var(--sec-font-color);
  }

  &:hover svg {
    fill: var(--primary-color);
  }
}

.payout-to {
  opacity: 0.7;
}

.providers {
  max-width: 80px;
  width: 80px;
  min-width: 80px;
}
.upgraded {
  color: var(--active-primary-color);
}
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background: var(--card-bg-color);
  border-radius: $radius-lg;
  text-align: left;
  color: var(--sec-font-color);
  min-width: 300px;
  max-width: 95vw;
  max-height: 36rem;
  display: flex;
  flex-direction: column;
  gap: 15px;
  overflow-y: auto;
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.6);

  > div {
    padding: $space-18;
  }
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: $space-10;
  border-bottom: 1px solid var(--border-color);
}

.modal-header h3 {
  font-size: $font-size-md;
  margin: $space-0;
  color: var(--sec-font-color);
}

.modal-table {
  width: 100%;

  th,
  td {
    padding: $space-8;
    text-align: left;
    font-size: $font-size-sm;
  }

  th {
    background-color: var(--border-color);
  }
}

.close-btn {
  cursor: pointer;
  width: 1.5rem;
  height: 2rem;
  color: var(--sec-font-color);

  &:hover {
    color: var(--primary-color);
  }
}
.footer-table {
  font-size: $font-size-sm;
  display: flex;
  align-content: center;
  justify-content: center;
  align-items: center;
  border-top: 1px solid var(--border-color);
}

.rank-wrap {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: $font-size-xs;
  background: var(--active-bg-color);
  padding: $space-3;
  border-radius: $radius-sm;
  color: var(--sec-font-color);

  .arrow-container {
    font-size: $font-size-xxs;
  }
}

.vault-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
}

.churn-item {
  display: flex;
  align-items: center;
  justify-content: center;
}

.churn-icon-menu {
  display: flex;
  align-items: center;
  height: 1rem;
}
</style>
