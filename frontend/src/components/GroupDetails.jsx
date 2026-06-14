import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import ExpenseModal from "./ExpenseModal";
import SettleUpModal from "./SettleUpModal";
import ExpenseChat from "./ExpenseChat";

export default function GroupDetails({ groupId, onBack }) {
  const { user, apiFetch } = useAuth();
  const [group, setGroup] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [loading, setLoading] = useState(true);

  // Modal open states
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [selectedExpenseId, setSelectedExpenseId] = useState(null);

  const fetchGroupDetails = async () => {
    try {
      setLoading(true);
      const data = await apiFetch(`/api/groups/${groupId}`);
      setGroup(data);
      setError("");
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load group details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroupDetails();
  }, [groupId]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    try {
      setError("");
      setSuccess("");
      const res = await apiFetch(`/api/groups/${groupId}/members`, {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail.trim() })
      });
      setInviteEmail("");
      setSuccess(res.message || "User added successfully.");
      await fetchGroupDetails();
    } catch (err) {
      setError(err.message || "Failed to add user.");
    }
  };

  const handleRemoveMember = async (memberId) => {
    if (!window.confirm("Are you sure you want to remove this member from the group?")) return;

    try {
      setError("");
      setSuccess("");
      const res = await apiFetch(`/api/groups/${groupId}/members/${memberId}`, {
        method: "DELETE"
      });
      setSuccess(res.message || "Member removed.");
      await fetchGroupDetails();
    } catch (err) {
      setError(err.message || "Failed to remove member.");
    }
  };

  if (loading && !group) {
    return (
      <div className="dashboard-container" style={{ justifyContent: "center", display: "flex", padding: "6rem" }}>
        <div className="empty-state">Loading group details...</div>
      </div>
    );
  }

  if (error && !group) {
    return (
      <div className="dashboard-container" style={{ padding: "4rem" }}>
        <div className="alert alert-error">{error}</div>
        <button className="btn btn-secondary" onClick={onBack}>Go back to Dashboard</button>
      </div>
    );
  }

  // Calculate current user's net status inside this group
  const mySummary = group.balances.summary.find(s => s.userId === user.id);
  const myNet = mySummary ? mySummary.netBalance : 0;

  return (
    <div className="group-detail-grid">
      {/* Group Header block */}
      <div className="group-header-block">
        <div className="group-header-text">
          <h2>{group.name}</h2>
          {group.description && <p>{group.description}</p>}
        </div>
        <div style={{ display: "flex", gap: "0.75rem" }}>
          <button className="btn btn-secondary" onClick={onBack}>
            &larr; Back
          </button>
          <button className="btn btn-primary" onClick={() => setIsExpenseModalOpen(true)}>
            + Add Expense
          </button>
          <button className="btn btn-secondary" style={{ borderColor: "var(--accent-mint)", color: "var(--accent-mint)" }} onClick={() => setIsSettleModalOpen(true)}>
            Settle Up
          </button>
        </div>
      </div>

      {/* Left panel: Member management */}
      <div className="panel">
        <div className="panel-title">Members ({group.members.length})</div>
        
        {success && <div className="alert alert-success" style={{ padding: "0.5rem" }}>{success}</div>}
        {error && <div className="alert alert-error" style={{ padding: "0.5rem" }}>{error}</div>}

        {/* Add Member form */}
        <form onSubmit={handleAddMember} style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <input
            type="email"
            className="input-field"
            style={{ fontSize: "0.85rem", padding: "0.5rem 0.75rem" }}
            placeholder="Invite member by email..."
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-secondary" style={{ padding: "0.4rem" }}>
            Add Member
          </button>
        </form>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "1rem" }}>
          {group.members.map(member => (
            <div key={member.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.4rem 0.6rem", background: "var(--bg-tertiary)", borderRadius: "6px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }}>
                <div className="user-avatar" style={{ width: "20px", height: "20px", fontSize: "0.7rem" }}>
                  {member.username.slice(0,2).toUpperCase()}
                </div>
                <span>{member.username} {member.id === user.id && "(You)"}</span>
              </div>
              {member.id !== user.id && (
                <button 
                  className="modal-close" 
                  style={{ fontSize: "1.1rem" }}
                  onClick={() => handleRemoveMember(member.id)}
                  title="Remove from group"
                >
                  &times;
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Center panel: Expense & Settlement feed */}
      <div className="panel" style={{ gap: "1rem" }}>
        <div className="panel-title">Activity Feed</div>
        
        {group.expenses.length === 0 && group.settlements.length === 0 ? (
          <div className="empty-state">No activity yet. Record an expense or repayment above!</div>
        ) : (
          <div className="expense-feed">
            {/* Merge expenses and settlements, sorting by date descending */}
            {[
              ...group.expenses.map(e => ({ ...e, feedType: "expense" })),
              ...group.settlements.map(s => ({ ...s, feedType: "settlement" }))
            ]
              .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
              .map(item => {
                const dateObj = new Date(item.createdAt);
                const month = dateObj.toLocaleString("default", { month: "short" });
                const day = dateObj.getDate();

                if (item.feedType === "expense") {
                  const share = item.splits.find(s => s.userId === user.id);
                  const oweText = item.payerId === user.id 
                    ? `You paid $${item.amount.toFixed(2)}` 
                    : `${item.payerName} paid $${item.amount.toFixed(2)}`;

                  return (
                    <div key={`exp-${item.id}`} className="expense-card" onClick={() => setSelectedExpenseId(item.id)}>
                      <div className="expense-meta">
                        <div className="expense-date">
                          <span>{month.toUpperCase()}</span>
                          <span className="day">{day}</span>
                        </div>
                        <div>
                          <div className="expense-desc">{item.description}</div>
                          <div className="expense-payer">{oweText}</div>
                        </div>
                      </div>
                      <div className="expense-amount-details">
                        <div className="amount-box">
                          {item.payerId === user.id ? (
                            <>
                              <div className="amount-label" style={{ color: "var(--accent-mint)" }}>You lent</div>
                              <span className="amount-value mint" style={{ color: "var(--accent-mint)" }}>
                                ${(item.amount - (share ? share.amount : 0)).toFixed(2)}
                              </span>
                            </>
                          ) : (
                            <>
                              <div className="amount-label" style={{ color: share ? "var(--accent-rose)" : "var(--text-muted)" }}>
                                {share ? "You owe" : "Not involved"}
                              </div>
                              <span className="amount-value" style={{ color: share ? "var(--accent-rose)" : "var(--text-muted)" }}>
                                {share ? `$${share.amount.toFixed(2)}` : "$0.00"}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                } else {
                  // Repayment settlement card
                  const isPayer = item.payerId === user.id;
                  const isPayee = item.payeeId === user.id;

                  let repaymentText = `${item.payerName} paid ${item.payeeName} $${item.amount.toFixed(2)}`;
                  if (isPayer) repaymentText = `You settled up and paid ${item.payeeName} $${item.amount.toFixed(2)}`;
                  if (isPayee) repaymentText = `${item.payerName} settled up and paid you $${item.amount.toFixed(2)}`;

                  return (
                    <div 
                      key={`settle-${item.id}`} 
                      className="expense-card" 
                      style={{ cursor: "default", background: "rgba(255, 255, 255, 0.01)", borderColor: "rgba(255, 255, 255, 0.03)" }}
                    >
                      <div className="expense-meta">
                        <div className="expense-date" style={{ background: "rgba(139, 92, 246, 0.08)" }}>
                          <span style={{ color: "var(--accent-violet)" }}>SETTLE</span>
                          <span className="day" style={{ color: "var(--accent-violet)", fontSize: "0.9rem" }}>✓</span>
                        </div>
                        <div>
                          <div className="expense-payer" style={{ fontSize: "0.95rem", color: "var(--text-primary)", fontWeight: 500 }}>
                            {repaymentText}
                          </div>
                          <div className="expense-payer" style={{ fontSize: "0.75rem" }}>
                            Recorded Repayment
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }
              })}
          </div>
        )}
      </div>

      {/* Right panel: Pairwise balances inside group */}
      <div className="panel">
        <div className="panel-title">Balances Summary</div>
        
        {/* User's local balance card */}
        <div className={`stat-card ${myNet > 0 ? "owed" : myNet < 0 ? "owe" : ""}`} style={{ padding: "1rem" }}>
          <span className="stat-label" style={{ fontSize: "0.75rem" }}>Your status in group</span>
          <span className={`stat-value ${myNet > 0 ? "mint" : myNet < 0 ? "rose" : ""}`} style={{ fontSize: "1.4rem" }}>
            {myNet > 0 ? "You are owed" : myNet < 0 ? "You owe" : "Settled"} ${Math.abs(myNet).toFixed(2)}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", marginTop: "0.5rem" }}>
          {group.balances.debts.length === 0 ? (
            <div className="empty-state">No active balances. Everyone is settled!</div>
          ) : (
            group.balances.debts.map((debt, index) => (
              <div 
                key={index} 
                className={`debt-card ${debt.from === user.id ? "owe" : debt.to === user.id ? "owed" : ""}`}
                style={{ fontSize: "0.85rem", padding: "0.6rem 0.8rem" }}
              >
                <div>
                  <span style={{ fontWeight: 600 }}>{debt.fromUsername}</span>
                  <span style={{ color: "var(--text-muted)", margin: "0 0.25rem" }}>owes</span>
                  <span style={{ fontWeight: 600 }}>{debt.toUsername}</span>
                </div>
                <span className="debt-amount">${debt.amount.toFixed(2)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Expense Creator Modal */}
      {isExpenseModalOpen && (
        <ExpenseModal
          groupId={groupId}
          members={group.members}
          onClose={() => setIsExpenseModalOpen(false)}
          onSuccess={fetchGroupDetails}
        />
      )}

      {/* Settle Up Creator Modal */}
      {isSettleModalOpen && (
        <SettleUpModal
          groupId={groupId}
          members={group.members}
          suggestedDebts={group.balances.debts}
          onClose={() => setIsSettleModalOpen(false)}
          onSuccess={fetchGroupDetails}
        />
      )}

      {/* Expense Detail & Chat slide-in panel */}
      {selectedExpenseId && (
        <ExpenseChat
          expenseId={selectedExpenseId}
          onClose={() => setSelectedExpenseId(null)}
        />
      )}
    </div>
  );
}
