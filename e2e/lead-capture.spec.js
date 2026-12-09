import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()
  );
});

function analyticsEvents(page, eventName) {
  return page.evaluate((name) => (window.dataLayer || []).filter((entry) => entry.event === name), eventName);
}

test('the homepage connects the local offer to the live form and free assessment', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Software a medida para empresas del Maule');
  await expect(page.getByRole('link', { name: 'Hacer diagnóstico gratuito' })).toHaveAttribute('href', '/diagnostico-madurez-digital/');
  await page.getByRole('link', { name: 'Cuéntenos qué quiere resolver' }).click();
  await expect(page.locator('#contact-form form')).toBeVisible();
});

test('the agricultural offer opens the on-page form and measures WhatsApp clicks once', async ({ page }) => {
  await page.goto('/sectores/agricola/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Software agrícola para controlar jornales y costos por labor');
  await page.getByRole('link', { name: 'Consultar por un piloto' }).click();
  await expect(page).toHaveURL(/#contact-form$/);
  await page.locator('#whatsapp-float').click();
  expect(await analyticsEvents(page, 'whatsapp_click')).toEqual([
    { event: 'whatsapp_click', event_category: 'contacto', event_label: 'boton_flotante', value: 1 },
  ]);
  expect(await analyticsEvents(page, 'generate_lead')).toHaveLength(0);
});

test('only an accepted form redirect following a submission counts as a lead', async ({ page, baseURL }) => {
  await page.goto('/?contacto=enviado#contacto');
  expect(await analyticsEvents(page, 'generate_lead')).toHaveLength(0);
  await page.route('https://formsubmit.co/**', async (route) => {
    const submitted = new URLSearchParams(route.request().postData());
    const redirect = new URL(submitted.get('_next'));
    expect(redirect.searchParams.get('contacto')).toBe('enviado');
    await route.fulfill({ status: 303, headers: { location: baseURL + redirect.pathname + redirect.search + redirect.hash } });
  });
  const form = page.locator('#contact-form form');
  await form.locator('[name=name]').fill('Persona QA');
  await form.locator('[name=email]').fill('qa@example.test');
  await Promise.all([page.waitForNavigation(), form.getByRole('button', { name: 'Enviar solicitud' }).click()]);
  expect(await analyticsEvents(page, 'generate_lead')).toEqual([
    { event: 'generate_lead', lead_source: 'website_contact_form' },
  ]);
  await page.reload();
  expect(await analyticsEvents(page, 'generate_lead')).toHaveLength(0);
});
