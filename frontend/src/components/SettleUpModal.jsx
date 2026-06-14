import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

export default function SettleUpModal({ groupId, members, suggestedDebts, onClose, onSuccess }) {
  const { user, apiFetch } = useAuth();
  const [payerId, setPayerId] = useState("");
  const [payeeId, setPayeeId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  // Initialize with the first suggested debt if available, otherwise default to user
  useEffect(() => {
    if (suggestedDebts && suggestedDebts.length > 0) {
      const debt = suggestedDebts[0];
      setPayerId(debt.from);
      setPayeeId(debt.to);
      setAmount(debt.amount);
    } else {
      setPayerId(user.id);
      // Select the first other member as payee
      const other = members.find(m => m.id !== user.id);
      if (other) {
        setPayeeId(other.id);
      }
    }
  }, [suggestedDebts, members]);

  const handleSelectSuggestion = (fromId, toId, amt) => {
    setPayerId(fromId);
    setPayeeId(toId);
    setAmount(amt);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError("Please enter a valid positive repayment amount.");
      return;
    }

    if (Number(payerId) === Number(payeeId)) {
      setError("Payer and recipient cannot be the same person.");
      return;
    }

    try {
      await apiFetch("/api/settlements", {
        method: "POST",
        body: JSON.stringify({
          groupId,
          payerId: Number(payerId),
          payeeId: Number(payeeId),
          amount: numAmount
        })
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.message || "Failed to record payment.");
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title">Settle Up / Record a Payment</h3>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            {/* Suggested Settlements list */}
            {suggestedDebts && suggestedDebts.length > 0 && (
              <div style={{ marginBottom: "1.5rem" }}>
                <span className="form-label" style={{ display: "block", marginBottom: "0.5rem" }}>Suggested Settlements</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {suggestedDebts.map((debt, index) => (
                    <div 
                      key={index} 
                      onClick={() => handleSelectSuggestion(debt.from, debt.to, debt.amount)}
                      style={{ 
                        display: "flex", 
                        justifyContent: "space-between", 
                        alignItems: "center", 
                        padding: "0.5rem 0.75rem", 
                        background: "var(--bg-tertiary)", 
                        border: "1px dashed var(--border-color)", 
                        borderRadius: "8px", 
                        cursor: "pointer", 
                        fontSize: "0.85rem",
                        transition: "var(--transition-smooth)"
                      }}
                      className="group-item"
                    >
                      <span>
                        👉 <strong style={{ color: "var(--accent-mint)" }}>{debt.fromUsername}</strong> pays <strong>{debt.toUsername}</strong>
                      </span>
                      <strong style={{ color: "var(--accent-mint)" }}>${debt.amount.toFixed(2)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Repayment inputs */}
            <div className="form-group">
              <label className="form-label">Who Paid?</label>
              <select
                className="input-field"
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                required
              >
                <option value="" disabled>Select payer</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.id === user.id ? "You" : m.username}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Who Received Payment?</label>
              <select
                className="input-field"
                value={payeeId}
                onChange={(e) => setPayeeId(e.target.value)}
                required
              >
                <option value="" disabled>Select recipient</option>
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.id === user.id ? "You" : m.username}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Amount Paid ($)</label>
              <input
                type="number"
                step="0.01"
                className="input-field"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ background: "var(--accent-violet)", color: "#fff" }}>
              Record Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
