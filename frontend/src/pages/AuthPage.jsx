import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const signedInUser = isRegister
        ? await register(name, email, password)
        : await login(email, password);
      navigate(location.state?.from || (signedInUser.role === 'admin' ? '/admin' : '/my-bookings'), { replace: true });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="auth-page">
      <div className="auth-art"><div className="auth-art-content"><span className="auth-kicker">A SEAT AT THE TABLE</span><div className="auth-big-mark">g.</div><h2>Make time<br /><em>for together.</em></h2><p>Find a place, pick a time, and let the good part begin.</p></div><div className="auth-art-orbit">✳</div></div>
      <section className="auth-card-wrap"><form className="auth-card" onSubmit={submit}>
        <div className="eyebrow"><span className="eyebrow-line" /> WELCOME TO GATHER</div>
        <h1>{isRegister ? 'Create your account.' : 'Welcome back.'}</h1>
        <p className="auth-subtitle">{isRegister ? 'Save your favourite places and manage your reservations.' : 'Your next good meal is just a few clicks away.'}</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        {isRegister && <label>YOUR NAME<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} maxLength={80} placeholder="How should we call you?" /></label>}
        <label>EMAIL ADDRESS<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="you@example.com" /></label>
        <label>PASSWORD<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 8 : 1} maxLength={72} placeholder={isRegister ? 'At least 8 characters' : 'Your password'} /></label>
        <button className="button button-dark auth-submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account ↗' : 'Log in ↗'}</button>
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Gather?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link></p>
      </form></section>
    </main>
  );
}
