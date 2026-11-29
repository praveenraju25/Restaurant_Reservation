import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import Reservation from './models/Reservation.js';
import ReservationSlot from './models/ReservationSlot.js';
import User from './models/User.js';
import Restaurant from './models/Restaurant.js';
import RestaurantTable from './models/RestaurantTable.js';

async function expireAbandonedPendingReservations() {
  const cutoff = new Date(Date.now() - 10 * 60 * 1000);
  const abandoned = await Reservation.find({ status: 'pending', createdAt: { $lt: cutoff } }).select('_id').lean();
  if (!abandoned.length) return;
  const ids = abandoned.map((item) => item._id);
  await ReservationSlot.deleteMany({ reservation: { $in: ids } });
  await Reservation.updateMany({ _id: { $in: ids }, status: 'pending' }, { $set: { status: 'expired' } });
  console.log(`Expired ${ids.length} abandoned pending reservation(s).`);
}

async function start() {
  await connectDatabase();
  // Ensure unique indexes exist before accepting reservation requests.
  await Promise.all([User.init(), Restaurant.init(), RestaurantTable.init(), Reservation.init(), ReservationSlot.init()]);
  await expireAbandonedPendingReservations();
  setInterval(() => expireAbandonedPendingReservations().catch(console.error), 60 * 1000).unref();
  app.listen(env.PORT, () => console.log(`API listening on http://localhost:${env.PORT}`));
}

start().catch((error) => {
  console.error('Unable to start the API:', error);
  process.exit(1);
});
