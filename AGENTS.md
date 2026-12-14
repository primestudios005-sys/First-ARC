# First Arc

A growth planner and accountability tracker.

## Build only this
1. Email sign-in (Supabase Auth).
2. Goals: add, edit, delete.
3. Activities and video links under a goal, each with a date.
4. Today screen: what is due today.
5. Check-in: done, partly done or skipped, with an optional "what I learned" note.
6. Week screen: planned versus done.

Do not build AI features, friends, emails, streaks, books or roadmaps yet.

## Stack
Next.js (App Router), TypeScript, Tailwind CSS, Supabase, deployed on Vercel.

## Data and security
- Turn on row-level security on every table so users only access their own rows.
- Keep SQL migrations in supabase/migrations.
- Keep secrets in environment variables. List them in .env.example and never commit real keys.

## Design
- Mobile-first and dark. Background #0A0A0C, panels #131418, text #EEF0F3, silver #C9CDD3, crimson #B3121E.
- Sharp corners (2 to 4px), plain and direct wording, sentence case.
- Logo files are in public/brand.

## Working rules
- Build one screen at a time and check that the app builds before finishing.
- Explain any manual setup step in plain language.
