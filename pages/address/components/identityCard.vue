<template>
  <section class="identity">
    <div class="top">
      <div class="who">
        <div class="who__avatar">
          <slot name="avatar">
            <Avatar :name="address" class="avatar" aria-hidden="true" />
          </slot>
        </div>
        <div class="title">
          <h1>{{ title }}</h1>
          <span v-if="label" class="label">{{ label }}</span>
          <slot name="chips" />
        </div>
        <div class="who__text">
          <div class="full">
            <span class="mono">{{ address }}</span>
            <Copy :str-copy="address" class="tool" />
            <qr-btn v-if="qr" :qrcode="address" class="tool" />
          </div>
          <p v-if="activity" class="activity">
            <address-icon name="clock" :size="13" />
            {{ activity }}
          </p>
          <slot name="details" />
        </div>
      </div>
      <div class="total">
        <span>{{ totalLabel }}</span>
        <span v-if="total === null" class="sk" />
        <strong v-else-if="total === 0 && totalFailed" class="mono">—</strong>
        <strong v-else class="mono">{{ +total.toFixed(2) | currency }}</strong>
        <span>{{ totalNote }}</span>
      </div>
    </div>

    <div class="strip">
      <component
        :is="cell.tab ? 'button' : 'div'"
        v-for="cell in cells"
        :key="cell.key"
        :type="cell.tab ? 'button' : null"
        class="cell"
        @click="cell.tab && $emit('open', cell.tab)"
      >
        <span
          class="tile"
          :class="{ [cell.icon || cell.key]: cell.value !== null }"
        >
          <address-icon :name="cell.icon || cell.key" :size="16" />
        </span>
        <span class="cell__text">
          <span class="cell__label">{{ cell.label }}</span>
          <span v-if="cell.loading" class="sk" />
          <span v-else-if="cell.value === null" class="cell__none">
            {{ cell.failed ? '—' : 'None' }}
          </span>
          <span v-else class="cell__value mono">{{ cell.value }}</span>
          <span class="cell__note">{{ cell.note }}</span>
        </span>
      </component>
    </div>
  </section>
</template>

<script>
import AddressIcon from './addressIcon.vue'

export default {
  name: 'IdentityCard',
  components: { AddressIcon },
  props: {
    address: { type: String, required: true },
    title: { type: String, default: 'Address' },
    label: { type: String, default: '' },
    qr: { type: Boolean, default: true },
    activity: { type: String, default: '' },
    // null while nothing is known yet
    total: { type: Number, default: null },
    // some of it couldn't be loaded, so a total of 0 is not a real 0
    totalFailed: { type: Boolean, default: false },
    totalLabel: { type: String, default: 'Total value' },
    totalNote: { type: String, default: '' },
    // { key, icon, label, value, note, tab, loading, failed }; value null: none,
    // icon: an AddressIcon name when it isn't the key
    cells: { type: Array, required: true },
  },
}
</script>

<style lang="scss" scoped>
.identity {
  border: 1px solid var(--border-color);
  border-radius: $radius-2lg;
  background: var(--card-bg-color);
  color: var(--font-color);
}

.top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: $space-16 $space-24;
  padding: $space-18;
}
.who {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: $space-8 $space-14;
  min-width: 0;

  &__avatar {
    grid-row: 1 / span 2;
  }
  &__text {
    grid-column: 2;
    display: flex;
    flex-direction: column;
    gap: $space-8;
    min-width: 0;
  }
}
// the address gets the full width, under the avatar
@media (max-width: 640px) {
  .who {
    align-items: center;

    &__avatar {
      grid-row: 1;
    }
    &__text {
      grid-column: 1 / -1;
    }
  }
}
.who .avatar {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: $radius-lg;
}
.title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-8;

  h1 {
    margin: 0;
    font-size: $font-size-lg;
    font-weight: 700;
    color: var(--sec-font-color);
  }
}
.label {
  padding: $space-3 $space-10;
  border: 1px solid var(--border-color);
  border-radius: $radius-full;
  font-size: $font-size-xs;
  color: var(--sec-font-color);
}
.full {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $space-6;

  .mono {
    font-size: $font-size-sm;
    color: var(--sec-font-color);
    overflow-wrap: anywhere;
  }
}
.tool {
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--border-color);
  border-radius: $radius-md;
  cursor: pointer;

  &:hover {
    border-color: var(--text-faint-color);
  }
}
.activity {
  display: flex;
  align-items: center;
  gap: $space-6;
  margin: 0;
  font-size: $font-size-xs;
}
.total {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: $space-2;
  margin-left: auto;
  font-size: $font-size-xs;
  text-align: right;

  strong {
    font-size: 30px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--sec-font-color);
  }
  .sk {
    width: 180px;
    height: 30px;
  }
  @media (max-width: 640px) {
    align-items: flex-start;
    margin-left: 0;
    text-align: left;
  }
}

.strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1px;
  overflow: hidden;
  border-top: 1px solid var(--border-color);
  border-radius: 0 0 $radius-2lg $radius-2lg;
  background: var(--border-color);

  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (max-width: 420px) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.cell {
  display: flex;
  align-items: flex-start;
  gap: $space-10;
  margin: 0;
  padding: $space-14 $space-18;
  border: none;
  background: var(--card-bg-color);
  color: inherit;
  font: inherit;
  text-align: left;

  &__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: $space-4;
    min-width: 0;
  }
  &__label {
    display: flex;
    align-items: center;
    min-height: 30px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  &__value {
    font-size: $font-size-lg;
    font-weight: 600;
    line-height: 1.25;
    color: var(--sec-font-color);
  }
  &__none {
    line-height: 25px;
    color: var(--text-faint-color);
  }
  &__note {
    min-height: 1.4em;
    font-size: $font-size-xs;
  }
  .sk {
    width: 60%;
    height: 25px;
  }
}
button.cell {
  cursor: pointer;

  &:hover {
    background: var(--surface-3-color);
  }
  &:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: -2px;
  }
}
.tile {
  --hue: var(--text-faint-color);

  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: $radius-lg;
  background: color-mix(in srgb, var(--hue) 16%, transparent);
  color: var(--hue);

  &.wallet,
  &.clock {
    --hue: var(--sec-font-color);
  }
  &.liquidity {
    --hue: var(--primary-color);
  }
  &.bond {
    --hue: var(--hue-blue);
  }
  &.transfer {
    --hue: var(--hue-blue);
  }
  &.tcy,
  &.out {
    --hue: var(--hue-amber);
  }
}

.sk {
  border-radius: $radius-sm;
  background: color-mix(in srgb, var(--sec-font-color) 10%, transparent);
}
</style>
