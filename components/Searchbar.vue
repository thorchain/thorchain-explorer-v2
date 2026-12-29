<template>
  <div
    class="search-bar-container"
    :class="{ expanded: innerWidth < 992 && isSearch }"
  >
    <div class="left-section">
      <div class="header-info">
        <div class="price-container">
          <div ref="header-info-1">
            <small style="color: var(--sec-font-color)">RUNE Price:</small>
            <small
              v-if="runePrice"
              :key="runePrice"
              style="color: var(--primary-color)"
              class="mono value"
            >
              {{ runePrice | currency }}
            </small>
            <small v-else>-</small>
          </div>
          <nuxt-link v-if="networkEnv !== 'chainnet'" ref="header-info-3" :to="'/thorfi/tcy'">
            <small style="color: var(--sec-font-color)">TCY Price:</small>
            <small
              v-if="tcyPrice"
              :key="tcyPrice"
              style="color: var(--primary-color)"
              class="mono value"
            >
              {{ tcyPrice | currency }}
            </small>
            <small v-else>-</small>
          </nuxt-link>
        </div>
        <nuxt-link ref="header-info-2" :to="'/nodes'">
          <small style="color: var(--sec-font-color)">Node Count:</small>
          <small
            v-if="network && network.activeNodeCount"
            style="color: var(--primary-color)"
            class="mono value"
          >
            {{ network.activeNodeCount | number('0,0') }}
          </small>
          <small v-else>-</small>
        </nuxt-link>
      </div>
    </div>
    <div class="right-section">
      <div v-show="isOverviewPage ? isScrolled : true" class="search-wrapper">
        <SearchComponent
          ref="searchComponent"
          :use-default-styles="true"
          :show-search-icon="true"
          :is-mobile="innerWidth < 992"
          :is-expanded="isSearch"
          @search="handleSearch"
          @update:isExpanded="handleExpandedUpdate"
          @close-expanded="handleCloseExpanded"
          @expand-search="handleExpandSearch"
        />
      </div>
      <div
        v-show="innerWidth >= 990"
        ref="settings"
        class="settings"
        @keydown.esc="closeMenu(true)"
        @focusout="onFocusOut"
      >
        <div class="settings__item">
          <button
            ref="themeButton"
            type="button"
            class="settings__button"
            aria-label="Theme"
            aria-controls="theme-menu"
            :aria-expanded="String(openMenu === 'theme')"
            @click="toggleMenu('theme')"
          >
            <component :is="currentTheme.icon" class="menu-icon" />
          </button>
          <transition name="fade">
            <div
              v-if="openMenu === 'theme'"
              id="theme-menu"
              class="settings__menu"
              role="group"
              aria-label="Theme"
            >
              <button
                v-for="t in themes"
                :key="t.value"
                type="button"
                class="settings__option"
                :aria-pressed="String(theme === t.value)"
                @click="setTheme(t.value)"
              >
                <component :is="t.icon" class="theme-icon" />
                {{ t.label }}
                <CheckIcon v-if="theme === t.value" class="settings__check" />
              </button>
            </div>
          </transition>
        </div>
        <div class="settings__item">
          <button
            ref="networkButton"
            type="button"
            class="settings__button"
            aria-label="Network"
            aria-controls="network-menu"
            :aria-expanded="String(openMenu === 'network')"
            @click="toggleMenu('network')"
          >
            <SettingsIcon class="menu-icon" />
          </button>
          <transition name="fade">
            <div
              v-if="openMenu === 'network'"
              id="network-menu"
              class="settings__menu"
              role="group"
              aria-label="Network"
            >
              <template v-for="n in networks">
                <button
                  v-if="n.value === networkEnv"
                  :key="n.value"
                  type="button"
                  class="settings__option"
                  aria-current="true"
                  @click="closeMenu(true)"
                >
                  {{ n.label }}
                  <CheckIcon class="settings__check" />
                </button>
                <a
                  v-else
                  :key="n.value"
                  class="settings__option"
                  :href="n.link"
                  @click="closeMenu()"
                >
                  {{ n.label }}
                </a>
              </template>
            </div>
          </transition>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import MoonIcon from '~/assets/images/moon-icon.svg?inline'
import SunIcon from '~/assets/images/sun-icon.svg?inline'
import CheckIcon from '~/assets/images/check.svg?inline'
import SettingsIcon from '~/assets/images/settings.svg?inline'
import links from '~/const/links'
import BlueElectra from '~/assets/images/blueelectra.svg?inline'
import SearchComponent from '~/components/SearchComponent.vue'

const THEMES = [
  { value: 'dark', label: 'Dark', icon: 'MoonIcon' },
  { value: 'light', label: 'Light', icon: 'SunIcon' },
  { value: 'BlueElectra', label: 'BlueElectra', icon: 'BlueElectra' },
]
const NETWORKS = [
  { value: 'mainnet', label: 'Mainnet', link: links.mainnet },
  { value: 'stagenet', label: 'Stagenet', link: links.stagenet },
]

export default {
  name: 'SearchBar',
  components: {
    CheckIcon,
    SunIcon,
    MoonIcon,
    SettingsIcon,
    BlueElectra,
    SearchComponent,
  },
  data() {
    return {
      isSearch: false,
      // 'theme', 'network' or null: opening one closes the other
      openMenu: null,
      themes: THEMES,
      networks: NETWORKS,
      innerWidth: window.innerWidth,
      isScrolled: false,
    }
  },
  computed: {
    ...mapGetters({
      theme: 'getTheme',
      fullscreen: 'getFullScreen',
      sidebar: 'getSidebar',
      runePrice: 'getRunePrice',
      extraHeaderInfo: 'getExtraHeaderInfo',
      network: 'getNetworkData',
      pools: 'getPools',
    }),
    isOverviewPage() {
      return this.$route.path === '/dashboard'
    },
    currentTheme() {
      return THEMES.find((t) => t.value === this.theme) ?? THEMES[0]
    },
    networkEnv() {
      return process.env.NETWORK
    },
    tcyPrice() {
      if (this.pools && this.pools.length > 0) {
        const tcyPool = this.pools.find((pool) => pool.asset === 'THOR.TCY')
        return tcyPool ? tcyPool.assetPriceUSD : null
      }
      return null
    },
  },
  watch: {
    runePrice(n, o) {
      this.animate('header-info-1', 'animate')
    },
    network(n, o) {
      this.animate('header-info-2', 'animate')
    },
    pools(n, o) {
      this.animate('header-info-3', 'animate')
    },
    innerWidth(newWidth) {
      if (newWidth < 990) this.closeMenu()
    },
    $route() {
      this.closeMenu()
    },
  },
  mounted() {
    if (this.isOverviewPage) {
      window.addEventListener('scroll', this.handleScroll)
    }
    // capture: also hears clicks that the page stops from bubbling
    document.addEventListener('click', this.onDocumentClick, true)
    this.$nextTick(() => {
      window.addEventListener('resize', this.onResize)
    })
  },
  beforeDestroy() {
    document.removeEventListener('click', this.onDocumentClick, true)
    window.removeEventListener('resize', this.onResize)
    if (this.isOverviewPage) {
      window.removeEventListener('scroll', this.handleScroll)
    }
  },
  methods: {
    onResize() {
      this.innerWidth = window.innerWidth
    },
    handleScroll() {
      const scrollPosition = window.scrollY || window.pageYOffset

      if (this.isOverviewPage) {
        this.isScrolled = scrollPosition > 100
      }
    },
    handleSearch(query) {
      this.isSearch = true
    },
    handleExpandedUpdate(expanded) {
      this.isSearch = expanded
    },
    handleCloseExpanded() {
      this.isSearch = false
    },
    handleExpandSearch() {
      this.isSearch = true
    },
    setTheme(theme) {
      if (theme === 'BlueElectra') {
        this.$store.commit('setTheme', 'BlueElectra')
      } else {
        this.$store.commit('setTheme', theme === 'dark')
      }
      this.closeMenu(true)
    },
    toggleMenu(name) {
      this.openMenu = this.openMenu === name ? null : name
    },
    closeMenu(refocus = false) {
      if (!this.openMenu) return
      if (refocus) this.$refs[`${this.openMenu}Button`].focus()
      this.openMenu = null
    },
    onDocumentClick(event) {
      if (!this.$refs.settings.contains(event.target)) this.closeMenu()
    },
    // Tabbing out of the menus closes them. Without a new target, focus went
    // nowhere, as on a click; that is handled above.
    onFocusOut({ relatedTarget }) {
      if (relatedTarget && !this.$refs.settings.contains(relatedTarget)) {
        this.closeMenu()
      }
    },
  },
}
</script>

<style lang="scss">
.search-bar-container {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: auto;
  gap: 15px;
  max-width: 90rem;
  padding: $space-4 $space-0;

  &.expanded {
    gap: 0;
    .left-section {
      display: none;
      gap: 0;
    }

    .right-section {
      .search-wrapper {
        flex: 1;
        display: flex;
        overflow: visible;
      }
    }
  }
  .search-status {
    padding: 1rem;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;

    &.error {
      color: var(--error-color);
    }

    .loading-spinner {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2px;

      .dot {
        width: 4px;
        height: 4px;
        background-color: var(--font-color);
        border-radius: 50%;
        animation: blink 1.2s infinite;
      }

      .dot:nth-child(2) {
        animation-delay: 0.2s;
      }

      .dot:nth-child(3) {
        animation-delay: 0.4s;
      }

      @keyframes blink {
        0% {
          opacity: 0;
        }
        50% {
          opacity: 1;
        }
        100% {
          opacity: 0;
        }
      }
    }

    p {
      margin: 0;
      font-size: 0.8rem;
      color: var(--sec-font-color);
      line-height: 1.4;
    }
  }

  .no-results {
    padding: $space-16 $space-16;
    text-align: center;

    .no-results-icon {
      margin-bottom: 0.5rem;

      svg {
        width: 40px;
        height: 40px;
        opacity: 0.6;
        fill: var(--sec-font-color);
      }
    }

    h4 {
      margin: 0.5rem 0 0.2rem;
      font-size: 1rem;
      color: var(--font-color);
      font-weight: 500;
    }

    p {
      margin: 0;
      font-size: 0.8rem;
      color: var(--sec-font-color);
      line-height: 1.4;
    }
  }
  .header-info {
    display: flex;
    align-items: baseline;
    justify-content: center;
    flex-direction: row;
    font-size: 0.8rem;
    gap: 0.3rem;

    @include md {
      font-size: $font-size-sm;
      flex-direction: row;
    }

    .price-container {
      display: flex;
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.3rem;
    }

    .price-item {
      display: flex;
      gap: 0.2rem;
    }

    @include md {
      font-size: $font-size-sm;
      flex-direction: row;
    }

    .break {
      flex-basis: 100%;
      width: 0;
    }

    > div {
      -webkit-transition: all ease 0.4;
      transition: all ease 0.4;

      .value {
        -webkit-transition: all ease 0.4s;
        transition: all ease 0.4s;
        display: inline-block;
      }

      small {
        -webkit-transition: all ease 0.4s;
        transition: all ease 0.4s;
      }

      .animate,
      &.animate {
        .value {
          -webkit-animation: jello-vertical 1s both;
          animation: jello-vertical 1s both;
        }
      }
    }

    a {
      &:hover small {
        color: var(--primary-color) !important;
      }

      text-decoration: none;
    }
  }

  .left-section {
    display: flex;
    align-items: center;
    gap: 0 8px;
    height: 35px;
  }

  .right-section {
    display: flex;
    align-items: center;
    justify-content: end;
    gap: 0 8px;
    flex: 1;
  }
  .search-wrapper {
    display: flex;
    position: relative;
    overflow: visible;
    width: 46px;

    @media (max-width: 991px) {
      overflow: hidden;
    }

    @include lg {
      width: 30rem;
    }
  }
}

.settings {
  display: flex;
  gap: $space-8;

  &__item {
    position: relative;
  }
  &__button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    margin: 0;
    padding: 0;
    border: 1px solid var(--border-color);
    border-radius: $radius-lg;
    background-color: var(--card-bg-color);
    color: var(--sec-font-color);
    cursor: pointer;

    .menu-icon {
      width: 20px;
    }
    &:hover {
      background-color: var(--darker-bg);
    }
    &[aria-expanded='true'] {
      border-color: var(--text-faint-color);
    }
  }
  &__button:focus-visible,
  &__option:focus-visible {
    outline: 2px solid var(--primary-color);
    outline-offset: 2px;
  }
  // looks the same as the list in Select.vue
  &__menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 1000;
    width: 170px;
    padding: $space-6;
    border: 1px solid var(--border-color);
    border-radius: $radius-lg;
    background: var(--card-bg-color);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  }
  &__option {
    display: flex;
    align-items: center;
    gap: $space-10;
    box-sizing: border-box;
    width: 100%;
    min-height: 36px;
    margin: 0;
    padding: $space-0 $space-10;
    border: none;
    border-radius: $radius-md;
    background: none;
    color: var(--sec-font-color);
    font: inherit;
    font-size: $font-size-sm;
    text-align: left;
    text-decoration: none;
    cursor: pointer;

    &:hover {
      background: var(--active-bg-color);
    }
    &[aria-pressed='true'],
    &[aria-current='true'] {
      font-weight: 600;
    }
  }
  &__check {
    width: 0.8rem;
    height: 0.8rem;
    margin-left: auto;
    fill: var(--primary-color);
  }
}

@keyframes jello-vertical {
  0% {
    -webkit-transform: scale3d(1, 1, 1);
    transform: scale3d(1, 1, 1);
  }
  30% {
    -webkit-transform: scale3d(0.75, 1.25, 1);
    transform: scale3d(0.75, 1.25, 1);
  }
  40% {
    -webkit-transform: scale3d(1.25, 0.75, 1);
    transform: scale3d(1.25, 0.75, 1);
  }
  50% {
    -webkit-transform: scale3d(0.85, 1.15, 1);
    transform: scale3d(0.85, 1.15, 1);
  }
  65% {
    -webkit-transform: scale3d(1.05, 0.95, 1);
    transform: scale3d(1.05, 0.95, 1);
  }
  75% {
    -webkit-transform: scale3d(0.95, 1.05, 1);
    transform: scale3d(0.95, 1.05, 1);
  }
  100% {
    -webkit-transform: scale3d(1, 1, 1);
    transform: scale3d(1, 1, 1);
  }
}
</style>
