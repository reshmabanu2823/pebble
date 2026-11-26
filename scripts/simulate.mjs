// Simulated traffic for the signup_form experiment.
//
// Each simulated visitor gets a unique identity, asks Flagsmith which
// variant it sees (this records the exposure), then "signs up" with a
// probability that depends on the variant.
//
// Usage: npm run simulate -- --users 500 --control-rate 0.42 --treatment-rate 0.27
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { Flagsmith } from '@flagsmith/nodejs';

const FLAG = 'signup_form';
const CONVERSION_EVENT = 'signup_completed';
const TREATMENT = 'six_field';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? Number(process.argv[i + 1]) : fallback;
}

const USERS = arg('users', 500);
const RATES = {
  three_field: arg('control-rate', 0.42), // short form converts better (hypothesis)
  six_field: arg('treatment-rate', 0.27),
};
const CONCURRENCY = 20;

const environmentKey = process.env.FLAGSMITH_SERVER_KEY;
if (!environmentKey) {
  console.error('Missing FLAGSMITH_SERVER_KEY in .env (use the server-side key, starts with "ser.")');
  process.exit(1);
}

const flagsmith = new Flagsmith({ environmentKey, enableEvents: true });

const stats = {
  three_field: { exposed: 0, converted: 0 },
  six_field: { exposed: 0, converted: 0 },
  outside: 0,
  errors: 0,
};

async function visit() {
  const identifier = `sim_${randomUUID()}`;
  try {
    const flag = await flagsmith.getExperimentFlag(FLAG, identifier, { source: 'simulator' });
    // Visitors outside the rollout still get a value, so check enrollment.
    if (flag.isDefault || !flag.experiment?.inExperiment) {
      stats.outside++;
      return;
    }
    const variant = flag.value === TREATMENT ? 'six_field' : 'three_field';
    stats[variant].exposed++;
    // Most visitors start the form; signups only come from those who started.
    const started = Math.random() < 0.7;
    if (!started) return;
    flagsmith.trackEvent('form_started', { identifier });
    if (Math.random() < RATES[variant] / 0.7) {
      flagsmith.trackEvent(CONVERSION_EVENT, { identifier });
      stats[variant].converted++;
    }
  } catch (err) {
    stats.errors++;
    if (stats.errors <= 3) console.error('visit failed:', err.message);
  }
}

console.log(`Simulating ${USERS} visitors (rates: ${JSON.stringify(RATES)})…`);
for (let done = 0; done < USERS; done += CONCURRENCY) {
  const batch = Math.min(CONCURRENCY, USERS - done);
  await Promise.all(Array.from({ length: batch }, visit));
  process.stdout.write(`\r  ${done + batch}/${USERS}`);
}
console.log('\nFlushing events to Flagsmith…');
await flagsmith.close();

const pct = (v) => (v.exposed ? ((v.converted / v.exposed) * 100).toFixed(1) : '0.0');
console.log('\nLocal tally (Flagsmith dashboard is the source of truth):');
console.table({
  three_field: { ...stats.three_field, 'rate %': pct(stats.three_field) },
  six_field: { ...stats.six_field, 'rate %': pct(stats.six_field) },
});
if (stats.outside) console.log(`${stats.outside} visitors were outside the experiment rollout.`);
if (stats.errors) console.log(`${stats.errors} visits failed.`);
