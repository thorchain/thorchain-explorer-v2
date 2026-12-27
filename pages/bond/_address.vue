<template>
  <page class="bond-page">
    <!-- Title -->
    <div class="bp-title">
      <div class="bp-title__text">
        <div class="bp-crumbs">
          <nuxt-link class="clickable" to="/bond">Bond tracker</nuxt-link>
          <span class="dim">/</span>
          <nuxt-link
            v-tooltip="'Address page'"
            class="clickable mono"
            :to="`/address/${address}?tab=bond`"
          >
            {{ formatAddress(address) }}
          </nuxt-link>
        </div>
        <h1>Bond portfolio</h1>
        <p class="dim">
          Every node this address bonds to or operates, what each has earned,
          and what it costs. Earnings cover the last
          {{ dayCount(pf.window.days) }}.
        </p>
      </div>
      <div class="bp-chips">
        <span class="bp-chip">
          <calendar-icon class="bp-chip__icon" />
          Last {{ dayCount(pf.window.days) }} ·
          <b class="mono"
            >{{ dayMonth(pf.window.from) }} – {{ dayMonth(pf.window.to) }}</b
          >
        </span>
        <span v-if="pf.lastChurn" class="bp-chip">
          <span class="dot dot--green" />
          Last churn · block
          <b class="mono">{{ pf.lastChurn.height | number('0,0') }}</b>
        </span>
        <div
          v-tooltip="usdReady ? null : 'RUNE prices are not available yet'"
          class="unit-toggle"
          role="group"
          aria-label="Show amounts in"
        >
          <button
            type="button"
            :class="{ active: !isUsd }"
            :aria-pressed="String(!isUsd)"
            @click="unit = 'rune'"
          >
            RUNE
          </button>
          <button
            type="button"
            :class="{ active: isUsd }"
            :aria-pressed="String(isUsd)"
            :disabled="!usdReady"
            @click="unit = 'usd'"
          >
            USD
          </button>
        </div>
        <span v-if="isUsd" class="unit-note dim small">
          Past churns at RUNE's price on payout day, current bond and churn at
          today's price
        </span>
      </div>
    </div>

    <!-- Hero -->
    <div class="bp-card bp-hero">
      <div class="bp-hero__top">
        <div class="bp-id">
          <div class="bp-avatar">{{ avatarText }}</div>
          <div class="bp-id__text">
            <div class="bp-id__row">
              <b>{{ formatAddress(address) }}</b>
              <span v-if="pf.roles.operator" class="role-badge operator">
                <span class="dot" /> Operator
              </span>
              <span v-if="pf.roles.provider" class="role-badge provider">
                <span class="dot" /> Bond provider
              </span>
            </div>
            <div class="bp-id__addr mono dim">
              <span>{{ address }}</span>
              <Copy :str-copy="address" size="small" />
            </div>
          </div>
        </div>
        <div class="bp-hero__tags">
          <span class="bp-tag"
            >{{ pf.bondedNodes }}
            {{ plural(pf.bondedNodes, 'node') }} bonded</span
          >
          <span v-if="pf.operatorFees.length" class="bp-tag"
            >Fee {{ feeLabel }}</span
          >
        </div>
      </div>

      <div class="bp-stats">
        <div class="bp-stat">
          <div class="bp-stat__label">Current bond</div>
          <div class="bp-stat__value mono">
            <RuneAsset v-if="!isUsd" height="0.95rem" class="rune-ic" />{{
              amt(pf.bonded)
            }}
          </div>
          <div class="bp-stat__sub">
            across {{ pf.bondedNodes }} {{ plural(pf.bondedNodes, 'node') }}
          </div>
        </div>
        <div class="bp-stat">
          <div class="bp-stat__label">
            Earned · {{ dayCount(pf.window.days) }}
          </div>
          <div class="bp-stat__value mono pos">
            <RuneAsset
              v-if="!loadingText && !isUsd"
              height="0.95rem"
              class="rune-ic"
            />{{ loadingText || amt(pf.earned.earned) }}
          </div>
          <div class="bp-stat__sub">
            <span class="pos">{{ amt(pf.earned.reward, '0,0') }}</span> rewards
            <template v-if="hasOperatorFees">
              ·
              <span class="fee">{{ amt(pf.earned.operatorFee, '0,0') }}</span>
              fees
            </template>
            <template v-if="pf.pending && pf.pending.earned">
              · <span class="pending">{{ amt(pf.pending.earned, '0,0') }}</span>
              in current churn
            </template>
          </div>
        </div>
        <div class="bp-stat">
          <div class="bp-stat__label">Monthly earning</div>
          <div class="bp-stat__value mono" :class="{ neg: pf.monthly.net < 0 }">
            <template v-if="loadingText">{{ loadingText }}</template>
            <template v-else-if="pf.monthly.net == null">-</template>
            <template v-else>
              <RuneAsset v-if="!isUsd" height="0.95rem" class="rune-ic" />{{
                signed(pf.monthly.net)
              }}
            </template>
          </div>
          <div
            v-if="pf.monthly.net != null"
            v-tooltip="
              `Net earnings incl. the pending churn, averaged over the ${Math.round(
                pf.monthly.spanDays
              )} days with a bond or earnings. Time without any bond is left out`
            "
            class="bp-stat__sub"
          >
            net, avg per 30 days bonded
          </div>
          <div
            v-if="pf.monthly.net != null && avgRunePrice"
            v-tooltip="
              'Average RUNE price behind this figure: each churn at its payout-day price, the pending churn at today\'s, weighted by net earnings'
            "
            class="bp-stat__sub"
          >
            avg RUNE price
            <span class="mono bp-stat__price"
              >${{ avgRunePrice.toFixed(4) }}</span
            >
          </div>
          <div v-else class="bp-stat__sub">Needs a completed churn</div>
        </div>
        <div class="bp-stat">
          <div class="bp-stat__label">
            Costs paid
            <info-icon
              v-tooltip="{ content: costsExplainer, html: true }"
              class="bp-stat__info"
              aria-label="What are costs?"
              tabindex="0"
            />
          </div>
          <div
            class="bp-stat__value mono"
            :class="{ neg: pf.costs.paid >= 0.005 }"
          >
            <RuneAsset
              v-if="!loadingText && !isUsd"
              height="0.95rem"
              class="rune-ic"
            />{{ loadingText || negAmt(pf.costs.paid, amt(0)) }}
          </div>
          <div class="bp-stat__sub">
            {{ fmtPct(pf.costs.shareOfEarnings, 1) }} of earnings
            <template v-if="pf.pending && pf.pending.cost >= 0.005">
              · <span class="neg">{{ amt(pf.pending.cost, '0,0') }}</span>
              in current churn
            </template>
            <template v-if="pf.costs.refund >= 0.005">
              · after
              <span class="refund-amt mono">{{
                amt(pf.costs.refund, '0,0')
              }}</span>
              slash refunded
            </template>
          </div>
        </div>
        <div class="bp-stat">
          <div class="bp-stat__label">
            Bond flow · {{ dayCount(pf.window.days) }}
          </div>
          <div class="bp-stat__value mono">
            <RuneAsset
              v-if="!loadingText && !isUsd"
              height="0.95rem"
              class="rune-ic"
            />{{ loadingText || signed(pf.bondFlow.net) }}
          </div>
          <div class="bp-stat__sub">
            <span :class="{ pos: pf.bondFlow.in >= 0.5 }"
              >{{ pf.bondFlow.in >= 0.5 ? '+' : ''
              }}{{ amt(pf.bondFlow.in, '0,0') }}</span
            >
            in ·
            <span :class="{ neg: pf.bondFlow.out >= 0.5 }"
              >{{ pf.bondFlow.out >= 0.5 ? '-' : ''
              }}{{ amt(pf.bondFlow.out, '0,0') }}</span
            >
            out
          </div>
        </div>
        <div class="bp-stat">
          <div class="bp-stat__label">
            {{ aprTitle }}
            <info-icon
              v-tooltip="{
                content: nodeAprs ? nodeAprExplainer : aprExplainer,
                html: true,
              }"
              class="bp-stat__info"
              aria-label="How APR is calculated"
              tabindex="0"
            />
          </div>
          <div
            class="bp-stat__value mono"
            :class="{
              pos: headlineApr != null && headlineApr > 0,
              neg: headlineApr != null && headlineApr < 0,
            }"
          >
            {{
              loadingText ||
              (headlineApr != null ? fmtPct(headlineApr, 1) : '-')
            }}
          </div>
          <div v-if="nodeAprs" class="bp-stat__sub">
            {{ nodeAprs.nodes.length }}
            {{ plural(nodeAprs.nodes.length, 'node') }} operated
          </div>
          <div v-else-if="apr" class="bp-stat__sub">
            net · avg bond
            <RuneAsset
              v-if="!isUsd"
              height="0.7rem"
              class="rune-ic rune-ic--sm"
            />{{ compact(atSpot(apr.avgBond)) }}
          </div>
          <div v-else-if="!loading" class="bp-stat__sub">
            Needs a completed churn
          </div>
        </div>
      </div>
    </div>

    <div v-if="error" class="bp-card bp-error">
      Couldn't load churn earnings for this address. Bond data above comes from
      the current node list.
      <button class="bp-btn" type="button" @click="fetchChurns">Retry</button>
    </div>

    <!-- Pending churn -->
    <div v-if="pf.pending" class="bp-card bp-pending">
      <div class="bp-pending__head">
        <div class="bp-pending__title">
          <span class="pending-badge">Pending churn</span>
          <span class="dim">
            Accrued since
            <template v-if="pf.pending.sinceHeight">
              block
              <b class="mono strong">{{
                pf.pending.sinceHeight | number('0,0')
              }}</b>
              · {{ dayMonth(pf.pending.since) }} ·
            </template>
            <template v-else>the last churn ·</template>
            paid out at the next churn
          </span>
        </div>
        <div v-if="churnRunning" class="bp-pending__timer">
          <clock-icon class="bp-pending__icon" />
          Churn running <b class="mono">{{ churnRunning }}</b>
        </div>
      </div>
      <div
        class="bp-pending__tiles"
        :class="{ 'bp-pending__tiles--3': !hasOperatorFees }"
      >
        <div class="bp-pending__tile">
          <div class="bp-stat__label">Bond rewards</div>
          <div class="bp-stat__value mono pos">
            {{ signed(pf.pending.reward) }}
          </div>
        </div>
        <div v-if="hasOperatorFees" class="bp-pending__tile">
          <div class="bp-stat__label">Operator fees</div>
          <div class="bp-stat__value mono fee">
            {{ signed(pf.pending.operatorFee) }}
          </div>
        </div>
        <div class="bp-pending__tile">
          <div class="bp-stat__label">Cost</div>
          <div class="bp-stat__value mono pending">
            {{ negAmt(pf.pending.cost, amt(0)) }}
          </div>
          <div class="bp-stat__sub">
            {{ fmtPct(pf.pending.costShare, 1) }} of earnings
            <template v-if="pf.completed.earned > 0">
              · usually {{ fmtPct(pf.costs.completedShare, 1) }}
            </template>
          </div>
        </div>
        <div class="bp-pending__tile">
          <div class="bp-stat__label">Net</div>
          <div class="bp-stat__value mono" :class="{ neg: pf.pending.net < 0 }">
            {{ signed(pf.pending.net) }}
          </div>
          <div v-if="pf.pending.refund >= 0.005" class="bp-stat__sub">
            incl.
            <span class="refund-amt mono">{{ signed(pf.pending.refund) }}</span>
            slash refunded
          </div>
        </div>
      </div>
    </div>

    <!-- Bond yield: rewards sent to the wallet at each churn -->
    <div v-if="!loading && pf.hasYield" class="bp-card">
      <div class="bp-card__head">
        <div class="bp-card__title-row">
          <div class="bp-card__title yield-title">
            Bond yield
            <info-icon
              v-tooltip="{ content: yieldExplainer, html: true }"
              class="bp-stat__info"
              aria-label="What is bond yield?"
              tabindex="0"
            />
          </div>
          <span class="dim small">
            Rewards sent to the wallet at each churn instead of the bond · last
            {{ dayCount(pf.window.days) }}
          </span>
        </div>
      </div>
      <div class="yield-tiles">
        <div class="yield-tile">
          <div class="bp-stat__label">Paid to wallet</div>
          <div class="bp-stat__value mono wallet">
            <RuneAsset v-if="!isUsd" height="0.95rem" class="rune-ic" />{{
              amt(pf.wallet.total)
            }}
          </div>
          <div v-if="hasOperatorFees" class="bp-stat__sub">
            <span class="wallet">{{ amt(pf.wallet.payout, '0,0') }}</span>
            rewards ·
            <span class="fee">{{ amt(pf.wallet.operatorFee, '0,0') }}</span>
            operator fees
          </div>
        </div>
        <div class="yield-tile">
          <div class="bp-stat__label">Added to bond</div>
          <div class="bp-stat__value mono pos">
            <RuneAsset v-if="!isUsd" height="0.95rem" class="rune-ic" />{{
              amt(pf.wallet.compounded)
            }}
          </div>
          <div class="bp-stat__sub">rewards compounded, before costs</div>
        </div>
        <div v-if="pf.wallet.next != null" class="yield-tile">
          <div class="bp-stat__label">Next churn, to wallet</div>
          <div class="bp-stat__value mono pending">
            ≈<RuneAsset v-if="!isUsd" height="0.95rem" class="rune-ic" />{{
              amt(pf.wallet.next)
            }}
          </div>
          <div class="bp-stat__sub">
            accrued so far, at today's payout
            {{ yieldRates.length === 1 ? 'rate' : 'rates' }}
          </div>
        </div>
      </div>
    </div>

    <!-- Earnings chart -->
    <div class="bp-card">
      <div class="bp-card__head">
        <div>
          <div class="bp-card__title">Earnings by churn</div>
          <div v-if="loading" class="sk sk--text" style="width: 180px" />
          <div v-else class="dim small">
            {{ chartNode ? tail(chartNode) : 'All nodes' }}
            · last {{ dayCount(pf.window.days) }} · {{ isUsd ? 'USD' : 'RUNE' }}
          </div>
        </div>
        <div v-if="loading" class="node-chips" aria-hidden="true">
          <span
            v-for="(w, i) in [96, 86, 86, 86]"
            :key="i"
            class="sk sk--chip"
            :style="{ width: `${w}px` }"
          />
        </div>
        <div v-else class="node-chips">
          <button
            class="node-chip"
            :class="{ active: !chartNode }"
            type="button"
            @click="chartNode = null"
          >
            <span class="dot dot--white" /> All nodes
            <span class="dim">{{ pf.window.churns }}</span>
          </button>
          <button
            v-for="n in currentNodes.filter((x) => x.hasHistory)"
            :key="n.node"
            class="node-chip"
            :class="{ active: chartNode === n.node }"
            type="button"
            @click="chartNode = n.node"
          >
            <span class="dot" :style="{ background: nodeColor(n.node) }" />
            {{ tail(n.node) }}
            <span class="dim">{{ n.churns.length }}</span>
          </button>
        </div>
      </div>
      <div class="chart-legend">
        <span><i class="sw sw--reward" /> Bond reward</span>
        <span v-if="hasOperatorFees"
          ><i class="sw sw--fee" /> Operator fee</span
        >
        <span><i class="sw sw--cost" /> Cost</span>
        <span
          ><i class="sw sw--line" /> Cumulative net
          <span v-if="loading" class="sk sk--inline" style="width: 84px" /><b
            v-else-if="series.length"
            class="mono cum-total"
          >
            Σ {{ signed(series[series.length - 1].cumulative) }}
          </b></span
        >
      </div>
      <div ref="chartWrap" class="bp-chart-wrap">
        <client-only>
          <VChart
            v-if="!loading && series.length"
            class="bp-chart"
            :option="chartOption"
            :autoresize="true"
            :theme="chartTheme"
          />
          <div
            v-else-if="loading"
            class="bp-chart chart-sk"
            role="status"
            aria-label="Loading earnings chart"
          >
            <div class="chart-sk__plot">
              <svg
                class="chart-sk__line"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline :points="skLinePoints" />
              </svg>
              <div class="chart-sk__cols">
                <div
                  v-for="(b, i) in skBars"
                  :key="i"
                  class="chart-sk__col"
                  :style="{ '--d': `${i * 0.12}s` }"
                >
                  <div class="chart-sk__up">
                    <span
                      class="sk chart-sk__bar"
                      :style="{ height: `${b.up}%` }"
                    />
                  </div>
                  <div class="chart-sk__down">
                    <span
                      v-if="b.down"
                      class="sk chart-sk__bar chart-sk__bar--cost"
                      :style="{ height: `${b.down}%` }"
                    />
                  </div>
                  <div class="chart-sk__label">
                    <span class="sk sk--text" style="width: 42px" />
                    <span
                      v-if="!narrow"
                      class="sk sk--text sk--sm"
                      style="width: 56px"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="empty">
            No churn earnings in the last {{ dayCount(pf.window.days) }}
          </div>
        </client-only>
      </div>
    </div>

    <!-- Bond by node -->
    <div class="bp-card">
      <div class="bp-card__head">
        <div class="bp-card__title-row">
          <div class="bp-card__title">Bond by node</div>
          <span v-if="pf.pending" class="dim small">
            Earned, cost and net include the pending churn
          </span>
          <span v-if="!loading && leftNodes.count" class="dim small">
            {{ leftNodes.count }} past
            {{ plural(leftNodes.count, 'node') }} hidden<template
              v-if="Math.abs(leftNodes.net) >= 0.01"
              >, net
              <RuneAsset v-if="!isUsd" height="0.6rem" class="rune-ic" />{{
                signed(leftNodes.net)
              }}
              still in totals</template
            >
          </span>
        </div>
        <div class="bp-head-actions">
          <button class="bp-btn" type="button" @click="expandAll">
            Expand all
          </button>
          <button class="bp-btn" type="button" @click="expanded = {}">
            Collapse all
          </button>
        </div>
      </div>
      <div class="bp-pad">
        <div class="share-bar">
          <div
            v-for="n in currentNodes"
            :key="n.node"
            v-tooltip="`${tail(n.node)} ${fmtPct(n.portfolioShare)}`"
            class="share-bar__seg"
            :style="{
              width: pct(n.portfolioShare),
              background: nodeColor(n.node),
            }"
          />
        </div>
        <div class="share-legend">
          <span v-for="n in currentNodes" :key="n.node">
            <i class="sw" :style="{ background: nodeColor(n.node) }" />
            <span class="mono">{{ tail(n.node) }}</span>
            <b class="mono">{{ fmtPct(n.portfolioShare) }}</b>
          </span>
        </div>
      </div>
      <div class="bp-table-wrap">
        <table class="bp-table">
          <thead>
            <tr>
              <th
                v-for="col in nodeColumns"
                :key="col.key"
                :class="{ r: col.right }"
                :aria-sort="
                  col.sortable && nodeSort.key === col.key
                    ? nodeSort.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : null
                "
              >
                <button
                  v-if="col.sortable"
                  type="button"
                  class="th-sort"
                  :class="{ active: nodeSort.key === col.key }"
                  @click="sortNodesBy(col.key)"
                >
                  {{ col.label }}
                  <svg
                    class="th-sort__icon"
                    :class="
                      nodeSort.key === col.key ? `is-${nodeSort.dir}` : null
                    "
                    viewBox="0 0 10 14"
                    aria-hidden="true"
                  >
                    <path class="up" d="M5 1 9 5.5H1z" />
                    <path class="down" d="M5 13 1 8.5h8z" />
                  </svg>
                </button>
                <template v-else>{{ col.label }}</template>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!sortedNodes.length">
              <td colspan="7" class="empty">
                {{ loading ? 'Loading…' : 'No bonded nodes' }}
              </td>
            </tr>
            <template v-for="n in sortedNodes">
              <tr :key="n.node" class="node-row" @click="toggle(n.node)">
                <td>
                  <div class="node-cell">
                    <button
                      class="caret-btn"
                      type="button"
                      :aria-expanded="!!expanded[n.node]"
                      :aria-label="`Show churns for ${n.node}`"
                      @click.stop="toggle(n.node)"
                    >
                      <span class="caret" :class="{ open: expanded[n.node] }"
                        >›</span
                      >
                    </button>
                    <span
                      class="dot"
                      :style="{ background: nodeColor(n.node) }"
                    />
                    <nuxt-link
                      class="clickable mono"
                      :to="`/node/${n.node}`"
                      @click.native.stop
                    >
                      {{ tail(n.node) }}
                    </nuxt-link>
                  </div>
                </td>
                <td>
                  <span class="role-pill" :class="{ muted: !n.earned }">{{
                    n.role
                  }}</span>
                  <div
                    v-if="n.yieldRate > 0"
                    v-tooltip="
                      n.payoutTarget
                        ? `Bond yield: this share of the reward is paid to ${n.payoutTarget} at each churn, the rest is added to the bond`
                        : 'Bond yield: this share of the reward goes to the wallet at each churn, the rest is added to the bond'
                    "
                    class="dim small yield-rate"
                  >
                    {{ ratePct(n.yieldRate) }} to
                    <template v-if="n.payoutTarget">{{
                      shortTarget(n.payoutTarget)
                    }}</template>
                    <template v-else>wallet</template>
                  </div>
                </td>
                <td class="r mono">
                  <b
                    ><template v-if="n.bond"
                      ><RuneAsset
                        v-if="!isUsd"
                        height="0.75rem"
                        class="rune-ic rune-ic--sm"
                      />{{ amt(n.bond) }}</template
                    ><template v-else>-</template></b
                  >
                  <div class="dim small">({{ fmtPct(n.portfolioShare) }})</div>
                </td>
                <td class="r mono pos">
                  <template v-if="n.earned"
                    ><RuneAsset
                      v-if="!isUsd"
                      height="0.75rem"
                      class="rune-ic rune-ic--sm"
                    />{{ signed(n.earned) }}</template
                  ><template v-else>-</template>
                </td>
                <td class="r mono pending">
                  <template v-if="n.cost > 0"
                    ><RuneAsset
                      v-if="!isUsd"
                      height="0.75rem"
                      class="rune-ic rune-ic--sm"
                    />{{ negAmt(n.cost) }}</template
                  ><template v-else>-</template>
                </td>
                <td class="r mono">
                  <b :class="{ neg: n.net < 0 }"
                    ><RuneAsset
                      v-if="!isUsd"
                      height="0.75rem"
                      class="rune-ic rune-ic--sm"
                    />{{ signed(n.net) }}</b
                  >
                </td>
                <td class="r mono">
                  <div
                    v-if="nodeAprMap[n.node]"
                    v-tooltip="nodeAprTip(n)"
                    class="node-apr"
                  >
                    <b class="pos">{{ fmtPct(nodeAprMap[n.node].apr, 1) }}</b>
                    <div class="dim small">
                      {{ dayCount(nodeAprMap[n.node].spanDays) }}
                    </div>
                  </div>
                  <template v-else>-</template>
                </td>
              </tr>
              <template v-if="expanded[n.node]">
                <tr
                  v-for="c in nodeDetailRows(n)"
                  :key="`${n.node}-${c.pending ? 'pending' : c.height}`"
                  class="detail-row"
                >
                  <td class="detail-row__churn">
                    <template v-if="c.pending">
                      <div class="pending strong">Pending</div>
                      <div class="dim small">
                        since {{ dayMonth(pf.pending && pf.pending.since) }}
                      </div>
                    </template>
                    <template v-else>
                      <nuxt-link
                        class="clickable mono"
                        :to="`/block/${c.height}`"
                      >
                        {{ c.height | number('0,0') }}
                      </nuxt-link>
                      <div class="dim small">{{ dayMonth(c.date) }}</div>
                    </template>
                  </td>
                  <td>
                    <span class="status" :class="`status--${c.status}`">{{
                      nodeStatusLabel(c.status)
                    }}</span>
                  </td>
                  <td class="r mono">
                    <RuneAsset
                      v-if="!isUsd"
                      height="0.75rem"
                      class="rune-ic rune-ic--sm"
                    />{{ amt(c.bond) }}
                    <div v-if="c.refund >= 0.005" class="dim small">
                      <span class="refund-amt">+{{ compact(c.refund) }}</span>
                      refunded
                    </div>
                    <div v-if="bondMove(c)" class="dim small">
                      {{ bondMove(c) }}
                    </div>
                  </td>
                  <td class="r mono pos">
                    <template v-if="c.earned"
                      ><RuneAsset
                        v-if="!isUsd"
                        height="0.75rem"
                        class="rune-ic rune-ic--sm"
                      />{{ signed(c.earned) }}</template
                    ><template v-else>-</template>
                  </td>
                  <td class="r mono pending">
                    <template v-if="c.cost > 0"
                      ><RuneAsset
                        v-if="!isUsd"
                        height="0.75rem"
                        class="rune-ic rune-ic--sm"
                      />{{ negAmt(c.cost) }}</template
                    ><template v-else>-</template>
                  </td>
                  <td class="r mono">
                    <b :class="{ neg: c.net < 0 }"
                      ><RuneAsset
                        v-if="!isUsd"
                        height="0.75rem"
                        class="rune-ic rune-ic--sm"
                      />{{ signed(c.net) }}</b
                    >
                  </td>
                  <td />
                </tr>
              </template>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Churn history -->
    <div class="bp-card">
      <div class="bp-card__head">
        <div>
          <div class="bp-card__title">Churn history</div>
          <div class="dim small">
            All nodes · last
            {{ dayCount(pf.window.days) }} ·
            <template v-if="byMonth"
              >{{ monthRows.length }} {{ plural(monthRows.length, 'month') }},
              UTC</template
            >
            <template v-else
              >{{ historyRows.length }} {{ plural(historyRows.length, 'row')
              }}{{
                pf.hasYield ? '' : ' · rewards compound into bond'
              }}</template
            >
          </div>
        </div>
        <div class="bp-head-actions bp-head-actions--history">
          <div class="unit-toggle" role="group" aria-label="Group history by">
            <button
              type="button"
              :class="{ active: !byMonth }"
              :aria-pressed="String(!byMonth)"
              @click="byMonth = false"
            >
              By churn
            </button>
            <button
              type="button"
              :class="{ active: byMonth }"
              :aria-pressed="String(byMonth)"
              @click="byMonth = true"
            >
              By month
            </button>
          </div>
          <label v-if="!byMonth" class="bp-search">
            <search-icon class="bp-search__icon" />
            <input
              v-model.trim="search"
              type="text"
              placeholder="Search a block or date"
            />
          </label>
          <label v-if="!byMonth" class="bp-sort">
            <span class="dim">Sort:</span>
            <select v-model="sort">
              <option v-for="o in sortOptions" :key="o.value" :value="o.value">
                {{ o.label }}
              </option>
            </select>
          </label>
          <button
            class="bp-btn"
            type="button"
            :disabled="!historyRows.length"
            @click="downloadCsv"
          >
            <download-icon class="bp-btn__icon" /> Download CSV
          </button>
        </div>
      </div>
      <div class="bp-table-wrap">
        <table v-if="byMonth" class="bp-table bp-table--history">
          <thead>
            <tr>
              <th>Month</th>
              <th class="r">Days bonded</th>
              <th class="r">Reward</th>
              <th v-if="hasOperatorFees" class="r">Op. fee</th>
              <th class="r">Cost</th>
              <th class="r">Net</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!monthRows.length">
              <td :colspan="hasOperatorFees ? 7 : 6" class="empty">
                {{ loading ? 'Loading…' : 'Needs a completed churn' }}
              </td>
            </tr>
            <tr
              v-for="m in monthRows"
              :key="m.start"
              :class="{ 'pending-row': m.status === 'projected' }"
            >
              <td class="hist-churn">
                <div class="strong">{{ monthName(m.start) }}</div>
                <div class="dim small">
                  {{ m.churns.length }}
                  {{ plural(m.churns.length, 'churn') }}
                </div>
              </td>
              <td class="r mono" data-label="Days bonded">
                <span
                  v-if="m.bondedDays"
                  v-tooltip="{ content: monthChurnsTip(m), html: true }"
                  class="usd-hover usd-hover--on"
                  tabindex="0"
                  >{{ Math.round(m.bondedDays) }}
                  <span class="dim">/ {{ m.days }}</span></span
                >
                <template v-else
                  >0 <span class="dim">/ {{ m.days }}</span></template
                >
              </td>
              <td class="r mono pos" data-label="Reward">
                <template v-if="m.reward"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ signed(m.reward) }}</template
                ><template v-else>-</template>
              </td>
              <td
                v-if="hasOperatorFees"
                class="r mono fee"
                data-label="Op. fee"
              >
                <template v-if="m.operatorFee"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ signed(m.operatorFee) }}</template
                ><template v-else>-</template>
              </td>
              <td class="r mono pending" data-label="Cost">
                <template v-if="m.cost >= 0.005"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ negAmt(m.cost) }}</template
                ><template v-else>-</template>
              </td>
              <td class="r mono hist-net" data-label="Net">
                <b v-if="m.status !== 'empty'" :class="{ neg: m.net < 0 }"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ signed(m.net) }}</b
                >
                <template v-else>-</template>
              </td>
              <td class="hist-status">
                <span class="status" :class="`status--${m.status}`">{{
                  monthLabel(m.status)
                }}</span>
                <div
                  v-if="m.status === 'projected'"
                  v-tooltip="
                    'Net so far, plus the days left at this month\'s daily earnings. Costs and refunds are not projected.'
                  "
                  class="small status-detail"
                >
                  <b class="mono" :class="{ neg: m.projected < 0 }"
                    >≈<RuneAsset
                      v-if="!isUsd"
                      height="0.75rem"
                      class="rune-ic rune-ic--sm"
                    />{{ signed(m.projected) }}</b
                  >
                  <span class="dim">by month end</span>
                </div>
                <div
                  v-else-if="m.status === 'partial'"
                  class="dim small status-detail"
                >
                  Data starts {{ dayMonth(m.from) }}
                </div>
                <div v-if="m.refund >= 0.005" class="dim small status-detail">
                  <span class="refund-amt mono">+{{ amt(m.refund) }}</span>
                  slash refunded
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <table v-else class="bp-table bp-table--history">
          <thead>
            <tr>
              <th>Churn</th>
              <th class="r">Duration</th>
              <th class="r">Bond</th>
              <th class="r">Reward</th>
              <th v-if="hasOperatorFees" class="r">Op. fee</th>
              <th class="r">Cost</th>
              <th class="r">Net</th>
              <th v-if="pf.hasYield" class="r">To wallet</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!historyRows.length">
              <td
                :colspan="7 + (hasOperatorFees ? 1 : 0) + (pf.hasYield ? 1 : 0)"
                class="empty"
              >
                {{
                  loading
                    ? 'Loading…'
                    : search
                      ? 'No churns match this search'
                      : 'No churns in this window'
                }}
              </td>
            </tr>
            <tr
              v-for="c in historyRows"
              :key="c.pending ? 'pending' : c.height"
              :class="{ 'pending-row': c.pending }"
            >
              <td class="hist-churn">
                <template v-if="c.pending">
                  <div class="pending strong">Pending</div>
                  <div class="dim small">
                    Since
                    {{ c.since ? dayMonth(c.since) + ' churn' : 'last churn' }}
                  </div>
                </template>
                <template v-else>
                  <nuxt-link class="clickable mono" :to="`/block/${c.height}`">
                    {{ c.height | number('0,0') }}
                  </nuxt-link>
                  <div class="dim small">{{ utcDate(c.date) }} UTC</div>
                </template>
              </td>
              <td
                v-tooltip="
                  c.pending ? 'Time since the last churn' : sessionRange(c)
                "
                class="r mono"
                :class="{ pending: c.pending }"
                data-label="Duration"
              >
                {{ c.pending ? churnRunning || '-' : duration(c.duration) }}
              </td>
              <td class="r mono" data-label="Bond">
                <span v-tooltip="otherUnitTip(c.bond, c)" class="usd-hover"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ amt(c.bond) }}</span
                >
              </td>
              <td class="r mono pos" data-label="Reward">
                <span v-tooltip="otherUnitTip(c.reward, c)" class="usd-hover"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ signed(c.reward) }}</span
                >
              </td>
              <td
                v-if="hasOperatorFees"
                class="r mono fee"
                data-label="Op. fee"
              >
                <span
                  v-tooltip="otherUnitTip(c.operatorFee, c)"
                  class="usd-hover"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ signed(c.operatorFee) }}</span
                >
              </td>
              <td class="r mono pending" data-label="Cost">
                <span
                  v-if="c.cost >= 0.005"
                  v-tooltip="otherUnitTip(-c.cost, c)"
                  class="usd-hover"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />-{{ amt(c.cost) }}</span
                >
                <template v-else>-</template>
              </td>
              <td class="r mono hist-net" data-label="Net">
                <b
                  v-tooltip="otherUnitTip(c.net, c)"
                  class="usd-hover"
                  :class="{ neg: c.net < 0 }"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ signed(c.net) }}</b
                >
              </td>
              <td
                v-if="pf.hasYield"
                class="r mono wallet"
                data-label="To wallet"
              >
                <span
                  v-if="!c.pending && c.toWallet >= 0.005"
                  v-tooltip="otherUnitTip(c.toWallet, c)"
                  class="usd-hover"
                  ><RuneAsset
                    v-if="!isUsd"
                    height="0.75rem"
                    class="rune-ic rune-ic--sm"
                  />{{ amt(c.toWallet) }}</span
                >
                <span v-else class="dim">-</span>
              </td>
              <td class="hist-status">
                <span class="status" :class="`status--${c.status.kind}`">{{
                  statusLabel(c.status)
                }}</span>
                <div class="dim small status-detail">
                  <span v-if="c.status.refund" class="refund-amt mono"
                    >+{{ amt(c.status.refund) }}</span
                  >
                  {{ statusDetail(c.status) }}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="bp-foot dim small">
        <info-icon class="bp-foot__icon" />
        <span v-if="byMonth">
          Estimated: a churn that runs across months is split by the days it
          spent in each.
        </span>
        <span v-else>
          Showing every churn available, from the last
          {{ dayCount(pf.window.days) }}. Older churns aren't loaded.
        </span>
      </div>
    </div>
  </page>
</template>

<script>
import { mapGetters } from 'vuex'
import moment from 'moment'
import { use } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import Copy from '~/components/Copy.vue'
import RuneAsset from '~/components/RuneAsset.vue'
import {
  buildBondPortfolio,
  earningsSeries,
  runePriceAt,
  bondApr,
  nodeApr,
  operatorNodeApr,
  portfolioInUsd,
  avgEarningPrice,
  labelledBars,
  monthlyEarnings,
} from '~/utils/bondChurns'
import calendarIcon from '~/assets/images/calendar.svg?inline'
import searchIcon from '~/assets/images/search.svg?inline'
import downloadIcon from '~/assets/images/file-download.svg?inline'
import infoIcon from '~/assets/images/info.svg?inline'
import clockIcon from '~/assets/images/clock.svg?inline'
import { markFeatureSeen } from '~/utils/newFeatures'
import { addressBonds, rememberBond } from '~/utils/bondLookup'

use([SVGRenderer, BarChart, LineChart, GridComponent, TooltipComponent])

const NODE_COLORS = [
  '#2cbe8c',
  '#5b9cf6',
  '#a78bfa',
  '#f472b6',
  '#f59e0b',
  '#22d3ee',
  '#ef4444',
  '#84cc16',
]
// ᚱ glyph for HTML popovers (chart tooltip, stat explainers)
const RUNE_SVG =
  '<svg viewBox="0 0 15.859 30.71" style="height:0.72em;width:auto;' +
  'fill:currentColor;margin-right:2px;vertical-align:-0.05em;opacity:.85">' +
  '<polygon points="3.865 30.71 0 30.71 0 0 3.865 0 13.758 5.587 13.758 ' +
  '9.809 10.23 15.859 15.859 30.71 11.742 30.71 6.155 15.649 10.482 8.129 ' +
  '3.865 4.39 3.865 30.71"/></svg>'

const C = {
  reward: '#2cbe8c',
  fee: '#5b9cf6',
  cost: '#f59e0b',
  cumulative: '#c4b5fd',
  refund: '#e0559a', // same as $refund
}

export default {
  components: {
    VChart,
    Copy,
    RuneAsset,
    calendarIcon,
    searchIcon,
    downloadIcon,
    infoIcon,
    clockIcon,
  },
  data() {
    return {
      churns: null,
      networkChurns: null,
      priceHistory: null,
      // what amounts are shown in: 'rune' | 'usd'
      unit: 'rune',
      loading: true,
      error: false,
      chartNode: null,
      expanded: {},
      // churn history grouped by calendar month
      byMonth: false,
      search: '',
      sort: 'latest',
      // Bond by node: default = bond, largest first (the portfolio order)
      nodeSort: { key: 'bond', dir: 'desc' },
      narrow: false,
      chartWidth: 0,
      now: Date.now(),
      sortOptions: [
        { value: 'latest', label: 'latest churn' },
        { value: 'oldest', label: 'oldest churn' },
        { value: 'net', label: 'highest net' },
        { value: 'cost', label: 'highest cost' },
      ],
    }
  },
  head() {
    return {
      title: `THORChain Network Explorer | ${(this.address || '').slice(-4)} - Bond portfolio`,
    }
  },
  computed: {
    ...mapGetters({ runePrice: 'getRunePrice', nodesData: 'getNodesData' }),
    address() {
      return this.$route.params.address
    },
    // the portfolio as shown: every amount in the selected unit
    pf() {
      return this.isUsd
        ? portfolioInUsd(this.runePf, +this.runePrice, this.priceHistory)
        : this.runePf
    },
    usdReady() {
      return +this.runePrice > 0 && !!this.priceHistory?.length
    },
    // what the USD monthly earning was converted at; not shown in RUNE
    avgRunePrice() {
      return this.isUsd
        ? avgEarningPrice(this.runePf, +this.runePrice, this.priceHistory)
        : null
    },
    isUsd() {
      return this.unit === 'usd' && this.usdReady
    },
    runeSvg() {
      return this.isUsd ? '' : RUNE_SVG
    },
    // always in RUNE: APRs and the CSV come from this one
    runePf() {
      return buildBondPortfolio({
        address: this.address,
        churns: this.churns,
        nodes: this.nodesData,
        networkChurns: this.networkChurns,
      })
    },
    // time since the pending period started, e.g. "21d 10h"
    churnRunning() {
      const since = this.pf.pending?.since
      if (!since || this.now < since) return ''
      return this.duration(this.now - since)
    },
    apr() {
      return this.loading ? null : bondApr(this.runePf, this.now)
    },
    // Earnings chart skeleton: a fixed, plausible shape (bar heights in % of
    // the area above / below the zero line), last bar = the pending churn
    skBars() {
      const up = [14, 9, 46, 22, 8, 18, 78, 34, 92]
      const down = [0, 0, 0, 0, 0, 20, 6, 0, 45]
      const n = this.narrow ? 6 : 9
      return up.slice(-n).map((u, i) => ({ up: u, down: down.slice(-n)[i] }))
    },
    // cumulative line over the skeleton, in a 0-100 box (y down)
    skLinePoints() {
      const bars = this.skBars
      let total = 0
      const cum = bars.map((b) => (total += b.up - b.down * 0.6))
      const max = cum[cum.length - 1] || 1
      return cum
        .map((v, i) => {
          const x = ((i + 0.5) / bars.length) * 100
          const y = 80 - (v / max) * 62
          return `${x.toFixed(2)},${y.toFixed(2)}`
        })
        .join(' ')
    },
    nodeColumns() {
      return [
        { key: 'node', label: 'Node · churn', sortable: true },
        { key: 'role', label: 'Role · event', sortable: true },
        { key: 'bond', label: 'Bond', right: true, sortable: true },
        {
          key: 'earned',
          label: `Earned · ${this.pf.window.days}d`,
          right: true,
          sortable: true,
        },
        { key: 'cost', label: 'Cost', right: true, sortable: true },
        { key: 'net', label: 'Net', right: true, sortable: true },
        { key: 'apr', label: 'Node APR', right: true, sortable: true },
      ]
    },
    // Nodes left behind (no bond, not operated) are not listed. Their past
    // earnings still count in the totals, the chart and the churn history.
    currentNodes() {
      return this.pf.nodes.filter((n) => n.current)
    },
    leftNodes() {
      const left = this.pf.nodes.filter((n) => !n.current)
      return {
        count: left.length,
        net: left.reduce((s, n) => s + n.net, 0),
      }
    },
    nodeAprMap() {
      return Object.fromEntries(
        this.runePf.nodes.map((n) => [n.node, nodeApr(n, this.now)])
      )
    },
    // Expanded churn rows follow their node, so sorting only moves nodes.
    sortedNodes() {
      const { key, dir } = this.nodeSort
      const sign = dir === 'asc' ? 1 : -1
      const val = (n) => {
        if (key === 'node') return this.tail(n.node) // as shown
        if (key === 'role') return n.role || ''
        if (key === 'apr') return this.nodeAprMap[n.node]?.apr ?? null
        return n[key] ?? 0
      }
      // ties keep the portfolio order (bond, then earnings)
      return this.currentNodes
        .map((n, i) => ({ n, i }))
        .sort((a, b) => {
          const x = val(a.n)
          const y = val(b.n)
          // unknown values go last either way
          if ((x == null) !== (y == null)) return x == null ? 1 : -1
          const c = typeof x === 'string' ? x.localeCompare(y) : x - y
          return c ? c * sign : a.i - b.i
        })
        .map(({ n }) => n)
    },
    // Operators bond little and earn mostly operator fees, so their own-bond
    // APR says little: show the APR of the nodes they run instead.
    nodeAprs() {
      if (this.loading || !this.pf.roles.operator) return null
      return operatorNodeApr(this.runePf, this.now)
    },
    // the days the APR really covers, which can be shorter than the window
    // (e.g. a node that started earning later, or time without any bond)
    aprTitle() {
      const name = this.nodeAprs ? 'Node APR' : 'APR'
      const days = (this.nodeAprs ?? this.apr)?.spanDays
      return days ? `${name} · ${this.dayCount(days)}` : name
    },
    headlineApr() {
      if (this.nodeAprs) return this.nodeAprs.apr
      return this.apr ? this.apr.net : null
    },
    nodeAprExplainer() {
      const o = this.nodeAprs
      const mono = "font-family:'Roboto Mono',monospace"
      const total = this.dayCount(o.spanDays)
      // a node that started earning later covers fewer days: say so
      const period = (n) =>
        this.dayCount(n.spanDays) === total
          ? ''
          : ` · ${this.dayCount(n.spanDays)}`
      const rows = o.nodes.map((n) => ({
        label:
          `<span style="${mono}">${this.tail(n.node)}</span>` +
          ` <span style="font-size:11px">· ${this.runeSvg}${this.compact(this.atSpot(n.totalBond))}${period(n)}</span>`,
        value: this.fmtPct(n.apr, 1) + (n.estimated ? '*' : ''),
      }))
      if (o.nodes.length > 1) {
        rows.push(
          { divider: true },
          {
            label: 'Average, by node bond',
            value: this.fmtPct(o.apr, 1),
            bold: true,
            color: 'var(--green)',
          }
        )
      }
      const notes = [
        'Node rewards ÷ node bond, annualised without compounding. Includes the current churn.',
        `From ${this.dayMonth(o.since)}, the first churn with rewards in the data, until now.`,
      ]
      if (o.estimated) {
        notes.push(
          "* This address had almost no bond in the node for some churns, so those are estimated from its operator fee at today's fee rate."
        )
      }
      return this.popHtml({
        title: this.aprTitle,
        sub: 'Nodes this address operates',
        rows,
        notes,
      })
    },
    // Popover HTML: only fixed text and numbers we format ourselves go in here
    aprExplainer() {
      const a = this.apr
      const pct = (v) => this.fmtPct(v, 1)
      const rows = a
        ? [
            {
              label: 'Net, after costs',
              value: pct(a.net),
              color: a.net < 0 ? 'var(--red)' : 'var(--green)',
              bold: true,
            },
            { label: 'Before costs', value: pct(a.gross) },
            { label: 'Bond rewards only', value: pct(a.rewardsOnly) },
            { divider: true },
            {
              label: 'Time-weighted avg bond',
              value: this.amt(this.atSpot(a.avgBond), '0,0'),
              rune: true,
            },
            {
              label: 'Period',
              value: `${this.dayMonth(a.since)} – ${a.until ? this.dayMonth(a.until) : 'now'} · ${this.dayCount(a.spanDays)}`,
            },
          ]
        : []
      const notes = [
        'Simple, not compounded. Earnings include the current churn.',
        'Each bond level counts for the days it was held, so bond added or removed mid-window only weighs for the time it was bonded. Time without any bond is left out.',
      ]
      if (a && this.hasOperatorFees) {
        notes.push(
          "Operator fees come from other providers' bond, so they lift the APR above what this bond earns on its own."
        )
      }
      if (!a)
        notes.unshift(
          'Needs a completed churn to know how long the bond has been earning.'
        )
      return this.popHtml({
        title: this.aprTitle,
        rows,
        notes,
      })
    },
    costsExplainer() {
      const p = this.pf
      const completed = p.completed.cost
      const current = p.pending?.cost ?? 0
      const neg = (v) => this.negAmt(v, this.amt(0))
      const rows = [
        {
          label: 'Completed churns',
          value: neg(completed),
          rune: true,
          color: completed >= 0.005 ? 'var(--red)' : null,
        },
        p.pending
          ? {
              label: 'Current churn',
              value: neg(current),
              rune: true,
              color: current >= 0.005 ? 'var(--red)' : null,
            }
          : null,
        p.costs.refund >= 0.005
          ? {
              label: 'Slash refunded',
              value: this.signed(p.costs.refund),
              rune: true,
              color: C.refund,
            }
          : null,
        { divider: true },
        {
          label: 'Total',
          value: neg(p.costs.paid),
          rune: true,
          bold: true,
          color: p.costs.paid >= 0.005 ? 'var(--red)' : null,
        },
        {
          label: 'Share of earnings',
          value:
            this.fmtPct(p.costs.shareOfEarnings, 1) +
            (p.completed.earned > 0
              ? ` <span style="color:var(--font-color)">· usually ${this.fmtPct(p.costs.completedShare, 1)}</span>`
              : ''),
        },
      ].filter(Boolean)
      const bullets = [
        '<b>Bond slash</b>: a vault the node signs for sends funds it should not, or fails an outbound the network then covers. Slashed at more than the value lost.',
        '<b>Misbehaviour</b>, e.g. signing a bad transaction.',
        '<b>Fees</b> charged to the bond: small amounts.',
      ]
      const notes = [
        'Slash points from missed observations or blocks cut <i>rewards</i>, not bond, so they show as lower rewards rather than here.',
        'The data does not split costs by cause; the node page shows its slash points.',
      ]
      if (p.pending?.topCost && current >= 1) {
        notes.unshift(
          `Most of the current churn's cost is on <span style="font-family:'Roboto Mono',monospace">${this.tail(p.pending.topCost.node)}</span> (<span style="white-space:nowrap">${this.runeSvg}${this.amt(p.pending.topCost.cost, '0,0')}</span>).`
        )
      }
      return this.popHtml({
        title: 'Costs paid',
        sub: 'Taken from the bond',
        rows,
        bulletsTitle: 'What it can be',
        bullets,
        notes,
      })
    },
    // distinct payout rates of the nodes listed
    yieldRates() {
      return [...new Set(this.currentNodes.map((n) => n.yieldRate))]
    },
    yieldExplainer() {
      return this.popHtml({
        title: 'Bond yield',
        sub: 'Getting rewards without unbonding',
        bullets: [
          'A bond provider can have a share of their reward sent to their wallet at every churn. The rest is added to the bond.',
          'The rate is set per node. 100% means the bond does not grow from rewards.',
          ...(this.hasOperatorFees
            ? [
                'Operator fees always go to the wallet at the churn, whatever the rate.',
              ]
            : []),
        ],
      })
    },
    // provider-only addresses never earn operator fees: hide them when 0
    hasOperatorFees() {
      return this.runePf.earned.operatorFee >= 0.005
    },
    loadingText() {
      return this.loading ? '…' : ''
    },
    avatarText() {
      const { operator, provider } = this.pf.roles
      if (operator && !provider) return 'OP'
      return 'BP'
    },
    feeLabel() {
      const f = this.pf.operatorFees
      const p = (v) => this.fmtPct(v, 2)
      return f.length === 1 ? p(f[0]) : `${p(f[0])}–${p(f[f.length - 1])}`
    },
    colorByNode() {
      const m = {}
      this.currentNodes.forEach(
        (n, i) => (m[n.node] = NODE_COLORS[i % NODE_COLORS.length])
      )
      return m
    },
    series() {
      return earningsSeries(this.pf, this.chartNode)
    },
    chartOption() {
      const bars = this.series
      // fade pending bars via color alpha so their labels stay readable
      const fade = (color, b) => ({ color: b.pending ? `${color}8c` : color })
      const labels = bars.map((b) =>
        b.pending
          ? 'Pending\nnow'
          : `${moment.utc(b.date).format('MMM DD')}\n${this.$options.filters.number(b.height, '0,0')}`
      )
      const fmt = this.compact
      const axes = this.chartAxes(bars)
      // Width per bar decides how many labels fit (wrap padding + grid margins
      // taken off). A long period has 40+ bars: dates are thinned out and lose
      // the block number, which the tooltip has.
      const slot =
        Math.max(1, (this.chartWidth || 1100) - (this.narrow ? 80 : 72)) /
        bars.length
      const last = bars.length - 1
      const dateOnly = this.narrow || slot < 72
      const dateStep = Math.ceil((dateOnly ? 60 : 72) / slot)
      const valueGap = Math.ceil(46 / slot)
      const earnedLabels = labelledBars(
        bars.map((b) => b.earned),
        valueGap
      )
      const costLabels = labelledBars(
        bars.map((b) => b.cost),
        valueGap
      )
      return {
        // explicit margins: containLabel reserves room for the hidden y axes'
        // labels on the left and pushes the plot off-centre
        grid: {
          // wide enough for half of the first and last date
          left: this.narrow ? 28 : 24,
          right: this.narrow ? 28 : 24,
          top: 32,
          bottom: dateOnly ? 28 : 48,
          containLabel: false,
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          padding: 0,
          borderWidth: 0,
          // theme colours from the page's CSS variables (echarts sets inline
          // colours, so these need !important)
          extraCssText:
            'background: var(--card-bg-color) !important;' +
            'border: 1px solid var(--border-color) !important;' +
            'border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.35);',
          formatter: (items) => this.chartTooltip(bars, items[0].dataIndex),
        },
        xAxis: {
          type: 'category',
          data: labels,
          axisTick: { show: false },
          axisLine: { lineStyle: { color: '#3a4249' } },
          axisLabel: {
            // thinned out to what fits, but always the last (Pending) label
            interval: (i) =>
              i === last || (i % dateStep === 0 && last - i >= dateStep),
            lineHeight: 16,
            formatter: (v) => {
              const [a, b] = v.split('\n')
              if (dateOnly) return a === 'Pending' ? `{p|${a}}` : `{d|${a}}`
              return a === 'Pending'
                ? `{p|${a}}\n{s|${b}}`
                : `{d|${a}}\n{s|${b}}`
            },
            rich: {
              d: { fontWeight: 600, fontSize: 12 },
              p: { fontWeight: 600, fontSize: 12, color: C.cost },
              s: { fontSize: 10, color: '#7d8c92', fontFamily: 'Roboto Mono' },
            },
          },
        },
        yAxis: [
          { type: 'value', show: false, ...axes.bars },
          { type: 'value', show: false, ...axes.line },
        ],
        series: [
          {
            name: 'Bond reward',
            type: 'bar',
            stack: 'e',
            barMaxWidth: 44,
            data: bars.map((b) => ({
              value: b.reward,
              itemStyle: fade(C.reward, b),
            })),
          },
          {
            name: 'Operator fee',
            type: 'bar',
            stack: 'e',
            data: bars.map((b) => ({
              value: b.operatorFee,
              itemStyle: fade(C.fee, b),
            })),
            label: {
              show: true,
              position: 'top',
              fontFamily: 'Roboto Mono',
              textBorderWidth: 0,
              textShadowBlur: 0,
              fontSize: 11,
              color: '#e6e6e6',
              formatter: (p) =>
                earnedLabels.has(p.dataIndex)
                  ? fmt(bars[p.dataIndex].earned)
                  : '',
            },
          },
          {
            name: 'Cost',
            type: 'bar',
            stack: 'e',
            data: bars.map((b) => ({
              value: -b.cost,
              itemStyle: fade(C.cost, b),
            })),
            label: {
              show: true,
              position: 'bottom',
              color: C.cost,
              fontFamily: 'Roboto Mono',
              textBorderWidth: 0,
              textShadowBlur: 0,
              fontSize: 11,
              // hide labels for negligible costs
              formatter: (p) =>
                bars[p.dataIndex].cost >= 1 && costLabels.has(p.dataIndex)
                  ? `-${fmt(bars[p.dataIndex].cost)}`
                  : '',
            },
          },
          {
            name: 'Cumulative net',
            type: 'line',
            yAxisIndex: 1,
            smooth: 0.25,
            z: 5,
            symbol: 'circle',
            symbolSize: slot < 40 ? 4 : 6,
            lineStyle: { width: 2, color: C.cumulative },
            itemStyle: { color: C.cumulative },
            data: bars.map((b) => ({
              value: b.cumulative,
              // hollow marker on the pending point: not paid out yet
              itemStyle: b.pending
                ? {
                    color: '#0d0f12',
                    borderColor: C.cumulative,
                    borderWidth: 2,
                  }
                : undefined,
            })),
          },
        ],
      }
    },
    monthRows() {
      return monthlyEarnings(this.pf)
    },
    historyRows() {
      let rows = this.pf.history
      const q = this.search.toLowerCase().replace(/,/g, '')
      if (q) {
        rows = rows.filter(
          (c) =>
            String(c.height).includes(q) ||
            this.utcDate(c.date).toLowerCase().includes(q) ||
            moment.utc(c.date).format('YYYY-MM-DD').includes(q)
        )
      }
      const by = {
        latest: (a, b) => b.height - a.height,
        oldest: (a, b) => a.height - b.height,
        net: (a, b) => b.net - a.net,
        cost: (a, b) => b.cost - a.cost,
      }[this.sort]
      rows = [...rows].sort(by)
      return this.pf.pending && !q ? [this.pf.pending, ...rows] : rows
    },
  },
  watch: {
    address() {
      this.expanded = {}
      this.chartNode = null
      this.fetchChurns()
    },
  },
  mounted() {
    markFeatureSeen('bond-portfolio')
    // "Recently viewed" on /bond, once the node list has the figures
    this.$watch(
      () => [this.address, this.nodesData],
      ([address, nodes]) => {
        const bonds = addressBonds(nodes, address)
        if (bonds) rememberBond({ address, ...bonds })
      },
      { immediate: true }
    )
    this.fetchChurns()
    this.onResize()
    window.addEventListener('resize', this.onResize)
    this.clock = setInterval(() => (this.now = Date.now()), 60000)
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.onResize)
    clearInterval(this.clock)
  },
  methods: {
    onResize() {
      this.narrow = window.innerWidth < 640
      this.chartWidth = this.$refs.chartWrap?.clientWidth ?? 0
    },
    async fetchChurns() {
      const address = this.address
      this.loading = true
      this.error = false
      this.churns = null
      this.loadPriceHistory()
      this.loadNetworkChurns()
      try {
        const { data } = await this.$api.getBondChurns(address)
        if (address === this.address) this.churns = data
      } catch (e) {
        console.error('bond churns fetch failed', e)
        if (address === this.address) this.error = true
      } finally {
        if (address === this.address) this.loading = false
      }
    },
    // daily RUNE price for the USD popovers; failure only drops the popovers.
    // 400 days is Midgard's maximum, so it covers every churn returned
    async loadPriceHistory() {
      if (this.priceHistory) return
      try {
        const { data } = await this.$api.getRuneHistory(400)
        this.priceHistory = data?.intervals ?? null
      } catch (e) {
        console.warn('rune price history fetch failed', e)
      }
    },
    // dates when sessions close and the current one opened; without it only
    // the newest duration and the running timer are missing
    async loadNetworkChurns() {
      try {
        const { data } = await this.$api.getNetworkChurns()
        this.networkChurns = data
      } catch (e) {
        console.warn('network churns fetch failed', e)
      }
    },
    // RUNE price for a churn row: the day it was paid out (the closing churn),
    // or today's for the pending churn
    rowPrice(c) {
      if (c.pending) return this.runePrice || null
      return runePriceAt(this.priceHistory, c.endDate ?? c.date)
    },
    // Churn history hover: the amount in the unit that isn't shown, and the
    // price that links the two
    otherUnitTip(shown, c) {
      const price = this.rowPrice(c)
      if (!price || shown == null) return null
      const { number, currency } = this.$options.filters
      const v = Math.abs(this.isUsd ? shown / price : shown * price)
      const text = this.isUsd
        ? `${number(v < 1e-6 ? 0 : v, '0,0.00')} RUNE`
        : currency(v, '$', v < 100 ? 2 : 0)
      const at = c.pending
        ? `at today's RUNE price $${price.toFixed(4)}`
        : `RUNE $${price.toFixed(4)} on ${this.dayMonth(c.endDate ?? c.date)}`
      return `${this.isUsd ? '' : '≈ '}${shown < 0 ? '-' : ''}${text} · ${at}`
    },
    // a RUNE amount as of now, in the selected unit
    atSpot(rune) {
      return this.isUsd ? rune * this.runePrice : rune
    },
    // Structured HTML for stat popovers: title, a table of right-aligned
    // figures, optional bullets and small notes. Fixed text and our own
    // formatted numbers only.
    popHtml({ title, sub, rows = [], bulletsTitle, bullets = [], notes = [] }) {
      const mono =
        "font-family:'Roboto Mono',monospace;font-variant-numeric:tabular-nums;white-space:nowrap"
      const rowHtml = (r) =>
        r.divider
          ? '<tr><td colspan="2" style="padding:4px 0"><div style="border-top:1px solid var(--border-color)"></div></td></tr>'
          : '<tr>' +
            `<td style="padding:2px 14px 2px 0;color:${r.bold ? 'var(--sec-font-color)' : 'var(--font-color)'};${r.bold ? 'font-weight:600' : ''}">${r.label}</td>` +
            `<td style="padding:2px 0;text-align:right;${mono};${r.bold ? 'font-weight:700;' : ''}color:${r.color || 'var(--sec-font-color)'}">${r.rune ? this.runeSvg : ''}${r.value}</td>` +
            '</tr>'
      return (
        '<div style="font-size:12px;line-height:1.4;min-width:240px">' +
        `<div style="font-weight:600;font-size:13px;color:var(--sec-font-color)">${title}</div>` +
        (sub
          ? `<div style="font-size:11px;color:var(--font-color)">${sub}</div>`
          : '') +
        (rows.length
          ? `<table style="width:100%;border-collapse:collapse;margin-top:8px">${rows.map(rowHtml).join('')}</table>`
          : '') +
        (bullets.length
          ? '<div style="border-top:1px solid var(--border-color);margin:8px 0 6px"></div>' +
            (bulletsTitle
              ? `<div style="font-size:10px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--font-color);margin-bottom:4px">${bulletsTitle}</div>`
              : '') +
            '<ul style="margin:0;padding-left:16px;font-size:11px;line-height:1.4">' +
            bullets
              .map((b) => `<li style="margin:2px 0;font-size:11px">${b}</li>`)
              .join('') +
            '</ul>'
          : '') +
        (notes.length
          ? '<div style="border-top:1px solid var(--border-color);margin:8px 0 6px"></div>' +
            notes
              .map(
                (n) =>
                  `<div style="font-size:11px;color:var(--font-color);margin-top:4px">${n}</div>`
              )
              .join('')
          : '') +
        '</div>'
      )
    },
    // HTML for the earnings chart tooltip. Only numbers and dates we format
    // ourselves go in here (echarts renders it as HTML).
    chartTooltip(bars, i) {
      const b = bars[i]
      const num = (v) => this.$options.filters.number(v, '0,0')
      const rune = this.runeSvg
      const amount = (text, color) =>
        `<span style="color:${color};font-family:'Roboto Mono',monospace;` +
        `font-variant-numeric:tabular-nums;white-space:nowrap">${rune}${text}</span>`
      const swatch = (color, line) =>
        `<i style="display:inline-block;width:${line ? 12 : 8}px;` +
        `height:${line ? 2 : 8}px;border-radius:2px;background:${color};` +
        'margin-right:8px;vertical-align:middle"></i>'
      const row = (label, value, color, sw, line) =>
        '<tr><td style="padding:3px 16px 3px 0;color:var(--font-color)">' +
        `${swatch(sw, line)}${label}</td>` +
        `<td style="padding:3px 0;text-align:right">${amount(value, color)}</td></tr>`

      const title = b.pending ? 'Pending churn' : `Block ${num(b.height)}`
      const sub = b.pending
        ? `accruing${this.churnRunning ? ' · ' + this.churnRunning : ''} · paid at the next churn`
        : this.sessionRange(b) +
          (b.endDate ? ` · ${this.duration(b.endDate - b.date)}` : '')
      const rows = [
        row('Bond reward', `+${this.amt(b.reward)}`, C.reward, C.reward),
        this.hasOperatorFees
          ? row('Operator fee', `+${this.amt(b.operatorFee)}`, C.fee, C.fee)
          : '',
        row(
          'Cost',
          this.negAmt(b.cost, this.amt(0)),
          b.cost >= 0.005 ? 'var(--red)' : 'var(--font-color)',
          C.cost
        ),
        b.refund >= 0.005
          ? row('Slash refunded', this.signed(b.refund), C.refund, C.refund)
          : '',
      ].join('')
      const netColor = b.net < 0 ? 'var(--red)' : 'var(--sec-font-color)'
      return (
        '<div style="padding:10px 12px;min-width:220px;font-size:12px;' +
        'color:var(--sec-font-color);line-height:1.35">' +
        `<div style="font-weight:600;font-size:13px${b.pending ? ';color:' + C.cost : ''}">${title}</div>` +
        `<div style="color:var(--font-color);font-size:11px;margin-bottom:6px">${sub}</div>` +
        `<table style="width:100%;border-collapse:collapse">${rows}</table>` +
        '<div style="border-top:1px solid var(--border-color);margin:6px 0"></div>' +
        '<table style="width:100%;border-collapse:collapse"><tr>' +
        '<td style="padding:2px 16px 2px 0;font-weight:600">Net</td>' +
        `<td style="text-align:right;font-weight:700">${amount(this.signed(b.net), netColor)}</td>` +
        '</tr>' +
        row(
          'Cumulative net',
          this.signed(b.cumulative),
          C.cumulative,
          C.cumulative,
          true
        ) +
        '</table></div>'
      )
    },
    // Bounds for the bar axis (earned up, cost down) and the cumulative line
    // axis, with both zero lines at the same height so the line reads against
    // the bars' baseline.
    chartAxes(bars) {
      const barMax = Math.max(0, ...bars.map((b) => b.earned)) * 1.18
      const cost = Math.max(0, ...bars.map((b) => b.cost))
      // a small cost still needs room for its label, or it lands on the dates
      const barMin = -Math.max(cost * 1.3, cost >= 1 ? cost + barMax * 0.08 : 0)
      // extra headroom keeps the line under the bar value labels
      const lineMax = Math.max(0, ...bars.map((b) => b.cumulative)) * 1.4
      const lineMin = Math.min(0, ...bars.map((b) => b.cumulative)) * 1.18
      const above = (max, min) => (max - min > 0 ? max / (max - min) : 1)
      // share of the height above zero: the axis that needs most room below wins
      const r = Math.min(above(barMax, barMin), above(lineMax, lineMin))
      const fit = (max, min) =>
        r > 0 && r < 1 && max > 0
          ? { max, min: Math.min(min, (-max * (1 - r)) / r) }
          : { max: max || 1, min }
      return { bars: fit(barMax, barMin), line: fit(lineMax, lineMin) }
    },
    nodeColor(node) {
      return this.colorByNode[node] ?? NODE_COLORS[0]
    },
    toggle(node) {
      this.$set(this.expanded, node, !this.expanded[node])
    },
    // Numbers start largest first, text A to Z; clicking again flips it.
    sortNodesBy(key) {
      if (this.nodeSort.key === key) {
        this.nodeSort = {
          key,
          dir: this.nodeSort.dir === 'asc' ? 'desc' : 'asc',
        }
      } else {
        this.nodeSort = {
          key,
          dir: key === 'node' || key === 'role' ? 'asc' : 'desc',
        }
      }
    },
    expandAll() {
      const e = {}
      this.currentNodes.forEach((n) => (e[n.node] = true))
      this.expanded = e
    },
    // Amounts from `pf`, i.e. in the selected unit: USD ones carry their "$",
    // RUNE ones get the ᚱ icon in the markup.
    //
    // numeral prints NaN for values small enough to stringify in exponent
    // form (e.g. 5e-7): dust below the last shown digit reads "<0.01"
    amt(v, format = '0,0.00') {
      const n = Number(v) || 0
      const $ = this.isUsd ? '$' : ''
      const min = format.includes('.00') ? 0.01 : 1
      if (n !== 0 && Math.abs(n) < min / 2) return `<${$}${min}`
      return $ + this.$options.filters.number(n, format)
    },
    signed(v) {
      if (v == null) return '-'
      const s = this.amt(Math.abs(v))
      if (s.startsWith('<')) return s
      return v < 0 ? `-${s}` : `+${s}`
    },
    // a cost (positive number) shown as a deduction; dust reads "<0.01"
    negAmt(v, zero = '-') {
      if (!(v > 0)) return zero
      const s = this.amt(v)
      return s.startsWith('<') ? s : `-${s}`
    },
    compact(v) {
      const a = Math.abs(v)
      const sign = (v < 0 ? '-' : '') + (this.isUsd ? '$' : '')
      if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(1)}M`
      if (a >= 1e3) return `${sign}${(a / 1e3).toFixed(1)}k`
      if (a >= 1) return `${sign}${Math.round(a)}`
      return `${sign}${a.toFixed(2)}`
    },
    fmtPct(v, digits = 2) {
      if (v > 0 && v < 0.0001) return '<0.01%'
      return `${((v || 0) * 100).toFixed(digits)}%`
    },
    // a payout rate: 100%, 72%, 12.5%
    ratePct(v) {
      return `${+(v * 100).toFixed(2)}%`
    },
    // THORNames as they are, addresses by their last characters
    shortTarget(t) {
      return t.length > 20 ? `…${t.slice(-6)}` : t
    },
    pct(v) {
      return `${(v || 0) * 100}%`
    },
    tail(addr) {
      return addr ? `…${addr.slice(-6)}` : ''
    },
    plural(n, word) {
      return n === 1 ? word : `${word}s`
    },
    dayMonth(ms) {
      return ms ? moment.utc(ms).format('MMM DD') : '-'
    },
    monthName(ms) {
      return moment.utc(ms).format('MMM YYYY')
    },
    // the churns behind a month's bonded days, each with its time in the month
    monthChurnsTip(m) {
      const small = (t) => `<span style="font-size:11px">${t}</span>`
      const rows = m.churns.map((c) => {
        const name = c.pending
          ? 'Pending'
          : this.$options.filters.number(c.height, '0,0')
        const range = `${this.dayMonth(c.from)} – ${c.pending ? 'now' : this.dayMonth(c.to)}`
        // under a minute off is the same churn length
        const whole = c.duration - c.bonded < 60000
        return {
          label: `<b style="color:var(--sec-font-color)">${name}</b> ${small(`· ${range}`)}`,
          value:
            this.duration(c.bonded) +
            (whole
              ? ''
              : ` <span style="color:var(--font-color);font-size:11px">of ${this.duration(c.duration)}</span>`),
          color: c.pending ? 'var(--warning-color)' : null,
        }
      })
      const total = m.bondedDays * 86400000
      const rest = total - m.churns.reduce((s, c) => s + c.bonded, 0)
      if (rest >= 60000) {
        rows.push({
          label: 'Churns without activity',
          value: this.duration(rest),
        })
      }
      rows.push(
        { divider: true },
        { label: 'Total bonded', value: this.duration(total), bold: true }
      )
      return this.popHtml({
        title: `${this.monthName(m.start)} · ${m.churns.length} ${this.plural(m.churns.length, 'churn')}`,
        sub: 'Time bonded this month, by churn',
        rows,
        notes: m.churns.some((c) => c.duration - c.bonded >= 60000)
          ? ['“of” is the full length of a churn not entirely in this month.']
          : [],
      })
    },
    monthLabel(status) {
      return {
        projected: 'Projected',
        current: 'So far',
        empty: 'No bond',
        partial: 'Partial',
        complete: 'Complete',
      }[status]
    },
    utcDate(ms) {
      return ms ? moment.utc(ms).format('MMM DD, HH:mm') : ''
    },
    nodeAprTip(n) {
      const a = this.nodeAprMap[n.node]
      const how = a.estimated ? " Estimated with today's operator fee." : ''
      return `Node rewards ÷ node bond, annualised without compounding, counted from ${this.dayMonth(a.since)}.${how}`
    },
    nodeDetailRows(n) {
      return n.pending ? [n.pending, ...n.churns] : n.churns
    },
    nodeStatusLabel(kind) {
      return {
        pending: 'Pending',
        unbonded: 'Unbonded',
        'high-cost': 'High cost',
        compounded: 'Compounded',
        'paid-out': 'Paid to wallet',
        'part-paid-out': 'Part to wallet',
        bonded: 'Bonded',
        refunded: 'Slash refunded',
        'operator-fee': 'Fee to wallet',
        'no-reward': 'Out of churn',
      }[kind]
    },
    // bond added / returned and reward paid out in this churn, e.g.
    // "+475.0k in", "-12 out", "13.5k to wallet"
    bondMove(c) {
      const parts = []
      if (c.paid > 0) parts.push(`+${this.compact(c.paid)} in`)
      if (c.returned > 0) parts.push(`-${this.compact(c.returned)} out`)
      if (c.payout > 0) parts.push(`${this.compact(c.payout)} to wallet`)
      return parts.join(' · ')
    },
    dayCount(days) {
      const n = Math.max(1, Math.round(days))
      return `${n} ${this.plural(n, 'day')}`
    },
    // a churn opens the session; the next churn closes it and pays it out
    sessionRange(c) {
      return c.endDate
        ? `${this.utcDate(c.date)} → ${this.utcDate(c.endDate)} UTC`
        : `From ${this.utcDate(c.date)} UTC`
    },
    duration(ms) {
      if (ms == null || ms < 0) return '-'
      const mins = Math.floor(ms / 60000)
      const d = Math.floor(mins / 1440)
      const h = Math.floor((mins % 1440) / 60)
      return d ? `${d}d ${h}h` : `${h}h ${mins % 60}m`
    },
    statusLabel(s) {
      if (s.kind === 'paid-out') {
        return s.full ? 'Paid to wallet' : 'Part to wallet'
      }
      return {
        pending: 'Pending',
        moved: 'Bond moved',
        'high-cost': 'High cost',
        compounded: 'Compounded',
        refunded: 'Slash refunded',
        'operator-fee': 'Fee to wallet',
        'no-reward': 'Out of churn',
      }[s.kind]
    },
    // follows the highlighted refund amount, when there is one
    statusDetail(s) {
      const detail = this.statusText(s)
      return s.refund && s.kind !== 'refunded'
        ? `slash refunded · ${detail}`
        : detail
    },
    statusText(s) {
      if (s.kind === 'refunded') {
        const topUp =
          s.toppedUp > 0 ? ` · +${this.amt(s.toppedUp)} topped up` : ''
        return `back in bond${topUp}`
      }
      if (s.kind === 'pending' || s.kind === 'high-cost') {
        return `Cost ${this.fmtPct(s.costShare, 1).replace('.0%', '%')} of earnings`
      }
      if (s.kind === 'moved')
        return `+${this.amt(s.paid)} in · -${this.amt(s.returned)} out`
      if (s.kind === 'paid-out') {
        return s.full
          ? 'Reward sent to wallet'
          : `+${this.amt(s.compounded)} added to bond`
      }
      if (s.kind === 'operator-fee') return 'Operator fee only, no bond reward'
      if (s.kind === 'no-reward' && !(s.toppedUp > 0)) {
        return 'Nothing earned, likely on standby'
      }
      return s.toppedUp > 0
        ? `+${this.amt(s.toppedUp)} topped up`
        : 'Reward added to bond'
    },
    downloadCsv() {
      if (this.byMonth) this.downloadMonthsCsv()
      else this.downloadChurnsCsv()
    },
    downloadMonthsCsv() {
      const f = (v) => (v ?? 0).toFixed(8)
      this.saveCsv(`bond-months-${this.address}.csv`, [
        [
          'month_utc',
          'status',
          'days_bonded',
          'days_in_month',
          'reward_rune',
          'operator_fee_rune',
          'cost_rune',
          'slash_refunded_rune',
          'net_rune',
          'projected_net_rune',
        ],
        // always in RUNE like the headers
        ...monthlyEarnings(this.runePf).map((m) => [
          moment.utc(m.start).format('YYYY-MM'),
          this.monthLabel(m.status),
          m.bondedDays.toFixed(2),
          m.days,
          f(m.reward),
          f(m.operatorFee),
          f(m.cost),
          f(m.refund),
          f(m.net),
          m.projected == null ? '' : f(m.projected),
        ]),
      ])
    },
    downloadChurnsCsv() {
      const head = [
        'height',
        'date_utc',
        'paid_out_utc',
        'duration_hours',
        'status',
        'bond_rune',
        'reward_rune',
        'operator_fee_rune',
        'cost_rune',
        'slash_refunded_rune',
        'net_rune',
        'bonded_in_rune',
        'returned_rune',
        'reward_to_wallet_rune',
        'total_to_wallet_rune',
      ]
      const f = (v) => (v ?? 0).toFixed(8)
      const csvDate = (ms) =>
        ms ? moment.utc(ms).format('YYYY-MM-DD HH:mm:ss') : ''
      // the rows as filtered and sorted, but always in RUNE like the headers
      const runeRows = new Map(this.runePf.history.map((c) => [c.height, c]))
      const rows = this.historyRows.map((c) =>
        c.pending ? this.runePf.pending : runeRows.get(c.height)
      )
      const lines = rows.map((c) => [
        c.pending ? 'pending' : c.height,
        csvDate(c.pending ? c.since : c.date),
        csvDate(c.endDate),
        (() => {
          const ms = !c.pending
            ? c.duration
            : c.since
              ? this.now - c.since
              : null
          return ms == null ? '' : (ms / 3600000).toFixed(2)
        })(),
        this.statusLabel(c.status),
        f(c.bond),
        f(c.reward),
        f(c.operatorFee),
        f(c.cost),
        f(c.refund),
        f(c.net),
        f(c.paid),
        f(c.returned),
        f(c.payout),
        // a pending churn has not paid anything out yet
        f(c.pending ? 0 : c.toWallet),
      ])
      this.saveCsv(`bond-churns-${this.address}.csv`, [head, ...lines])
    },
    saveCsv(name, rows) {
      const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], {
        type: 'text/csv',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      URL.revokeObjectURL(url)
    },
  },
}
</script>

<style lang="scss" scoped>
// rewards sent to the wallet (bond yield)
$wallet: #c084fc;
// bond given back after a wrong slash; its own colour, it is no earning
$refund: #e0559a;

.bond-page {
  padding: $space-16 $space-0;
  gap: $space-16 !important;
}

.mono {
  font-variant-numeric: tabular-nums;
}
.dim {
  color: var(--font-color);
}
.small {
  font-size: 0.78rem;
}
.strong {
  color: var(--sec-font-color);
  font-weight: 600;
}
.pos {
  color: var(--green);
}
.neg {
  color: var(--red);
}
.fee {
  color: #5b9cf6;
}
.refund-amt {
  color: $refund;
  background: color-mix(in srgb, $refund 14%, transparent);
  border-radius: $radius-sm;
  padding: 0 $space-4;
  font-weight: 700;
  white-space: nowrap;
}
.pending {
  color: var(--warning-color);
}
.empty {
  text-align: center;
  color: var(--font-color);
  padding: $space-24 !important;
}

.dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
  &--green {
    background: var(--green);
  }
  &--white {
    background: var(--sec-font-color);
  }
}

// title
.bp-title {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: $space-12;
  margin: $space-0 $space-8;

  h1 {
    font-size: 1.5rem;
    margin: $space-4 $space-0;
    color: var(--sec-font-color);
  }
  p {
    margin: 0;
    font-size: 0.875rem;
  }
}
.bp-crumbs {
  display: flex;
  gap: $space-8;
  font-size: 0.85rem;
  color: var(--sec-font-color);
}
.unit-toggle {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  background: var(--card-bg-color);

  button {
    appearance: none;
    border: 0;
    border-radius: 999px;
    padding: $space-4 $space-12;
    background: transparent;
    color: var(--font-color);
    font: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;

    &:hover:not(:disabled) {
      color: var(--sec-font-color);
    }
    &:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 1px;
    }
    &:disabled {
      cursor: not-allowed;
      opacity: 0.5;
    }
    &.active {
      background: color-mix(in srgb, var(--primary-color) 18%, transparent);
      color: var(--primary-color);
    }
  }
}
.unit-note {
  align-self: center;
}
.bp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
}
.bp-chip {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  border: 1px solid var(--border-color);
  border-radius: 999px;
  padding: $space-6 $space-14;
  font-size: 0.8rem;
  color: var(--font-color);
  b {
    color: var(--sec-font-color);
  }
  &__icon {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
}

// cards
.bp-card {
  border: 1px solid var(--border-color);
  border-radius: $radius-lg;
  background-color: var(--card-bg-color);
  margin: $space-0 $space-8;
  overflow: hidden;

  &__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: $space-12;
    padding: $space-16 $space-20;
  }
  &__title {
    font-weight: 600;
    font-size: 1rem;
    color: var(--sec-font-color);
  }
  &__title-row {
    display: flex;
    align-items: baseline;
    gap: $space-16;
    flex-wrap: wrap;
  }
}
.bp-pad {
  padding: $space-0 $space-20 $space-12;
}
.bp-head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: $space-8;
  align-items: center;
}
.bp-btn {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  color: var(--sec-font-color);
  padding: $space-8 $space-12;
  font-size: 0.85rem;
  cursor: pointer;
  &:hover:not(:disabled) {
    border-color: var(--green);
    color: var(--green);
  }
  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  &__icon {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
}
.bp-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $space-12;
  padding: $space-12 $space-20;
  color: var(--red);
}

// hero
.bp-hero {
  padding: $space-20;
  &__top {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: $space-12;
    margin-bottom: $space-16;
  }
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: $space-8;
    align-items: center;
  }
}
.bp-id {
  display: flex;
  align-items: center;
  gap: $space-14;
  min-width: 0;
  &__text {
    min-width: 0;
  }
  &__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-8;
    color: var(--sec-font-color);
    font-size: 1.05rem;
  }
  &__addr {
    display: flex;
    align-items: center;
    gap: $space-6;
    font-size: 0.78rem;
    margin-top: $space-4;
    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}
.bp-avatar {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: $radius-md;
  border: 1px solid color-mix(in srgb, var(--green) 50%, transparent);
  background: color-mix(in srgb, var(--green) 12%, transparent);
  color: var(--green);
  font-weight: 700;
  font-size: 0.85rem;
}
.role-badge {
  display: inline-flex;
  align-items: center;
  gap: $space-4;
  font-size: 0.72rem;
  font-weight: 600;
  padding: $space-2 $space-8;
  border-radius: 999px;
  .dot {
    width: 5px;
    height: 5px;
  }
  &.operator {
    color: var(--green);
    background: color-mix(in srgb, var(--green) 14%, transparent);
  }
  &.provider {
    color: #5b9cf6;
    background: color-mix(in srgb, #5b9cf6 14%, transparent);
  }
}
.bp-tag {
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-6 $space-12;
  font-size: 0.8rem;
  color: var(--sec-font-color);
}
.bp-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  border: 1px solid var(--border-color);
  border-radius: $radius-md;

  @media (max-width: 1100px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  @media (max-width: 600px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.rune-ic {
  margin-right: $space-4;
  ::v-deep svg {
    fill: currentColor;
    vertical-align: -0.1em;
  }
}
.rune-ic--sm {
  margin-right: 2px;
  opacity: 0.85;
}
// RUNE amounts with a USD popover
.usd-hover {
  cursor: help;
  border-bottom: 1px dotted transparent;
  &:hover {
    border-bottom-color: currentColor;
  }
  // always underlined: there is a popover to find
  &--on {
    border-bottom-color: var(--font-color);
  }
}
.bp-stat__info {
  width: 12px;
  height: 12px;
  margin-left: $space-4;
  vertical-align: -1px;
  fill: currentColor;
  cursor: help;
  opacity: 0.8;
}
.bp-stat {
  padding: $space-14 $space-16;
  border-right: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);
  min-width: 0;
  margin-bottom: -1px;
  &:last-child {
    border-right: none;
  }
  &__label {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  &__value {
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--sec-font-color);
    margin: $space-6 $space-0 $space-4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    &.pos {
      color: var(--green);
    }
    &.pending {
      color: var(--warning-color);
    }
    &.neg {
      color: var(--red);
    }

    // two tiles a row on phones: keep 7-digit amounts whole
    @media (max-width: 639px) {
      font-size: clamp(0.8rem, 3.7vw, 1.2rem);
    }
  }
  &__price {
    color: var(--primary-color);
    font-weight: 600;
  }

  &__sub {
    font-size: 0.78rem;
    color: var(--font-color);
  }
}

// pending
.bp-pending {
  border-color: color-mix(in srgb, var(--warning-color) 45%, transparent);
  background: color-mix(in srgb, var(--warning-color) 4%, var(--card-bg-color));
  &__head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: $space-8;
    padding: $space-14 $space-20;
    border-bottom: 1px solid
      color-mix(in srgb, var(--warning-color) 25%, transparent);
    font-size: 0.85rem;
  }
  &__title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: $space-10;
  }
  &__timer {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
    color: var(--sec-font-color);
    b {
      color: var(--warning-color);
    }
  }
  &__icon {
    width: 14px;
    height: 14px;
    color: var(--warning-color);
  }
  &__tiles {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    &--3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    @media (max-width: 800px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  &__tile {
    padding: $space-14 $space-20;
    border-right: 1px solid
      color-mix(in srgb, var(--warning-color) 18%, transparent);
    border-bottom: 1px solid
      color-mix(in srgb, var(--warning-color) 18%, transparent);
    margin-bottom: -1px;
    min-width: 0;
    &:last-child {
      border-right: none;
    }
    @media (max-width: 800px) {
      &:nth-child(2n) {
        border-right: none;
      }
    }
    .bp-stat__value.fee {
      color: #5b9cf6;
    }
  }
}
.yield-title {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
}
.yield-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}
.yield-tile {
  padding: $space-14 $space-20;
  min-width: 0;
}
.yield-rate {
  margin-top: $space-4;
  white-space: nowrap;
}
.wallet,
.yield-tile .bp-stat__value.wallet {
  color: $wallet;
}
.yield-tile .bp-stat__value.pending {
  color: var(--warning-color);
}
.yield-tile .bp-stat__value.pos {
  color: var(--green);
}
.pending-badge {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  padding: $space-2 $space-8;
  border-radius: $radius-sm;
  color: var(--warning-color);
  border: 1px solid var(--warning-color);
}

// chart
.node-chips {
  display: flex;
  flex-wrap: wrap;
  gap: $space-6;
}
.node-chip {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: transparent;
  color: var(--sec-font-color);
  padding: $space-6 $space-12;
  font-size: 0.82rem;
  cursor: pointer;
  &.active {
    border-color: color-mix(in srgb, var(--green) 60%, transparent);
    background: color-mix(in srgb, var(--green) 12%, transparent);
  }
}
.chart-legend,
.share-legend {
  display: flex;
  flex-wrap: wrap;
  gap: $space-16;
  font-size: 0.78rem;
  color: var(--font-color);
  span {
    display: inline-flex;
    align-items: center;
    gap: $space-6;
  }
}
.chart-legend {
  padding: $space-0 $space-20;
}
.cum-total {
  color: #c4b5fd;
}
.share-legend b {
  color: var(--sec-font-color);
}
.sw {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  &--reward {
    background: #2cbe8c;
  }
  &--fee {
    background: #5b9cf6;
  }
  &--cost {
    background: #f59e0b;
  }
  &--line {
    height: 2px;
    width: 14px;
    border-radius: 1px;
    background: #c4b5fd;
  }
}
// padding lives on the wrapper: echarts sizes its canvas from the chart
// element's clientWidth (which includes padding) and would overflow
// --- skeletons (same look as components/SkeletonLoader: pulsing fill) ---
.sk {
  display: block;
  background-color: var(--active-bg-color);
  border-radius: $radius-sm;
  animation: bp-sk-pulse 1.6s ease-in-out infinite;
  animation-delay: var(--d, 0s);
}
.sk--text {
  height: 10px;
  margin-top: 6px;
  border-radius: 999px;
}
.sk--sm {
  height: 8px;
}
.sk--chip {
  height: 32px;
  border-radius: $radius-lg;
}
.sk--inline {
  display: inline-block;
  height: 10px;
  margin-left: 6px;
  vertical-align: middle;
  border-radius: 999px;
}
@keyframes bp-sk-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sk {
    animation: none;
  }
}

// mirrors the echarts grid: 24px sides, 32px top, 48px for the axis labels
.chart-sk {
  position: relative;
  padding: 32px 24px 0;
  box-sizing: border-box;
}
.chart-sk__plot {
  position: relative;
  height: 100%;
}
.chart-sk__cols {
  position: absolute;
  inset: 0;
  display: flex;
}
.chart-sk__col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}
.chart-sk__up,
.chart-sk__down {
  width: 100%;
  display: flex;
  justify-content: center;
}
.chart-sk__up {
  flex: 0 0 calc((100% - 48px) * 0.86);
  align-items: flex-end;
  // zero line, like the real x axis
  border-bottom: 1px solid var(--border-color);
}
.chart-sk__down {
  flex: 0 0 calc((100% - 48px) * 0.14);
  align-items: flex-start;
}
.chart-sk__bar {
  width: min(44px, 32%);
  border-radius: 3px 3px 0 0;
}
.chart-sk__bar--cost {
  border-radius: 0 0 3px 3px;
  opacity: 0.7;
}
.chart-sk__label {
  height: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 4px;
  width: 100%;

  .sk {
    max-width: 75%;
  }
}
.chart-sk__line {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: calc(100% - 48px);
  width: 100%;
  overflow: visible;
  pointer-events: none;
  z-index: 1;

  polyline {
    fill: none;
    stroke: var(--active-bg-color);
    stroke-width: 2;
    stroke-dasharray: 4 4;
    vector-effect: non-scaling-stroke;
    stroke-linejoin: round;
  }
}

.bp-chart-wrap {
  padding: $space-0 $space-12 $space-12;
}
.bp-chart {
  height: 340px;
  width: 100%;
}

// bond by node
.share-bar {
  display: flex;
  gap: 2px;
  height: 8px;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: $space-8;
  &__seg {
    min-width: 3px;
  }
}

// tables
.bp-table-wrap {
  overflow-x: auto;
  border-top: 1px solid var(--border-color);
}
.th-sort {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  text-transform: inherit;

  &:hover,
  &.active {
    color: var(--sec-font-color);
  }

  &:focus-visible {
    outline: 1px solid var(--primary-color);
    outline-offset: 2px;
    border-radius: 2px;
  }

  .th-sort__icon {
    width: 9px;
    height: 13px;
    flex-shrink: 0;

    path {
      fill: currentColor;
      opacity: 0.35;
    }

    &.is-asc .up,
    &.is-desc .down {
      fill: var(--primary-color);
      opacity: 1;
    }
  }

  &:hover .th-sort__icon path {
    opacity: 0.6;
  }

  &:hover .th-sort__icon.is-asc .up,
  &:hover .th-sort__icon.is-desc .down {
    opacity: 1;
  }
}

.bp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;

  th,
  td {
    padding: $space-12 $space-20;
    border-bottom: 1px solid var(--border-color);
    white-space: nowrap;
    text-align: left;
    vertical-align: middle;
    color: var(--sec-font-color);
  }
  th {
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--font-color);
  }
  tbody tr:last-child > td {
    border-bottom: none;
  }
  .r {
    text-align: right;
  }
  td.pos {
    color: var(--green);
  }
  td.fee {
    color: #5b9cf6;
  }
  td.wallet {
    color: $wallet;
  }
  td.pending {
    color: var(--warning-color);
  }
  .dim.small {
    margin-left: $space-6;
  }
  div.dim.small {
    margin-left: 0;
  }
}
.node-row {
  cursor: pointer;
  .node-cell {
    display: flex;
    align-items: center;
    gap: $space-8;
  }
  &:hover td {
    background: var(--bgt-color);
  }
}
.caret-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  background: transparent;
  cursor: pointer;
  &:hover {
    border-color: var(--green);
  }
}
.caret {
  display: inline-block;
  color: var(--sec-font-color);
  line-height: 1;
  transition: transform 0.15s;
  &.open {
    transform: rotate(90deg);
  }
}
.detail-row > td {
  background: var(--bgt-color);
  font-size: 0.8rem;
}
// indent the churn cell past the caret + dot of the node row
.detail-row__churn {
  padding-left: calc(#{$space-20} + 26px + 7px + #{$space-8} * 2) !important;
}
.role-pill {
  font-size: 0.72rem;
  font-weight: 600;
  padding: $space-2 $space-8;
  border-radius: $radius-sm;
  color: var(--green);
  background: color-mix(in srgb, var(--green) 14%, transparent);
  &.muted {
    color: var(--sec-font-color);
    background: var(--active-bg-color);
  }
}
.node-apr {
  display: inline-block;
  cursor: help;
}

// history
.bp-search {
  display: inline-flex;
  align-items: center;
  gap: $space-8;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-8 $space-12;
  min-width: 220px;
  &__icon {
    width: 14px;
    height: 14px;
    fill: var(--font-color);
  }
  input {
    background: transparent;
    border: none;
    outline: none;
    color: var(--sec-font-color);
    width: 100%;
    font-size: 0.85rem;
    // override global input padding/height so it matches the buttons
    padding: 0;
    margin: 0;
    height: auto;
    line-height: 1.2;
  }
}
.bp-sort {
  display: inline-flex;
  align-items: center;
  gap: $space-6;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  padding: $space-8 $space-12;
  font-size: 0.85rem;
  select {
    background: transparent;
    border: none;
    outline: none;
    color: var(--sec-font-color);
    font-weight: 600;
    cursor: pointer;
    option {
      background: var(--card-bg-color);
    }
  }
}
.pending-row td {
  background: color-mix(in srgb, var(--warning-color) 5%, transparent);
}
.status {
  font-size: 0.72rem;
  font-weight: 600;
  padding: $space-2 $space-8;
  border-radius: $radius-sm;
  &--pending,
  &--projected,
  &--high-cost {
    color: var(--warning-color);
    background: color-mix(in srgb, var(--warning-color) 14%, transparent);
  }
  &--compounded,
  &--complete {
    color: var(--green);
    background: color-mix(in srgb, var(--green) 14%, transparent);
  }
  &--refunded {
    color: $refund;
    background: color-mix(in srgb, $refund 14%, transparent);
  }
  &--paid-out,
  &--part-paid-out,
  &--operator-fee {
    color: $wallet;
    background: color-mix(in srgb, $wallet 14%, transparent);
  }
  &--moved,
  &--bonded {
    color: #5b9cf6;
    background: color-mix(in srgb, #5b9cf6 14%, transparent);
  }
  &--unbonded {
    color: var(--red);
    background: color-mix(in srgb, var(--red) 14%, transparent);
  }
  &--no-reward,
  &--empty,
  &--partial,
  &--current {
    color: var(--sec-font-color);
    background: var(--active-bg-color);
  }
}
.status-detail {
  margin-top: $space-4;
}
.bp-foot {
  display: flex;
  align-items: center;
  gap: $space-8;
  padding: $space-12 $space-20;
  border-top: 1px solid var(--border-color);
  &__icon {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
}

// phones: each churn becomes a card, since 7-9 columns can't fit
@media (max-width: 639px) {
  .bp-head-actions--history {
    width: 100%;

    .bp-search {
      flex: 1 0 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    .bp-sort {
      position: relative;
      flex: 1 1 0;
      min-width: 0;
      // no room beside the CSV button; keep the label for screen readers
      > .dim {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
      }
      select {
        flex: 1;
        min-width: 0;
      }
    }
  }

  .bp-table--history {
    &,
    tbody {
      display: block;
    }
    thead {
      display: none;
    }
    tbody tr {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: $space-12 $space-16;
      padding: $space-16 $space-20;
      border-bottom: 1px solid var(--border-color);

      &:last-child {
        border-bottom: none;
      }
    }
    td {
      display: block;
      min-width: 0;
      padding: 0;
      border-bottom: none;

      &.r {
        text-align: left;
      }
      &[data-label]::before {
        content: attr(data-label);
        display: block;
        margin-bottom: $space-2;
        font-size: 0.72rem;
        color: var(--font-color);
      }
    }
    .empty {
      grid-column: 1 / -1;
      text-align: center;
    }
    // card header: churn on the left, what happened on the right
    .hist-churn,
    .hist-status {
      order: -1;
    }
    .hist-status {
      text-align: right;
      white-space: normal;
    }
    // the result closes the card on its own line
    .hist-net {
      order: 1;
      grid-column: 1 / -1;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      padding-top: $space-12;
      border-top: 1px solid var(--border-color);

      &[data-label]::before {
        margin-bottom: 0;
      }
    }
    .pending-row {
      background: color-mix(in srgb, var(--warning-color) 5%, transparent);
      td {
        background: none;
      }
    }
  }
}
</style>
