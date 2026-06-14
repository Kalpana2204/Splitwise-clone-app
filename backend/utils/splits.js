/**
 * Calculate expense splits based on amount, type, and inputs.
 * Uses integer math (cents) to avoid floating-point errors.
 * 
 * @param {number} totalAmount - Total amount of the expense (e.g., 90.00)
 * @param {string} splitType - "EQUALLY", "UNEQUALLY", "PERCENTAGE", "SHARE"
 * @param {Array<number>} participantIds - Array of User IDs participating
 * @param {Array<{userId: number, shareVal: number}>} splitsInput - Custom split values
 * @returns {Array<{userId: number, amount: number, shareVal: number}>} Calculated splits
 */
function calculateSplits(totalAmount, splitType, participantIds, splitsInput) {
  const totalCents = Math.round(totalAmount * 100);
  const n = participantIds.length;
  
  if (n === 0) {
    throw new Error("No participants selected for splitting.");
  }

  const result = [];

  switch (splitType) {
    case "EQUALLY": {
      const baseCents = Math.floor(totalCents / n);
      let remainderCents = totalCents - (baseCents * n);
      
      participantIds.forEach((userId, index) => {
        // Distribute remainder cents to first participants
        const adjustment = (index < remainderCents) ? 1 : 0;
        const calculatedCents = baseCents + adjustment;
        result.push({
          userId,
          amount: calculatedCents / 100,
          shareVal: 1
        });
      });
      break;
    }
    
    case "UNEQUALLY": {
      let sumCents = 0;
      participantIds.forEach(userId => {
        const input = splitsInput.find(s => s.userId === userId);
        if (!input || typeof input.shareVal !== "number" || input.shareVal < 0) {
          throw new Error(`Invalid or missing unequal amount for user ${userId}`);
        }
        const userCents = Math.round(input.shareVal * 100);
        sumCents += userCents;
        result.push({
          userId,
          amount: input.shareVal,
          shareVal: input.shareVal
        });
      });

      if (sumCents !== totalCents) {
        throw new Error(`The sum of split amounts ($${(sumCents / 100).toFixed(2)}) must equal the total expense amount ($${totalAmount.toFixed(2)}).`);
      }
      break;
    }

    case "PERCENTAGE": {
      let sumPct = 0;
      let calculatedSumCents = 0;
      
      // First pass: calculate rounded cents
      participantIds.forEach(userId => {
        const input = splitsInput.find(s => s.userId === userId);
        if (!input || typeof input.shareVal !== "number" || input.shareVal < 0) {
          throw new Error(`Invalid or missing percentage for user ${userId}`);
        }
        sumPct += input.shareVal;
        
        const userCents = Math.round((input.shareVal / 100) * totalCents);
        calculatedSumCents += userCents;
        
        result.push({
          userId,
          amount: userCents, // Stored temporarily as cents for adjustments
          shareVal: input.shareVal
        });
      });

      // Verify percentages sum to 100 (allow minor float tolerance e.g. 99.99 to 100.01)
      if (Math.abs(sumPct - 100) > 0.01) {
        throw new Error(`The sum of percentages must equal exactly 100%. Current sum: ${sumPct}%`);
      }

      // Second pass: adjust rounding errors
      let diffCents = totalCents - calculatedSumCents;
      if (diffCents !== 0) {
        // Adjust the first user's share
        result[0].amount += diffCents;
      }

      // Convert back to dollars
      result.forEach(item => {
        item.amount = item.amount / 100;
      });
      break;
    }

    case "SHARE": {
      let totalShares = 0;
      participantIds.forEach(userId => {
        const input = splitsInput.find(s => s.userId === userId);
        if (!input || typeof input.shareVal !== "number" || input.shareVal < 0) {
          throw new Error(`Invalid or missing share for user ${userId}`);
        }
        totalShares += input.shareVal;
      });

      if (totalShares <= 0) {
        throw new Error("Total shares must be greater than 0.");
      }

      let calculatedSumCents = 0;
      participantIds.forEach(userId => {
        const input = splitsInput.find(s => s.userId === userId);
        const userCents = Math.round((input.shareVal / totalShares) * totalCents);
        calculatedSumCents += userCents;
        
        result.push({
          userId,
          amount: userCents, // Stored as cents
          shareVal: input.shareVal
        });
      });

      // Adjust rounding errors
      let diffCents = totalCents - calculatedSumCents;
      if (diffCents !== 0) {
        result[0].amount += diffCents;
      }

      // Convert back to dollars
      result.forEach(item => {
        item.amount = item.amount / 100;
      });
      break;
    }

    default:
      throw new Error(`Unsupported split type: ${splitType}`);
  }

  return result;
}

module.exports = { calculateSplits };
