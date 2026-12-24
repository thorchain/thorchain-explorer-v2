// "New" markers for recently launched features.
//
// A feature is new until its `until` date, and only for users who have not
// used it yet: opening the feature (or dismissing its banner) records it in
// localStorage, and every badge and banner for it hides at once.
//
// `pinned: true` overrides both: the markers stay for everyone, with no dismiss
// button, until the flag is removed.
//
// To launch a feature: add it here, put <NewBadge feature="<key>" /> next to
// its entry points and call markFeatureSeen('<key>') where it is used.
// Remove the entry (and the badges) once `until` has passed.

import Vue from 'vue'

export const NEW_FEATURES = {
  'bond-portfolio': { until: '2027-02-01', pinned: true },
}

const STORAGE_KEY = 'seenFeatures'

const state = Vue.observable({ ready: false, seen: {} })

function load() {
  if (state.ready || typeof window === 'undefined') return
  try {
    state.seen = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}
  } catch {
    state.seen = {}
  }
  state.ready = true
}

/**
 * Whether to flag a feature as new. Always false on the server and before
 * the client has read localStorage, so the badge never flashes for users who
 * have already seen the feature and SSR markup stays stable.
 */
export function isFeatureNew(key, now = Date.now()) {
  load()
  const feature = NEW_FEATURES[key]
  if (!state.ready || !feature) return false
  if (feature.pinned) return true
  if (now >= new Date(`${feature.until}T00:00:00Z`).getTime()) return false
  return !state.seen[key]
}

export function isFeaturePinned(key) {
  return !!NEW_FEATURES[key]?.pinned
}

export function markFeatureSeen(key) {
  load()
  if (!state.ready || state.seen[key]) return
  state.seen = { ...state.seen, [key]: Date.now() }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.seen))
  } catch {
    // private mode / storage full: hidden for this visit only
  }
}
