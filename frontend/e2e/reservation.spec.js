import { expect, test } from '@playwright/test';

test('customer registers, logs in, reserves, views history and cancels', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  const restaurantLinkName = 'View E2E Sample Bistro';

  await page.goto('/register');
  await page.getByLabel('YOUR NAME').fill('E2E Customer');
  await page.getByLabel('EMAIL ADDRESS').fill(email);
  await page.getByLabel('PASSWORD').fill('E2EPassword123');
  await page.getByRole('button', { name: /create account/i }).click();
  await expect(page.getByRole('heading', { name: /your bookings/i })).toBeVisible();
  await expect(page.getByText(/no bookings yet/i)).toBeVisible();

  await page.getByRole('button', { name: /log out/i }).click();
  await page.goto('/login');
  await page.getByLabel('EMAIL ADDRESS').fill(email);
  await page.getByLabel('PASSWORD').fill('E2EPassword123');
  await page.getByRole('button', { name: /log in/i }).click();
  await expect(page.getByRole('heading', { name: /your bookings/i })).toBeVisible();

  await page.getByRole('link', { name: 'Discover' }).click();
  const restaurantLink = page.getByRole('link', { name: restaurantLinkName });
  await expect(restaurantLink).toBeVisible();
  const restaurantHref = await restaurantLink.getAttribute('href');
  await restaurantLink.click();

  await page.getByRole('button', { name: /find a table/i }).click();
  await expect(page.getByText('Table E1')).toBeVisible();
  await page.getByRole('button', { name: 'Reserve' }).click();
  await expect(page.getByRole('status')).toContainText('Reservation confirmed');

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByText(/^DTR-/)).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /cancel booking/i }).click();
  await expect(page.getByText('cancelled', { exact: true })).toBeVisible();

  await page.goto(restaurantHref);
  await page.getByRole('button', { name: /find a table/i }).click();
  await expect(page.getByText('1 table available')).toBeVisible();
  await expect(page.getByText('Table E1')).toBeVisible();
});

test('admin logs in, manages restaurants and tables, and views reservations', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('EMAIL ADDRESS').fill(process.env.E2E_ADMIN_EMAIL);
  await page.getByLabel('PASSWORD').fill(process.env.E2E_ADMIN_PASSWORD);
  await page.getByRole('button', { name: /log in/i }).click();

  await expect(page.getByRole('heading', { name: /manage the details/i })).toBeVisible();
  await expect(page.locator('.admin-restaurant-row').filter({ hasText: 'E2E Sample Bistro' })).toBeVisible();
  await expect(page.getByText(/Table E1 · 4 seats · Indoor · Active/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /reservation overview/i })).toBeVisible();

  await page.getByLabel('Restaurant name').fill('E2E Managed Bistro');
  await page.getByLabel('Cuisine').fill('Mediterranean');
  await page.getByLabel('Description').fill('A restaurant created in the isolated browser test.');
  await page.getByLabel('Area').fill('E2E Area');
  await page.getByRole('textbox', { name: 'City' }).fill('E2E City');
  await page.getByLabel('Address').fill('2 E2E Test Street');
  await page.getByRole('button', { name: /add restaurant/i }).click();
  const restaurantRow = page.locator('.admin-restaurant-row').filter({ hasText: 'E2E Managed Bistro' });
  await expect(restaurantRow).toBeVisible();
  await restaurantRow.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Restaurant name').fill('E2E Updated Bistro');
  await page.getByRole('button', { name: /save restaurant/i }).click();
  await expect(page.getByText('Restaurant updated.')).toBeVisible();

  const updatedRestaurantRow = page.locator('.admin-restaurant-row').filter({ hasText: 'E2E Updated Bistro' });
  await updatedRestaurantRow.getByRole('button', { name: 'Deactivate' }).click();
  await expect(page.getByText('Restaurant deactivated.')).toBeVisible();
  await updatedRestaurantRow.getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByText('Restaurant reactivated.')).toBeVisible();

  const restaurantSelect = page.getByRole('combobox').filter({
    has: page.getByRole('option', { name: 'E2E Updated Bistro' })
  });
  await restaurantSelect.selectOption({ label: 'E2E Updated Bistro' });
  await page.getByPlaceholder('e.g. T01').fill('M1');
  await page.getByRole('button', { name: /add table/i }).click();
  await expect(page.getByText('Table added successfully.')).toBeVisible();
  const tableRow = page.locator('.admin-restaurant-row').filter({ hasText: 'Table M1 · 2 seats · Indoor · Active' });

  await tableRow.getByRole('button', { name: 'Edit' }).click();
  await page.getByPlaceholder('e.g. T01').fill('M2');
  await page.getByRole('button', { name: /save table/i }).click();
  await expect(page.getByText('Table updated.')).toBeVisible();

  const updatedTableRow = page.locator('.admin-restaurant-row').filter({ hasText: 'Table M2 · 2 seats · Indoor · Active' });
  await updatedTableRow.getByRole('button', { name: 'Deactivate' }).click();
  await expect(page.getByText('Table deactivated.')).toBeVisible();
  const inactiveTableRow = page.locator('.admin-restaurant-row').filter({ hasText: 'Table M2 · 2 seats · Indoor · Inactive' });
  await inactiveTableRow.getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByText('Table reactivated.')).toBeVisible();
});
