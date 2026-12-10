import endpoints from './endpoints'
// axios instance
import { $axiosInstace } from './index'

export function getTHORLastBlock() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'lastblock'
  )
}

export function getBlockHeight(height) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `block?height=${height}`
  )
}

export function getQuote(params) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'quote/swap',
    {
      params,
    }
  )
}

export function getChurn() {
  return $axiosInstace.get(endpoints[process.env.NETWORK].SERVER_URL + 'churns')
}

export function getOutboundsDetail() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/outbounds'
  )
}

export function getInfraEarnings(params) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'earnings',
    {
      params,
    }
  )
}

// Per-node churn earnings (last 90 days + pending churn) for a bond provider / operator
export function getBondChurns(address) {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `bonds/${address}/churns`
  )
}
