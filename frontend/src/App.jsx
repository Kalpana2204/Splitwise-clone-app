import React, { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Dashboard from "./components/Dashboard";
import GroupDetails from "./components/GroupDetails";

function LoginView({ onViewRegister }) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter email and password.");
      return;
    }

    try {
      setError("");
      setLoading(true);
      await login(email, password);
    } catch (err) {
      setError(err.message || "Failed to log in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="brand" style={{ justifyContent: "center", marginBottom: "1.5rem" }}>
          <div className="brand-icon">S</div>
          <span>Splitwise</span>
        </div>
        <h2 className="auth-title">Welcome Back</h2>
        <p className="auth-subtitle">Log in to split bills with friends</p>
        
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: "100%", marginTop: "1rem" }} disabled={loading}>
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <div className="auth-footer">
          Don't have an account?
          <span className="auth-link" onClick={onViewRegister}>Sign Up</span>
        </div>
      </div>
    </div>
  );
}

function RegisterView({ onViewLogin }) {
  const { register } = useAuth();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !username || !password) {
      setError("Please fill out all fields.");
      return;
    }

    try {
      setError("");
      setLoading(true);
      await register(email, username, password);
    } catch (err) {
      setError(err.message || "Failed to register account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="brand" style={{ justifyContent: "center", marginBottom: "1.5rem" }}>
          <div className="brand-icon">S</div>
          <span>Splitwise</span>
        </div>
        <h2 className="auth-title">Create Account</h2>
        <p className="auth-subtitle">Start tracking shared travel expenses</p>
        
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. alice, bob123"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="input-field"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: "100%", marginTop: "1rem" }} disabled={loading}>
            {loading ? "Registering..." : "Create Account"}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account?
          <span className="auth-link" onClick={onViewLogin}>Log In</span>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const { user, loading, logout } = useAuth();
  const [view, setView] = useState("login"); // "login" | "register" | "dashboard" | "group"
  const [currentGroupId, setCurrentGroupId] = useState(null);

  useEffect(() => {
    if (user) {
      if (view === "login" || view === "register") {
        setView("dashboard");
      }
    } else {
      if (view !== "login" && view !== "register") {
        setView("login");
      }
    }
  }, [user]);

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "var(--bg-primary)" }}>
        <div className="empty-state">Initializing Splitwise Clone...</div>
      </div>
    );
  }

  // Auth views
  if (view === "login") {
    return <LoginView onViewRegister={() => setView("register")} />;
  }

  if (view === "register") {
    return <RegisterView onViewLogin={() => setView("login")} />;
  }

  // Authenticated views
  return (
    <div className="app-container">
      <header className="app-header">
        <div className="brand" style={{ cursor: "pointer" }} onClick={() => { setView("dashboard"); setCurrentGroupId(null); }}>
          <div className="brand-icon">S</div>
          <span>Splitwise</span>
        </div>
        
        {user && (
          <div className="user-nav">
            <div className="user-badge">
              <div className="user-avatar">{user.username.slice(0,2).toUpperCase()}</div>
              <span style={{ fontSize: "0.9rem", fontWeight: 500 }}>{user.username}</span>
            </div>
            <button className="btn btn-secondary" style={{ padding: "0.5rem 1rem", fontSize: "0.85rem" }} onClick={logout}>
              Log Out
            </button>
          </div>
        )}
      </header>

      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {view === "dashboard" && (
          <Dashboard 
            onSelectGroup={(id) => {
              setCurrentGroupId(id);
              setView("group");
            }}
          />
        )}
        
        {view === "group" && (
          <GroupDetails 
            groupId={currentGroupId} 
            onBack={() => {
              setView("dashboard");
              setCurrentGroupId(null);
            }}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
