import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { api } from '../api';
import { useAuth } from '../auth';
import Mark from '../components/Mark';

export default function Login() {
  const { user, signInWithGoogle, signInLocal } = useAuth();
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api('/api/auth/config')
      .then((data) => {
        if (!cancelled) setConfig(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (user) return <Navigate to="/" replace />;

  async function onLocalSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signInLocal({ name, email });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const googleReady = Boolean(config?.googleClientId);
  const localReady = Boolean(config?.devLogin);

  return (
    <main className="login-screen">
      <section className="login-card">
        <Mark size={52} />
        <h1>Tiffin Log</h1>
        <p className="lede">
          A shared month for the people you eat with. Weekdays start at one tiffin. Change a day when someone skips or takes an extra.
        </p>

        {error && <p className="form-error" role="alert">{error}</p>}

        {!config && !error && <p className="loading">Loading sign-in…</p>}

        {googleReady && (
          <GoogleOAuthProvider clientId={config.googleClientId}>
            <div className="google-slot">
              <GoogleLogin
                onSuccess={(response) => {
                  setError('');
                  signInWithGoogle(response.credential).catch((err) => setError(err.message));
                }}
                onError={() => setError('Google sign-in was cancelled or failed.')}
                useOneTap={false}
                theme="outline"
                size="large"
                shape="pill"
                text="continue_with"
                width="360"
              />
            </div>
          </GoogleOAuthProvider>
        )}

        {googleReady && localReady && <div className="divider"><span>or</span></div>}

        {localReady && (
          <form className="stack" onSubmit={onLocalSubmit}>
            <h2>Use it on this computer</h2>
            <label>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
            </label>
            <label>
              Email
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
            </label>
            <button className="btn" type="submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Continue'}
            </button>
            <p className="hint">
              Local sign-in is on for this machine. Add a Google client ID before anyone reaches this server from another computer.
            </p>
          </form>
        )}

        {config && !googleReady && !localReady && (
          <p className="hint">
            Add <code>GOOGLE_CLIENT_ID</code> to <code>server/.env</code> and restart the API. The steps are in the README.
          </p>
        )}
      </section>
    </main>
  );
}
