import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, jsonBody } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Toast from '../components/Toast.jsx';

const durationLabel = (minutes) => `${Math.floor(minutes / 60)} hr${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
function localDateString(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
function makeLocalIso(date, time) {
  return new Date(`${date}T${time}:00`).toISOString();
}
function timeOptions() {
  const items = [];
  for (let hour = 11; hour <= 20; hour += 1) {
    for (const minute of [0, 15, 30, 45]) {
      if (hour === 20 && minute > 30) continue;
      items.push(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    }
  }
  return items;
}

export default function RestaurantPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [restaurant, setRestaurant] = useState(null);
  const [tables, setTables] = useState([]);
  const [availableTables, setAvailableTables] = useState([]);
  const [guests, setGuests] = useState(2);
  const [date, setDate] = useState(() => localDateString(new Date(Date.now() + 24 * 60 * 60 * 1000)));
  const [time, setTime] = useState('19:00');
  const [duration, setDuration] = useState(90);
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [bookingTable, setBookingTable] = useState('');
  const [toast, setToast] = useState({ message: '', type: 'error' });
  const [specialRequest, setSpecialRequest] = useState('');

  useEffect(() => {
    api(`/restaurants/${id}`)
      .then(({ restaurant: item, tables: restaurantTables }) => { setRestaurant(item); setTables(restaurantTables); })
      .catch((error) => setToast({ message: error.message, type: 'error' }))
      .finally(() => setLoading(false));
  }, [id]);

  const minimumDate = useMemo(() => localDateString(new Date()), []);

  async function findTables(event) {
    event.preventDefault();
    setChecking(true); setChecked(false); setAvailableTables([]); setToast({ message: '', type: 'error' });
    try {
      const startAt = makeLocalIso(date, time);
      const result = await api(`/restaurants/${id}/availability?${new URLSearchParams({ startAt, guests: String(guests) })}`);
      setAvailableTables(result.availableTables);
      setDuration(result.durationMinutes);
      setChecked(true);
    } catch (error) {
      setToast({ message: error.message, type: 'error' });
    } finally { setChecking(false); }
  }

  async function reserveTable(tableId) {
    if (!user) {
      setToast({ message: 'Please log in or create an account before making a reservation.', type: 'error' });
      return;
    }
    setBookingTable(tableId); setToast({ message: '', type: 'error' });
    try {
      const result = await api('/reservations', {
        method: 'POST',
        body: jsonBody({ restaurantId: id, tableId, guests: Number(guests), startAt: makeLocalIso(date, time), specialRequest })
      });
      setToast({ message: `Reservation confirmed! Reference: ${result.reservation.bookingReference}`, type: 'success' });
      setAvailableTables((current) => current.filter((table) => table._id !== tableId));
    } catch (error) {
      setToast({ message: error.message, type: 'error' });
      if (error.status === 409) setChecked(false);
    } finally { setBookingTable(''); }
  }

  if (loading) return <div className="page-state">Loading restaurant…</div>;
  if (!restaurant) return <div className="empty-state page-container"><h2>Restaurant not found</h2><Link className="text-link" to="/">Back to discover</Link></div>;

  return (
    <main className="page-container restaurant-detail-page">
      <div className="breadcrumbs"><Link to="/">Discover</Link><span>/</span><span>{restaurant.name}</span></div>
      <section className="detail-hero">
        <div className="detail-art"><span>{restaurant.coverEmoji || '🍽️'}</span><small>THE GATHER EDIT</small></div>
        <div className="detail-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> {restaurant.cuisine}</div>
          <h1>{restaurant.name}<em>.</em></h1>
          <p className="detail-description">{restaurant.description}</p>
          <div className="detail-meta"><span>★ {Number(restaurant.rating || 4.2).toFixed(1)} rating</span><span>{restaurant.area}, {restaurant.city}</span><span>₹{restaurant.priceForTwo} for two</span></div>
          <div className="tag-list">{(restaurant.tags || []).map((tag) => <span key={tag}>{tag}</span>)}</div>
          <p className="address-line">{restaurant.address}</p>
        </div>
      </section>

      <section className="booking-panel">
        <div className="booking-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR TABLE, YOUR TIME</div><h2>Make a <em>reservation.</em></h2></div><div className="duration-note">Standard dining time<br /><strong>{durationLabel(duration)}</strong></div></div>
        <form className="booking-form" onSubmit={findTables}>
          <label>DATE<input type="date" min={minimumDate} value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>TIME<select value={time} onChange={(e) => setTime(e.target.value)}>{timeOptions().map((option) => <option key={option} value={option}>{option}</option>)}</select></label>
          <label>GUESTS<select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>{Array.from({ length: 12 }, (_, i) => i + 1).map((number) => <option key={number} value={number}>{number} {number === 1 ? 'guest' : 'guests'}</option>)}</select></label>
          <button className="button button-dark" type="submit" disabled={checking}>{checking ? 'Checking…' : 'Find a table ↗'}</button>
        </form>
        <label className="request-field">SPECIAL REQUEST <span>(optional)</span><textarea maxLength={300} rows="2" value={specialRequest} onChange={(e) => setSpecialRequest(e.target.value)} placeholder="A note for the restaurant (e.g. high chair, birthday)…" /></label>
        <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: '', type: 'error' })} />
        {checked && <div className="availability-results">
          <div className="availability-title"><div><h3>{availableTables.length ? `${availableTables.length} table${availableTables.length === 1 ? '' : 's'} available` : 'No tables available'}</h3><p>{date} · {time} · {guests} {Number(guests) === 1 ? 'guest' : 'guests'}</p></div><span className="availability-check">✓ Availability checked</span></div>
          {availableTables.length ? <div className="table-grid">{availableTables.map((table) => <article className="table-option" key={table._id}><div className="table-icon">♧</div><div className="table-info"><strong>Table {table.tableNumber}</strong><span>{table.capacity} seats · {table.zone}</span></div><button className="button button-coral button-small" onClick={() => reserveTable(table._id)} disabled={Boolean(bookingTable)}>{bookingTable === table._id ? 'Booking…' : 'Reserve'}</button></article>)}</div> : <p className="no-availability">Try a different time or reduce the number of guests.</p>}
        </div>}
        {!checked && <p className="booking-hint">Choose your preferred date, time and party size to see tables that can fit your group.</p>}
      </section>
      <section className="detail-footnote"><span>✳</span><p>Reservations are held for a standard {durationLabel(duration)} dining period. Your booking is confirmed only after the system successfully secures the selected table.</p></section>
      {tables.length === 0 && <p className="small-note">No tables have been added to this restaurant yet. Please check back later.</p>}
    </main>
  );
}
