# MoTech

Mohammed Altoum’s portfolio and downloadable CV. The website runs as static HTML, CSS and JavaScript with self-hosted fonts. English and Arabic share the same page. Language and theme preferences stay in the browser.

## Run locally

From the repository root, run `python3 -m http.server 3000 --bind 127.0.0.1` and visit [localhost](http://127.0.0.1:3000/). No build is required.

## Edit the portfolio

- Update visible English text and both `data-en` and `data-ar` attributes in `index.html`. Keep the portrait, contact links, structured data and career highlights consistent.
- Project cards use space-separated categories in `data-cats`. Search matches either language. Copy the browser URL to share results, for example `/?category=mobile&q=Odoo#projects`.
- The contact form opens an email draft or copies the message. It has no submission endpoint. Direct email and professional links remain usable without JavaScript.
- Update the version in stylesheet and script URLs in both HTML files whenever those resources change. The host caches versioned assets for a year.
- If the inline JSON-LD changes, update its SHA-256 CSP hash in both `index.html` and `_headers`. Keep the canonical URL, social metadata, sitemap and robots file aligned with the deployment hostname.

## Check changes and rebuild the CV

Development tools use Node.js 20+ and Playwright. Both commands start a temporary loopback server and close it automatically.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/check.js
node tools/build-assets.js
```

Set `CHROMIUM_PATH` to use an installed Chromium executable instead of downloading one. Browser checks cover both languages, responsive layouts, project search, navigation, clipboard handling, CV download and the JavaScript-free fallback.

The asset builder collects English content from the page and uses `tools/cv.html` to render the PDF. It also regenerates both icons. Inspect page breaks and links before committing generated files.

## Deploy

Serve `index.html`, `404.html`, `assets/`, `css/`, `js/`, `Mohammed-Altoum-CV.pdf`, `robots.txt`, `sitemap.xml` and `_headers` at the site root. Exclude development tools and dependencies. On hosts without support for `_headers`, configure the HTTP headers separately.
