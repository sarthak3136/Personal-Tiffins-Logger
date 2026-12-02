import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { colorFor, initials, monthTitle } from '../format';

export default function Groups() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    const next = await api('/api/groups');
    setData(next);
  }

  useEffect(() => {
    let cancelled = false;
    api('/api/groups')
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onCreate(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api('/api/groups', { method: 'POST', body: { name } });
      setName('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page-narrow">
      <div className="page-intro">
        <h1>Your groups</h1>
        <p>Each group is a shared count for the month. You are already on the grid when you create one.</p>
      </div>

      <form className="create-card" onSubmit={onCreate}>
        <div>
          <h2>New group</h2>
          <p>Monday to Friday begins at 1 for every person. Saturday and Sunday begin at 0.</p>
        </div>
        <div className="create-row">
          <label className="sr-only" htmlFor="group-name">Group name</label>
          <input
            id="group-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Office dabba"
            maxLength={60}
            required
          />
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create group'}
          </button>
        </div>
      </form>

      {error && <p className="form-error" role="alert">{error}</p>}
      {!data && !error && <p className="loading">Loading groups…</p>}

      {data && data.groups.length === 0 && (
        <p className="empty">No groups yet. Create one, then add the people you eat with.</p>
      )}

      {data && data.groups.length > 0 && (
        <ul className="group-list">
          {data.groups.map((group) => {
            const names = group.members
              .slice()
              .sort((a, b) => (a.id === user.id ? -1 : b.id === user.id ? 1 : a.name.localeCompare(b.name)))
              .map((member) => (member.id === user.id ? 'You' : member.name.split(' ')[0]));
            return (
              <li key={group.id}>
                <Link className="group-card" to={`/groups/${group.id}`}>
                  <div className="avatar-row" aria-hidden="true">
                    {group.members.slice(0, 5).map((member) => (
                      member.picture
                        ? <img key={member.id} src={member.picture} alt="" referrerPolicy="no-referrer" />
                        : <span key={member.id} style={{ background: colorFor(member.name) }}>{initials(member.name)}</span>
                    ))}
                  </div>
                  <h2>{group.name}</h2>
                  <p className="total-line">
                    <strong>{group.yourMonthTotal}</strong>
                    <span>your tiffins in {monthTitle(data.year, data.month)}</span>
                  </p>
                  <p className="names">{names.join(', ')}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
