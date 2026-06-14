import React, { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { useAuth, API_BASE_URL } from "../context/AuthContext";

export default function ExpenseChat({ expenseId, onClose }) {
  const { user, apiFetch } = useAuth();
  const [expense, setExpense] = useState(null);
  const [messageText, setMessageText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  
  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);

  // Fetch expense detail on load
  useEffect(() => {
    const fetchExpenseDetails = async () => {
      try {
        setLoading(true);
        const data = await apiFetch(`/api/expenses/${expenseId}`);
        setExpense(data);
      } catch (err) {
        console.error(err);
        setError("Failed to load expense details.");
      } finally {
        setLoading(false);
      }
    };

    fetchExpenseDetails();
  }, [expenseId]);

  // Set up WebSocket connection
  useEffect(() => {
    if (!expenseId) return;

    // Connect to WebSocket server
    const socket = io(API_BASE_URL);
    socketRef.current = socket;

    // Join room for this expense
    socket.emit("join_expense", { expenseId });

    // Listen for real-time messages
    socket.on("chat_message", (msg) => {
      setExpense(prev => {
        if (!prev) return prev;
        // Avoid duplicates if message is already appended
        const exists = prev.messages.some(m => m.id === msg.id);
        if (exists) return prev;
        return {
          ...prev,
          messages: [...prev.messages, msg]
        };
      });
    });

    // Cleanup on unmount
    return () => {
      socket.emit("leave_expense", { expenseId });
      socket.off("chat_message");
      socket.disconnect();
    };
  }, [expenseId]);

  // Auto scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [expense?.messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;

    try {
      const textToSend = messageText.trim();
      setMessageText("");
      
      // Save to database via REST endpoint. The endpoint broadcasts it to the room.
      await apiFetch(`/api/expenses/${expenseId}/messages`, {
        method: "POST",
        body: JSON.stringify({ message: textToSend })
      });
    } catch (err) {
      console.error(err);
      setError("Failed to send message.");
    }
  };

  if (loading && !expense) {
    return (
      <div className="drawer-overlay" onClick={onClose}>
        <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
          <div className="drawer-header">
            <h3 className="modal-title">Loading Details...</h3>
            <button className="modal-close" onClick={onClose}>&times;</button>
          </div>
          <div className="drawer-body">
            <div className="empty-state">Loading chat history...</div>
          </div>
        </div>
      </div>
    );
  }

  if (error && !expense) {
    return (
      <div className="drawer-overlay" onClick={onClose}>
        <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
          <div className="drawer-header">
            <h3 className="modal-title">Error</h3>
            <button className="modal-close" onClick={onClose}>&times;</button>
          </div>
          <div className="drawer-body">
            <div className="alert alert-error">{error}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer-content" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h3 className="modal-title">{expense.description}</h3>
            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
              Created on {new Date(expense.createdAt).toLocaleDateString()}
            </span>
          </div>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>

        <div className="drawer-body">
          {error && <div className="alert alert-error">{error}</div>}

          {/* Expense Details block */}
          <div className="panel" style={{ background: "var(--bg-tertiary)", padding: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Total Amount</span>
              <strong style={{ fontSize: "1.1rem", color: "var(--accent-mint)" }}>
                ${expense.amount.toFixed(2)}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
              <span style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Payer</span>
              <span style={{ fontSize: "0.9rem", fontWeight: 600 }}>{expense.payerName}</span>
            </div>
            
            <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: "0.75rem" }}>
              <span className="form-label" style={{ fontSize: "0.75rem", textTransform: "uppercase" }}>
                Split Breakdown ({expense.splitType})
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", marginTop: "0.5rem" }}>
                {expense.splits.map(split => (
                  <div key={split.userId} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem" }}>
                    <span>
                      {split.username} {split.userId === user.id && "(You)"}
                      {expense.splitType !== "EQUALLY" && (
                        <span style={{ color: "var(--text-muted)", fontSize: "0.75rem", marginLeft: "0.25rem" }}>
                          ({split.shareVal} {expense.splitType === "PERCENTAGE" ? "%" : expense.splitType === "SHARE" ? "shares" : "$"})
                        </span>
                      )}
                    </span>
                    <strong style={{ color: split.userId === expense.payerId ? "var(--text-primary)" : "var(--accent-rose)" }}>
                      ${split.amount.toFixed(2)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Chat View block */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", flex: 1 }}>
            <span className="form-label" style={{ fontSize: "0.75rem", textTransform: "uppercase" }}>Live Discussion</span>
            
            <div className="chat-section">
              <div className="chat-messages">
                {expense.messages.length === 0 ? (
                  <div className="empty-state" style={{ padding: "4rem 1rem", fontSize: "0.8rem" }}>
                    No messages yet. Ask a question or leave a note!
                  </div>
                ) : (
                  expense.messages.map(msg => {
                    const isMe = msg.userId === user.id;
                    const msgDate = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    return (
                      <div key={msg.id} className={`chat-bubble ${isMe ? "me" : "other"}`}>
                        {!isMe && <span className="chat-sender">{msg.username}</span>}
                        <div>{msg.message}</div>
                        <span className="chat-meta" style={{ color: isMe ? "rgba(0, 0, 0, 0.4)" : "var(--text-muted)" }}>
                          {msgDate}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={handleSendMessage} className="chat-input-area">
                <input
                  type="text"
                  placeholder="Type a message..."
                  className="chat-input"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  maxLength={500}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: "0.4rem 0.8rem", borderRadius: "8px" }}>
                  Send
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
