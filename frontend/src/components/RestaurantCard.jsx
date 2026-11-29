import { Link } from 'react-router-dom';

export default function RestaurantCard({ restaurant }) {
  return (
    <article className="restaurant-card">
      <Link className="restaurant-art" to={`/restaurants/${restaurant._id}`} aria-label={`View ${restaurant.name}`}>
        <span className="restaurant-emoji">{restaurant.coverEmoji || '🍽️'}</span>
        <span className="art-label">{restaurant.cuisine}</span>
        <span className="art-sparkle">✳</span>
      </Link>
      <div className="restaurant-card-body">
        <div className="restaurant-title-row">
          <h3><Link to={`/restaurants/${restaurant._id}`}>{restaurant.name}</Link></h3>
          <span className="rating">★ {Number(restaurant.rating || 4.2).toFixed(1)}</span>
        </div>
        <p className="restaurant-location">{restaurant.area}, {restaurant.city}</p>
        <div className="restaurant-card-bottom">
          <span>₹{restaurant.priceForTwo} for two</span>
          <Link className="text-link" to={`/restaurants/${restaurant._id}`}>View tables <span>↗</span></Link>
        </div>
      </div>
    </article>
  );
}
