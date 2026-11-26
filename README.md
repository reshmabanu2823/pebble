# Pebble signup experiment: 3 fields vs 6 fields

Toggle Wars (WeMakeDevs × Flagsmith) — **Track 01: Test Something Real**.

Pebble is a small landing page for a habit-tracker app. We used **Flagsmith Experimentation** to A/B test the signup form:

| | Variant | Form |
|---|---|---|
| Control | `three_field` | Name, email, password |
| Treatment | `six_field` | + phone, company, job title |

**Hypothesis:** asking for fewer fields increases signup completion.
**Primary metric:** `signup_completed` (occurrence, expected direction: increase).

## How Flagsmith is used

1. **Multivariate flag `signup_form`.** The control value is `three_field`. A variation `six_field` has key `six_field`.
2. **Experiment.** It runs on `signup_form` with a 50/50 split and a 100% rollout. Its primary metric is `signup_completed`.
3. **Exposure.** Each visitor gets a stable anonymous identity, stored in `localStorage`. `flagsmith.getExperimentFlag('signup_form')` returns the variant and records the exposure. The code is in [`src/main.js`](src/main.js).
4. **Conversion.** On a valid submit, the app calls `flagsmith.trackEvent('signup_completed')` and then `flushEvents()`.
5. **Simulated traffic.** [`scripts/simulate.mjs`](scripts/simulate.mjs) uses `@flagsmith/nodejs`. It creates hundreds of unique identities and calls `getExperimentFlag` for each one. Each identity converts at a rate that depends on its variant. Then the script calls `close()` to flush the events.
6. **Results.** Flagsmith joins exposures and conversions per identity. The results show up on the experiment page in the dashboard.

## Setup

Requirements: Node 18+ and a Flagsmith Cloud account.

### 1. Flagsmith dashboard

1. Go to **Environment Settings → Warehouse**. Choose **Flagsmith** and click **Enable**. The first event can take a few hours to process.
2. Go to **Features → Create Feature**:
   - Name: `signup_form`
   - Value: `three_field`
   - Enabled: on
   - Multivariate: add a variation with value `six_field` and **key** `six_field`. A variation without a key records no exposures.
3. Go to **Metrics → Create Metric**:
   - Name: "Signup completed"
   - Event: `signup_completed`
   - Aggregation: Occurrence
   - Direction: up
4. Go to **Experiments → Create Experiment**:
   - Flag: `signup_form`
   - Rollout: 100%
   - Split: **Split evenly**
   - Primary metric: "Signup completed", direction: increase
   - Click **Create Experiment**. The experiment starts right away.
5. Go to **SDK Keys**. Copy the client-side environment key, and create a server-side key.

### 2. Run locally

```bash
npm install
cp .env.example .env   # fill in both keys
npm run dev            # http://localhost:5173
```

The badge in the bottom-left corner shows your variant. Click **New visitor** to get a fresh identity, which may land in the other variant.

### 3. Simulate traffic

```bash
npm run simulate -- --users 500 --control-rate 0.42 --treatment-rate 0.27
```

Results appear on the experiment page in Flagsmith. You can refresh results once every 5 minutes.

### 4. Deploy

```bash
npm run build   # static site in dist/
```

Deploy `dist/` to Netlify or Vercel. Set `VITE_FLAGSMITH_ENVIRONMENT_KEY` as an environment variable at build time.

## Results

_TODO: add the dashboard screenshot and the final numbers._

## Demo video

_TODO: add the link._
