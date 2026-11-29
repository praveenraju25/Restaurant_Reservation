import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';
import { api } from '../api/client.js';

vi.mock('../api/client.js', () => ({
  api: vi.fn(),
  jsonBody: vi.fn((data) => JSON.stringify(data))
}));

const restaurant = {
  _id: 'restaurant-test-id',
  name: 'Test Bistro',
  cuisine: 'Italian',
  description: 'A sample restaurant for frontend workflow tests.',
  area: 'Central',
  city: 'Test City',
  address: '1 Test Street',
  priceForTwo: 1000,
  rating: 4.5,
  tags: [],
  coverEmoji: '🍽️'
};

const table = { _id: 'table-test-id', tableNumber: 'T1', capacity: 4, zone: 'Indoor' };

describe('customer booking workflow', () => {
  let reservation;
  let currentUser;

  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    reservation = null;
    currentUser = null;
    vi.stubGlobal('confirm', vi.fn(() => true));
    api.mockImplementation(async (path, options = {}) => {
      if (path === '/restaurants') return { restaurants: [restaurant] };
      if (path === `/restaurants/${restaurant._id}`) return { restaurant, tables: [table] };
      if (path === '/auth/register' || path === '/auth/login') {
        currentUser = { id: 'customer-test-id', name: 'Test Customer', email: 'customer@example.test', role: 'customer' };
        return { token: 'test-token', user: currentUser };
      }
      if (path.startsWith(`/restaurants/${restaurant._id}/availability`)) {
        return { availableTables: reservation?.status === 'confirmed' ? [] : [table], durationMinutes: 90 };
      }
      if (path === '/reservations' && options.method === 'POST') {
        reservation = {
          _id: 'reservation-test-id',
          bookingReference: 'DTR-TEST-001',
          status: 'confirmed',
          startAt: '2030-04-10T10:00:00.000Z',
          guests: 2,
          restaurant: { ...restaurant, cuisine: 'Italian' },
          table
        };
        return { reservation };
      }
      if (path === '/reservations/mine') return { reservations: reservation ? [reservation] : [] };
      if (path === `/reservations/${reservation?._id}/cancel`) {
        reservation = { ...reservation, status: 'cancelled' };
        return { message: 'Reservation cancelled successfully.', reservation };
      }
      throw new Error(`Unexpected API request: ${path}`);
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('registers, logs in, books a table, shows history and cancels the reservation', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: 'Create account' }));
    await user.type(screen.getByLabelText(/your name/i), 'Test Customer');
    await user.type(screen.getByLabelText(/email address/i), 'customer@example.test');
    await user.type(screen.getByLabelText(/password/i), 'TestPassword123');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /log out/i }));
    await user.click(screen.getByRole('link', { name: 'Log in' }));
    await user.type(await screen.findByLabelText(/email address/i), 'customer@example.test');
    await user.type(screen.getByLabelText(/password/i), 'TestPassword123');
    await user.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Discover' }));
    await user.click(await screen.findByRole('link', { name: `View ${restaurant.name}` }));
    await user.click(screen.getByRole('button', { name: /find a table/i }));
    expect(await screen.findByText('Table T1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reserve' }));
    expect(await screen.findByText(/reservation confirmed/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'My bookings' }));
    expect(await screen.findByText('DTR-TEST-001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /cancel booking/i }));
    expect(await screen.findByText('cancelled')).toBeInTheDocument();
    expect(globalThis.confirm).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('link', { name: 'Discover' }));
    await user.click(await screen.findByRole('link', { name: `View ${restaurant.name}` }));
    await user.click(screen.getByRole('button', { name: /find a table/i }));
    await waitFor(() => expect(screen.getByText('1 table available')).toBeInTheDocument());
  });

  it('uses native required-field validation before submitting registration', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('link', { name: 'Create account' }));
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(api).not.toHaveBeenCalledWith('/auth/register', expect.anything());
    expect(screen.getByLabelText(/your name/i)).toBeInvalid();
  });

  it('renders authentication API errors for the customer', async () => {
    api.mockImplementation(async (path) => {
      if (path === '/auth/login') throw new Error('Email or password is incorrect.');
      if (path === '/restaurants') return { restaurants: [] };
      throw new Error(`Unexpected API request: ${path}`);
    });
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('link', { name: 'Log in' }));
    await user.type(screen.getByLabelText(/email address/i), 'wrong@example.test');
    await user.type(screen.getByLabelText(/password/i), 'wrong-password');
    await user.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  });
});
