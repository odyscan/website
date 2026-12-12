/* ==========================================================================
   Odyssey — MailerLite forms (newsletter + design-partner application)
   Posts each form[data-ml-form] straight to MailerLite's embedded-form
   endpoint. The attribute holds the form ID; field names are MailerLite's.
   ========================================================================== */

(() => {
  'use strict';

  /* From a MailerLite embedded form's code:
     https://assets.mailerlite.com/jsonp/<ACCOUNT_ID>/forms/<FORM_ID>/subscribe */
  const ML_ACCOUNT_ID = '2286344';

  document.querySelectorAll('form[data-ml-form]').forEach((form) => {
    const fields = form.querySelector('.subscribe__fields');
    const button = form.querySelector('button[type="submit"]');
    const errorEl = form.querySelector('.subscribe__error');
    const successEl = form.querySelector('.subscribe__success');
    const buttonText = button.textContent;

    const reset = () => {
      fields.hidden = false;
      errorEl.hidden = true;
      successEl.hidden = true;
      form.reset();
    };
    const showSuccess = () => {
      reset();
      fields.hidden = true;
      successEl.hidden = false;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = new FormData(form);

      // Bots fill hidden fields; pretend it worked and send nothing.
      if (body.get('website')) { showSuccess(); return; }
      body.delete('website');

      const formId = form.dataset.mlForm;
      if (!formId) {
        console.error('[subscribe] This form has no MailerLite form ID in data-ml-form.');
        errorEl.hidden = false;
        return;
      }
      body.append('ml-submit', '1');
      body.append('anticsrf', 'true');

      button.disabled = true;
      button.textContent = 'Sending…';
      try {
        // No Content-Type header: the browser sets the multipart boundary itself.
        const res = await fetch(`https://assets.mailerlite.com/jsonp/${ML_ACCOUNT_ID}/forms/${formId}/subscribe`,
          { method: 'POST', body, signal: AbortSignal.timeout(15000) });
        const data = await res.json();
        if (data && data.success === true) {
          showSuccess();
        } else {
          console.error('[subscribe] MailerLite rejected the request:', data);
          errorEl.hidden = false;
        }
      } catch (err) {
        console.error('[subscribe] Request failed:', err);
        errorEl.hidden = false;
      } finally {
        button.disabled = false;
        button.textContent = buttonText;
      }
    });

    form.addEventListener('input', () => { errorEl.hidden = true; });

    // A reopened dialog starts with a fresh form.
    form.closest('dialog')?.addEventListener('close', reset);
  });
})();
