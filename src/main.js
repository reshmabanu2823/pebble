import flagsmith from '@flagsmith/flagsmith';

// Experiment config. These names must match the Flagsmith dashboard exactly.
const FLAG = 'signup_form';            // multivariate flag in the experiment
const CONVERSION_EVENT = 'signup_completed'; // event the experiment metric counts
const START_EVENT = 'form_started';    // secondary metric: first focus on the form
const CONTROL = 'three_field';         // flag's control value
const TREATMENT = 'six_field';         // variation value

const FIELDS = {
  [CONTROL]: [
    { name: 'name', label: 'Full name', type: 'text', autocomplete: 'name' },
    { name: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
    { name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password' },
  ],
  [TREATMENT]: [
    { name: 'name', label: 'Full name', type: 'text', autocomplete: 'name' },
    { name: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
    { name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password' },
    { name: 'phone', label: 'Phone number', type: 'tel', autocomplete: 'tel' },
    { name: 'company', label: 'Company', type: 'text', autocomplete: 'organization' },
    { name: 'role', label: 'Job title', type: 'text', autocomplete: 'organization-title' },
  ],
};

const $ = (id) => document.getElementById(id);

// Each browser gets a stable anonymous identity, so Flagsmith always
// shows it the same variant and can join exposures with conversions.
function getVisitorId() {
  const KEY = 'pebble_visitor_id';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = `web_${crypto.randomUUID()}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return `web_${crypto.randomUUID()}`;
  }
}

function renderFields(variant) {
  const fields = FIELDS[variant] ?? FIELDS[CONTROL];
  $('fields').innerHTML = fields
    .map(
      (f) => `
      <label class="field">
        <span>${f.label}</span>
        <input name="${f.name}" type="${f.type}" autocomplete="${f.autocomplete}" required />
      </label>`,
    )
    .join('');
}

async function start() {
  const visitorId = getVisitorId();

  await flagsmith.init({
    environmentID: import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_KEY,
    identity: visitorId,
    enableEvents: true,
  });

  // Reads the variant AND records the exposure for this identity.
  const flag = flagsmith.getExperimentFlag(FLAG);
  const variant = flag?.value === TREATMENT ? TREATMENT : CONTROL;

  renderFields(variant);
  $('loading').hidden = true;
  $('signup').hidden = false;
  $('debug-info').textContent = `visitor ${visitorId.slice(0, 12)}… · variant: ${variant}`;

  // Secondary, early-firing metric: first interaction with the form.
  $('signup').addEventListener(
    'focusin',
    () => flagsmith.trackEvent(START_EVENT),
    { once: true },
  );

  $('signup').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    flagsmith.trackEvent(CONVERSION_EVENT);
    await flagsmith.flushEvents();
    form.hidden = true;
    $('done').hidden = false;
  });

  // Send any buffered events if the visitor leaves.
  window.addEventListener('pagehide', () => {
    flagsmith.flushEvents();
  });
}

$('reset').addEventListener('click', () => {
  try {
    localStorage.removeItem('pebble_visitor_id');
  } catch {}
  location.reload();
});

start().catch((err) => {
  console.error(err);
  // Fall back to the control form so the page still works.
  renderFields(CONTROL);
  $('loading').hidden = true;
  $('signup').hidden = false;
  $('debug-info').textContent = 'Flagsmith unavailable — showing control';
});
