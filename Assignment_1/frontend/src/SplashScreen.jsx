import React, { useState, useMemo } from "react";
import "./SplashScreen.css"; // Import the separated CSS

// DocSmart SVG Logo
const DocSmartLogo = ({ size = 42, white = false }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="6" width="22" height="28" rx="3" fill={white ? "rgba(255,255,255,0.25)" : "none"} stroke={white ? "rgba(255,255,255,0.8)" : "#0f62fe"} strokeWidth="1.5"/>
    <rect x="12" y="10" width="20" height="26" rx="3" fill="white" stroke={white ? "white" : "#0f62fe"} strokeWidth="1.5"/>
    <line x1="16" y1="17" x2="28" y2="17" stroke={white ? "rgba(15, 98, 254, 0.5)" : "#0f62fe"} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="16" y1="21" x2="28" y2="21" stroke={white ? "rgba(15, 98, 254, 0.5)" : "#0f62fe"} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="16" y1="25" x2="23" y2="25" stroke={white ? "rgba(15, 98, 254, 0.5)" : "#0f62fe"} strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M28 10 L32 14 L28 14 Z" fill={white ? "#e6eef5" : "#e6eef5"} stroke={white ? "white" : "#0f62fe"} strokeWidth="1"/>
  </svg>
);

export default function DociiLogin({ onLoginSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    
    if (!isLogin && password !== confirmPassword) {
      showToast("Passwords do not match!", "error");
      return;
    }

    setLoading(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const payload = isLogin ? { email, password } : { name, email, password };

      const response = await fetch(`http://localhost:5000${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      if (isLogin) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        
        showToast("Secure Login Successful!", "success");
        setTimeout(() => {
          if (onLoginSuccess) onLoginSuccess();
        }, 1500);

      } else {
        showToast("Account created successfully! Please log in.", "success");
        setTimeout(() => {
          setIsLogin(true);
          setPassword(''); 
          setConfirmPassword('');
        }, 1500);
      }

    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  // Calculate random positions ONLY once when the component mounts
  const cubePositions = useMemo(() => {
    return Array.from({ length: 10 }).map(() => Math.random() * 100);
  }, []);

  return (
    <>
      {/* Toast Render */}
      {toast && (
        <div className="toast-container">
          <div className={`clay-toast ${toast.type}`}>
            <div className="toast-icon">
              {toast.type === "success" ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/><circle cx="12" cy="12" r="10"/></svg>
              )}
            </div>
            {toast.message}
          </div>
        </div>
      )}

      <div className="full-screen-wrapper">
        
        {/* Left Panel */}
        <div className="left-panel">
          <div className="particles-container">
            {cubePositions.map((leftPos, i) => (
              <div key={i} className="cube" style={{ left: `${leftPos}%` }} />
            ))}
          </div>

          <div className="hero-text">
            <div className="hero-header">
              <DocSmartLogo size={60} white={true} />
              <h1>Docii</h1>
            </div>
            <p>Your intelligent, secure workspace for managing attachments.</p>
          </div>
        </div>

        {/* Right Panel */}
        <div className="right-panel">
          <div className="form-container">
            <h2>{isLogin ? "Welcome back" : "Get started"}</h2>
            <p className="subtitle">{isLogin ? "Sign in to your Docii workspace" : "Create your free account"}</p>

            <div className="clay-tabs">
              <button type="button" className={`clay-tab ${isLogin ? 'active' : ''}`} onClick={() => setIsLogin(true)}>
                Login
              </button>
              <button type="button" className={`clay-tab ${!isLogin ? 'active' : ''}`} onClick={() => setIsLogin(false)}>
                Register
              </button>
            </div>

            <form onSubmit={handleAuth}>
              {!isLogin && (
                <div className="input-group">
                  <label className="input-label">Full Name</label>
                  <div className="input-wrap">
                    <svg className="input-icon-left" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    <input type="text" className="clay-input" placeholder="John Doe" value={name} onChange={e => setName(e.target.value)} required={!isLogin} />
                  </div>
                </div>
              )}

              <div className="input-group">
                <label className="input-label">Email address</label>
                <div className="input-wrap">
                  <svg className="input-icon-left" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
                  <input type="email" className="clay-input" placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>

              <div className="input-group" style={{ marginBottom: isLogin ? '15px' : '24px' }}>
                <label className="input-label">Password</label>
                <div className="input-wrap">
                  <svg className="input-icon-left" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  <input type={showPass ? "text" : "password"} className="clay-input" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required />
                  <button type="button" className="eye-btn" onClick={() => setShowPass(!showPass)}>
                    {showPass ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    )}
                  </button>
                </div>
              </div>

              {!isLogin && (
                <div className="input-group">
                  <label className="input-label">Confirm Password</label>
                  <div className="input-wrap">
                    <svg className="input-icon-left" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                    <input type={showPass ? "text" : "password"} className="clay-input" placeholder="••••••••" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required={!isLogin} />
                  </div>
                </div>
              )}

              {isLogin && <div className="forgot-link"><a href="#forgot"></a></div>}

              <button type="submit" className="clay-btn-main" disabled={loading}>
                {loading ? (
                  <><div className="spinner" /> Processing…</>
                ) : (
                  <>{isLogin ? "Secure Login" : "Create Account"} <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg></>
                )}
              </button>
            </form>

          </div>
        </div>
      </div>
    </>
  );
}