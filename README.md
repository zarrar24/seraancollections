# Seraan Collection — Vercel Deployment

This package contains the latest Seraan Collection website in a standard Next.js 16 project.

## Deploy on Vercel

1. Upload this ZIP to Vercel, or extract it and upload the extracted folder.
2. Keep the project root set to the folder that contains `package.json`.
3. Select **Next.js** if Vercel asks for a framework preset.
4. Use `npm run build` as the build command.
5. Keep the existing Neon database integration connected so shared customer reviews continue to work. The integration supplies the required database URL automatically.

The package targets Node.js 22 or newer. Product images, responsive styling, policies, search, filters, product details, WhatsApp ordering, shared review forms, branded favicons, search-engine metadata, crawl files, organization data, all current icons, and site-wide Google Analytics tracking (`G-Q74H6M4HTN`) are included.

Customer reviews are stored in the connected Neon Postgres database and publish immediately for every visitor. The API creates the required table and indexes automatically on its first request. It accepts `DATABASE_URL`, `STORAGE_URL`, or `POSTGRES_URL` from the Vercel integration.
