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

// Duration of every block in the last 24 hours, about 80 KB
export function getBlockDurations() {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + 'api/blockDuration'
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

// Per-node churn earnings (+ pending churn) for a bond provider / operator.
// The endpoint takes a period of 90d (its default), 180d or 365d.
export function getBondChurns(address, period = '365d') {
  return $axiosInstace.get(
    endpoints[process.env.NETWORK].SERVER_URL + `bonds/${address}/churns`,
    { params: { period } }
  )
}
