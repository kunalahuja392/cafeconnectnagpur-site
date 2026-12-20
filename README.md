# cafeconnectnagpur.backofhouseco.in

Static site for Cafe Connect Nagpur (directory + union for Nagpur's cafes and restaurants) and the SUNDAZE '26 events page (`/events/`).

- Hosting: GitHub Pages (Deploy from branch `main`, root). DNS: GoDaddy CNAME `cafeconnectnagpur` -> `kunalahuja392.github.io`.
- Data: Supabase project `cafe-connect-nagpur`. Tables: `listings` (set `verified = true` to show a listing), `events`, `registrations`, `leaderboard` (add rows with `event_slug`, `player`, `points` to fill the leaderboard).
- `config.js` holds the public publishable key only; row level security keeps phone numbers and emails private.
