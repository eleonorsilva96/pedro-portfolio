This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Contact form bot protection

Create a Cloudflare Turnstile widget in **Managed** mode and allow the site's hostnames.
Set these environment variables in `.env.local` and in the deployment platform:

```dotenv
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your_public_site_key
TURNSTILE_SECRET_KEY=your_private_secret_key
TURNSTILE_ALLOWED_HOSTNAMES=pedroamartins.pt,www.pedroamartins.pt
```

Keep the secret server-side; never commit real keys. Restart development after setting
variables and rebuild/redeploy production (the public key is embedded at build time).
For local testing with real keys, allow `localhost` in the widget and add it to
`TURNSTILE_ALLOWED_HOSTNAMES` in `.env.local` only.

The server requires successful Turnstile verification with the expected hostname and
`contact` action before sending email. Missing keys, invalid tokens and verification
outages fail closed. The widget appears when interaction is needed and is recreated
after each submission so retries get a fresh token. This does not add rate limiting.
