import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiLock, FiMail, FiPlusSquare, FiEye, FiEyeOff } from "react-icons/fi";
import { getCurrentUser, loginUser, logoutUser } from "../api/loginApi";
import "./AdminPanel.css";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(() => {
    if (sessionStorage.getItem("medikart_session_expired")) {
      sessionStorage.removeItem("medikart_session_expired");
      return "You were signed out after 5 minutes of inactivity. Please log in again.";
    }
    return "";
  });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await loginUser(email.trim(), password);
      const user = await getCurrentUser();
      if (!user?.is_admin) {
        logoutUser();
        throw new Error("This account does not have Admin access. Please use the registered owner/admin account.");
      }
      localStorage.removeItem("medikart_user_away_at");
      window.dispatchEvent(new CustomEvent("medikart:welcome", {
        detail: { message: `Welcome back, ${user.name || user.username || user.email || "Admin"}!` },
      }));
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-page">
      <section className="admin-login-panel">
        <div className="admin-login-brand"><span className="admin-brand-mark"><FiPlusSquare /></span><span>MediKart</span></div>
        <p className="admin-login-eyebrow">OWNER ACCESS</p>
        <h1>Admin sign in</h1>
        <p className="admin-login-subtitle">Sign in to manage your pharmacy business.</p>
        <form onSubmit={submit} className="admin-login-form">
          <label htmlFor="admin-email">Email address</label>
          <div className="admin-input-wrap"><FiMail /><input id="admin-email" type="email" autoComplete="username" placeholder="admin@medikart.com" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
          <label htmlFor="admin-password">Password</label>
          <div className="admin-input-wrap"><FiLock /><input id="admin-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} required /><button type="button" className="admin-show-password" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <FiEyeOff /> : <FiEye />}</button></div>
          {error && <p className="admin-form-error" role="alert">{error}</p>}
          <button className="admin-primary-btn admin-login-submit" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in to Admin Panel"}</button>
        </form>
        <p className="admin-login-footnote"><FiLock /> Secure access for authorised MediKart administrators</p>
      </section>
    </main>
  );
}
