// Every threshold lives here. These are demo assumptions, meant to be calibrated on Nubra's data.
export const CONFIG = {
  // A habit is only shown with at least this many occurrences and this much ₹ cost.
  minOccurrences: 5,
  minCostInr: 1000,
  maxHabitsShown: 3,

  revenge: { windowMin: 30, sizeMultiple: 1.5 },
  expiryLottery: { minOtmPct: 0.005, maxPremium: 30 },
  holdingLosers: { holdMultiple: 2, minWins: 5, minLosses: 5 },
  overtrading: { afterTradeN: 5 },

  strength: {
    minTrades: 5,
    windows: [
      { from: '09:15', to: '11:00', label: 'before 11 am' },
      { from: '11:00', to: '13:00', label: 'between 11 am and 1 pm' },
      { from: '13:00', to: '15:30', label: 'after 1 pm' },
    ],
  },

  // Illustrative charges model: flat brokerage per order + a blended statutory rate on turnover.
  charges: { brokeragePerOrder: 20, statutoryRate: 0.0011 },

  // Illustrative lot size. Verify against the current NSE circular before quoting.
  lotSize: { NIFTY: 65 } as Record<string, number>,
}
