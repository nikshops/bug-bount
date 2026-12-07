import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { api } from '../api/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.message);
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Unable to process request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-page">
        <h1>Reset Your Password</h1>
        <p className="subtitle">
          Enter your account email address and we will issue a simulated password reset code.
        </p>

        {error && <div className="alert alert-danger">{error}</div>}

        {submitted ? (
          <div className="alert alert-success">
            <p style={{ marginBottom: '0.85rem' }}>{message}</p>
            <Link to={`/reset-password?email=${encodeURIComponent(email)}`} className="btn btn-primary btn-sm">
              Enter Reset Code
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="fp-email">Account Email</label>
              <input
                id="fp-email"
                type="email"
                className="form-control"
                required
                placeholder="customer@training-store.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              <Mail size={16} />
              {loading ? 'Sending...' : 'Request Reset Code'}
            </button>
          </form>
        )}

        <p style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.9rem' }}>
          <Link to="/login" style={{ color: '#2563eb' }}>
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
