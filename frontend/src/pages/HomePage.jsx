import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import RestaurantCard from '../components/RestaurantCard.jsx';

const categories = ['All', 'Kerala', 'North Indian', 'Italian', 'Seafood', 'Cafe & Bistro', 'South Indian'];

export default function HomePage() {
  const [restaurants, setRestaurants] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    api(`/restaurants${params.size ? `?${params}` : ''}`)
      .then(({ restaurants: results }) => { if (active) { setRestaurants(results); setError(''); } })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query]);

  const visibleRestaurants = category === 'All' ? restaurants : restaurants.filter((restaurant) => restaurant.cuisine === category);

  return (
    <>
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> GOOD FOOD. GOOD COMPANY.</div>
          <h1>Your table<br /><em>is waiting.</em></h1>
          <p>Find a place worth gathering for. Explore local favourites, choose your table and make the evening yours.</p>
          <a className="button button-coral" href="#restaurants">Explore restaurants <span>↘</span></a>
          <div className="hero-note"><span className="note-icon">✳</span><span>Thoughtful plans start<br />with a good table.</span></div>
        </div>
        <div className="hero-visual" aria-label="Decorative dining illustration">
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-plate"><div className="plate-inner"><span>🥗</span><span className="plate-sprig">✦</span></div></div>
          <div className="hero-stamp">MADE FOR<br />GATHERING <span>✳</span></div>
          <div className="hero-side-note">A LITTLE MORE<br />TIME TOGETHER</div>
        </div>
      </section>

      <section className="trust-strip">
        <div><strong>01</strong><span>Discover places<br />you'll love</span></div>
        <div><strong>02</strong><span>Choose a time<br />that works</span></div>
        <div><strong>03</strong><span>Save your table<br />in a few clicks</span></div>
        <div className="trust-end">LESS PLANNING.<br /><em>MORE SAVORING.</em></div>
      </section>

      <section className="restaurants-section" id="restaurants">
        <div className="section-heading">
          <div><div className="eyebrow"><span className="eyebrow-line" /> THE NEIGHBOURHOOD EDIT</div><h2>Find your <em>flavour.</em></h2></div>
          <div className="section-aside">A few good places to start.<br />Your next favourite is in here.</div>
        </div>
        <div className="search-row">
          <label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search restaurants, cuisines or areas" /></label>
          <span className="search-count">{restaurants.length} places to explore</span>
        </div>
        <div className="category-row" aria-label="Filter by cuisine">
          {categories.map((item) => <button key={item} className={`category-pill ${category === item ? 'active' : ''}`} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
        {loading ? <div className="page-state">Finding good tables…</div> : error ? <div className="empty-state"><h3>We couldn't load restaurants.</h3><p>{error}</p><p>Check that the API and database are running.</p></div> : visibleRestaurants.length ? (
          <div className="restaurant-grid">{visibleRestaurants.map((restaurant) => <RestaurantCard key={restaurant._id} restaurant={restaurant} />)}</div>
        ) : <div className="empty-state"><h3>No restaurants found.</h3><p>Try another search or cuisine.</p></div>}
      </section>
      <section className="closing-banner"><div><span className="eyebrow eyebrow-light">MAKE ROOM FOR A GOOD TIME</span><h2>Good food tastes<br />better <em>together.</em></h2></div><span className="closing-mark">g.</span></section>
    </>
  );
}
