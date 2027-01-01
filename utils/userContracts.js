// Contracts that Rujira apps create for each user. There are hundreds and new
// ones appear daily, so they are known by the contract that created them, not
// by address. Their on-chain label is no proof: whoever creates a contract
// can write anything in it.
const CREATORS = {
  // Ghost credit
  thor1ekkt8wfls055t7f7yznj07j0s4mtndkq546swutzv2de7sfcxptq27duyt:
    'RUJI user credit account',
  // CALC manager
  thor136rwqvwy3flttm9wfnc5xgnlr6mu5k8e2elgzs2hdhuwf50w3l2q0nu2qu:
    'Recurring swap (CALC)',
}

// Contract addresses are 32 bytes, accounts 20
export const isContractAddress = (address) =>
  /^thor1[a-z0-9]{58}$/i.test(address ?? '')

export const userContractLabel = (creator) => CREATORS[creator] ?? ''
