const express = require("express");
const prisma = require("../prismaClient");
const authMiddleware = require("../middleware/authMiddleware");
const { calculateSplits } = require("../utils/splits");

const router = express.Router();

// Apply auth middleware
router.use(authMiddleware);

// Create a new expense
router.post("/", async (req, res) => {
  const { groupId, description, amount, payerId, splitType, splits } = req.body;

  // Basic validations
  if (!groupId || !description || !amount || !payerId || !splitType || !splits || !Array.isArray(splits)) {
    return res.status(400).json({ error: "Missing required fields or invalid splits array." });
  }

  const numericAmount = parseFloat(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: "Amount must be a positive number." });
  }

  try {
    // 1. Verify group membership of current user, payer, and all split participants
    const groupMembers = await prisma.groupMember.findMany({
      where: { groupId },
      select: { userId: true }
    });

    const memberIds = groupMembers.map(m => m.userId);

    // Check current user is member
    if (!memberIds.includes(req.user.id)) {
      return res.status(403).json({ error: "You are not a member of this group." });
    }

    // Check payer is member
    if (!memberIds.includes(payerId)) {
      return res.status(400).json({ error: "Selected payer is not a member of this group." });
    }

    // Check all split participants are members
    const participantIds = splits.map(s => s.userId);
    const allParticipantsAreMembers = participantIds.every(id => memberIds.includes(id));
    if (!allParticipantsAreMembers) {
      return res.status(400).json({ error: "One or more split participants are not members of this group." });
    }

    // 2. Perform splits calculation using helper
    let calculatedSplits;
    try {
      calculatedSplits = calculateSplits(numericAmount, splitType, participantIds, splits);
    } catch (calcError) {
      return res.status(400).json({ error: calcError.message });
    }

    // 3. Create expense and splits in a single transaction
    const newExpense = await prisma.$transaction(async (tx) => {
      const expense = await tx.expense.create({
        data: {
          groupId,
          description,
          amount: numericAmount,
          payerId,
          creatorId: req.user.id,
          splitType
        }
      });

      // Map splits data to DB format
      const splitsData = calculatedSplits.map(s => ({
        expenseId: expense.id,
        userId: s.userId,
        amount: s.amount,
        shareVal: s.shareVal
      }));

      await tx.expenseSplit.createMany({
        data: splitsData
      });

      // Retrieve full created expense with splits
      return tx.expense.findUnique({
        where: { id: expense.id },
        include: {
          splits: {
            include: {
              user: { select: { id: true, username: true } }
            }
          },
          payer: { select: { id: true, username: true } }
        }
      });
    });

    return res.status(201).json(newExpense);
  } catch (error) {
    console.error("Create expense error:", error);
    return res.status(500).json({ error: "Failed to create expense." });
  }
});

// Get expense details with splits and live chat message log
router.get("/:id", async (req, res) => {
  const expenseId = parseInt(req.params.id);

  if (isNaN(expenseId)) {
    return res.status(400).json({ error: "Invalid expense ID." });
  }

  try {
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
      include: {
        splits: {
          include: {
            user: { select: { id: true, username: true } }
          }
        },
        payer: { select: { id: true, username: true } },
        group: {
          select: {
            members: { select: { userId: true } }
          }
        },
        messages: {
          include: {
            user: { select: { id: true, username: true } }
          },
          orderBy: { createdAt: "asc" }
        }
      }
    });

    if (!expense) {
      return res.status(404).json({ error: "Expense not found." });
    }

    // Verify user is in the group that this expense belongs to
    const isMember = expense.group.members.some(m => m.userId === req.user.id);
    if (!isMember) {
      return res.status(403).json({ error: "Access denied. You are not a member of the group." });
    }

    // Format final object
    const formattedExpense = {
      id: expense.id,
      groupId: expense.groupId,
      description: expense.description,
      amount: Number(expense.amount),
      payerId: expense.payerId,
      payerName: expense.payer.username,
      splitType: expense.splitType,
      createdAt: expense.createdAt,
      splits: expense.splits.map(s => ({
        userId: s.userId,
        username: s.user.username,
        amount: Number(s.amount),
        shareVal: Number(s.shareVal)
      })),
      messages: expense.messages.map(m => ({
        id: m.id,
        userId: m.userId,
        username: m.user.username,
        message: m.message,
        createdAt: m.createdAt
      }))
    };

    return res.json(formattedExpense);
  } catch (error) {
    console.error("Get expense detail error:", error);
    return res.status(500).json({ error: "Failed to fetch expense details." });
  }
});

// Post a chat message to an expense (REST endpoint + WebSocket broadcast)
router.post("/:id/messages", async (req, res) => {
  const expenseId = parseInt(req.params.id);
  const { message } = req.body;

  if (isNaN(expenseId) || !message || message.trim() === "") {
    return res.status(400).json({ error: "Valid message content is required." });
  }

  try {
    // Verify expense exists and user is group member
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
      include: {
        group: {
          select: {
            members: { select: { userId: true } }
          }
        }
      }
    });

    if (!expense) {
      return res.status(404).json({ error: "Expense not found." });
    }

    const isMember = expense.group.members.some(m => m.userId === req.user.id);
    if (!isMember) {
      return res.status(403).json({ error: "You are not a member of the group." });
    }

    // Save message to DB
    const savedMessage = await prisma.chatMessage.create({
      data: {
        expenseId,
        userId: req.user.id,
        message: message.trim()
      },
      include: {
        user: { select: { id: true, username: true } }
      }
    });

    const formattedMessage = {
      id: savedMessage.id,
      expenseId: savedMessage.expenseId,
      userId: savedMessage.userId,
      username: savedMessage.user.username,
      message: savedMessage.message,
      createdAt: savedMessage.createdAt
    };

    // If WebSocket io server is bound to req, broadcast it
    if (req.io) {
      req.io.to(`expense:${expenseId}`).emit("chat_message", formattedMessage);
    }

    return res.status(201).json(formattedMessage);
  } catch (error) {
    console.error("Post chat message error:", error);
    return res.status(500).json({ error: "Failed to post message." });
  }
});

module.exports = router;
