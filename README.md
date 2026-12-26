# Canvas Born Website

use the above picture for the website

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3948b7f8-adc6-4943-8b1a-a4a66d3140dd).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Supabase setup

Applications and profile details are stored in Supabase; the other tracker data continues to use the existing browser store. Before using those cloud features, open `supabase-setup.sql` in the Supabase SQL Editor and run it once. It creates the application and profile tables, RLS policies, timestamps, the signup profile trigger, and the private `profile-pictures` bucket and policies. The setup script is manual and is not run by the frontend.

The app uses the existing Supabase client and authenticated session. Profile pictures are stored under the signed-in user's ID and displayed using short-lived signed URLs. Logging out clears in-memory state only; it does not delete Supabase records.
