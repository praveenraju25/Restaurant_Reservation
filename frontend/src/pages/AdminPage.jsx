import { useEffect, useState } from 'react';
import { api, jsonBody } from '../api/client.js';

const blankRestaurant = {
  name: '',
  cuisine: '',
  description: '',
  area: '',
  city: 'Thiruvananthapuram',
  address: '',
  priceForTwo: 800,
  coverEmoji: '🍽️',
  tags: ''
};

const blankTable = { restaurantId: '', tableNumber: '', capacity: 2, zone: 'Indoor' };

function restaurantFormValues(restaurant) {
  return {
    name: restaurant.name,
    cuisine: restaurant.cuisine,
    description: restaurant.description,
    area: restaurant.area,
    city: restaurant.city,
    address: restaurant.address,
    priceForTwo: restaurant.priceForTwo,
    coverEmoji: restaurant.coverEmoji || '🍽️',
    tags: (restaurant.tags || []).join(', ')
  };
}

export default function AdminPage() {
  const [restaurants, setRestaurants] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [restaurantForm, setRestaurantForm] = useState(blankRestaurant);
  const [editingRestaurantId, setEditingRestaurantId] = useState('');
  const [tableForm, setTableForm] = useState(blankTable);
  const [editingTableId, setEditingTableId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const [restaurantResult, reservationResult] = await Promise.all([
        api('/restaurants/admin/all'),
        api('/reservations/admin/all')
      ]);
      setRestaurants(restaurantResult.restaurants);
      setReservations(reservationResult.reservations);
      setTableForm((current) => ({
        ...current,
        restaurantId: restaurantResult.restaurants.some((item) => item._id === current.restaurantId)
          ? current.restaurantId
          : restaurantResult.restaurants[0]?._id || ''
      }));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function updateRestaurant(event) {
    const { name, value } = event.target;
    setRestaurantForm((current) => ({ ...current, [name]: value }));
  }

  function clearRestaurantEditor() {
    setRestaurantForm(blankRestaurant);
    setEditingRestaurantId('');
  }

  function clearTableEditor() {
    setTableForm((current) => ({ ...blankTable, restaurantId: current.restaurantId }));
    setEditingTableId('');
  }

  async function saveRestaurant(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const body = {
        ...restaurantForm,
        priceForTwo: Number(restaurantForm.priceForTwo),
        tags: restaurantForm.tags.split(',').map((tag) => tag.trim()).filter(Boolean)
      };
      if (editingRestaurantId) {
        await api(`/restaurants/${editingRestaurantId}`, { method: 'PATCH', body: jsonBody(body) });
        setMessage('Restaurant updated.');
      } else {
        await api('/restaurants', { method: 'POST', body: jsonBody(body) });
        setMessage('Restaurant created.');
      }
      clearRestaurantEditor();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleRestaurant(restaurant) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await api(`/restaurants/${restaurant._id}`, {
        method: 'PATCH',
        body: jsonBody({ isActive: !restaurant.isActive })
      });
      setMessage(restaurant.isActive ? 'Restaurant deactivated.' : 'Restaurant reactivated.');
      if (editingRestaurantId === restaurant._id) clearRestaurantEditor();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function editRestaurant(restaurant) {
    setRestaurantForm(restaurantFormValues(restaurant));
    setEditingRestaurantId(restaurant._id);
    setMessage('');
    setError('');
  }

  async function saveTable(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const body = {
        tableNumber: tableForm.tableNumber,
        capacity: Number(tableForm.capacity),
        zone: tableForm.zone
      };
      if (editingTableId) {
        await api(`/restaurants/${tableForm.restaurantId}/tables/${editingTableId}`, {
          method: 'PATCH',
          body: jsonBody(body)
        });
        setMessage('Table updated.');
      } else {
        await api(`/restaurants/${tableForm.restaurantId}/tables`, { method: 'POST', body: jsonBody(body) });
        setMessage('Table added successfully.');
      }
      clearTableEditor();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function editTable(restaurant, table) {
    setTableForm({
      restaurantId: restaurant._id,
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      zone: table.zone
    });
    setEditingTableId(table._id);
    setMessage('');
    setError('');
  }

  async function toggleTable(restaurant, table) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await api(`/restaurants/${restaurant._id}/tables/${table._id}`, {
        method: 'PATCH',
        body: jsonBody({ isActive: !table.isActive })
      });
      setMessage(table.isActive ? 'Table deactivated.' : 'Table reactivated.');
      if (editingTableId === table._id) clearTableEditor();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelReservation(id) {
    if (!window.confirm('Cancel this reservation?')) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(`/reservations/${id}/cancel`, { method: 'PATCH' });
      setMessage('Reservation cancelled.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const selectedRestaurant = restaurants.find((item) => item._id === tableForm.restaurantId);

  return (
    <main className="page-container admin-page">
      <div className="eyebrow"><span className="eyebrow-line" /> ADMINISTRATION</div>
      <h1>Manage the <em>details.</em></h1>
      <p className="admin-intro">Maintain restaurants, seating information and reservation records.</p>
      {error && <div className="form-error" role="alert">{error}</div>}
      {message && <div className="notice-banner" role="status">{message}</div>}
      {loading ? <div className="page-state">Loading administration data…</div> : (
        <>
          <div className="admin-grid">
            <section className="admin-panel">
              <div className="panel-heading">
                <span>01 / RESTAURANTS</span>
                <h2>{editingRestaurantId ? 'Edit restaurant' : 'Add a restaurant'}</h2>
              </div>
              <form className="stack-form" onSubmit={saveRestaurant}>
                <label>Restaurant name<input name="name" value={restaurantForm.name} onChange={updateRestaurant} required minLength={2} /></label>
                <label>Cuisine<input name="cuisine" value={restaurantForm.cuisine} onChange={updateRestaurant} required placeholder="e.g. Kerala" /></label>
                <label>Description<textarea name="description" value={restaurantForm.description} onChange={updateRestaurant} required minLength={10} rows="3" /></label>
                <div className="form-two">
                  <label>Area<input name="area" value={restaurantForm.area} onChange={updateRestaurant} required /></label>
                  <label>City<input name="city" value={restaurantForm.city} onChange={updateRestaurant} required /></label>
                </div>
                <label>Address<input name="address" value={restaurantForm.address} onChange={updateRestaurant} required /></label>
                <div className="form-two">
                  <label>Price for two (₹)<input name="priceForTwo" type="number" min="0" value={restaurantForm.priceForTwo} onChange={updateRestaurant} required /></label>
                  <label>Cover emoji<input name="coverEmoji" value={restaurantForm.coverEmoji} onChange={updateRestaurant} maxLength="8" /></label>
                </div>
                <label>Tags <span className="field-hint">(comma separated)</span><input name="tags" value={restaurantForm.tags} onChange={updateRestaurant} placeholder="Family friendly, Outdoor" /></label>
                <div className="form-two">
                  <button className="button button-dark" disabled={busy}>
                    {editingRestaurantId ? 'Save restaurant ↗' : 'Add restaurant ↗'}
                  </button>
                  {editingRestaurantId && <button className="button button-quiet" type="button" onClick={clearRestaurantEditor}>Stop editing</button>}
                </div>
              </form>
              <div className="existing-restaurants">
                <h3>Restaurants <span>{restaurants.length}</span></h3>
                {restaurants.map((restaurant) => (
                  <div className="admin-restaurant-row" key={restaurant._id}>
                    <span>{restaurant.coverEmoji} {restaurant.name} <small>{restaurant.isActive ? 'Active' : 'Inactive'}</small></span>
                    <span>
                      <button className="text-button" onClick={() => editRestaurant(restaurant)} disabled={busy}>Edit</button>
                      {' · '}
                      <button className="text-button" onClick={() => toggleRestaurant(restaurant)} disabled={busy}>
                        {restaurant.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="admin-panel">
              <div className="panel-heading">
                <span>02 / TABLES</span>
                <h2>{editingTableId ? 'Edit table' : 'Add a table'}</h2>
              </div>
              <form className="stack-form" onSubmit={saveTable}>
                <label>Restaurant
                  <select
                    value={tableForm.restaurantId}
                    onChange={(event) => {
                      setTableForm((current) => ({ ...current, restaurantId: event.target.value }));
                      setEditingTableId('');
                    }}
                    required
                  >
                    <option value="">Select a restaurant</option>
                    {restaurants.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                  </select>
                </label>
                <div className="form-two">
                  <label>Table number<input value={tableForm.tableNumber} onChange={(event) => setTableForm((current) => ({ ...current, tableNumber: event.target.value }))} required placeholder="e.g. T01" /></label>
                  <label>Capacity
                    <select value={tableForm.capacity} onChange={(event) => setTableForm((current) => ({ ...current, capacity: event.target.value }))}>
                      {[2, 4, 6, 8, 10, 12, 16, 20].map((number) => <option key={number} value={number}>{number} seats</option>)}
                    </select>
                  </label>
                </div>
                <label>Seating zone
                  <select value={tableForm.zone} onChange={(event) => setTableForm((current) => ({ ...current, zone: event.target.value }))}>
                    {['Indoor', 'Outdoor', 'Window', 'Private'].map((zone) => <option key={zone}>{zone}</option>)}
                  </select>
                </label>
                <div className="form-two">
                  <button
                    className="button button-dark"
                    disabled={busy || !restaurants.length || (!editingTableId && !selectedRestaurant?.isActive)}
                  >
                    {editingTableId ? 'Save table ↗' : 'Add table ↗'}
                  </button>
                  {editingTableId && <button className="button button-quiet" type="button" onClick={clearTableEditor}>Stop editing</button>}
                </div>
              </form>
              <div className="existing-restaurants">
                <h3>Tables at {selectedRestaurant?.name || 'selected restaurant'} <span>{selectedRestaurant?.tables.length || 0}</span></h3>
                {(selectedRestaurant?.tables || []).map((table) => (
                  <div className="admin-restaurant-row" key={table._id}>
                    <span>Table {table.tableNumber} · {table.capacity} seats · {table.zone} · {table.isActive ? 'Active' : 'Inactive'}</span>
                    <span>
                      <button className="text-button" onClick={() => editTable(selectedRestaurant, table)} disabled={busy}>Edit</button>
                      {' · '}
                      <button className="text-button" onClick={() => toggleTable(selectedRestaurant, table)} disabled={busy}>
                        {table.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="admin-panel reservation-admin-panel">
            <div className="panel-heading"><span>03 / BOOKINGS</span><h2>Reservation overview</h2></div>
            {!reservations.length ? <p className="small-note">No reservations have been created yet.</p> : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Reference</th><th>Customer</th><th>Restaurant</th><th>Date & time</th><th>Table</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>{reservations.map((item) => (
                    <tr key={item._id}>
                      <td>{item.bookingReference}</td>
                      <td>{item.customer?.name || '—'}</td>
                      <td>{item.restaurant?.name || '—'}</td>
                      <td>{new Date(item.startAt).toLocaleString()}</td>
                      <td>{item.table?.tableNumber || '—'}</td>
                      <td><span className={`status-badge status-${item.status}`}>{item.status}</span></td>
                      <td>{item.status === 'confirmed' ? <button className="text-button danger-text" onClick={() => cancelReservation(item._id)} disabled={busy}>Cancel</button> : '—'}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
