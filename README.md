# FoundIt

A campus lost and found. A little place for lost things to find their way home.

Day 1 is a public noticeboard. People can browse listings and submit lost or found reports without an account. There is no login, signup, or profile.

## Stack

- React + Vite, JavaScript
- React Router
- Plain CSS
- Lucide React
- Supabase Postgres and Storage

## Run it locally

From this folder, in PowerShell:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Open http://localhost:5173.

Vite only reads `.env` when the dev server starts. After changing the URL or key, stop the server and run `npm run dev` again.

Production build:

```powershell
npm run build
npm run preview
```

## Supabase dashboard

Create a new Supabase project for FoundIt. Do not turn on a required login, and do not add an auth screen.

1. Open **Project Settings → API**.
2. Copy the project URL into `VITE_SUPABASE_URL`. It looks like `https://your-project-ref.supabase.co`.
3. Copy the **anon public** key, or the newer **publishable** key, into `VITE_SUPABASE_ANON_KEY`.
4. Do not copy the **service_role** key or any **secret** key. The app refuses keys that look like secrets, and those keys must never be shipped to the browser.
5. Open **SQL Editor → New query**. Paste `supabase/migrations/001_schema.sql` and run it.
6. Open a new query. Paste `supabase/migrations/002_storage.sql` and run it.
7. Open **Storage**. Confirm a bucket named `item-images` exists, is **public**, has a **5 MB** file size limit, and allows `image/jpeg`, `image/png`, and `image/webp`.
8. Open **Storage → Policies** (or the policies on `storage.objects`). Keep only these two policies for this bucket:
   - `Public can view item images` — SELECT
   - `Anonymous can upload new item images` — INSERT, path limited to `uploads/<uuid>.<ext>`
9. Delete any extra storage policy that allows all operations, UPDATE, or DELETE for `anon`. The script also revokes UPDATE and DELETE on `storage.objects` from `anon` and `authenticated` for this whole project.
10. Open **Table Editor**. `items` and `claims` should both show row level security as enabled.
11. Save `.env`, then restart `npm run dev`.

Authentication providers can stay unused. The app does not create a session.

### If the storage script cannot create the bucket

Create it by hand, then run `002_storage.sql` again so the policies are applied:

- Bucket name: `item-images`
- Public bucket: on
- Restrict file size: 5 MB
- Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`

INSERT policy check:

```sql
bucket_id = 'item-images'
and public.is_allowed_item_image_path(name)
```

SELECT policy check:

```sql
bucket_id = 'item-images'
```

Target roles for both: `anon` and `authenticated`. No UPDATE policy. No DELETE policy.

## What the database allows

| Action | anon key |
| --- | --- |
| Read `items` | Allowed. Every column is public. |
| Insert an open lost/found report | Allowed, with field checks. |
| Update or delete `items` | Not granted, and there is no policy. |
| Read `claims` | Not granted, and there is no policy. |
| Insert a `pending` claim | Allowed for a later claim form. |
| Upload a new image | Allowed only as `uploads/<uuid>.jpg\|jpeg\|png\|webp`. |
| Overwrite or delete an image | Not allowed. |

The SQL editor and table editor still use a privileged role, so you can see claim rows there. That view is not available to the website.

A before-insert trigger replaces `id`, `created_at`, and `status` (`open` for listings, `pending` for claims), trims text, and lowercases the listing type. Clients cannot pin a listing to the top by sending their own timestamp.

`image_url` must be null or a public object URL in the `item-images` bucket. Hosted projects use `https://<ref>.supabase.co/storage/v1/object/public/...`. Local Supabase on port 54321 is also accepted. A custom storage domain needs a change to `is_allowed_item_image_url` in `001_schema.sql` and `isAllowedImageUrl` in `src/utils/validation.js`.

Listings are limited to the seven categories in the form. Dates cannot be more than one day in the future, which leaves room for timezone differences. Photographs are limited to JPG, PNG, and WEBP at 5 MB in both the browser and the bucket.

## Security limitations

This is an open campus board, not a private system.

- The anon key is public. Safety comes from grants and row level security, not from hiding the key.
- Anyone can submit listings and upload images. Postgres cannot rate-limit that. For production, move inserts and uploads behind a Supabase Edge Function with rate limits, a CAPTCHA, and a moderation step.
- Descriptions are public. The form tells people not to type phone numbers or email addresses. The database cannot reliably detect those inside free text.
- There is no update or delete path for visitors. Resolving a listing is a privileged action from the Supabase dashboard, or from a future server-side tool using the service role. Do not grant anon `UPDATE` or `DELETE` to make a button work.
- Claim emails are private only because anon cannot `SELECT` from `claims`. Do not add a select policy, a public view, or `.select()` after insert if that would return the email to the browser. A future claim form should insert the row and show a generic success message.
- The `items` select policy exposes every column. Do not add contact columns to `items`.
- If an upload succeeds and the listing insert fails, the file remains in the bucket. Anonymous users are not allowed to delete it. Remove orphans from the dashboard.
- The storage update/delete revoke applies to every bucket in this Supabase project, not only `item-images`.
- Reports can be false or abusive. Day 1 has no review queue.
- Search text is stripped of filter characters before it is sent, and the insert policies check shape, not truth.

## Day 1 pages

- `/` — masthead, tagline, report actions, search, recent listings
- `/browse` — live listings, search, and lost/found, category, and location filters
- `/report/lost` and `/report/found` — the shared report form
- `/items/:id` — one listing

Claiming an item is not part of Day 1. The `claims` table and insert policy are ready for that later work.

## Project layout

```text
src/components   shared interface
src/pages        routes
src/services     Supabase client, listings, image upload
src/styles       plain CSS
src/utils        validation, formatting, error copy
supabase/migrations
```
