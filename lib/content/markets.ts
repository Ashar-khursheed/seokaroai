/**
 * Country landing pages (/us, /uk, /ca, /au). Each one targets buyers in that market and must stay genuinely
 * different (local search results, spelling, payment and privacy notes), never a copy with the
 * country name swapped: near-identical location pages are treated by Google as doorway pages.
 */

export interface MarketPageData {
  slug: "us" | "uk" | "ca" | "au";
  country: string; // must match a value in COUNTRIES (lib/config.ts), used for rank tracking
  name: string; // short label for links
  locale: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  intro: string;
  bullets: string[];
  sections: { h2: string; body: string; points?: string[] }[];
  faqs: { q: string; a: string }[];
}

export const MARKET_PAGES: MarketPageData[] = [
  {
    slug: "us",
    country: "United States",
    name: "US businesses",
    locale: "en-US",
    metaTitle: "AI SEO Audit & Rank Tracker for US Businesses",
    metaDescription: "SEO audits, daily Google rank tracking in the United States, competitor comparisons and fixes for WordPress, Shopify and GitHub. Free plan, then $39/mo.",
    h1: "SEO software for US businesses that want to outrank local and national competitors",
    intro: "Track your Google positions as they appear to searchers in the United States, see exactly why the pages above you win, and ship the fixes to WordPress, Shopify or GitHub after you review them.",
    bullets: [
      "Daily Google rankings checked for the United States, in the top 100",
      "AI site audits with a prioritized 90-day plan",
      "Your page compared with the live top 3 for any keyword",
      "Fixes proposed for WordPress, Shopify and GitHub, applied only after you approve",
    ],
    sections: [
      {
        h2: "Rankings measured where your customers search",
        body: "Set a website's country to United States and every keyword is checked against Google's US results. You see your position, the exact page that ranks, and who holds the top 10, so you compare yourself with the competitors your US customers actually see.",
      },
      {
        h2: "Built for the US small business stack",
        body: "Many US small businesses run on WordPress or Shopify. SEOKaroAI connects to both, plus GitHub for custom sites, and proposes changes to titles, meta descriptions, alt text, canonical tags and structured data. You review the old and new version side by side, and every change can be undone.",
        points: [
          "WordPress: connect with an Application Password",
          "Shopify: connect with an Admin API token",
          "GitHub: changes arrive as a pull request, never pushed straight to your main branch",
        ],
      },
      {
        h2: "Competing in crowded US search results",
        body: "US results for commercial keywords are crowded with national brands, marketplaces and directories. A Keyword Battle compares your page with the current top 3 on more than 20 on-page, content and schema signals, then gives you a brief to close the gap.",
      },
      {
        h2: "Simple pricing in US dollars",
        body: "Start on the free plan with one website and ten tracked keywords. Starter costs $39 a month, or $390 a year, for three websites and 100 keywords tracked daily. Payments are handled by Paddle, which acts as merchant of record and calculates any sales tax at checkout.",
      },
      {
        h2: "Ready for AI search",
        body: "Every audit checks whether AI crawlers can read your pages, whether your content gives clear, quotable answers, and whether your structured data is valid. These are the same foundations Google's AI Overviews and AI Mode rely on.",
      },
    ],
    faqs: [
      { q: "Can I track rankings in a specific US city?", a: "Rankings are tracked for the United States as a whole. For businesses that serve one city, use the national position as a guide and check the local map results separately." },
      { q: "How much does SEOKaroAI cost in the US?", a: "There is a free plan. Starter is $39 a month or $390 a year, Pro is $99 a month and Agency is $249 a month. Prices are in US dollars and any sales tax is calculated by Paddle at checkout." },
      { q: "Does SEOKaroAI change my website without asking?", a: "No. Every proposed change is shown side by side first. GitHub changes arrive as a pull request, and WordPress and Shopify changes can be undone in one click." },
      { q: "Can agencies manage several US clients?", a: "Yes. The Agency plan covers 30 websites with 1,000 keywords tracked daily and printable client reports." },
    ],
  },
  {
    slug: "uk",
    country: "United Kingdom",
    name: "UK businesses",
    locale: "en-GB",
    metaTitle: "AI SEO Audit & Rank Tracker for UK Businesses",
    metaDescription: "SEO audits, daily Google UK rank tracking, competitor comparisons and fixes for WordPress, Shopify and GitHub. Free plan, then $39 a month.",
    h1: "SEO software for UK businesses that want to win on Google UK",
    intro: "Track your positions as they appear to searchers in the United Kingdom, find out why competitors outrank you, and apply the fixes to WordPress, Shopify or GitHub once you have reviewed them.",
    bullets: [
      "Daily Google rankings checked for the United Kingdom, in the top 100",
      "AI site audits with a prioritised 90-day plan",
      "Your page compared with the live top 3 on Google UK",
      "Fixes proposed for WordPress, Shopify and GitHub, applied only after you approve",
    ],
    sections: [
      {
        h2: "Google UK rankings, not US results",
        body: "Search results in the UK often differ from the US: different competitors, retailers and directories rank, and British spellings change which pages appear. Set a website's country to United Kingdom and every keyword is checked against UK results, with the ranking page and the current top 10.",
      },
      {
        h2: "If you sell to the UK and other countries",
        body: "Many UK businesses also sell to Ireland, Europe or the US. When one site serves several countries, the AI deep audit checks your hreflang tags and canonical URLs so Google shows the right version to each market, for example en-GB pages to UK searchers.",
      },
      {
        h2: "Fixes for the platforms UK businesses use",
        body: "SEOKaroAI connects to WordPress, Shopify and GitHub and proposes changes to titles, meta descriptions, alt text, canonical tags and structured data. You compare the old and new version before anything changes, and every change can be undone.",
        points: [
          "WordPress: connect with an Application Password",
          "Shopify: connect with an Admin API token",
          "GitHub: changes arrive as a pull request for your developer to review",
        ],
      },
      {
        h2: "Cookie banners and Core Web Vitals",
        body: "UK sites usually show a cookie consent banner. A banner that loads late or pushes content down can hurt layout stability and responsiveness. Site audits can include Core Web Vitals from Google PageSpeed Insights, so you can see whether yours is costing you.",
      },
      {
        h2: "Pricing and data protection",
        body: "Start free with one website and ten tracked keywords. Starter costs $39 a month, or $390 a year, for three websites and 100 keywords tracked daily. Prices are set in US dollars. Paddle acts as merchant of record and calculates any VAT at checkout. Our privacy policy explains what data we hold and who processes it.",
      },
    ],
    faqs: [
      { q: "Does SEOKaroAI track google.co.uk rankings?", a: "Yes. Set your website's country to United Kingdom and every keyword is checked against Google's UK results, daily on paid plans and weekly on the free plan." },
      { q: "How much does it cost in the UK?", a: "There is a free plan. Starter is $39 a month or $390 a year. Prices are set in US dollars, and Paddle, our merchant of record, calculates any VAT at checkout." },
      { q: "Can I track a UK site and a US site separately?", a: "Yes. Each website has its own country and language, so you can track one site for the UK and another for the US on the same account." },
      { q: "Will it change my website without permission?", a: "No. Every change is shown side by side first. GitHub changes arrive as a pull request, and WordPress and Shopify changes can be undone in one click." },
    ],
  },
  {
    slug: "ca",
    country: "Canada",
    name: "Canadian businesses",
    locale: "en-CA",
    metaTitle: "AI SEO Audit & Rank Tracker for Canadian Businesses",
    metaDescription: "SEO audits, daily Google Canada rank tracking, competitor comparisons and fixes for WordPress, Shopify and GitHub. Free plan, then US$39 a month.",
    h1: "SEO software for Canadian businesses competing on Google Canada",
    intro: "Track your positions as searchers in Canada see them, find out why the pages above you win, and apply the fixes to WordPress, Shopify or GitHub after you review them.",
    bullets: [
      "Daily Google rankings checked for Canada, in the top 100",
      "AI site audits with a prioritized 90-day plan",
      "Your page compared with the live top 3 on Google Canada",
      "Fixes proposed for WordPress, Shopify and GitHub, applied only after you approve",
    ],
    sections: [
      {
        h2: "Canadian results, not US results",
        body: "Canadian searchers often see different competitors from US searchers: Canadian retailers, local directories and .ca domains. If you only check rankings from a US point of view, you can miss where you really stand. Set a website's country to Canada and every keyword is checked against Canadian results, with the ranking page and the current top 10.",
      },
      {
        h2: "English and French sites",
        body: "Many Canadian businesses publish in English and French. When one site serves both, the AI deep audit checks your hreflang tags and canonical URLs, so Google can show en-CA pages to English searchers and fr-CA pages to French searchers. You can also add the French version as a separate website with its own language setting.",
      },
      {
        h2: "Fixes for the platforms Canadian businesses use",
        body: "Shopify started in Ottawa, and many Canadian stores run on it or on WordPress. SEOKaroAI connects to both, plus GitHub for custom sites, and proposes changes to titles, meta descriptions, alt text, canonical tags and structured data. You compare the old and new version before anything changes, and every change can be undone.",
        points: [
          "Shopify: connect with an Admin API token",
          "WordPress: connect with an Application Password",
          "GitHub: changes arrive as a pull request for your developer to review",
        ],
      },
      {
        h2: "Competing with US sites for the same keywords",
        body: "Large US sites frequently rank in Canada too. A Keyword Battle compares your page with the current Canadian top 3 on more than 20 on-page, content and schema signals, then gives you a brief that shows what to add or change to close the gap.",
      },
      {
        h2: "Pricing",
        body: "Start free with one website and ten tracked keywords. Starter costs US$39 a month, or US$390 a year, for three websites and 100 keywords tracked daily. Prices are set in US dollars. Paddle acts as merchant of record and calculates any GST, HST or PST at checkout.",
      },
    ],
    faqs: [
      { q: "Does SEOKaroAI track google.ca rankings?", a: "Yes. Set your website's country to Canada and every keyword is checked against Google's Canadian results, daily on paid plans and weekly on the free plan." },
      { q: "Can I track an English and a French site?", a: "Yes. Add each version as its own website with its own language, or keep one site and let the AI deep audit check your hreflang tags." },
      { q: "Are prices in Canadian dollars?", a: "Prices are set in US dollars: Starter is US$39 a month or US$390 a year. Paddle, our merchant of record, calculates any sales tax at checkout." },
      { q: "Will it change my website without permission?", a: "No. Every change is shown side by side first. GitHub changes arrive as a pull request, and WordPress and Shopify changes can be undone in one click." },
    ],
  },
  {
    slug: "au",
    country: "Australia",
    name: "Australian businesses",
    locale: "en-AU",
    metaTitle: "AI SEO Audit & Rank Tracker for Australian Businesses",
    metaDescription: "SEO audits, daily Google Australia rank tracking, competitor comparisons and fixes for WordPress, Shopify and GitHub. Free plan, then US$39 a month.",
    h1: "SEO software for Australian businesses that want to rank on Google Australia",
    intro: "Track your positions as searchers in Australia see them, learn why competitors outrank you, and apply the fixes to WordPress, Shopify or GitHub once you have reviewed them.",
    bullets: [
      "Daily Google rankings checked for Australia, in the top 100",
      "AI site audits with a prioritised 90-day plan",
      "Your page compared with the live top 3 on Google Australia",
      "Fixes proposed for WordPress, Shopify and GitHub, applied only after you approve",
    ],
    sections: [
      {
        h2: "Google Australia rankings",
        body: "Australian results differ from US and UK results: local retailers, .com.au domains and Australian directories often hold the top spots, and local spelling changes which pages appear. Set a website's country to Australia and every keyword is checked against Australian results, with the ranking page and the current top 10.",
      },
      {
        h2: "Selling to Australia and New Zealand",
        body: "Many Australian businesses also sell across the Tasman. When one site serves several countries, the AI deep audit checks your hreflang tags and canonical URLs, so Google can show en-AU pages to Australian searchers and en-NZ pages to New Zealand searchers.",
      },
      {
        h2: "Fixes for WordPress, Shopify and GitHub",
        body: "SEOKaroAI proposes changes to titles, meta descriptions, alt text, canonical tags and structured data. You compare the old and new version before anything changes, and every change can be undone.",
        points: [
          "WordPress: connect with an Application Password",
          "Shopify: connect with an Admin API token",
          "GitHub: changes arrive as a pull request for your developer to review",
        ],
      },
      {
        h2: "Speed matters on mobile",
        body: "Most searches happen on phones, and a slow page loses visitors before it loads. Site audits can include Core Web Vitals from Google PageSpeed Insights, so you can see which pages are slow and why.",
      },
      {
        h2: "Pricing",
        body: "Start free with one website and ten tracked keywords. Starter costs US$39 a month, or US$390 a year, for three websites and 100 keywords tracked daily. Prices are set in US dollars. Paddle acts as merchant of record and calculates any GST at checkout.",
      },
    ],
    faqs: [
      { q: "Does SEOKaroAI track google.com.au rankings?", a: "Yes. Set your website's country to Australia and every keyword is checked against Google's Australian results, daily on paid plans and weekly on the free plan." },
      { q: "Are prices in Australian dollars?", a: "Prices are set in US dollars: Starter is US$39 a month or US$390 a year. Paddle, our merchant of record, calculates any GST at checkout." },
      { q: "Can agencies manage several Australian clients?", a: "Yes. The Agency plan covers 30 websites with 1,000 keywords tracked daily and printable client reports." },
      { q: "Will it change my website without permission?", a: "No. Every change is shown side by side first. GitHub changes arrive as a pull request, and WordPress and Shopify changes can be undone in one click." },
    ],
  },
];

export const marketBySlug = (slug: string) => MARKET_PAGES.find((m) => m.slug === slug);
