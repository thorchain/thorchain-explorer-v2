export const stagenetNav = {
  navbarLists: [
    {
      name: 'Overview',
      unicon: 'appsUnselected',
      icon: 'appsSelected',
      link: '/dashboard',
    },
    {
      name: 'Nodes',
      unicon: 'layersUnselected',
      icon: 'layersSelected',
      link: '/nodes',
    },
    {
      name: 'Network',
      unicon: 'vectorUnselected',
      icon: 'vectorSelected',
      link: '/network',
      submenu: [
        {
          name: 'Overview',
          link: '/network',
        },
        {
          name: 'Votes',
          link: '/network/votes',
        },
        {
          name: 'Pendulum',
          link: '/network/pendulum',
        },
        {
          name: 'Earnings',
          link: '/network/earnings',
        },
        {
          name: 'Outbound Fees',
          link: '/network/outbound-fees',
        },
        {
          name: 'Network Settings',
          link: '/network/settings',
        },
      ],
    },
    {
      name: 'Transactions',
      unicon: 'exchangeUnselected',
      icon: 'exchangeSelected',
      link: '/txs',
      submenu: [
        {
          name: 'Transactions',
          link: '/txs',
        },
        {
          name: 'TOP Swaps',
          link: '/swaps',
        },
        {
          name: 'Holders',
          link: '/holders',
        },
      ],
    },
    {
      name: 'Pools',
      unicon: 'swimmerUnselected',
      icon: 'swimmerSelected',
      link: '/pools',
      submenu: [
        {
          name: 'Pools',
          link: '/pools',
        },
        {
          name: 'TVL by Chain',
          link: '/pools/tvl',
        },
        {
          name: 'Pool Depths',
          link: '/pools/depths',
        },
      ],
    },
    {
      name: 'THORFi',
      unicon: 'financeUnselected',
      icon: 'financeSelected',
      link: '/thorfi',
      submenu: [
        {
          name: 'TCY',
          link: '/thorfi/tcy',
        },
        {
          name: 'Synths',
          link: '/thorfi/synths',
        },
      ],
    },
    {
      name: 'Vaults',
      unicon: 'shieldUnselected',
      icon: 'shieldSelected',
      link: '/vaults',
    },
    {
      name: 'Rujira',
      unicon: 'chartUnselected',
      icon: 'chartSelected',
      link: '/rujira',
      submenu: [
        {
          name: 'Contracts',
          link: '/rujira/contracts',
        },
        {
          name: 'Tokens',
          link: '/rujira/tokens',
        },
      ],
    },
  ],
}
export const dynamicLinks = {
  txLink: {
    basePath: '/tx/',
  },
  addressLink: {
    basePath: '/address/',
  },
  stakersLink: {
    basePath: '/stakers',
  },
  chartsLink: {
    basePath: '/charts/',
  },
  blockLink: {
    basePath: '/block/',
  },
  poolLink: {
    basePath: '/pool/',
  },
}
