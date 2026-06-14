const express = require("express");
const prisma = require("../prismaClient");
const authMiddleware = require("../middleware/authMiddleware");
const { calculateGroupBalances } = require("../utils/balances");

const router = express.Router();

router.use(authMiddleware);

// Get global balance summary across all groups for the logged-in user
router.get("/summary", async (req, res) => {
  try {
    const userId = req.user.id;

    // Fetch all groups user belongs to
    const memberships = await prisma.groupMember.findMany({
      where: { userId },
      select: { groupId: true }
    });

    const groupIds = memberships.map(m => m.groupId);

    // Fetch full data for these groups
    const groups = await prisma.group.findMany({
      where: { id: { in: groupIds } },
      include: {
        members: {
          include: {
            user: { select: { id: true, email: true, username: true } }
          }
        },
        expenses: {
          include: {
            splits: true
          }
        },
        settlements: true
      }
    });

    // We will aggregate net pairwise debts across ALL groups
    // key: otherUserId, value: positive (they owe me) or negative (I owe them) in cents
    const globalBalancesCents = {};
    const userIdToUsername = {};

    groups.forEach(group => {
      const membersList = group.members.map(m => m.user);
      
      // Store usernames for lookup
      membersList.forEach(m => {
        if (m.id !== userId) {
          userIdToUsername[m.id] = m.username;
        }
      });

      // Calculate balances for this specific group
      const groupBalances = calculateGroupBalances(membersList, group.expenses, group.settlements);

      // Aggregate
      groupBalances.debts.forEach(debt => {
        if (debt.from === userId) {
          // I owe debt.to
          const cred = debt.to;
          globalBalancesCents[cred] = (globalBalancesCents[cred] || 0) - Math.round(debt.amount * 100);
        } else if (debt.to === userId) {
          // debt.from owes me
          const deb = debt.from;
          globalBalancesCents[deb] = (globalBalancesCents[deb] || 0) + Math.round(debt.amount * 100);
        }
      });
    });

    // Build the final details list
    const details = [];
    let totalOwe = 0;
    let totalOwed = 0;

    Object.keys(globalBalancesCents).forEach(otherIdStr => {
      const otherId = parseInt(otherIdStr);
      const balanceCents = globalBalancesCents[otherId];
      const amount = Math.abs(balanceCents) / 100;

      if (amount > 0.005) { // filter out zero balances
        const username = userIdToUsername[otherId] || "Unknown User";
        
        if (balanceCents > 0) {
          // They owe me
          totalOwed += amount;
          details.push({
            userId: otherId,
            username,
            amount: Number(amount.toFixed(2)) // Positive means they owe you
          });
        } else {
          // I owe them
          totalOwe += amount;
          details.push({
            userId: otherId,
            username,
            amount: Number((-amount).toFixed(2)) // Negative means you owe them
          });
        }
      }
    });

    const netBalance = Number((totalOwed - totalOwe).toFixed(2));

    return res.json({
      totalOwe: Number(totalOwe.toFixed(2)),
      totalOwed: Number(totalOwed.toFixed(2)),
      netBalance,
      details
    });
  } catch (error) {
    console.error("Global balance summary error:", error);
    return res.status(500).json({ error: "Failed to load balance summary." });
  }
});

module.exports = router;
