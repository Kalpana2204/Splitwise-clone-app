const express = require("express");
const prisma = require("../prismaClient");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

// Record a settlement (payment) between users in a group
router.post("/", async (req, res) => {
  const { groupId, payerId, payeeId, amount } = req.body;

  if (!groupId || !payerId || !payeeId || !amount) {
    return res.status(400).json({ error: "Group ID, payer ID, payee ID, and amount are required." });
  }

  const numericAmount = parseFloat(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: "Amount must be a positive number." });
  }

  if (payerId === payeeId) {
    return res.status(400).json({ error: "Payer and payee cannot be the same user." });
  }

  try {
    // Verify membership of group: requester, payer, and payee must be in the group
    const groupMembers = await prisma.groupMember.findMany({
      where: { groupId },
      select: { userId: true }
    });

    const memberIds = groupMembers.map(m => m.userId);

    if (!memberIds.includes(req.user.id)) {
      return res.status(403).json({ error: "You are not a member of this group." });
    }

    if (!memberIds.includes(payerId)) {
      return res.status(400).json({ error: "Selected payer is not a member of this group." });
    }

    if (!memberIds.includes(payeeId)) {
      return res.status(400).json({ error: "Selected payee is not a member of this group." });
    }

    // Save settlement
    const settlement = await prisma.settlement.create({
      data: {
        groupId,
        payerId,
        payeeId,
        amount: numericAmount
      },
      include: {
        payer: { select: { id: true, username: true } },
        payee: { select: { id: true, username: true } }
      }
    });

    return res.status(201).json({
      id: settlement.id,
      groupId: settlement.groupId,
      payerId: settlement.payerId,
      payerName: settlement.payer.username,
      payeeId: settlement.payeeId,
      payeeName: settlement.payee.username,
      amount: Number(settlement.amount),
      createdAt: settlement.createdAt
    });
  } catch (error) {
    console.error("Create settlement error:", error);
    return res.status(500).json({ error: "Failed to record settlement." });
  }
});

module.exports = router;
