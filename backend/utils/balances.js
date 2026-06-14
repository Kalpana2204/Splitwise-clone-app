/**
 * Calculate pairwise balances and net balances for group members.
 * 
 * @param {Array<Object>} members - Group members: Array of { id, username, email }
 * @param {Array<Object>} expenses - Group expenses: Array of { id, amount, payerId, splits: [{ userId, amount }] }
 * @param {Array<Object>} settlements - Group settlements: Array of { id, payerId, payeeId, amount }
 * @returns {Object} Balance details containing pairwise debts and individual summaries
 */
function calculateGroupBalances(members, expenses, settlements) {
  // Initialize pairwise debt map: debts[debtorId][creditorId] = amount
  const debts = {};
  
  // Initialize for all member pairs
  members.forEach(m1 => {
    debts[m1.id] = {};
    members.forEach(m2 => {
      debts[m1.id][m2.id] = 0;
    });
  });

  // 1. Process Expenses: debtor owes creditor the split amount
  expenses.forEach(exp => {
    const creditorId = exp.payerId;
    exp.splits.forEach(split => {
      const debtorId = split.userId;
      if (debtorId !== creditorId && debts[debtorId] && debts[debtorId][creditorId] !== undefined) {
        // Convert split amount to cents for integer math during summation
        debts[debtorId][creditorId] += Math.round(Number(split.amount) * 100);
      }
    });
  });

  // 2. Process Settlements: debtor pays creditor, reducing the debt
  settlements.forEach(settle => {
    const debtorId = settle.payerId;
    const creditorId = settle.payeeId;
    if (debts[debtorId] && debts[debtorId][creditorId] !== undefined) {
      debts[debtorId][creditorId] -= Math.round(Number(settle.amount) * 100);
    }
  });

  // 3. Net Pairwise Debts: net out u1 owes u2 vs u2 owes u1
  const netDebtsList = [];
  const memberIds = members.map(m => m.id);
  
  // Keep track of total owe and owed per user
  const userOwesMap = {};
  const userOwedMap = {};
  members.forEach(m => {
    userOwesMap[m.id] = 0;
    userOwedMap[m.id] = 0;
  });

  for (let i = 0; i < memberIds.length; i++) {
    for (let j = i + 1; j < memberIds.length; j++) {
      const u1 = memberIds[i];
      const u2 = memberIds[j];

      const u1OwesU2 = debts[u1][u2];
      const u2OwesU1 = debts[u2][u1];

      const diff = u1OwesU2 - u2OwesU1;
      const amount = Math.abs(diff) / 100;
      
      if (amount > 0.005) { // Threshold for floating point and rounding: 0.5 cents
        const debtor = diff > 0 ? u1 : u2;
        const creditor = diff > 0 ? u2 : u1;
        
        const debtorUser = members.find(m => m.id === debtor);
        const creditorUser = members.find(m => m.id === creditor);

        netDebtsList.push({
          from: debtor,
          fromUsername: debtorUser ? debtorUser.username : "Unknown",
          to: creditor,
          toUsername: creditorUser ? creditorUser.username : "Unknown",
          amount: Number(amount.toFixed(2))
        });

        // Add to individual summaries
        userOwesMap[debtor] += amount;
        userOwedMap[creditor] += amount;
      }
    }
  }

  // 4. Build Individual Summary objects
  const summary = members.map(member => {
    const owe = Number(userOwesMap[member.id].toFixed(2));
    const owed = Number(userOwedMap[member.id].toFixed(2));
    const net = Number((owed - owe).toFixed(2));
    
    return {
      userId: member.id,
      username: member.username,
      email: member.email,
      totalOwe: owe,
      totalOwed: owed,
      netBalance: net
    };
  });

  return {
    debts: netDebtsList,
    summary
  };
}

module.exports = { calculateGroupBalances };
