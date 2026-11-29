import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';
import { api } from '../api/client.js';

vi.mock('../api/client.js', () => ({
  api: vi.fn(),
  jsonBody: vi.fn((data) => JSON.stringify(data))
}));

describe('admin dashboard', () => {
  let restaurants;
  let reservations;

  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    restaurants = [{
      _id: 'admin-restaurant-id',
      name: 'Admin Bistro',
      cuisine: 'Italian',
      description: 'A sample restaurant for admin workflow tests.',
      area: 'Central',
      city: 'Test City',
      address: '1 Test Street',
      priceForTwo: 1200,
      coverEmoji: '🍝',
      tags: ['Test'],
      isActive: true,
      tables: [{
        _id: 'admin-table-id',
        tableNumber: 'A1',
        capacity: 4,
        zone: 'Indoor',
        isActive: true
      }]
    }, {
      _id: 'inactive-restaurant-id',
      name: 'Inactive Bistro',
      cuisine: 'Cafe',
      description: 'An inactive restaurant fixture.',
      area: 'West',
      city: 'Test City',
      address: '2 Test Street',
      priceForTwo: 800,
      coverEmoji: '☕',
      tags: [],
      isActive: false,
      tables: []
    }];
    reservations = [{
      _id: 'admin-reservation-id',
      bookingReference: 'DTR-ADMIN-001',
      status: 'confirmed',
      startAt: '2030-04-10T10:00:00.000Z',
      customer: { name: 'Test Customer' },
      restaurant: { name: 'Admin Bistro' },
      table: { tableNumber: 'A1' }
    }];

    vi.stubGlobal('confirm', vi.fn(() => true));
    api.mockImplementation(async (path, options = {}) => {
      if (path === '/auth/login') {
        return {
          token: 'admin-token',
          user: { id: 'admin-user-id', name: 'Admin User', email: 'admin@example.test', role: 'admin' }
        };
      }
      if (path === '/restaurants/admin/all') return { restaurants };
      if (path === '/reservations/admin/all') return { reservations };
      if (path === '/restaurants' && options.method === 'POST') {
        const body = JSON.parse(options.body);
        const restaurant = {
          ...body,
          _id: 'created-restaurant-id',
          slug: 'created-restaurant',
          isActive: true,
          tables: []
        };
        restaurants = [...restaurants, restaurant];
        return { restaurant };
      }
      if (path.endsWith('/tables') && options.method === 'POST') {
        const [, , restaurantId] = path.split('/');
        const body = JSON.parse(options.body);
        const table = { ...body, _id: 'created-table-id', isActive: true };
        restaurants = restaurants.map((item) => item._id === restaurantId
          ? { ...item, tables: [...item.tables, table] }
          : item);
        return { table };
      }
      if (path.startsWith('/restaurants/') && options.method === 'PATCH') {
        const [, , restaurantId, resource, tableId] = path.split('/');
        const body = JSON.parse(options.body);
        const restaurant = restaurants.find((item) => item._id === restaurantId);
        if (resource === 'tables') {
          const table = restaurant.tables.find((item) => item._id === tableId);
          const updatedTable = { ...table, ...body };
          restaurants = restaurants.map((item) => item._id === restaurantId
            ? { ...item, tables: item.tables.map((current) => current._id === tableId ? updatedTable : current) }
            : item);
          return { table: updatedTable };
        }
        const updatedRestaurant = { ...restaurant, ...body };
        restaurants = restaurants.map((item) => item._id === restaurantId ? updatedRestaurant : item);
        return { restaurant: updatedRestaurant };
      }
      if (path.startsWith('/reservations/') && options.method === 'PATCH') {
        const reservation = reservations.find((item) => path.includes(item._id));
        const cancelledReservation = { ...reservation, status: 'cancelled' };
        reservations = reservations.map((item) => item._id === reservation._id ? cancelledReservation : item);
        return { reservation: cancelledReservation };
      }
      throw new Error(`Unexpected API request: ${path}`);
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('lets an admin edit/deactivate restaurants and tables and cancel reservations', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: 'Log in' }));
    await user.type(screen.getByLabelText(/email address/i), 'admin@example.test');
    await user.type(screen.getByLabelText(/password/i), 'AdminPassword123');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(await screen.findByRole('heading', { name: /manage the details/i })).toBeInTheDocument();
    expect(await screen.findByText('Inactive Bistro')).toBeInTheDocument();
    expect(screen.getByText(/Table A1 · 4 seats · Indoor · Active/)).toBeInTheDocument();
    expect(screen.getByText('DTR-ADMIN-001')).toBeInTheDocument();

    const restaurantListForEdit = screen.getByRole('heading', { name: /^Restaurants/ }).parentElement;
    await user.click(within(restaurantListForEdit).getAllByRole('button', { name: 'Edit' })[0]);
    const nameField = screen.getByLabelText(/restaurant name/i);
    await user.clear(nameField);
    await user.type(nameField, 'Updated Bistro');
    await user.click(screen.getByRole('button', { name: /save restaurant/i }));
    expect(await screen.findByText(/restaurant updated/i)).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/restaurants/admin-restaurant-id', expect.objectContaining({ method: 'PATCH' }));

    const restaurantList = screen.getByRole('heading', { name: /^Restaurants/ }).parentElement;
    const updatedRestaurantRow = restaurantList.querySelector('.admin-restaurant-row');
    await user.click(within(updatedRestaurantRow).getByRole('button', { name: 'Deactivate' }));
    expect(await screen.findByText(/restaurant deactivated/i)).toBeInTheDocument();

    const tablesPanel = screen.getByRole('heading', { name: /^Tables at/ }).closest('.admin-panel');
    await user.click(within(tablesPanel).getByRole('button', { name: 'Edit' }));
    await user.clear(screen.getByLabelText(/table number/i));
    await user.type(screen.getByLabelText(/table number/i), 'A2');
    await user.click(screen.getByRole('button', { name: /save table/i }));
    expect(await screen.findByText(/table updated/i)).toBeInTheDocument();

    const updatedTableRow = screen.getByText(/Table A2 · 4 seats · Indoor/).closest('.admin-restaurant-row');
    await user.click(within(updatedTableRow).getByRole('button', { name: 'Deactivate' }));
    expect(await screen.findByText(/table deactivated/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText(/reservation cancelled/i)).toBeInTheDocument();
    expect(globalThis.confirm).toHaveBeenCalledOnce();
  });

  it('lets an admin create a restaurant and add a table', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: 'Log in' }));
    await user.type(screen.getByLabelText(/email address/i), 'admin@example.test');
    await user.type(screen.getByLabelText(/password/i), 'AdminPassword123');
    await user.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByRole('heading', { name: /manage the details/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/restaurant name/i), 'Created Bistro');
    await user.type(screen.getByLabelText(/^cuisine/i), 'Italian');
    await user.type(screen.getByLabelText(/^description/i), 'A newly created restaurant for customers.');
    await user.type(screen.getByLabelText(/^area/i), 'Central');
    await user.type(screen.getByLabelText(/^address/i), '3 Test Street');
    await user.click(screen.getByRole('button', { name: /add restaurant/i }));
    expect(await screen.findByText('Created Bistro')).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith('/restaurants', expect.objectContaining({ method: 'POST' }));

    await user.selectOptions(screen.getByLabelText('Restaurant'), 'created-restaurant-id');
    await user.type(screen.getByPlaceholderText('e.g. T01'), 'C1');
    await user.click(screen.getByRole('button', { name: /add table/i }));
    expect(await screen.findByText(/table added successfully/i)).toBeInTheDocument();
    expect(screen.getByText(/Table C1 · 2 seats · Indoor · Active/)).toBeInTheDocument();
    expect(api).toHaveBeenCalledWith(
      '/restaurants/created-restaurant-id/tables',
      expect.objectContaining({ method: 'POST' })
    );
  });
});
