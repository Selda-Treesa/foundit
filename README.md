# FoundIt

A campus lost and found. Post lost or found items, search them, contact the poster and send private claims. No accounts.

Built with React, Vite and Supabase.

## Setup

1. Create a Supabase project. In the SQL Editor, run the files in `supabase/migrations/` in order, 001 to 004. If you re-run an earlier file, run the later ones again.
2. Copy `.env.example` to `.env` and add your project URL and anon (publishable) key. Never use the service_role key.
3. Run:

```powershell
npm install
npm run dev      # http://localhost:3000
npm test
npm run build
```

To deploy on Vercel, import the repository and add the same two environment variables.

## Managing a listing

Posting shows a management code once; only its hash is stored. Enter it on the listing page to **Remove Listing** or **Mark as Returned**. Both hide the listing and keep the database record. If the code is lost, change `status` in the Supabase dashboard.

## Security

- The public can read open listings only. Contacts and management codes are private.
- Changes go through database functions; there is no direct public update or delete.
- Limits per IP address: 10 listings and 10 claims an hour, 30 contact requests an hour, 5 wrong codes in 15 minutes.

## Limitations

- No CAPTCHA, and photo uploads are not rate limited.
- People on one campus network may share an IP address, and so share limits.
- A submitted image link is not checked against your own project's address.
- Photos of closed listings stay reachable by their direct link.
