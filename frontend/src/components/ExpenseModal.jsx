import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";

export default function ExpenseModal({ groupId, members, onClose, onSuccess }) {
  const { user, apiFetch } = useAuth();
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payerId, setPayerId] = useState(user.id);
  const [splitType, setSplitType] = useState("EQUALLY");
  const [error, setError] = useState("");

  // Track split inputs for each group member
  // For EQUALLY: boolean (included in split)
  // For UNEQUALLY: numeric amount
  // For PERCENTAGE: numeric percentage
  // For SHARE: numeric share value
  const [memberSplits, setMemberSplits] = useState(
    members.reduce((acc, m) => {
      acc[m.id] = {
        checked: true, // Used for EQUALLY
        val: ""       // Used for UNEQUALLY, PERCENTAGE, SHARE
      };
      return acc;
    }, {})
  );

  const handleCheckboxChange = (memberId) => {
    setMemberSplits(prev => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        checked: !prev[memberId].checked
      }
    }));
  };

  const handleValChange = (memberId, val) => {
    setMemberSplits(prev => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        val: val
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!description.trim()) {
      setError("Description is required.");
      return;
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }

    // Prepare splits payloader based on splitType
    const selectedParticipants = Object.keys(memberSplits).filter(
      id => splitType === "EQUALLY" ? memberSplits[id].checked : true
    ).map(Number);

    if (selectedParticipants.length === 0) {
      setError("Please select at least one participant for the split.");
      return;
    }

    const payloadSplits = [];
    let sumVal = 0;

    try {
      for (const mId of selectedParticipants) {
        const input = memberSplits[mId];
        let shareVal = 0;

        if (splitType === "EQUALLY") {
          shareVal = 1; // equal ratio is 1:1
        } else {
          const parsedVal = parseFloat(input.val);
          if (isNaN(parsedVal) || parsedVal < 0) {
            throw new Error(`Please enter a valid non-negative number for all participant inputs.`);
          }
          shareVal = parsedVal;
          sumVal += shareVal;
        }

        payloadSplits.push({
          userId: mId,
          shareVal
        });
      }

      // Client-side validations for splits sums
      if (splitType === "UNEQUALLY") {
        if (Math.abs(sumVal - numAmount) > 0.005) {
          throw new Error(`The sum of unequal amounts ($${sumVal.toFixed(2)}) must equal the total expense amount ($${numAmount.toFixed(2)}).`);
        }
      } else if (splitType === "PERCENTAGE") {
        if (Math.abs(sumVal - 100) > 0.01) {
          throw new Error(`The sum of percentages must equal exactly 100%. Current sum: ${sumVal}%`);
        }
      } else if (splitType === "SHARE") {
        if (sumVal <= 0) {
          throw new Error("Total shares must be greater than 0.");
        }
      }
    } catch (validationErr) {
      setError(validationErr.message);
      return;
    }

    // Submit payload
    try {
      await apiFetch("/api/expenses", {
        method: "POST",
        body: JSON.stringify({
          groupId,
          description: description.trim(),
          amount: numAmount,
          payerId: Number(payerId),
          splitType,
          splits: payloadSplits
        })
      });
      onSuccess();
      onClose();
    } catch (apiErr) {
      setError(apiErr.message || "Failed to create expense.");
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3 className="modal-title">Add an Expense</h3>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-group">
              <label className="form-label">Description</label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Groceries, Dinner, Taxi"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: "1rem" }}>
              <div>
                <label className="form-label">Amount ($)</label>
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
              <div>
                <label className="form-label">Paid By</label>
                <select
                  className="input-field"
                  style={{ width: "100%", padding: "0.75rem 0.5rem" }}
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                >
                  {members.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.id === user.id ? "You" : m.username}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="form-label">Split Method</label>
            <div className="split-tabs">
              {["EQUALLY", "UNEQUALLY", "PERCENTAGE", "SHARE"].map(type => (
                <button
                  key={type}
                  type="button"
                  className={`split-tab ${splitType === type ? "active" : ""}`}
                  onClick={() => {
                    setError("");
                    setSplitType(type);
                  }}
                >
                  {type.slice(0, 4)}
                </button>
              ))}
            </div>

            {/* Dynamic splitting input fields list */}
            <label className="form-label">
              {splitType === "EQUALLY" ? "Choose who is split with:" : "Configure splits:"}
            </label>
            
            <div className="splits-input-list">
              {members.map(member => (
                <div key={member.id} className="split-input-row">
                  <div className="split-user-info">
                    {splitType === "EQUALLY" ? (
                      <input
                        type="checkbox"
                        checked={memberSplits[member.id].checked}
                        onChange={() => handleCheckboxChange(member.id)}
                        style={{ cursor: "pointer", width: "16px", height: "16px", accentColor: "var(--accent-mint)" }}
                      />
                    ) : (
                      <div className="user-avatar" style={{ width: "18px", height: "18px", fontSize: "0.6rem" }}>
                        {member.username.slice(0,2).toUpperCase()}
                      </div>
                    )}
                    <span style={{ fontSize: "0.9rem" }}>
                      {member.username} {member.id === user.id && "(You)"}
                    </span>
                  </div>

                  {splitType !== "EQUALLY" && (
                    <div style={{ position: "relative" }}>
                      <input
                        type="number"
                        step="any"
                        placeholder={splitType === "UNEQUALLY" ? "0.00" : splitType === "PERCENTAGE" ? "0" : "shares"}
                        className="input-field"
                        style={{ padding: "0.4rem 0.6rem", fontSize: "0.85rem", width: "100%", textAlign: "right" }}
                        value={memberSplits[member.id].val}
                        onChange={(e) => handleValChange(member.id, e.target.value)}
                        required
                      />
                      {splitType === "PERCENTAGE" && (
                        <span style={{ position: "absolute", right: "-12px", top: "50%", transform: "translateY(-50%)", fontSize: "0.8rem", color: "var(--text-muted)" }}>%</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Expense
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
