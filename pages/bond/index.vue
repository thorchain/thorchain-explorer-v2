<template>
  <page class="bond-lookup">
    <nav class="bl-crumbs" aria-label="Breadcrumb">
      <nuxt-link to="/insights" class="clickable">Insights</nuxt-link>
      <span>/</span>
      <span>Bond tracker</span>
    </nav>

    <div class="bl-title">
      <div class="bl-title__main">
        <span class="bl-badge"><shield-icon aria-hidden="true" /></span>
        <div>
          <h1>Bond tracker</h1>
          <p>
            Every node an address bonds to, what it has earned, and what it is
            owed this churn.
          </p>
        </div>
      </div>
      <span v-if="height" class="bl-live">
        <span class="bl-live__dot" />
        <span>
          Live · block <b class="mono">{{ height | number('0,0') }}</b> ·
          updated {{ updatedAgo }}s ago
        </span>
      </span>
    </div>

    <!-- Search -->
    <section class="bl-card bl-search" aria-label="Look up an address">
      <form role="search" class="bl-form" @submit.prevent="lookup">
        <label for="bond-q" class="bl-sr"> THOR address or THORName </label>
        <span
          class="bl-field"
          :class="{
            'is-invalid': status === 'invalid',
            'is-warning': status === 'unknown-name' || status === 'failed',
            'is-busy': busy,
          }"
        >
          <search-icon class="bl-field__icon" aria-hidden="true" />
          <input
            id="bond-q"
            ref="input"
            v-model="query"
            class="mono"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            placeholder="thor1… or a THORName"
            aria-describedby="bond-q-note"
            :aria-invalid="String(status === 'invalid')"
            :readonly="busy"
            @input="status = 'idle'"
          />
        </span>
        <button type="submit" class="bl-submit" :disabled="busy">
          {{ busy ? 'Looking up…' : 'Track bonds' }}
        </button>
      </form>

      <div id="bond-q-note">
        <p v-if="status === 'idle'" class="bl-hint">
          <span>
            Takes a bond provider or node operator address, or a THORName.
          </span>
          <span>A node address opens that node instead.</span>
        </p>
        <div v-else-if="busy" class="bl-loading" role="status">
          <span>
            Finding the nodes
            <span class="mono">{{ formatAddress(subject) }}</span> bonds to…
          </span>
          <span class="bl-shimmer" style="width: 60%" />
          <span class="bl-shimmer" style="width: 40%" />
        </div>
        <div v-else-if="status === 'invalid'" class="bl-note red" role="alert">
          <info-icon class="bl-note__icon flip" aria-hidden="true" />
          <span v-if="reason === 'checksum'">
            <strong>That isn’t a THOR address.</strong> A character is wrong or
            swapped. Check it against the original.
          </span>
          <span v-else>
            <strong>That isn’t a THOR address.</strong> THOR addresses start
            with <span class="mono">{{ prefix }}</span> and are
            {{ prefix.length + 38 }} characters long.
          </span>
        </div>
        <div
          v-else-if="status === 'unknown-name'"
          class="bl-note amber"
          role="alert"
        >
          <info-icon class="bl-note__icon flip" aria-hidden="true" />
          <span v-if="reason === 'no-alias'">
            <strong>“{{ subject }}” has no THOR address.</strong> Paste the
            address instead.
          </span>
          <span v-else>
            <strong>No THORName called “{{ subject }}”.</strong> Check the
            spelling, or paste the address it points to.
          </span>
        </div>
        <div v-else-if="status === 'failed'" class="bl-note amber" role="alert">
          <info-icon class="bl-note__icon flip" aria-hidden="true" />
          <span>
            <strong>The lookup didn’t go through.</strong> The THORChain data
            source didn’t answer. Try again in a moment.
          </span>
        </div>
        <div
          v-else-if="status === 'no-bonds'"
          class="bl-note blue"
          role="status"
        >
          <info-icon class="bl-note__icon" aria-hidden="true" />
          <span>
            <strong>This address has no bonds.</strong> It isn’t bonded to any
            node right now.
            <nuxt-link :to="`/address/${subject}`">
              Open its address page
            </nuxt-link>
          </span>
        </div>
      </div>
    </section>

    <!-- Recently viewed -->
    <section v-if="recent.length" class="bl-section" aria-labelledby="bl-rec">
      <div class="bl-head">
        <h2 id="bl-rec">
          Recently viewed <small class="bl-wide">on this device</small>
        </h2>
        <button type="button" class="bl-clear" @click="clear">Clear</button>
      </div>
      <ul class="bl-recent">
        <li v-for="r in recent" :key="r.address">
          <nuxt-link :to="`/bond/${r.address}`">
            <span class="bl-recent__name mono">{{ formatAddress(r.q) }}</span>
            <span class="bl-recent__info">
              <span class="mono">{{ compactRune(r.bondRune) }} RUNE</span> ·
              {{ nodeCount(r.nodes) }} · {{ viewedLabel(r.viewedAt, now) }}
            </span>
          </nuxt-link>
          <button
            type="button"
            :aria-label="`Remove ${formatAddress(r.q)} from recent`"
            @click="forget(r.address)"
          >
            <cross-icon aria-hidden="true" />
          </button>
        </li>
      </ul>
      <p class="bl-foot">Kept in this browser only, on this device.</p>
    </section>

    <!-- Bonding right now -->
    <section class="bl-section" aria-labelledby="bl-net">
      <div class="bl-head">
        <h2 id="bl-net">Bonding right now</h2>
        <nuxt-link to="/network#churn">Churn details on Network</nuxt-link>
      </div>
      <div class="bl-card bl-stats">
        <div class="bl-stat">
          <span class="bl-stat__label">Total bonded</span>
          <span class="bl-stat__value">
            <b class="mono">{{
              compactRune(overview && overview.totalBond)
            }}</b>
            RUNE
          </span>
          <span v-if="overview" class="bl-stat__sub">
            {{ overview.active }} active · {{ overview.standby }} standby
          </span>
        </div>
        <div class="bl-stat">
          <span class="bl-stat__label">Bond providers</span>
          <span class="bl-stat__value">
            <b v-if="overview" class="mono">{{
              overview.providers | number('0,0')
            }}</b>
            <b v-else class="mono">—</b>
          </span>
          <span class="bl-stat__sub">Bonded to 1+ node</span>
        </div>
        <div class="bl-stat">
          <span class="bl-stat__label">Rewards this churn</span>
          <span class="bl-stat__value">
            <b class="mono green">{{ compactRune(rewards) }}</b>
            <template v-if="rewards != null">RUNE</template>
          </span>
          <span v-if="churn" class="bl-stat__sub">
            {{
              churn.state === 'paused'
                ? 'Paid when churning resumes'
                : 'Paid out at the next churn'
            }}
          </span>
        </div>
        <div
          class="bl-stat"
          :class="{ 'bl-stat--amber': churn && churn.state !== 'scheduled' }"
        >
          <span class="bl-stat__label">Churn</span>
          <span class="bl-stat__value">
            <b class="mono">{{ churnTitle }}</b>
          </span>
          <span class="bl-stat__sub">{{ churnNote }}</span>
        </div>
      </div>
    </section>

    <div class="bl-bottom">
      <section class="bl-card" aria-labelledby="bl-top">
        <div class="bl-card__head">
          <div>
            <h2 id="bl-top">Largest bond providers</h2>
            <p>Open one to see a full portfolio</p>
          </div>
          <nuxt-link to="/nodes">All nodes and providers</nuxt-link>
        </div>
        <template v-if="overview">
          <table class="bl-table bl-wide-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Address</th>
                <th scope="col" class="r">Bonded</th>
                <th scope="col" class="r">Nodes</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(p, i) in overview.largest" :key="p.address">
                <td class="mono rank">{{ i + 1 }}</td>
                <th scope="row">
                  <nuxt-link class="mono" :to="`/bond/${p.address}`">{{
                    formatAddress(p.address)
                  }}</nuxt-link>
                  <span v-if="p.contract" class="bl-tag">Smart contract</span>
                </th>
                <td class="r">
                  <b class="mono">{{ compactRune(p.bond) }}</b>
                  <small>RUNE</small>
                </td>
                <td class="r mono">{{ p.nodes }}</td>
              </tr>
            </tbody>
          </table>
          <ol class="bl-list">
            <li v-for="(p, i) in overview.largest" :key="p.address">
              <span class="mono rank">{{ i + 1 }}</span>
              <span class="bl-list__main">
                <nuxt-link class="mono" :to="`/bond/${p.address}`">{{
                  formatAddress(p.address)
                }}</nuxt-link>
                <span>
                  {{ nodeCount(p.nodes)
                  }}<template v-if="p.contract"> · Smart contract</template>
                </span>
              </span>
              <span class="bl-list__bond">
                <b class="mono">{{ compactRune(p.bond) }}</b>
                <small>RUNE</small>
              </span>
            </li>
          </ol>
        </template>
        <div v-else-if="nodesFailed" class="bl-empty">
          The node list didn’t load.
          <button type="button" class="bl-clear" @click="loadNodes">
            Try again
          </button>
        </div>
        <div v-else class="bl-skeleton" role="status" aria-label="Loading">
          <span v-for="i in 6" :key="i" class="bl-shimmer" />
        </div>
      </section>

      <section class="bl-card bl-what" aria-labelledby="bl-what">
        <h2 id="bl-what">What the tracker shows</h2>
        <ul>
          <li v-for="[title, text] in shows" :key="title">
            <b>{{ title }}</b>
            <span>{{ text }}</span>
          </li>
        </ul>
        <p class="bl-foot">Read-only. It never asks to connect a wallet.</p>
      </section>
    </div>
  </page>
</template>

<script>
import { mapGetters } from 'vuex'
import {
  addressBonds,
  addressPrefix,
  bondOverview,
  churnStatus,
  clearRecent,
  compactRune,
  forgetBond,
  isNodeAddress,
  isUnknownName,
  parseLookup,
  readRecent,
  rememberBond,
  spanLabel,
  thorAlias,
  viewedLabel,
} from '~/utils/bondLookup'
import ShieldIcon from '~/assets/images/shield-unselected.svg?inline'
import SearchIcon from '~/assets/images/search.svg?inline'
import InfoIcon from '~/assets/images/info.svg?inline'
import CrossIcon from '~/assets/images/cross.svg?inline'

// How long to wait for the node list the layout is already fetching
const NODES_WAIT_MS = 15000

export default {
  name: 'BondLookup',
  components: { ShieldIcon, SearchIcon, InfoIcon, CrossIcon },
  data() {
    return {
      query: '',
      // idle | loading | invalid | unknown-name | failed | no-bonds
      status: 'idle',
      reason: null,
      // the address or name the message is about
      subject: '',
      recent: [],
      mimir: null,
      churns: null,
      rewards: null,
      nodesFailed: false,
      now: Date.now(),
      heightAt: Date.now(),
      shows: [
        ['Current bond', 'Across every node, with each node’s fee'],
        [
          'Earned',
          'Rewards and operator fees per churn, with what slashes cost',
        ],
        ['Pending this churn', 'What has built up since the last churn'],
        ['Paid to wallet', 'Rewards sent out instead of added to the bond'],
      ],
    }
  },
  head() {
    return { title: 'THORChain Network Explorer | Bond tracker' }
  },
  computed: {
    ...mapGetters({
      nodesData: 'getNodesData',
      chainsHeight: 'getChainsHeight',
    }),
    busy() {
      return this.status === 'loading'
    },
    prefix() {
      return addressPrefix(process.env.NETWORK)
    },
    height() {
      return +this.chainsHeight?.THOR || 0
    },
    updatedAgo() {
      return Math.max(0, Math.floor((this.now - this.heightAt) / 1000))
    },
    overview() {
      return bondOverview(this.nodesData)
    },
    churn() {
      return churnStatus({
        mimir: this.mimir,
        churns: this.churns,
        height: this.height,
      })
    },
    churnTitle() {
      return (
        { paused: 'Paused', overdue: 'Overdue', scheduled: 'On schedule' }[
          this.churn?.state
        ] ?? '—'
      )
    },
    churnNote() {
      if (!this.churn) return ''
      const { state, since, nextMs } = this.churn
      if (state === 'scheduled') return `Next churn in ~${spanLabel(nextMs)}`
      const last = since ? `last churn ${spanLabel(this.now - since)} ago` : ''
      return [state === 'paused' ? 'Halted by Mimir' : 'Due now', last]
        .filter(Boolean)
        .join(' · ')
    },
  },
  watch: {
    // a new object on every fetch, also when the height is the same
    chainsHeight() {
      this.heightAt = this.now = Date.now()
    },
  },
  mounted() {
    this.recent = readRecent()
    this.$refs.input.focus({ preventScroll: true })
    this.clock = setInterval(() => (this.now = Date.now()), 1000)
    this.loadNodes()
    this.loadNetwork()
  },
  beforeDestroy() {
    this.gone = true
    clearInterval(this.clock)
  },
  methods: {
    compactRune,
    viewedLabel,
    nodeCount(n) {
      return `${n} ${n === 1 ? 'node' : 'nodes'}`
    },
    // Each figure stands alone: one failed request only leaves its own cell empty
    async loadNetwork() {
      const [mimir, churns, network] = await Promise.allSettled([
        this.$api.getMimir(),
        this.$api.getNetworkChurns(),
        this.$api.getThorNetwork(),
      ])
      for (const r of [mimir, churns, network]) {
        if (r.status === 'rejected') console.error(r.reason)
      }
      this.mimir = mimir.value?.data ?? null
      this.churns = churns.value?.data ?? null
      const reward = network.value?.data?.bond_reward_rune
      this.rewards = reward == null ? null : +reward / 1e8
    },
    // The layout fetches the node list on every page: wait for that one, and
    // only fetch it here if it didn't arrive.
    async loadNodes() {
      this.nodesFailed = false
      if (!this.nodesData?.length && !this.waited) await this.waitForNodes()
      this.waited = true
      if (!this.nodesData?.length) {
        try {
          const { data } = await this.$api.getNodes()
          this.$store.commit('setNodesData', data)
        } catch (e) {
          console.error('nodes fetch failed', e)
          this.nodesFailed = true
        }
      }
      return this.nodesData?.length ? this.nodesData : null
    },
    waitForNodes() {
      return new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer)
          stop()
          resolve()
        }
        const stop = this.$watch('nodesData', done)
        const timer = setTimeout(done, NODES_WAIT_MS)
      })
    },
    async lookup() {
      if (this.busy) return
      const { type, value, reason } = parseLookup(
        this.query,
        process.env.NETWORK
      )
      this.subject = value
      this.reason = reason ?? null
      if (type === 'empty' || type === 'invalid') {
        this.finish(type === 'empty' ? 'idle' : 'invalid')
        return
      }

      this.status = 'loading'
      let address = value
      if (type === 'name') {
        try {
          const { data } = await this.$api.getThorname(
            encodeURIComponent(value)
          )
          address = thorAlias(data)
          if (!address) this.reason = 'no-alias'
        } catch (e) {
          this.finish(isUnknownName(e) ? 'unknown-name' : 'failed')
          return
        }
        if (!address) {
          this.finish('unknown-name')
          return
        }
      }

      const nodes = await this.loadNodes()
      // left the page meanwhile: don't pull the reader back
      if (this.gone) return
      if (!nodes) {
        this.finish('failed')
        return
      }
      if (isNodeAddress(nodes, address)) {
        this.$router.push(`/node/${address}`)
        return
      }
      const bonds = addressBonds(nodes, address)
      if (!bonds) {
        this.subject = address
        this.finish('no-bonds')
        return
      }
      rememberBond({ q: value, address, ...bonds })
      this.$router.push(`/bond/${address}`)
    },
    finish(status) {
      this.status = status
      this.$nextTick(() => this.$refs.input?.focus())
    },
    forget(address) {
      this.recent = forgetBond(address)
    },
    clear() {
      this.recent = clearRecent()
    },
  },
}
</script>

<style lang="scss" scoped>
$phone: 640px;

.bond-lookup {
  width: 100%;
  max-width: 1100px !important;
  gap: $space-20 !important;
  padding: $space-16 $space-8 $space-48;
  color: var(--sec-font-color);
  font-size: 0.875rem;

  h1,
  h2,
  p,
  ul,
  ol {
    margin: 0;
    padding: 0;
  }
  h2 {
    font-size: 1.125rem;
    font-weight: 700;

    small {
      font-size: 0.75rem;
      font-weight: 500;
      color: var(--font-color);
    }
  }
  ul,
  ol {
    list-style: none;
  }
  a {
    color: var(--primary-color);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
  a:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
}

.bl-crumbs {
  display: flex;
  gap: $space-6;
  font-size: 0.8rem;
  color: var(--font-color);
}

.bl-title {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: $space-12;

  &__main {
    display: flex;
    align-items: center;
    gap: $space-12;
  }
  h1 {
    font-size: 1.5rem;
    font-weight: 700;
  }
  p {
    margin-top: $space-3;
    font-size: 0.8125rem;
    color: var(--font-color);
  }
}
.bl-badge {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border: 1px solid color-mix(in srgb, var(--primary-color) 50%, transparent);
  border-radius: $radius-2lg;
  background: color-mix(in srgb, var(--primary-color) 14%, transparent);

  svg {
    width: 20px;
    height: 20px;
    fill: var(--primary-color);
  }
}
.bl-live {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  padding: $space-5 $space-12;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--font-color);

  b {
    font-weight: 500;
    color: var(--sec-font-color);
  }
  &__dot {
    flex: none;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--primary-color);
  }
}

.bl-card {
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
  overflow: hidden;

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: $space-6 $space-12;
    padding: $space-16 $space-18;
    border-bottom: 1px solid var(--border-color);

    p {
      margin-top: $space-2;
      font-size: 0.75rem;
      color: var(--font-color);
    }
    a {
      font-size: 0.8125rem;
    }
  }
}

// search
.bl-search {
  display: flex;
  flex-direction: column;
  gap: $space-14;
  padding: $space-24;

  @media (max-width: $phone) {
    padding: $space-16;
  }
}
.bl-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.bl-form {
  display: flex;
  gap: $space-10;

  @media (max-width: $phone) {
    flex-direction: column;
  }
}
.bl-field {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  // On the wrapper: the global input styles rule out a border on the input
  border: 1.5px solid var(--border-color);
  border-radius: $radius-lg;
  background: var(--bgl-color, var(--bg-color));

  @media (max-width: $phone) {
    flex: none;
  }
  &:focus-within {
    border-color: var(--primary-color);
    box-shadow: 0 0 0 4px
      color-mix(in srgb, var(--primary-color) 14%, transparent);
  }
  &.is-invalid {
    border-color: var(--red);
    box-shadow: none;
  }
  &.is-warning {
    border-color: var(--warning-color);
    box-shadow: none;
  }
  &.is-busy {
    opacity: 0.7;
    border-color: var(--border-color);
    box-shadow: none;
  }
  &__icon {
    position: absolute;
    left: 16px;
    width: 18px;
    height: 18px;
    fill: var(--font-color);
    pointer-events: none;
  }
  input {
    width: 100%;
    height: 53px;
    padding: 0 $space-16 0 $space-48;
    border-radius: inherit;
    background: none;
    color: var(--sec-font-color);
    font-size: 1rem;
    text-overflow: ellipsis;

    &,
    &:focus {
      outline: none;
    }
    &::placeholder {
      color: var(--text-dim-color);
    }
  }
}
.bl-submit {
  height: 56px;
  padding: 0 $space-22;
  border: 1px solid color-mix(in srgb, var(--primary-color) 50%, transparent);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--primary-color) 16%, transparent);
  color: color-mix(in srgb, var(--primary-color) 80%, var(--sec-font-color));
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: var(--primary-color);
  }
  &:disabled {
    opacity: 0.7;
    cursor: default;
  }
}
.bl-hint {
  display: flex;
  flex-wrap: wrap;
  gap: $space-4 $space-20;
  font-size: 0.8125rem;
  color: var(--font-color);
}
.bl-note {
  --tone: var(--active-primary-color);

  display: flex;
  align-items: flex-start;
  gap: $space-10;
  padding: $space-10 $space-14;
  border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--tone) 12%, transparent);
  font-size: 0.8125rem;
  line-height: 1.5;
  overflow-wrap: anywhere;

  &.red {
    --tone: var(--red);
  }
  &.amber {
    --tone: var(--warning-color);
  }
  strong {
    font-weight: 600;
  }
  &__icon {
    flex: none;
    width: 16px;
    height: 16px;
    margin-top: 2px;
    fill: var(--tone);

    // the "i" turned over is the "!" of a warning
    &.flip {
      transform: rotate(180deg);
    }
  }
}
.bl-loading {
  display: flex;
  flex-direction: column;
  gap: $space-8;
  font-size: 0.8125rem;
}
.bl-shimmer {
  display: block;
  height: 12px;
  border-radius: $radius-sm;
  background: linear-gradient(
    90deg,
    var(--divider-color) 0,
    var(--border-color) 50%,
    var(--divider-color) 100%
  );
  background-size: 400px 100%;
  animation: bl-shimmer 1.2s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}
@keyframes bl-shimmer {
  from {
    background-position: -200px 0;
  }
  to {
    background-position: 200px 0;
  }
}

.bl-section {
  display: flex;
  flex-direction: column;
  gap: $space-10;
}
.bl-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: $space-4 $space-8;

  a {
    font-size: 0.8125rem;
  }
}
.bl-clear {
  min-height: 32px;
  padding: 0 $space-10;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: none;
  color: var(--font-color);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;

  &:hover {
    color: var(--sec-font-color);
    border-color: var(--font-color);
  }
}
.bond-lookup .bl-foot {
  font-size: 0.75rem;
  color: var(--text-faint-color);
}

// recently viewed
.bl-recent {
  display: flex;
  flex-wrap: wrap;
  gap: $space-10;

  li {
    display: flex;
    align-items: center;
    border: 1px solid var(--border-color);
    border-radius: $radius-lg;
    background: var(--card-bg-color);

    @media (max-width: $phone) {
      width: 100%;
    }
    &:hover {
      border-color: color-mix(in srgb, var(--font-color) 60%, transparent);
    }
  }
  a {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: $space-2;
    min-width: 170px;
    padding: $space-10 $space-4 $space-10 $space-14;

    &:hover {
      text-decoration: none;
    }
  }
  &__name {
    font-weight: 600;
    color: var(--sec-font-color);
  }
  &__info {
    font-size: 0.75rem;
    color: var(--font-color);

    .mono {
      color: var(--sec-font-color);
    }
  }
  button {
    display: grid;
    place-items: center;
    flex: none;
    width: 44px;
    height: 44px;
    border: 0;
    background: none;
    color: var(--font-color);
    cursor: pointer;

    &:hover {
      color: var(--sec-font-color);
    }
    svg {
      width: 16px;
      height: 16px;
    }
  }
}

// network strip: the gaps are the dividers, whatever the number of columns
.bl-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  background: var(--border-color);

  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.bl-stat {
  display: flex;
  flex-direction: column;
  gap: $space-4;
  padding: $space-16 $space-18;
  background: var(--card-bg-color);
  font-size: 0.75rem;
  color: var(--font-color);

  @media (max-width: $phone) {
    padding: $space-14;
  }
  &__value b {
    font-size: 1.375rem;
    font-weight: 700;
    color: var(--sec-font-color);

    @media (max-width: $phone) {
      font-size: 1.2rem;
    }
    &.green {
      color: var(--green);
    }
  }
  &--amber {
    background: color-mix(
      in srgb,
      var(--warning-color) 8%,
      var(--card-bg-color)
    );
    .bl-stat__value b {
      color: var(--warning-color);
    }
  }
}

.bl-bottom {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  align-items: start;
  gap: $space-16;

  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.rank {
  font-size: 0.75rem;
  color: var(--text-faint-color);
}
.bl-table {
  width: 100%;
  border-collapse: collapse;

  th,
  td {
    padding: $space-11 $space-10;
    text-align: left;
    font-weight: 400;

    &:first-child {
      padding-left: $space-18;
    }
    &:last-child {
      padding-right: $space-18;
    }
    &.r {
      text-align: right;
    }
  }
  thead th {
    padding-top: $space-10;
    padding-bottom: $space-10;
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--font-color);
  }
  tbody tr {
    border-top: 1px solid var(--border-color);

    &:hover {
      background: color-mix(in srgb, var(--primary-color) 5%, transparent);
    }
  }
  b {
    font-weight: 600;
  }
  small {
    font-size: 0.7rem;
    color: var(--font-color);
  }
}
.bl-tag {
  margin-left: $space-8;
  padding: 1px $space-7;
  border-radius: $radius-full;
  background: var(--active-bg-color);
  color: var(--sec-font-color);
  font-size: 0.7rem;
  white-space: nowrap;
}
.bl-list {
  display: none;

  li {
    display: flex;
    gap: $space-12;
    padding: $space-12 $space-16;

    & + li {
      border-top: 1px solid var(--border-color);
    }
  }
  .rank {
    width: 1.2rem;
    line-height: 1.5rem;
  }
  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: $space-4;
    min-width: 0;
    font-size: 0.75rem;
    color: var(--font-color);

    a {
      align-self: flex-start;
      font-size: 0.875rem;
      line-height: 1.5rem;
    }
  }
  &__bond {
    white-space: nowrap;
    line-height: 1.5rem;

    small {
      font-size: 0.7rem;
      color: var(--font-color);
    }
  }
}
@media (max-width: $phone) {
  .bl-list {
    display: block;
  }
  .bl-wide-table,
  .bl-wide {
    display: none;
  }
}
.bl-empty,
.bl-skeleton {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: $space-12;
  padding: $space-32 $space-18;
  color: var(--font-color);
}
.bl-skeleton {
  flex-direction: column;
  align-items: stretch;
  gap: $space-24;
}

.bl-what {
  padding: $space-16 $space-18;

  li {
    display: flex;
    flex-direction: column;
    gap: $space-2;
    padding: $space-10 0;
    font-size: 0.8125rem;
    color: var(--font-color);

    & + li {
      border-top: 1px solid var(--border-color);
    }
    b {
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--sec-font-color);
    }
  }
}
</style>
