/**
 * The affiliates in a swap memo ("sto/x3", "0/1") with their names and fees.
 *
 * @param {{affiliate?: string, fee?: string|number}} memo parsed memo
 * @param {object} names affiliateMap from utils: code -> { name } or a string
 * @returns {{list: Array<{code: string, name: string|null, bps: number|null}>, bps: string}}
 *   `bps` is the fees as written, e.g. "0 + 1 bps"
 */
export function resolveAffiliates(memo, names = {}) {
  const codes = String(memo?.affiliate ?? '')
    .split('/')
    .map((code) => code.trim())
    .filter(Boolean)
  const fees = String(memo?.fee ?? '')
    .split('/')
    .filter((fee) => fee !== '')
    .map((fee) => parseInt(fee, 10) || 0)

  const list = codes.map((code, i) => {
    const known = names[code]
    const name = known ? (known.name ?? known) : null
    return {
      code,
      // Plain "THORChain" would read as the protocol, not its web app.
      name: name === 'THORChain' ? 'THORChain interface' : name,
      // With unequal counts there's no telling whose fee is whose.
      bps: fees.length === codes.length ? fees[i] : null,
    }
  })
  return {
    list,
    bps: codes.length && fees.length ? `${fees.join(' + ')} bps` : '',
  }
}
