// Affiche les identifiants Google Business Profile à mettre sur Render (GBP_ACCOUNT_ID, GBP_LOCATION_ID)
// et teste la lecture des avis.
// Prérequis dans .env : GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN
// Usage : node scripts/gbp-ids.mjs
import 'dotenv/config';

const { GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN } = process.env;
if (!GBP_CLIENT_ID || !GBP_CLIENT_SECRET || !GBP_REFRESH_TOKEN) {
  console.error('Il manque GBP_CLIENT_ID, GBP_CLIENT_SECRET ou GBP_REFRESH_TOKEN dans .env');
  process.exit(1);
}

const token = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    client_id: GBP_CLIENT_ID,
    client_secret: GBP_CLIENT_SECRET,
    refresh_token: GBP_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  }),
}).then((r) => r.json());
if (!token.access_token) {
  console.error('Échec OAuth :', token.error_description || token.error);
  process.exit(1);
}
const auth = { Authorization: `Bearer ${token.access_token}` };
const get = (url) => fetch(url, { headers: auth }).then((r) => r.json());

const { accounts = [], error } = await get('https://mybusinessaccountmanagement.googleapis.com/v1/accounts');
if (error) {
  console.error('Account Management API :', error.message);
  console.error('Si le quota est à 0, l’accès Business Profile n’est pas encore approuvé.');
  process.exit(1);
}

for (const acc of accounts) {
  const accountId = acc.name.split('/')[1];
  const { locations = [] } = await get(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${acc.name}/locations?readMask=name,title,websiteUri`
  );
  for (const loc of locations) {
    const locationId = loc.name.split('/')[1];
    const rev = await get(`https://mybusiness.googleapis.com/v4/accounts/${accountId}/locations/${locationId}/reviews?pageSize=5`);
    console.log(`\n${loc.title} (${loc.websiteUri || 'sans site'})`);
    console.log(`  GBP_ACCOUNT_ID=${accountId}`);
    console.log(`  GBP_LOCATION_ID=${locationId}`);
    console.log(
      rev.error
        ? `  Avis : erreur ${rev.error.message}`
        : `  Avis : ${rev.averageRating} / ${rev.totalReviewCount} avis, ${rev.reviews?.length || 0} textes lus`
    );
  }
}
