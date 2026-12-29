import Vue from 'vue'
import { isTxPath, originOf } from '~/utils/txOrigin'

export default function ({ app }, inject) {
  const origin = Vue.observable({ path: null })
  inject('txOrigin', origin)

  app.router.afterEach((to, from) => {
    if (!isTxPath(to.path)) return
    const { state } = window.history
    origin.path = originOf({
      saved: state?.txOrigin,
      from,
      current: origin.path,
    })
    // in the history entry, so a reload keeps it
    window.history.replaceState({ ...state, txOrigin: origin.path }, '')
  })
}
