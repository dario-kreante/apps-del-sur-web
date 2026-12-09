(function () {
  const emit = (event, params = {}) => (window.dataLayer ||= []).push({ event, ...params });
  const pendingKey = 'ads.contact.pending';
  const url = new URL(window.location.href);

  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link) return;
    const hostname = new URL(link.href, url).hostname;
    if (hostname === 'wa.me' || hostname === 'api.whatsapp.com' || hostname === 'web.whatsapp.com') {
      // Keep the existing GTM event name. Clicks are intent, not confirmed leads.
      emit('whatsapp_click', {
        event_category: 'contacto',
        event_label: link.id === 'whatsapp-float' ? 'boton_flotante' : 'enlace',
        value: 1,
      });
    }
  }, { capture: true });

  document.addEventListener('submit', (event) => {
    if (!(event.target instanceof HTMLFormElement) || !event.target.matches('[data-commercial-contact-form]')) return;
    if (event.target.elements.namedItem('_honey')?.value) return;
    try { sessionStorage.setItem(pendingKey, String(Date.now())); } catch { /* The form still works. */ }
  });

  // FormSubmit only redirects to _next once it accepts the form.
  // Require a recent form submission in the same tab so a reload/direct visit is not a lead.
  if (url.pathname === '/' && url.searchParams.get('contacto') === 'enviado') {
    try {
      const startedAt = Number(sessionStorage.getItem(pendingKey));
      sessionStorage.removeItem(pendingKey);
      const elapsed = Date.now() - startedAt;
      if (startedAt && elapsed >= 0 && elapsed < 15 * 60 * 1000) {
        emit('generate_lead', { lead_source: 'website_contact_form' });
      }
    } catch { /* Storage may be disabled. */ }
    url.searchParams.delete('contacto');
    history.replaceState(history.state, '', url);
  }
})();
