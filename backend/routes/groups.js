const express = require("express");
const prisma = require("../prismaClient");
const authMiddleware = require("../middleware/authMiddleware");
const { calculateGroupBalances } = require("../utils/balances");

const router = express.Router();

// Apply auth middleware to all group routes
router.use(authMiddleware);

// Create a new group
router.post("/", async (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ error: "Group name is required." });
  }

  try {
    // Run inside transaction to create group and add creator as member
    const newGroup = await prisma.$transaction(async (tx) => {
      const group = await tx.group.create({
        data: {
          name,
          description,
          creatorId: req.user.id
        }
      });

      await tx.groupMember.create({
        data: {
          groupId: group.id,
          userId: req.user.id
        }
      });

      return group;
    });

    return res.status(201).json(newGroup);
  } catch (error) {
    console.error("Create group error:", error);
    return res.status(500).json({ error: "Failed to create group." });
  }
});

// List all groups for current user
router.get("/", async (req, res) => {
  try {
    const memberships = await prisma.groupMember.findMany({
      where: { userId: req.user.id },
      include: {
        group: {
          include: {
            members: {
              include: {
                user: {
                  select: { id: true, email: true, username: true }
                }
              }
            },
            expenses: {
              select: { amount: true }
            }
          }
        }
      }
    });

    const groups = memberships.map(m => {
      const g = m.group;
      const totalExpensesAmount = g.expenses.reduce((sum, e) => sum + Number(e.amount), 0);
      return {
        id: g.id,
        name: g.name,
        description: g.description,
        creatorId: g.creatorId,
        createdAt: g.createdAt,
        members: g.members.map(mem => mem.user),
        expensesCount: g.expenses.length,
        totalExpensesAmount
      };
    });

    return res.json(groups);
  } catch (error) {
    console.error("List groups error:", error);
    return res.status(500).json({ error: "Failed to fetch groups." });
  }
});

// Get group details, including calculations for pairwise balances
router.get("/:id", async (req, res) => {
  const groupId = parseInt(req.params.id);

  if (isNaN(groupId)) {
    return res.status(400).json({ error: "Invalid group ID." });
  }

  try {
    // Verify membership first
    const membership = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
          userId: req.user.id
        }
      }
    });

    if (!membership) {
      return res.status(403).json({ error: "You are not a member of this group." });
    }

    // Fetch group details along with members, expenses, and settlements
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, email: true, username: true }
            }
          }
        },
        expenses: {
          include: {
            payer: {
              select: { id: true, username: true }
            },
            splits: {
              include: {
                user: {
                  select: { id: true, username: true }
                }
              }
            }
          },
          orderBy: { createdAt: "desc" }
        },
        settlements: {
          include: {
            payer: { select: { id: true, username: true } },
            payee: { select: { id: true, username: true } }
          },
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!group) {
      return res.status(404).json({ error: "Group not found." });
    }

    // Format data for balance utility
    const membersList = group.members.map(m => m.user);
    const balances = calculateGroupBalances(membersList, group.expenses, group.settlements);

    // Format group response
    const formattedGroup = {
      id: group.id,
      name: group.name,
      description: group.description,
      creatorId: group.creatorId,
      createdAt: group.createdAt,
      members: membersList,
      expenses: group.expenses.map(e => ({
        id: e.id,
        description: e.description,
        amount: Number(e.amount),
        payerId: e.payerId,
        payerName: e.payer.username,
        splitType: e.splitType,
        createdAt: e.createdAt,
        splits: e.splits.map(s => ({
          userId: s.userId,
          username: s.user.username,
          amount: Number(s.amount),
          shareVal: Number(s.shareVal)
        }))
      })),
      settlements: group.settlements.map(s => ({
        id: s.id,
        payerId: s.payerId,
        payerName: s.payer.username,
        payeeId: s.payeeId,
        payeeName: s.payee.username,
        amount: Number(s.amount),
        createdAt: s.createdAt
      })),
      balances
    };

    return res.json(formattedGroup);
  } catch (error) {
    console.error("Get group detail error:", error);
    return res.status(500).json({ error: "Failed to fetch group details." });
  }
});

// Add a member to a group by email
router.post("/:id/members", async (req, res) => {
  const groupId = parseInt(req.params.id);
  const { email } = req.body;

  if (isNaN(groupId) || !email) {
    return res.status(400).json({ error: "Group ID and email are required." });
  }

  try {
    // Verify current user is a member of this group
    const currentMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
          userId: req.user.id
        }
      }
    });

    if (!currentMember) {
      return res.status(403).json({ error: "Only group members can add new participants." });
    }

    // Find user by email
    const userToAdd = await prisma.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!userToAdd) {
      return res.status(404).json({ error: `User with email '${email}' is not registered.` });
    }

    // Check if user is already a member
    const existingMembership = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
          userId: userToAdd.id
        }
      }
    });

    if (existingMembership) {
      return res.status(400).json({ error: "User is already a member of this group." });
    }

    // Add to group
    await prisma.groupMember.create({
      data: {
        groupId,
        userId: userToAdd.id
      }
    });

    return res.status(201).json({
      message: "User added successfully.",
      user: {
        id: userToAdd.id,
        email: userToAdd.email,
        username: userToAdd.username
      }
    });
  } catch (error) {
    console.error("Add group member error:", error);
    return res.status(500).json({ error: "Failed to add member to group." });
  }
});

// Remove a member from a group (blocked if they have active balance != 0)
router.delete("/:id/members/:userId", async (req, res) => {
  const groupId = parseInt(req.params.id);
  const userIdToRemove = parseInt(req.params.userId);

  if (isNaN(groupId) || isNaN(userIdToRemove)) {
    return res.status(400).json({ error: "Invalid group ID or user ID." });
  }

  try {
    // Verify membership of active requester
    const currentMember = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
          userId: req.user.id
        }
      }
    });

    if (!currentMember) {
      return res.status(403).json({ error: "Only members of this group can remove participants." });
    }

    // Verify user to remove is currently a member
    const membershipToRemove = await prisma.groupMember.findUnique({
      where: {
        groupId_userId: {
          groupId,
          userId: userIdToRemove
        }
      }
    });

    if (!membershipToRemove) {
      return res.status(404).json({ error: "User is not a member of this group." });
    }

    // Retrieve group details to check balances
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: {
          include: {
            user: { select: { id: true, email: true, username: true } }
          }
        },
        expenses: {
          include: { splits: true }
        },
        settlements: true
      }
    });

    const membersList = group.members.map(m => m.user);
    const balances = calculateGroupBalances(membersList, group.expenses, group.settlements);
    
    // Find the user's net balance summary in this group
    const userSummary = balances.summary.find(s => s.userId === userIdToRemove);
    
    if (userSummary && Math.abs(userSummary.netBalance) > 0.005) {
      return res.status(400).json({
        error: `Cannot remove member. User has a non-zero balance ($${userSummary.netBalance.toFixed(2)}) and must settle up first.`
      });
    }

    // Proceed with deletion
    await prisma.groupMember.delete({
      where: {
        groupId_userId: {
          groupId,
          userId: userIdToRemove
        }
      }
    });

    return res.json({ message: "User removed successfully from the group." });
  } catch (error) {
    console.error("Remove group member error:", error);
    return res.status(500).json({ error: "Failed to remove member from group." });
  }
});

module.exports = router;
