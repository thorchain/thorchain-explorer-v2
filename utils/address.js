// Known addresses: the name to show, and what kind of holder it is (the kinds
// are in utils/holders.js)
const known = {
  thor17gw75axcnr8747pkanye45pnrwk7p9c3cqncsv: ['Bond Module', 'module'],
  thor1dheycdevq39qlkxs2a6wuuzyn4aqxhve4qxtxt: ['Reserve Module', 'module'],
  thor1vmafl8f3s6uuzwnxkqz0eza47v6ecn0t086r2p: [
    'Protocol-owned liquidity',
    'module',
  ],
  thor1cqg8pyxnq03d88cl3xfn5wzjkguw5kh9enwte4: ['Binance Cold', 'exchange'],
  thor1g98cy3n9mmjrpn0sxmn63lztelera37n8n67c0: ['Pool Module', 'module'],
  thor1mtqtupwgjwn397w3dx9fqmqgzrfzq3240frash: ['Bybit', 'exchange'],
  thor1t2hav42urasnsvwa6x6fyezaex9f953plh72pq: ['Kraken Cold', 'exchange'],
  thor1t60f02r8jvzjrhtnjgfj4ne6rs5wjnejwmj7fh: ['Binance Hot', 'exchange'],
  thor10qh5272ktq4wes8ex343ky9rsuehcypddjh08k: [
    'Treasury Vultisig',
    'treasury',
  ],
  thor1lhufh0mwasa0lk9udppdegmvnkgqt08f0m9p5g: [
    'Treasury Vultisig 2',
    'treasury',
  ],
  thor1nm0rrq86ucezaf8uj35pq9fpwr5r82clphp95t: ['Kraken Hot', 'exchange'],
  thor1ss8rrf3twa20kf9frdyru05dmu2kg9ll2efcyd: ['TCY claim', 'module'],
  thor128a8hqnkaxyqv7qwajpggmfyudh64jl3c32vyv: ['TCY Stake', 'module'],
  thor1v8ppstuf6e3x0r4glqc68d5jqcs2tf38cg2q6y: ['Synth Module', 'module'],
  thor1egnvuppm2pzy8v77hfzqdaetmcz302sraygate: ['Maya Vault', 'protocol'],
}

const pick = (i) =>
  Object.fromEntries(Object.entries(known).map(([a, v]) => [a, v[i]]))

export const addressTypes = pick(1)

export default pick(0)
