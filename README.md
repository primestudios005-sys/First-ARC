# First Arc

This milestone ends at email sign-in. The app uses Next.js, TypeScript, Tailwind CSS, and Supabase Auth.

## Set up Supabase

1. Create or open a Supabase project. In Authentication, enable the Email provider and allow new users to sign up.
2. Open Authentication → Email Templates. Edit both **Confirm sign up** and **Magic Link** and use this body in each:

   ```html
   <p>Your First Arc sign-in code is <strong>{{ .Token }}</strong>.</p>
   ```

3. Copy the project URL and publishable key from the project’s Connect dialog. Use the publishable key in the app. Keep secret and service-role keys out of browser code.
4. For testing with Supabase’s built-in email sender, use an address on the Supabase project team. Configure custom SMTP in Supabase to send to other addresses.

Supabase manages the authentication tables. This milestone requires no SQL migrations.

## Run and test

1. Install Node.js 22 or newer and pnpm. Run `pnpm install`.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
3. Run `pnpm dev` and open http://localhost:3000.
4. Enter your email, open the message, and enter the code in the app. Check that it shows **You’re signed in** and your email address. Refresh to check that the session persists, then sign out.

Run `pnpm build` to check the production build and `pnpm start` to serve it locally. The build can run without Supabase credentials. Set both environment variables before building a deployment that will send sign-in codes.
