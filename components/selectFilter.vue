<template>
  <div
    :class="['form-group', { 'chip-mode': chip }]"
    @keydown.esc="closeOnEscape"
  >
    <label v-if="!chip">{{ label }}</label>
    <div ref="dropdownButton" class="custom-dropdown">
      <div
        class="dropdown-button"
        role="button"
        tabindex="0"
        :aria-label="label"
        :aria-expanded="String(isOpen)"
        @click="toggleDropdown"
        @keydown.enter.prevent="toggleDropdown"
        @keydown.space.prevent="toggleDropdown"
      >
        <div class="selected-options">
          <span
            v-if="chip && selectedOptions.length === 0"
            class="chip-label"
            >{{ label }}</span
          >
          <span v-if="selectedOptions.length <= 3">
            <span
              v-for="option in selectedOptions"
              :key="option"
              :class="['mini-bubble']"
            >
              {{ option }}
              <CrrosIcon
                class="remove-tag"
                @click.stop="removeOption(option)"
              />
            </span>
          </span>
          <span v-else :class="['mini-bubble', 'multiple-selected']">
            {{ selectedOptions.length }} selected
            <CrrosIcon class="remove-tag" @click.stop="clearSelections" />
          </span>
          <span v-if="!chip && selectedOptions.length === 0">All</span>
        </div>
        <AngleIcon class="dropdown-icon" />
      </div>
    </div>
    <div v-if="isOpen" :style="dropdownStyles" class="dropdown-options">
      <div
        v-for="option in options"
        :key="option"
        class="dropdown-option"
        :class="{ selected: selectedOptions.includes(option) }"
        role="button"
        tabindex="0"
        :aria-pressed="String(selectedOptions.includes(option))"
        @click="toggleOption(option)"
        @keydown.enter.prevent="toggleOption(option)"
        @keydown.space.prevent="toggleOption(option)"
      >
        <checkIcon v-if="selectedOptions.includes(option)" class="checkmark" />
        {{ option }}
      </div>
    </div>
  </div>
</template>

<script>
import AngleIcon from '~/assets/images/angle-down.svg?inline'
import checkIcon from '~/assets/images/check.svg?inline'
import CrrosIcon from '~/assets/images/cross.svg?inline'

export default {
  name: 'SelectFilter',
  components: {
    AngleIcon,
    checkIcon,
    CrrosIcon,
  },
  props: {
    label: String,
    options: Array,
    default: Array,
    chip: {
      type: Boolean,
      default: false,
    },
    single: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      isOpen: false,
      selectedOptions: this.default || [],
      dropdownStyles: {
        position: 'fixed',
        top: '0px',
        left: '0px',
        width: 'auto',
      },
    }
  },
  watch: {
    default(newVal) {
      this.selectedOptions = newVal || []
    },
  },
  mounted() {
    this.selectedOptions = this.default || []
    document.addEventListener('click', this.handleOutsideClick)
  },
  beforeDestroy() {
    document.removeEventListener('click', this.handleOutsideClick)
  },
  methods: {
    handleOutsideClick(event) {
      if (this.isOpen && !this.$el.contains(event.target)) {
        this.isOpen = false
      }
    },
    closeOnEscape(event) {
      if (!this.isOpen) return
      // only this list, not the dialog around it
      event.stopPropagation()
      this.isOpen = false
      this.$refs.dropdownButton.firstElementChild.focus()
    },
    toggleDropdown() {
      this.isOpen = !this.isOpen
      if (this.isOpen) {
        this.setPosition()
      }
    },
    setPosition() {
      const buttonRect = this.$refs.dropdownButton.getBoundingClientRect()
      this.dropdownStyles = {
        position: 'fixed',
        top: `${buttonRect.bottom}px`,
        left: `${buttonRect.left}px`,
        width: `${buttonRect.width}px`,
      }
    },
    toggleOption(option) {
      if (this.single) {
        if (this.selectedOptions.includes(option)) {
          this.selectedOptions = []
        } else {
          this.selectedOptions = [option]
        }
        this.$emit('update:selectedOptions', this.selectedOptions)
        this.isOpen = false
        return
      }
      if (this.selectedOptions.includes(option)) {
        this.removeOption(option)
      } else {
        this.addOption(option)
      }
    },
    addOption(option) {
      this.selectedOptions.push(option)
      this.$emit('update:selectedOptions', this.selectedOptions)
    },
    removeOption(option) {
      this.selectedOptions = this.selectedOptions.filter(
        (opt) => opt !== option
      )
      this.$emit('update:selectedOptions', this.selectedOptions)
    },
    clearSelections() {
      this.selectedOptions = []
      this.$emit('update:selectedOptions', this.selectedOptions)
    },
  },
}
</script>

<style scoped lang="scss">
.form-group {
  flex: 1;
  min-width: 0;
  position: relative;

  .selected-options {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .mini-bubble {
    font-size: $font-size-xs;
    height: 17px;
    margin-top: $space-2;
    margin-left: $space-2;
  }
  .remove-tag {
    color: var(--sec-font-color);
    margin-left: $space-8;
    cursor: pointer;
    width: 0.5rem;
    height: 0.5rem;
  }
  .dropdown-option.selected {
    font-weight: 600;
  }
  label {
    display: block;
    margin-bottom: $space-8;
    font-size: $font-size-desktop;
    font-weight: bold;
    color: var(--sec-font-color);
  }
  .custom-dropdown {
    position: relative;

    .dropdown-button {
      width: 100%;
      padding: $space-12 $space-10;
      font-size: $font-size-desktop;
      border: none;
      border-radius: $radius-md;
      background-color: var(--bg-color);
      color: var(--sec-font-color);
      border: 1px solid var(--border-color);
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-sizing: border-box;
      transition:
        border-color 0.3s ease,
        box-shadow 0.3s ease;

      .dropdown-icon {
        width: 1rem;
        height: 1rem;
        fill: var(--sec-font-color);
      }
    }
  }

  .dropdown-options {
    // looks the same as the list in Select.vue
    border: 1px solid var(--border-color);
    background-color: var(--card-bg-color);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    z-index: 1000;
    border-radius: $radius-lg;
    margin-top: $space-6;
    padding: $space-6;
    box-sizing: border-box;
    max-height: 280px;
    min-width: 160px;
    overflow: auto;
  }
  .dropdown-option {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 36px;
    padding: $space-0 34px $space-0 $space-10;
    border-radius: $radius-md;
    font-size: $font-size-sm;
    color: var(--sec-font-color);
    cursor: pointer;

    &:hover,
    &:focus-visible {
      outline: none;
      background-color: var(--active-bg-color);
    }
    @media (max-width: 640px) {
      min-height: 44px;
    }

    .checkmark {
      width: 0.8rem;
      height: 0.8rem;
      position: absolute;
      right: 10px;
      top: calc(50% - 0.4rem);
      fill: var(--primary-color);
      border: none;
    }
  }
  .dropdown-options::-webkit-scrollbar {
    width: 5px;
  }

  .dropdown-options::-webkit-scrollbar-track {
    background-color: var(--border-color);
  }

  .dropdown-options::-webkit-scrollbar-thumb {
    background-color: var(--font-color);
    border-radius: $radius-sm;
  }
}

.form-group.chip-mode {
  flex: 0 0 auto;

  .custom-dropdown .dropdown-button {
    background: var(--bgl-color);
    border-radius: $radius-lg;
    min-height: 4rem;
    padding: 0 $space-12;
    font-size: $font-size-sm;
    white-space: nowrap;
  }

  .chip-label {
    color: var(--font-color);
    font-size: $font-size-sm;
  }
}
</style>
