import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.dirname(app);
const origin = 'https://eplate.my';
const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
assert.equal(new Set(urls).size, urls.length, 'Sitemap URLs must be unique');
const base = process.env.SEO_BASE_URL;
const titles = new Set();
const descriptions = new Set();

function check(html, url, collection) {
  assert.equal([...html.matchAll(/<h1(?:\s[^>]*)?>/g)].length, 1, `${url}: one main heading`);
  const title = html.match(/<title>(.*?)<\/title>/s)?.[1];
  assert.ok(title, `${url}: title`);
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  assert.ok(description, `${url}: description`);
  if (collection) {
    assert.ok(!titles.has(title), `${url}: duplicate title`); titles.add(title);
    assert.ok(!descriptions.has(description), `${url}: duplicate description`); descriptions.add(description);
  }
  assert.ok(html.includes(`rel="canonical" href="${url}"`), `${url}: canonical must match sitemap`);
  assert.ok(!/<meta name="robots" content="[^"]*noindex/.test(html), `${url}: public page is indexable`);
  assert.ok(/<meta (?:name|property)="twitter:card" content="summary_large_image"/.test(html), `${url}: social preview`);
  assert.ok(!html.includes('https://eplate.my/og-image.svg'), `${url}: raster social image`);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(match => JSON.parse(match[1]));
  const breadcrumb = schemas.find(schema => schema['@type'] === 'BreadcrumbList');
  if (url !== `${origin}/`) {
    assert.ok(breadcrumb, `${url}: breadcrumb schema`);
    assert.equal(breadcrumb.itemListElement.at(-1).item, url, `${url}: breadcrumb destination`);
    assert.ok(html.includes('aria-label="Breadcrumb"'), `${url}: visible breadcrumb`);
  }
  const visible = html.replace(/<script.*?<\/script>|<style.*?<\/style>/gs, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  for (const schema of schemas) {
    if (schema['@type'] === 'FAQPage') {
      assert.ok(schema.mainEntity?.length, `${url}: FAQ questions`);
      for (const question of schema.mainEntity) assert.ok(visible.includes(question.name), `${url}: visible FAQ question`);
    }
    if (schema['@type'] === 'Service' && schema.offers) assert.equal(schema.offers.priceCurrency, 'MYR', `${url}: service currency`);
  }
}

for (const url of urls) {
  assert.ok(url.startsWith(`${origin}/`) && url.endsWith('/'), `Canonical URL format: ${url}`);
  const route = new URL(url).pathname;
  assert.ok(!/^\/(order|admin|installer|api|auth)\//.test(route), `Private URL in sitemap: ${url}`);
  const file = path.join(root, route, 'index.html');
  const html = await readFile(file, 'utf8');
  check(html, url, true);
  // Validate same-origin links against the actual static publishing tree.
  for (const match of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    const target = match[1];
    const candidate = path.join(root, target.endsWith('/') ? `${target}index.html` : target);
    assert.ok(await stat(candidate).then(() => true, () => false), `${url}: broken static link ${target}`);
  }
  if (base) {
    const response = await fetch(new URL(route, base));
    assert.equal(response.status, 200, `${route}: runtime response`);
    check(await response.text(), url, false);
  }
}
if (base) {
  const runtimeSitemap = await fetch(new URL('/sitemap.xml', base)).then(response => response.text());
  assert.deepEqual([...runtimeSitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]).sort(), [...urls].sort(), 'Static and Next.js public URLs match');
  for (const route of ['/order/', '/admin/', '/admin/orders/00000000-0000-0000-0000-000000000000/', '/installer/']) {
    const html = await fetch(new URL(route, base)).then(response => response.text());
    assert.match(html, /<meta name="robots" content="[^"]*noindex/, `${route}: noindex`);
  }
  assert.equal((await fetch(new URL('/seo-missing-page-check/', base))).status, 404, 'Unknown page returns 404');
  const image = await fetch(new URL('/opengraph-image', base));
  assert.equal(image.headers.get('content-type'), 'image/png', 'Social image content type');
  assert.deepEqual([...new Uint8Array(await image.arrayBuffer()).slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'PNG signature');
}
assert.ok((await readFile(path.join(root, 'og-image.png'))).length > 1000, 'Static social image exists');
console.log(`PASS: ${urls.length} static pages${base ? ' and Next.js routes' : ''}; canonical URLs, metadata, headings, schema, breadcrumbs, links and social previews.`);
