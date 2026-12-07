import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';

export default function ActivateAccountPage() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const submitToken = async (tok) => {
    if (!tok) return;
    setStatus('loading');
    try {
      await api.post('/auth/activate', { token: tok });
      setStatus('success');
      setMessage('Your account email is now verified! You may proceed to sign in.');
    } catch (err) {
      setStatus('error');
      setMessage(err.message || 'Activation failed');
    }
  };

  useEffect(() => {
    const queryToken = searchParams.get('token');
    if (queryToken) {
      submitToken(queryToken);
    }
  }, [searchParams]);

  return (
    <div className="container">
      <div className="auth-page">
        <h1>Account Activation</h1>
        <p className="subtitle">Confirm your simulated verification token to activate your account.</p>

        {status === 'success' && (
          <div className="alert alert-success">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
              <CheckCircle2 size={18} /> <strong>Activated</strong>
            </div>
            <p style={{ marginBottom: '0.75rem' }}>{message}</p>
            <Link to="/login" className="btn btn-primary btn-sm">
              Sign In Now
            </Link>
          </div>
        )}

        {status === 'error' && <div className="alert alert-danger">{message}</div>}

        {status !== 'success' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitToken(token);
            }}
          >
            <div className="form-group">
              <label htmlFor="act-token">Activation Token</label>
              <input
                id="act-token"
                className="form-control"
                required
                placeholder="Paste activation token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={status === 'loading'}>
              {status === 'loading' ? 'Verifying...' : 'Activate Account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
