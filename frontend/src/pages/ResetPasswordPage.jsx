import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, token, newPassword });
      showToast('Password updated! You can now sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-page">
        <h1>Set a New Password</h1>
        <p className="subtitle">Enter your 6-digit reset token and choose a strong new password.</p>

        {error && <div className="alert alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="rp-email">Account Email</label>
            <input
              id="rp-email"
              type="email"
              className="form-control"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="rp-token">Reset Code</label>
            <input
              id="rp-token"
              type="text"
              className="form-control"
              required
              placeholder="6-digit code"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="rp-pass">New Password</label>
            <input
              id="rp-pass"
              type="password"
              className="form-control"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            <KeyRound size={16} />
            {loading ? 'Updating...' : 'Reset Password'}
          </button>
        </form>

        <p style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.9rem' }}>
          <Link to="/login" style={{ color: '#2563eb' }}>
            Return to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
