---
title: "How to Fix “Alternate Page with Proper Canonical Tag” in Google Search Console (Next.js, Shopify & WordPress)"
slug: alternate-page-with-proper-canonical-tag
excerpt: This Search Console status is usually Google confirming your canonical tags work. Here is how to tell when it hides a real problem, and how to fix it in Next.js, Shopify and WordPress.
metaTitle: "Alternate Page with Proper Canonical Tag: How to Fix It"
metaDescription: Seeing "alternate page with proper canonical tag" in Search Console? Learn when to ignore it and how to fix it in Next.js, Shopify and WordPress.
focusKeyword: alternate page with proper canonical tag
tags: Technical SEO, Canonical tags, Search Console
---

"Alternate page with proper canonical tag" means Google found a URL whose canonical tag points to another page, agreed with it, and indexed that other page instead. In most cases you do not need to fix anything, because Google [says so itself](https://support.google.com/webmasters/answer/7440203): the page points to an indexed canonical, so there is nothing you need to do.

You only need to act when an important page is in this list, or when your canonical tags point somewhere they should not. This guide shows how to tell the two cases apart, then how to fix the problem in Next.js, Shopify and WordPress.

## What does "alternate page with proper canonical tag" mean?

A canonical tag tells search engines which version of a page is the main one. It sits in the page's `<head>`:

```html
<link rel="canonical" href="https://example.com/products/blue-shirt" />
```

When `example.com/products/blue-shirt?color=navy` carries that tag, Google treats it as an alternate of `/products/blue-shirt`. It indexes the main URL, shows that one in search results, and lists the parameter URL in Search Console under **Alternate page with proper canonical tag**.

So the status is a report, not an error. Google's documentation describes a page marked duplicate or alternate as [usually a good thing](https://support.google.com/webmasters/answer/7440203), because it means the canonical page was found and indexed.

### How it differs from the other duplicate statuses

| Status | What happened | Action |
|---|---|---|
| Alternate page with proper canonical tag | You named a canonical and Google accepted it | Usually none |
| Duplicate without user-selected canonical | You named no canonical, so Google chose one | Add canonical tags if Google chose the wrong page |
| Duplicate, Google chose different canonical than user | You named a canonical, but Google preferred another URL | Investigate, because your signals disagree |

If your page appears under the third status, read our guide on [why a page is not ranking](/blog/why-is-my-page-not-ranking), since conflicting signals often explain missing pages.

## When can you ignore it?

Ignore the status when the listed URLs are versions of pages you do not want in search results. Typical examples:

- URLs with tracking, sorting or filter parameters, such as `?utm_source=`, `?sort=price` or `?color=red`
- Shopify product URLs inside a collection, such as `/collections/shirts/products/blue-shirt`
- Product variant URLs, such as `?variant=123456`
- `http://`, `www` or trailing-slash versions of a page that point to your preferred version
- Paginated comment URLs and similar CMS duplicates

A growing number in this report is also normal. It usually means Google is discovering more URLs, for example after you add filters or a new campaign starts using tracking links.

## When is it a real problem?

Act when any of these is true:

1. **A page you want ranked is listed.** If your main product, service or blog page is here, its canonical points somewhere else.
2. **Many unrelated pages point to one URL.** This often means every page carries the homepage as its canonical, which is a common template bug.
3. **The canonical points to the wrong version**, such as an `http://` URL, a staging domain or a page that redirects.
4. **Translated pages point to the main language.** Google says a canonical [should point to a page in the same language](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls). Use hreflang for language versions instead.

## How to check it in 5 minutes

1. In Search Console, open **Indexing**, then **Pages**, and click **Alternate page with proper canonical tag**.
2. Export the example URLs and sort them by pattern. Most fall into a few groups, such as parameters, collections or pagination.
3. Look for URLs without parameters. A clean URL such as `/pricing` in this list deserves attention.
4. Paste a suspicious URL into the **URL Inspection** tool at the top of Search Console. Under **Page indexing**, compare the **User-declared canonical** with the **Google-selected canonical**.
5. Open the page's source (Ctrl+U) and search for `canonical` to see exactly what your template outputs.

Our free [website SEO checker](/website-seo-checker) also reports the canonical tag of any URL, which is quicker than reading the source page by page.

## How to fix canonical tags in Next.js

### Set `metadataBase` once

In the App Router, add `metadataBase` to your root layout so relative canonical paths become full URLs. The [Next.js documentation](https://nextjs.org/docs/app/api-reference/functions/generate-metadata) shows that `alternates: { canonical: '/' }` then outputs your full domain.

```tsx
// app/layout.tsx
export const metadata = {
  metadataBase: new URL("https://example.com"),
};
```

### Give each page its own canonical

```tsx
// app/blog/[slug]/page.tsx
export async function generateMetadata({ params }) {
  const { slug } = await params;
  return {
    alternates: { canonical: `/blog/${slug}` },
  };
}
```

Build the canonical from the route, never from the incoming request URL. A canonical copied from the request keeps parameters such as `?ref=newsletter`, which defeats its purpose.

### Avoid the most common Next.js mistake

Do not put `alternates: { canonical: "/" }` in the root layout. Next.js [merges metadata from parent to child segments](https://nextjs.org/docs/app/api-reference/functions/generate-metadata), so every page that does not set its own `alternates` inherits that value. Your whole site then declares the homepage as its canonical, and important pages show up as alternates.

Two smaller points:

- **Trailing slashes.** By default Next.js [redirects `/about/` to `/about`](https://nextjs.org/docs/app/api-reference/config/next-config-js/trailingSlash). Make your canonicals and sitemap use the same form.
- **Pages Router.** Add the tag with `next/head`: `<link rel="canonical" href={url} />`, built the same way from the route.

## How to fix it in Shopify

Most Shopify entries in this report are expected. Shopify's `canonical_url` returns the page's [default URL with any URL parameters removed](https://www.shopify.com/partners/blog/canonical-urls). For a product reached through a collection, it returns the plain product page:

| URL a shopper visits | Canonical Shopify outputs |
|---|---|
| `/collections/classics/products/classic-t?variant=17287731270` | `/products/classic-t` |

Collection and variant URLs therefore appear as alternates, and that is correct. To keep the list smaller and your signals consistent:

1. **Check your theme outputs the tag.** In **Online Store → Themes → Edit code**, open `layout/theme.liquid` and confirm the `<head>` contains `<link rel="canonical" href="{{ canonical_url }}">`.
2. **Link to `/products/` URLs.** Some themes and apps build collection-aware links such as `/collections/shirts/products/blue-shirt`. Linking straight to the product URL means Google crawls fewer duplicates.
3. **Leave filtered collection URLs alone.** Parameter URLs from storefront filters pointing to the main collection are working as intended.
4. **Check apps that edit SEO tags.** A second canonical added by an app can contradict the theme's tag.

If a canonical points to the wrong product, look for custom Liquid that overrides `canonical_url` in `theme.liquid` or a snippet.

## How to fix it in WordPress

WordPress core prints a canonical tag on [single posts and pages only](https://developer.wordpress.org/reference/functions/rel_canonical/). SEO plugins such as Yoast add canonicals to more page types, including categories and tags.

### Change one page's canonical

With Yoast SEO, open the post, go to the Yoast sidebar's **Advanced** tab and enter the full URL in the **Canonical URL** field, [as Yoast documents](https://yoast.com/help/canonical-urls-in-wordpress-seo/). Leave it empty to keep the default, which is the page itself. Other SEO plugins have a similar field in their advanced settings.

### Fix it for the whole site

- **Site address.** In **Settings → General**, make sure both addresses use your real `https://` domain. Wrong values here produce wrong canonicals everywhere.
- **Developers.** Core canonicals can be changed with the [`get_canonical_url` filter](https://developer.wordpress.org/reference/functions/wp_get_canonical_url/), and Yoast's with `wpseo_canonical`.
- **Duplicate plugins.** Running two SEO plugins can print two different canonical tags. Keep one.

## Fixes that apply to every platform

Google treats [canonical tags and redirects as strong signals and sitemaps as a weak one](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls). Keep all three in agreement:

- **Use absolute URLs** in canonical tags, with your preferred protocol and domain.
- **Add a self-referencing canonical** to every page you want indexed.
- **List only canonical URLs in your sitemap.** A URL in the sitemap that points elsewhere sends mixed signals.
- **Link internally to the canonical version**, not to parameter or collection URLs.
- **Redirect retired duplicates** with a 301 instead of relying on canonical tags alone.
- **Do not block alternates in robots.txt or use noindex to choose a canonical.** Google warns against both, because a blocked URL can still be indexed without its content, and noindex removes the page completely.

## How long does it take?

There is nothing to validate for this status, because it is not an error. After you fix a wrong canonical on an important page, request indexing in URL Inspection. Google says pages can stay grouped as duplicates [for up to two weeks](https://developers.google.com/search/docs/crawling-indexing/canonicalization-troubleshooting) after their content changes, so allow some time before checking again.

## Frequently asked questions

### Does "alternate page with proper canonical tag" hurt my SEO?

No. Google indexed the page you chose as canonical, and that page collects the signals of its alternates. It only hurts when the wrong page is listed, which is why you should check the examples once.

### Should I remove these URLs from Google?

No. Google advises against using the URL removal tool for canonicalization. The alternates are already left out of search results.

### Why did the number go up after a redesign?

New templates often create new URL patterns, such as filters, sorting options or tracking links. Check that the new pages carry correct canonicals and that internal links point to clean URLs.

### Can I just delete the canonical tags?

No. Google would then choose the canonical itself, and the same URLs would move to "Duplicate without user-selected canonical", with less control over which version ranks.

## Find canonical problems automatically

Checking canonicals page by page is slow. A [SEOKaroAI site audit](/features/ai-seo-audit) checks self-referencing canonicals, redirects and sitemap coverage across your site. Connect [WordPress, Shopify or GitHub](/features/seo-auto-fix) and it can propose canonical fixes for you to review before anything changes. [Run a free audit](/signup).
