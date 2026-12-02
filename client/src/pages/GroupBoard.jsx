import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { TIFFIN_PRICE, colorFor, initials, longDate, money, monthTitle, tiffinCost, todayISO, weekdayShort } from '../format';

const MAX_COUNT = 9;

export default function GroupBoard() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const now = new Date();
  const year = Number(params.get('year')) || now.getFullYear();
  const month = Number(params.get('month')) || now.getMonth() + 1;

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [selected, setSelected] = useState(null);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);
  const dialogRef = useRef(null);
  const updateRef = useRef(null);
  const inflight = useRef({});

  async function load() {
    const next = await api(`/api/groups/${id}?year=${year}&month=${month}`);
    setData(next);
    setError('');
  }

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setSelected(null);
    api(`/api/groups/${id}?year=${year}&month=${month}`)
      .then((next) => {
        if (!cancelled) {
          setData(next);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [id, year, month]);

  function patchCell(userId, date, cell) {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        cells: {
          ...current.cells,
          [userId]: {
            ...current.cells[userId],
            [date]: cell,
          },
        },
      };
    });
  }

  function canEdit(userId) {
    if (!data || !user) return false;
    return data.group.createdBy === user.id || userId === user.id;
  }

  async function updateCount(userId, date, count) {
    if (!data || !canEdit(userId)) return;
    const key = `${userId}:${date}`;
    const seq = (inflight.current[key] || 0) + 1;
    inflight.current[key] = seq;
    const day = data.days.find((item) => item.date === date);
    patchCell(userId, date, { count, explicit: count !== day.defaultCount });
    try {
      const saved = await api(`/api/groups/${id}/entries`, {
        method: 'PUT',
        body: { userId, date, count },
      });
      if (inflight.current[key] !== seq) return;
      patchCell(userId, date, saved.cell);
    } catch (err) {
      if (inflight.current[key] !== seq) return;
      setBanner(err.message);
      try {
        await load();
      } catch (loadError) {
        setError(loadError.message);
      }
    }
  }

  updateRef.current = updateCount;

  useEffect(() => {
    function onKey(event) {
      if (!data || !selected) return;
      if (document.querySelector('dialog[open]')) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const members = data.group.members;
      const days = data.days;
      const memberIndex = members.findIndex((member) => member.id === selected.userId);
      const dayIndex = days.findIndex((day) => day.date === selected.date);
      if (memberIndex < 0 || dayIndex < 0) return;

      const move = (nextMember, nextDay) => {
        const member = members[nextMember];
        const day = days[nextDay];
        if (!member || !day) return;
        setSelected({ userId: member.id, date: day.date });
      };

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        move(memberIndex, dayIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        move(memberIndex, dayIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        move(memberIndex - 1, dayIndex);
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        move(memberIndex + 1, dayIndex);
      } else if (event.key === 'Escape') {
        setSelected(null);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        if (data.group.createdBy !== user.id && selected.userId !== user.id) return;
        const count = data.cells[selected.userId][selected.date].count;
        if (count < MAX_COUNT) updateRef.current(selected.userId, selected.date, count + 1);
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        if (data.group.createdBy !== user.id && selected.userId !== user.id) return;
        const count = data.cells[selected.userId][selected.date].count;
        if (count > 0) updateRef.current(selected.userId, selected.date, count - 1);
      } else if (/^[0-9]$/.test(event.key)) {
        if (data.group.createdBy !== user.id && selected.userId !== user.id) return;
        updateRef.current(selected.userId, selected.date, Number(event.key));
      }
    }

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data, selected, user]);

  useEffect(() => {
    if (!selected) return;
    document.querySelector('[data-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selected]);

  function shiftMonth(delta) {
    const date = new Date(year, month - 1 + delta, 1);
    setParams({ year: String(date.getFullYear()), month: String(date.getMonth() + 1) });
  }

  function goThisMonth() {
    const date = new Date();
    setParams({ year: String(date.getFullYear()), month: String(date.getMonth() + 1) });
  }

  async function onAdd(event) {
    event.preventDefault();
    setAddError('');
    setAdding(true);
    try {
      await api(`/api/groups/${id}/members`, {
        method: 'POST',
        body: { name: addName, email: addEmail },
      });
      setAddName('');
      setAddEmail('');
      dialogRef.current?.close();
      await load();
    } catch (err) {
      setAddError(err.message);
    } finally {
      setAdding(false);
    }
  }

  async function removeMember(member) {
    const confirmed = window.confirm(`Remove ${member.name} from this group? Their counts in this group will be deleted.`);
    if (!confirmed) return;
    try {
      await api(`/api/groups/${id}/members/${member.id}`, { method: 'DELETE' });
      if (selected?.userId === member.id) setSelected(null);
      await load();
    } catch (err) {
      setBanner(err.message);
    }
  }

  async function leaveGroup() {
    if (!window.confirm('Leave this group?')) return;
    try {
      await api(`/api/groups/${id}/members/me`, { method: 'DELETE' });
      navigate('/');
    } catch (err) {
      setBanner(err.message);
    }
  }

  async function deleteGroup() {
    if (!window.confirm(`Delete ${data.group.name}? This removes the group and every count in it.`)) return;
    try {
      await api(`/api/groups/${id}`, { method: 'DELETE' });
      navigate('/');
    } catch (err) {
      setBanner(err.message);
    }
  }

  if (error && !data) {
    return (
      <main className="page-narrow">
        <Link className="back-link" to="/">All groups</Link>
        <p className="form-error" role="alert">{error}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="page-wide">
        <p className="loading">Loading the month…</p>
      </main>
    );
  }

  const today = todayISO();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1;
  const isCreator = data.group.createdBy === user.id;
  const selectedMember = data.group.members.find((member) => member.id === selected?.userId);
  const selectedDay = data.days.find((day) => day.date === selected?.date);
  const selectedCell = selected ? data.cells[selected.userId]?.[selected.date] : null;
  const selectedEditable = Boolean(selected && (isCreator || selected.userId === user.id));

  let groupTotal = 0;
  let skips = 0;
  for (const member of data.group.members) {
    for (const day of data.days) {
      const count = data.cells[member.id][day.date].count;
      groupTotal += count;
      if (!day.weekend && count === 0) skips += 1;
    }
  }
  const mine = data.days.reduce((sum, day) => sum + data.cells[user.id][day.date].count, 0);

  return (
    <main className="page-wide">
      <Link className="back-link" to="/">All groups</Link>
      <div className="board-head">
        <div>
          <h1>{data.group.name}</h1>
          <p className="lede tight">{data.group.members.length} {data.group.members.length === 1 ? 'person' : 'people'}</p>
        </div>
        <div className="board-actions">
          <button type="button" className="btn" onClick={() => { setAddError(''); dialogRef.current?.showModal(); }}>
            Add someone
          </button>
          {isCreator
            ? <button type="button" className="btn quiet" onClick={deleteGroup}>Delete group</button>
            : <button type="button" className="btn quiet" onClick={leaveGroup}>Leave group</button>}
        </div>
      </div>

      <div className="month-bar">
        <div className="month-nav">
          <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
          <h2>{monthTitle(year, month)}</h2>
          <button type="button" className="icon-btn" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
        </div>
        {!isCurrentMonth && (
          <button type="button" className="btn secondary" onClick={goThisMonth}>This month</button>
        )}
      </div>

      <section className="stats" aria-label="Month summary">
        <article>
          <p>You this month</p>
          <strong>{mine}</strong>
          <span>tiffins</span>
        </article>
        <article>
          <p>Group this month</p>
          <strong>{groupTotal}</strong>
          <span>tiffins</span>
        </article>
        <article>
          <p>Skipped weekdays</p>
          <strong>{skips}</strong>
          <span>across the group</span>
        </article>
      </section>

      <section className="editor" aria-live="polite">
        {selectedMember && selectedDay && selectedCell ? (
          <>
            <div>
              <strong>{selectedMember.name}</strong>
              <span>{longDate(selectedDay.date)}</span>
            </div>
            {selectedEditable ? (
              <>
                <div className="stepper">
                  <button
                    type="button"
                    aria-label="Decrease tiffins"
                    disabled={selectedCell.count === 0}
                    onClick={() => updateCount(selected.userId, selected.date, selectedCell.count - 1)}
                  >
                    −
                  </button>
                  <span>{selectedCell.count}</span>
                  <button
                    type="button"
                    aria-label="Increase tiffins"
                    disabled={selectedCell.count === MAX_COUNT}
                    onClick={() => updateCount(selected.userId, selected.date, selectedCell.count + 1)}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={!selectedCell.explicit}
                  onClick={() => updateCount(selected.userId, selected.date, selectedDay.defaultCount)}
                >
                  Use default ({selectedDay.defaultCount})
                </button>
              </>
            ) : (
              <p>{selectedCell.count} tiffins. Only the organizer can change someone else’s count.</p>
            )}
          </>
        ) : (
          <p>{isCreator ? 'Select a day to change how many tiffins someone ate.' : 'Select one of your days to change how many tiffins you ate.'}</p>
        )}
      </section>

      {banner && <p className="form-error" role="alert">{banner}</p>}

      <p className="legend">
        Monday to Friday starts at 1. Saturday and Sunday start at 0. A gold dot means someone changed that day.
        {isCreator
          ? 'You can update anyone’s count. Arrow keys move, and number keys set the selected day.'
          : 'You can update your own counts. The organizer can update anyone’s. Arrow keys move, and number keys set a day you can edit.'}
      </p>

      <div className="table-scroll">
        <table>
          <caption className="sr-only">Tiffins per person in {monthTitle(year, month)}</caption>
          <thead>
            <tr>
              <th className="col-name" scope="col">Person</th>
              <th className="col-total" scope="col">Total</th>
              {data.days.map((day) => (
                <th
                  key={day.date}
                  scope="col"
                  className={`day ${day.weekend ? 'is-weekend' : ''} ${day.date === today ? 'is-today' : ''}`}
                >
                  <strong>{Number(day.date.slice(-2))}</strong>
                  <span>{weekdayShort(day.date)}</span>
                  {day.date === today && <em>Today</em>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.group.members.map((member) => {
              const total = data.days.reduce((sum, day) => sum + data.cells[member.id][day.date].count, 0);
              const isYou = member.id === user.id;
              return (
                <tr key={member.id} className={isYou ? 'is-you' : undefined}>
                  <th className="col-name" scope="row">
                    <div className="who">
                      {member.picture
                        ? <img src={member.picture} alt="" referrerPolicy="no-referrer" />
                        : <span className="avatar" style={{ background: colorFor(member.name) }}>{initials(member.name)}</span>}
                      <span className="who-copy">
                        <span className="who-name">
                          {member.name}
                          {isYou && <em>You</em>}
                          {member.id === data.group.createdBy && <em className="organizer">Organizer</em>}
                        </span>
                        <small>{member.email}</small>
                        {isCreator && !isYou && (
                          <button type="button" className="text-btn" onClick={() => removeMember(member)}>Remove</button>
                        )}
                      </span>
                    </div>
                  </th>
                  <td className="col-total">{total}</td>
                  {data.days.map((day) => {
                    const cell = data.cells[member.id][day.date];
                    const isSelected = selected?.userId === member.id && selected?.date === day.date;
                    const className = [
                      'cell',
                      day.weekend ? 'is-weekend' : '',
                      !day.weekend && cell.count === 0 ? 'is-skip' : '',
                      cell.count > 1 ? 'is-extra' : '',
                      isSelected ? 'is-selected' : '',
                    ].filter(Boolean).join(' ');
                    const editable = isCreator || isYou;
                    return (
                      <td key={day.date} className={day.date === today ? 'is-today' : undefined}>
                        <button
                          type="button"
                          className={`${className}${editable ? '' : ' is-locked'}`}
                          data-selected={isSelected ? 'true' : 'false'}
                          aria-pressed={isSelected}
                          aria-label={`${member.name}, ${longDate(day.date)}, ${cell.count} tiffins`}
                          onClick={() => setSelected({ userId: member.id, date: day.date })}
                        >
                          {cell.count}
                          {cell.explicit && <i className="dot" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="cost-panel" aria-label="Monthly cost">
        <h2>Monthly cost</h2>
        <p className="hint">Each tiffin is {money(TIFFIN_PRICE)}. Amounts are for {monthTitle(year, month)}.</p>
        <div className="table-scroll cost-table">
          <table>
            <caption className="sr-only">Cost per person in {monthTitle(year, month)}</caption>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th className="num" scope="col">Tiffins</th>
                <th className="num" scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.group.members.map((member) => {
                const total = data.days.reduce((sum, day) => sum + data.cells[member.id][day.date].count, 0);
                return (
                  <tr key={member.id} className={member.id === user.id ? 'is-you' : undefined}>
                    <th scope="row">
                      {member.name}
                      {member.id === user.id && <em>You</em>}
                    </th>
                    <td className="num">{total}</td>
                    <td className="num">{money(tiffinCost(total))}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Group</th>
                <td className="num">{groupTotal}</td>
                <td className="num">{money(tiffinCost(groupTotal))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className="modal"
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current.close();
        }}
      >
        <form className="stack" onSubmit={onAdd}>
          <h2>Add someone</h2>
          <p className="hint">They show up on the grid right away. When they sign in with this email, the row is theirs.</p>
          {addError && <p className="form-error" role="alert">{addError}</p>}
          <label>
            Name
            <input value={addName} onChange={(event) => setAddName(event.target.value)} required maxLength={80} />
          </label>
          <label>
            Email
            <input type="email" value={addEmail} onChange={(event) => setAddEmail(event.target.value)} required />
          </label>
          <div className="modal-actions">
            <button className="btn" type="submit" disabled={adding}>{adding ? 'Adding…' : 'Add to group'}</button>
            <button className="btn secondary" type="button" onClick={() => dialogRef.current?.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
