import endpoints from './endpoints'
// axios instance
import { $axiosInstace } from './index'

const cosmwasmFallbacks = {
  mainnet: 'https://thorchain-api.ibs.team/',
}

export function getContractSmartQuery(address, query) {
  const queryData = JSON.stringify(query)
  const encodedQuery =
    typeof globalThis.btoa === 'function'
      ? globalThis.btoa(queryData)
      : globalThis.Buffer.from(queryData).toString('base64')
  const queryParam = encodeURIComponent(encodedQuery)
  const path = `cosmwasm/wasm/v1/contract/${address}/smart/${queryParam}`
  const primaryUrl = endpoints[process.env.NETWORK].THORNODE_URL + path
  const fallbackUrl = cosmwasmFallbacks[process.env.NETWORK]

  return $axiosInstace.get(primaryUrl).catch((error) => {
    if (!fallbackUrl || primaryUrl.startsWith(fallbackUrl)) throw error
    return $axiosInstace.get(fallbackUrl + path)
  })
}

// Uploaded contract codes, newest first, 100 (the most THORNode returns) a page
export function getWasmCodes(pageKey) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL + 'cosmwasm/wasm/v1/code',
    {
      params: {
        'pagination.reverse': true,
        'pagination.limit': 100,
        'pagination.key': pageKey,
      },
    }
  )
}

export function getWasmCodeContracts(codeId) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
      `cosmwasm/wasm/v1/code/${codeId}/contracts`
  )
}

export function getWasmContract(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].THORNODE_URL +
      `cosmwasm/wasm/v1/contract/${address}`
  )
}
