import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';

function formatDate(value) {
  return new Date(value).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function BookingsPage() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    try { const result = await api('/reservations/mine'); setReservations(result.reservations); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function cancel(id) {
    if (!window.confirm('Cancel this reservation?')) return;
    setBusyId(id); setNotice('');
    try { await api(`/reservations/${id}/cancel`, { method: 'PATCH' }); setNotice('Reservation cancelled.'); await load(); }
    catch (err) { setNotice(err.message); }
    finally { setBusyId(''); }
  }

  return (
    <main className="page-container bookings-page">
      <div className="eyebrow"><span className="eyebrow-line" /> YOUR PLANS</div>
      <div className="page-title-row"><div><h1>Your <em>bookings.</em></h1><p>All your upcoming tables and past reservations, in one place.</p></div><Link className="button button-dark" to="/">Find a restaurant ↗</Link></div>
      {notice && <div className="notice-banner">{notice}</div>}
      {loading ? <div className="page-state">Loading your bookings…</div> : error ? <div className="empty-state"><h3>Couldn't load reservations.</h3><p>{error}</p></div> : reservations.length ? (
        <div className="booking-list">{reservations.map((reservation) => (
          <article className="booking-card" key={reservation._id}>
            <div className="booking-emoji">{reservation.restaurant?.coverEmoji || '🍽️'}</div>
            <div className="booking-main"><div className="booking-ref">{reservation.bookingReference}</div><h3>{reservation.restaurant?.name || 'Restaurant'}</h3><p>{reservation.restaurant?.area}, {reservation.restaurant?.city}</p><div className="booking-details"><span>◷ {formatDate(reservation.startAt)}</span><span>♧ Table {reservation.table?.tableNumber || '—'}</span><span>♙ {reservation.guests} guests</span></div></div>
            <div className="booking-side"><span className={`status-badge status-${reservation.status}`}>{reservation.status}</span>{reservation.status === 'confirmed' && <button className="text-button danger-text" onClick={() => cancel(reservation._id)} disabled={busyId === reservation._id}>{busyId === reservation._id ? 'Cancelling…' : 'Cancel booking'}</button>}</div>
          </article>
        ))}</div>
      ) : <div className="empty-state"><span className="empty-icon">✳</span><h3>No bookings yet.</h3><p>Your next meal out is waiting to be planned.</p><Link className="button button-coral" to="/">Explore restaurants ↗</Link></div>}
    </main>
  );
}
