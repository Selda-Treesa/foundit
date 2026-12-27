# FoundIt

A campus lost and found. A little place for lost things to find their way home.

Students report lost and found items, search them, contact the reporter, send private claims and mark items as returned. There are no accounts.

## Stack

React + Vite (JavaScript), React Router, plain CSS, Lucide React, react-icons (WhatsApp icon), Supabase Postgres and Storage.

## Run it (Windows PowerShell, Node 18 or newer)

```powershell
npm install
Copy-Item .env.example .env   # then fill in the two values
npm run dev                   # http://localhost:3000
npm test
npm run build
npm run preview
```

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL |
| `VITE_SUPABASE_ANON_KEY` | anon or publishable key. Never the service_role or a secret key. |

## Supabase setup

In **SQL Editor**, run in this order (skip any already run):

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_storage.sql`
3. `supabase/migrations/003_day2.sql`

Do not re-run 001 after 003: it restores the old insert access and policies. If you do, run 003 again.

003 renames old categories and turns `resolved` rows into `returned`. In **Storage**, check `item-images` is public with a 5 MB limit for JPEG, PNG and WEBP, and that its only policy is the anonymous INSERT one.

## Architecture

```text
pages/       routes           components/  UI (forms, contact, claim, return, matches)
services/    all Supabase calls
utils/       pure logic (matching.js, phone.js, validation.js)
```

## Database and security

| Data | Public access |
| --- | --- |
| `items` | Read rows with status `open` only. No direct insert, update or delete. |
| `item_contacts` (name, number, email, code hash) | None. |
| `claims` | Insert only, for open found listings. No read. |
| `item-images` | Upload a new file under `uploads/<uuid>`. No overwrite, delete or listing. |

Visitors reach private data only through `security definer` functions:

- `create_listing` validates and saves the listing and its contacts in one transaction, and returns a random management code. Only its SHA-256 hash is stored.
- `get_listing_contact` returns one consented number or email for one open listing, when a button is clicked.
- `mark_item_returned` changes `open` to `returned` if the code matches. The row is kept.

## Matching

Runs in the browser, for a lost report against open found listings. No AI.

`score = category 25 + name 30 + description 20 + location 15 + date 10`

Name, description and location use shared words after removing filler words and mapping a few synonyms. Date decays over 14 days and is zero if the item was found well before it was lost. A result needs a score of 45 or more **and** a shared word in the name or description that is not just a colour or size.

## Limitations

- No identity verification. Anyone with a management code can close that listing.
- A lost code cannot be recovered; an administrator sets `status = 'returned'` in the dashboard. The same applies to listings created before 003.
- Contact consent means any visitor can request that contact, including a script. There is no rate limit or CAPTCHA, so spam listings and claims are possible.
- No notifications. Claims are reviewed in the Supabase dashboard.
- Images of returned listings stay in Storage and load for anyone who kept the URL. Failed submissions can leave unused files.
- Matching is word-based, misses differently worded items, and considers the newest 2000 found listings.
- WhatsApp uses click-to-chat (`wa.me`), not the Business API. Each side can see the other's number.

## Deploy to Vercel

Import the repository (preset: Vite), add the two environment variables, and deploy. `vercel.json` makes direct links such as `/items/<id>` work.
