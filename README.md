# CampusFlow — starter project

A React + TypeScript campus events website with Supabase Auth, PostgreSQL, Row Level Security, event publishing, attendance submissions, and manager/admin foundations.

> **Important:** This is a starter implementation, not a production-certified university system. Review the SQL and security model with the university before using real student data. The UI can run in preview mode before Supabase is connected.

## 1. Requirements

- Node.js 20.19+ or 22.12+
- npm
- A Supabase project you control
- Git (recommended)

## 2. Run the website locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173). Without Supabase credentials, the website shows sample events in **Preview mode**. Authentication and database actions remain disabled.

## 3. Create and connect Supabase safely

1. Sign in to Supabase and create a **new project** for CampusFlow. Do not select an existing project containing important data unless you have reviewed the impact.
2. Wait until the database is ready.
3. Open **Project Settings → API** (or the project's Connect panel).
4. Copy the Project URL and the publishable/anon client key. The browser app uses only this public client key; database permissions are enforced by RLS.
5. In the project root, copy `.env.example` to `.env.local`.
6. Put the values in `.env.local` (the older name `VITE_SUPABASE_ANON_KEY` is still accepted):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

7. Restart `npm run dev` after changing environment variables.

**Never put a `service_role` key, database password, SMTP password, or other secret in a `VITE_` variable or frontend source.** Never commit `.env.local` to GitHub. It is ignored by `.gitignore`.

## 4. Set up the database

**Shortcut for a fresh project:** paste `supabase/setup_all.sql` (both migrations combined) into **Supabase → SQL Editor → New query** and run it once, then skip to section 5.

Otherwise, for the initial setup, open **Supabase → SQL Editor → New query**, open and copy the contents of:

`supabase/migrations/202612030001_initial_schema.sql`

Review it, then run it once in the new CampusFlow project. It creates these tables:

- `profiles`
- `clubs`
- `club_memberships`
- `events`
- `attendance_submissions`

It also configures profile creation, role-management functions, attendance review guards, indexes, and RLS policies.

Then run the second migration, `supabase/migrations/202612100001_security_fixes.sql`, once. It closes a profile-email takeover hole, fixes NULL role checks in the admin functions, adds `updated_at` triggers and stops managers reviewing their own attendance.

Do not run the migrations repeatedly. Keep future database changes in new, numbered migration files. Before every migration on a live database, take a backup and test it in a separate development project.

## 5. Create the first Administrator A

New registrations are always ordinary `student` accounts. No one can choose an administrator role in the sign-up form.

1. Register your own account through the website after connecting Supabase.
2. Confirm your email if email confirmation is enabled.
3. In Supabase SQL Editor, find your account's UUID in **Authentication → Users**.
4. Run this one-time owner bootstrap statement, replacing the UUID with your own account ID:

```sql
update public.profiles
set role = 'admin_a'
where id = 'YOUR_AUTH_USER_UUID';
```

Do this only for the one owner account. Keep the UUID private. The app deliberately does not provide a public way to create Administrator A accounts.

## 6. Add clubs and managers

Administrators can create clubs from the **Clubs & managers** page. You can also seed them from the SQL Editor:

```sql
insert into public.clubs (name, description)
values
  ('International Student Union', 'A community for international students'),
  ('Computer Science Club', 'Technology, programming and computing events');
```

Then:

1. Ask the intended manager to register through the website with their university email.
2. Sign in as Administrator A.
3. Open **Clubs & managers**, search for the student by name or email, choose the club and press **Make manager**.

The database function changes their role to `manager` and creates the active club membership. The manager can then create events for that club.

Administrator A can promote a student to Administrator B using the database RPC from a trusted admin-only workflow; the current UI intentionally does not expose broad rank-changing controls yet. The function is `set_member_role(target_user, new_role)` and only Administrator A can assign/demote Administrator B. Add a proper confirmation-based admin UI before relying on this in daily operations.

## 7. Current features and known next steps

Included:
- Public event calendar and event cards
- Today visually shown as a square; other dates are circular
- Browse without signing in
- Sign-up/sign-in using email and password
- Student attendance submission during the event's attendance window
- Manager event creation with club, description, time windows, location and colors
- Manager review of attendance submissions
- Admin manager directory and manager assignment by registered email
- RLS foundations for public event browsing, account ownership, club-level manager access and admin access
- Manager event deletion blocked within six hours of event start (admins retain override)

Also included now: a manager dashboard (upcoming, recently finished, pending-review counts), student attendance history, event cancel and delete, password reset, club and name search filters on the calendar, and the new interface.

Still to implement/test before production:
- QR-code creation and scanning/URL sharing
- Student notifications when an event is cancelled
- Admin UI for promoting/demoting roles, with confirmation and audit history
- Club creation/editing UI
- Password reset and verified university-email/domain policy
- Better event validation and timezone UX
- Certificate generation/delivery if it remains in scope
- Privacy retention rules, backups, monitoring, rate limiting and security review
- Automated tests and deployment configuration

## 8. Security and product notes

- Passwords are handled by Supabase Auth; the app never stores plaintext passwords.
- All new accounts default to `student`. Roles must be assigned by trusted administrators.
- The frontend's public key is not a secret. RLS is the actual database access boundary.
- Attendance is not proof of physical presence. Managers still compare submissions with the physical sign-in sheet.
- The unique `(event_id, user_id)` constraint prevents duplicate submissions.
- Attendance status history is currently retained in the database. Decide and implement a retention policy before collecting real student data.
- Do not assume this starter automatically satisfies Türkiye's KVKK or university policy. Obtain the institution's approval before a live pilot.

## 9. Deploy to Vercel

1. Push this folder to a GitHub repository (`.env.local` is git-ignored, so your keys are not committed).
2. In Vercel: **Add New → Project**, import the repo. Vercel detects Vite; `vercel.json` already sets the build command, output folder and SPA fallback.
3. Under **Environment Variables** add (for Production, Preview and Development):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Deploy. Vite bakes `VITE_` variables in at build time, so after changing them you must **redeploy**.
5. In **Supabase → Authentication → URL Configuration** set **Site URL** to your Vercel URL and add it (plus `https://*-<your-team>.vercel.app/**` for previews, and `http://localhost:5173`) to **Redirect URLs**. Password-reset and email-confirmation links use this.

Local production check: `npm run build && npm run preview`. Use a separate Supabase project for production.

## 10. Changelog: bug fixes in this version

- Supabase detection treated the `.env.example` placeholder key as real, so copying the file unchanged left the app half-working. Any `YOUR_` placeholder now counts as unconfigured, and the example no longer contains a real-looking project URL.
- The attendance list query embedded `profiles` while `attendance_submissions` has two foreign keys to it. PostgREST rejects that as ambiguous, so managers could never load submissions. The query now names `user_id`.
- Approving, rejecting, cancelling and deleting could silently do nothing when row-level security filtered the row. The app now checks that a row changed and explains why when it didn't.
- Admins who created a club could not pick it when creating an event until they reloaded the page.
- Demoted managers kept showing their old clubs in the admin list because inactive memberships were not filtered.
- The hero showed a hard-coded date ("THU · DEC 03").
- Configured projects flashed demo events before real ones loaded, and a failed events request quietly kept the demo data.
- Cancelled events looked bookable. Students saw a raw RLS error when attending one.
- Sign-in loaded the profile twice, and called Supabase directly inside the auth listener, which can deadlock the client.
- Event creation accepted end times before start times and attendance windows that close before they open.
- Student search could not find "first last" full names and could not find existing managers to give them a second club.
- Removing a role had no confirmation.
- Database: users could edit their own profile email (squatting someone else's address blocked their sign-up and broke email-based manager assignment); role checks passed silently for callers without a profile; managers could review their own submission; delete policy did not check the manager role.
