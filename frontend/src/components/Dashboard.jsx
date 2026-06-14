import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

export default function Dashboard({ onSelectGroup }) {
  const { user, apiFetch, logout } = useAuth();
  const [groups, setGroups] = useState([]);
  const [balanceSummary, setBalanceSummary] = useState({ totalOwe: 0, totalOwed: 0, netBalance: 0, details: [] });
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const groupsData = await apiFetch("/api/groups");
      const summaryData = await apiFetch("/api/balances/summary");
      setGroups(groupsData);
      setBalanceSummary(summaryData);
      setError("");
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      setError("Group name is required.");
      return;
    }

    try {
      const newGroup = await apiFetch("/api/groups", {
        method: "POST",
        body: JSON.stringify({ name: groupName.trim(), description: groupDesc.trim() })
      });
      setGroupName("");
      setGroupDesc("");
      setIsCreateModalOpen(false);
      // Refresh list and select the newly created group
      await fetchDashboardData();
      onSelectGroup(newGroup.id);
    } catch (err) {
      setError(err.message || "Failed to create group.");
    }
  };

  return (
    <div className="dashboard-container">
      {/* Overall stats header */}
      <div className="stats-summary">
        <div className="stat-card owed">
          <span className="stat-label">You are owed</span>
          <span className="stat-value mint">${balanceSummary.totalOwed.toFixed(2)}</span>
        </div>
        <div className="stat-card owe">
          <span className="stat-label">You owe</span>
          <span className="stat-value rose">${balanceSummary.totalOwe.toFixed(2)}</span>
        </div>
        <div className="stat-card net">
          <span className="stat-label">Total Net Balance</span>
          <span className="stat-value violet">
            {balanceSummary.netBalance >= 0 ? "+" : ""}${balanceSummary.netBalance.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Left Sidebar: Groups list */}
      <div className="panel">
        <div className="panel-title">
          <span>Groups</span>
          <button className="btn btn-primary" style={{ padding: "0.4rem 0.8rem", fontSize: "0.8rem" }} onClick={() => setIsCreateModalOpen(true)}>
            + Create
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="empty-state">Loading groups...</div>
        ) : groups.length === 0 ? (
          <div className="empty-state">You do not belong to any groups yet. Create one to get started!</div>
        ) : (
          <div className="group-list">
            {groups.map((group) => (
              <div key={group.id} className="group-item" onClick={() => onSelectGroup(group.id)}>
                <div className="group-item-name">{group.name}</div>
                {group.description && <div className="group-item-desc">{group.description}</div>}
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  <span>{group.members.length} members</span>
                  <span>{group.expensesCount} expenses</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main Panel: Balances list */}
      <div className="panel">
        <div className="panel-title">Active Balances Summary</div>
        
        {loading ? (
          <div className="empty-state">Loading balances...</div>
        ) : balanceSummary.details.length === 0 ? (
          <div className="empty-state" style={{ padding: "4rem" }}>
            🎉 You are all settled up with everyone across all groups!
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {balanceSummary.details.map((detail) => {
              const isOwed = detail.amount > 0;
              return (
                <div key={detail.userId} className={`debt-card ${isOwed ? "owed" : "owe"}`}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <div 
                      className="user-avatar" 
                      style={{ background: isOwed ? "var(--accent-mint)" : "var(--accent-rose)", color: "#000" }}
                    >
                      {detail.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <span style={{ fontWeight: 600 }}>{detail.username}</span>
                      <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem", display: "block" }}>
                        {isOwed ? "owes you" : "you owe"}
                      </span>
                    </div>
                  </div>
                  <span className={`debt-amount ${isOwed ? "mint" : "rose"}`}>
                    ${Math.abs(detail.amount).toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Group Modal */}
      {isCreateModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Create New Group</h3>
              <button className="modal-close" onClick={() => setIsCreateModalOpen(false)}>&times;</button>
            </div>
            <form onSubmit={handleCreateGroup}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Group Name</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="e.g. Ski Trip 2026, Roommates"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Description (Optional)</label>
                  <textarea
                    className="input-field"
                    style={{ resize: "none", height: "80px" }}
                    placeholder="Brief description of shared bills..."
                    value={groupDesc}
                    onChange={(e) => setGroupDesc(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
