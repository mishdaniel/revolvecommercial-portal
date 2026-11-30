# Revolve Commercial Prototype

Next.js prototype for the Friday demo with Mish.

## Local development

```bash
npm install
npm run dev
```

Visit http://localhost:3000

## Deploy to Vercel

```bash
npm install -g vercel
vercel login
vercel
```

Press Enter through the prompts. Vercel auto-detects Next.js. You will get a URL like `revolve-prototype-xyz.vercel.app`.

## Structure

- `app/page.jsx` — the prototype itself, all in one file
- `app/layout.jsx` — root HTML wrapper, page title and metadata
- `app/globals.css` — fonts, Tailwind directives, base styles
- `tailwind.config.js`, `postcss.config.js` — Tailwind setup

All sample data, financial calculations and AI rating content live inside `app/page.jsx`.
