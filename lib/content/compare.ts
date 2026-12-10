export interface CompareRow {
  feature: string;
  seokaroai: string;
  competitor: string;
}

export interface ComparePageData {
  slug: string;
  competitorName: string;
  /** Name in breadcrumbs and link lists; defaults to "SEOKaroAI vs <competitorName>". */
  label?: string;
  metaTitle: string;
  metaDescription: string;
  h1: string;
  tldr: string;
  intro: string;
  rows: CompareRow[];
  chooseUs: string[];
  chooseThem: string[];
  faqs: { q: string; a: string }[];
}

export const COMPARE_PAGES: ComparePageData[] = [
  {
    slug: "seokaroai-vs-semrush",
    competitorName: "Semrush",
    metaTitle: "SEOKaroAI vs Semrush (2026): Audit + Auto-Fix",
    metaDescription: "Compare SEOKaroAI vs Semrush on AI SEO audits, automatic WordPress/Shopify/GitHub fixes, rank tracking, GEO and pricing.",
    h1: "SEOKaroAI vs Semrush: Stop exporting CSVs, start shipping fixes",
    tldr: "Semrush is a broad marketing suite whose SEO plan starts at $139/mo and hands you lists of warnings. SEOKaroAI starts free ($39/mo Starter) and combines 12+ specialist AI audit agents with one-click Auto-Fix pull requests for GitHub, WordPress and Shopify.",
    intro: "Most teams pay for Semrush, export a 400-row site audit CSV, and watch it sit in a backlog for months. SEOKaroAI is built around closing the loop: audit with specialist AI agents, compare your page against the live top 3, and ship approved fixes directly to your CMS or repository.",
    rows: [
      { feature: "Starting price", seokaroai: "Free · Starter $39/mo", competitor: "$139/mo (SEO plan, monthly billing)" },
      { feature: "AI Auto-Fix (WordPress, Shopify, GitHub PR)", seokaroai: "Included with diff review & rollback", competitor: "Not included (manual fixes)" },
      { feature: "Agency-style AI Deep Audit (12+ agents)", seokaroai: "Included (Technical, Content, Schema, GEO, 90-day plan)", competitor: "Rule-based site audit checklist" },
      { feature: "Keyword Battle (Page vs Top 3 receipts)", seokaroai: "20+ signals side-by-side + copy-paste brief", competitor: "Separate Content Template add-on" },
      { feature: "AI Search / GEO readiness (llms.txt, AI bots)", seokaroai: "Built-in on every audit", competitor: "Limited / separate toolkit" },
      { feature: "Backlink database size", seokaroai: "Focused on-page + SERP gap analysis", competitor: "Massive historical backlink index" },
      { feature: "Branded PDF & HTML client reports", seokaroai: "1-click clean PDF & HTML included", competitor: "Higher tiers / add-on" },
    ],
    chooseUs: [
      "You want an SEO tool that actually proposes and ships fixes to WordPress, Shopify or GitHub via Pull Requests.",
      "You need agency-grade prioritised 90-day action plans instead of 300 raw warnings.",
      "You want predictable pricing starting at $39/mo with Free tier access and zero seat fees.",
      "You care about ranking in both Google Search and AI Overviews / ChatGPT (GEO).",
    ],
    chooseThem: [
      "You run large-scale PPC ad research, social media scheduling and historical backlink link-building campaigns.",
      "You have a dedicated SEO team that already has developers implementing manual audit tickets.",
    ],
    faqs: [
      { q: "Can SEOKaroAI replace Semrush for technical and on-page SEO?", a: "Yes. SEOKaroAI covers technical SEO audits, daily rank tracking, competitor gap analysis, content briefs and AI Auto-Fix at a fraction of Semrush's price." },
      { q: "Does SEOKaroAI push changes to my site without approval?", a: "Never. Every fix is shown side by side before anything changes. GitHub fixes arrive as a pull request on a new branch, and WordPress/Shopify edits support one-click undo." },
      { q: "Can I try SEOKaroAI without a credit card?", a: "Yes. Start on the Free plan with 1 website, 5 site audits/month, 1 keyword battle and 1 AI auto-fix, or try our no-signup Free SEO Checker." },
    ],
  },
  {
    slug: "seokaroai-vs-ahrefs",
    competitorName: "Ahrefs",
    metaTitle: "SEOKaroAI vs Ahrefs (2026): Audits That Ship",
    metaDescription: "Compare SEOKaroAI vs Ahrefs for AI SEO audits, keyword battles, daily rank tracking, automated CMS/GitHub fixes and pricing.",
    h1: "SEOKaroAI vs Ahrefs: From SEO diagnosis to shipped code",
    tldr: "Ahrefs excels at backlink research starting at $129/mo, while SEOKaroAI ($0–$39/mo) pairs deep AI multi-agent audits with Keyword Battles and automated WordPress, Shopify and GitHub PR fixes.",
    intro: "Ahrefs is famous for its backlink crawler, but diagnosing why a specific page isn't ranking — and actually fixing the titles, schema, canonicals and content gaps — still requires hours of manual work. SEOKaroAI automates both the diagnosis and the fix delivery.",
    rows: [
      { feature: "Starting price", seokaroai: "Free · Starter $39/mo", competitor: "$129/mo (Lite)" },
      { feature: "Automated CMS & GitHub PR fixes", seokaroai: "Built-in (WordPress, Shopify, GitHub)", competitor: "Not available" },
      { feature: "Multi-agent AI Deep Audit", seokaroai: "12+ parallel agents + 90-day roadmap", competitor: "Rule-based Site Audit" },
      { feature: "Page-vs-Top-3 Keyword Battle", seokaroai: "Included with competitor evidence", competitor: "Manual SERP inspection" },
      { feature: "Daily Google Rank Tracker", seokaroai: "Daily checks + email alerts (Starter+)", competitor: "Weekly updates (750 keywords on Lite)" },
      { feature: "Historical backlink index", seokaroai: "Lighter focus", competitor: "Industry-leading backlink database" },
      { feature: "AI Search (GEO) & llms.txt checks", seokaroai: "Built-in on every audit", competitor: "Not core to Site Audit" },
    ],
    chooseUs: [
      "You want actionable, prioritised fixes shipped straight to WordPress, Shopify or GitHub PRs.",
      "You want daily rank tracking and Keyword Battles without paying $129–$249/mo upfront.",
      "You want client-ready PDF/HTML reports and scheduled Monday digests out of the box.",
    ],
    chooseThem: [
      "Your primary workflow is deep link-building outreach and historical backlink forensics.",
      "You need massive keyword volume databases across dozens of markets for enterprise research.",
    ],
    faqs: [
      { q: "Why is SEOKaroAI much more affordable than Ahrefs?", a: "SEOKaroAI focuses on high-ROI execution — audits, competitor gap analysis, rank tracking and shipping fixes — rather than maintaining a multi-petabyte historical link crawler." },
      { q: "How does Keyword Battle compare to Ahrefs SERP overview?", a: "Keyword Battle fetches the top 3 ranking pages and your page, compares 20+ on-page, schema and content signals side by side, and writes ready-to-paste titles, meta and outlines backed by competitor receipts." },
    ],
  },
  {
    slug: "semrush-alternatives",
    competitorName: "Legacy SEO Suites",
    label: "Semrush Alternatives",
    metaTitle: "Best Semrush Alternatives (2026) for Small Teams",
    metaDescription: "Looking for a faster, more affordable Semrush alternative? See why founders and agencies choose SEOKaroAI for AI audits and auto-fixes.",
    h1: "The Semrush alternative built to ship SEO fixes, not spreadsheets",
    tldr: "If you're paying $139+/mo for Semrush features you rarely touch, SEOKaroAI gives you AI deep audits, daily rank tracking, Keyword Battles, GEO checks and automated WordPress/Shopify/GitHub fixes starting free ($39/mo Starter).",
    intro: "Traditional all-in-one SEO suites were designed a decade ago to generate huge tables of warnings. Modern teams need speed: know what actually moves rankings, see what the top 3 competitors do differently, and ship approved fixes in minutes.",
    rows: [
      { feature: "Monthly cost for small teams", seokaroai: "$0 Free / $39 Starter / $99 Pro", competitor: "From $129/mo (Ahrefs Lite) or $139/mo (Semrush SEO)" },
      { feature: "Fixes shipped to WordPress/Shopify/GitHub", seokaroai: "Yes — with side-by-side diff & undo", competitor: "No — your team makes every change" },
      { feature: "AI Overviews & ChatGPT (GEO) readiness", seokaroai: "Built-in (crawler access, llms.txt, citability)", competitor: "Add-ons or not included" },
      { feature: "Time from audit to 90-day plan", seokaroai: "Minutes (automated synthesis)", competitor: "Hours of manual sorting" },
      { feature: "Setup complexity", seokaroai: "Paste URL — instant results", competitor: "Steep learning curve" },
    ],
    chooseUs: [
      "Founders, SaaS teams, Shopify stores and agencies who want real rankings growth without enterprise bloat.",
      "Teams tired of paying for 40 tools when they only need audits, rankings, competitor gaps and fast fixes.",
    ],
    chooseThem: [
      "Enterprise media companies needing PPC ad spying, PR wire monitoring and massive link databases in one contract.",
    ],
    faqs: [
      { q: "How fast can I switch from Semrush to SEOKaroAI?", a: "Under 2 minutes. Add your website, paste your tracked keywords, run your first site audit, and optionally connect WordPress, Shopify or GitHub." },
      { q: "Does SEOKaroAI support multiple client websites?", a: "Yes — Starter includes 3 websites, Pro includes 10 websites, and Agency includes 30 websites with printable client PDF and HTML reports." },
    ],
  },
  {
    slug: "seokaroai-vs-se-ranking",
    competitorName: "SE Ranking",
    metaTitle: "SEOKaroAI vs SE Ranking (2026): Price & Features",
    metaDescription: "Compare SEOKaroAI vs SE Ranking on price, daily rank tracking, site audits, AI search features and automatic fixes for WordPress, Shopify and GitHub.",
    h1: "SEOKaroAI vs SE Ranking: more keywords, or fixes shipped for you?",
    tldr: "SE Ranking Core costs $129/mo ($103.20/mo billed yearly) and tracks 2,000 keywords daily across 10 projects, with keyword and backlink research included. SEOKaroAI starts free, costs $39/mo on Starter, and focuses on AI audits, competitor gaps and fixes you can apply to WordPress, Shopify or GitHub.",
    intro: "SE Ranking is a strong all-round SEO platform with generous tracking limits. SEOKaroAI is smaller by design: it tracks the keywords that matter, explains why competitors outrank you, and helps you ship the fix. Prices below were checked on SE Ranking's pricing page in December 2026.",
    rows: [
      { feature: "Starting paid price", seokaroai: "Free · Starter $39/mo ($390/yr)", competitor: "Core $129/mo ($103.20/mo billed yearly)" },
      { feature: "Free plan", seokaroai: "Yes: 1 website, 10 keywords weekly, 5 site audits a month", competitor: "No, 14-day free trial" },
      { feature: "Tracked keywords on the cheapest plan", seokaroai: "100, checked daily", competitor: "2,000, checked daily" },
      { feature: "Websites on the cheapest plan", seokaroai: "3", competitor: "10 projects" },
      { feature: "Keyword and backlink research database", seokaroai: "Not included", competitor: "Included" },
      { feature: "Fixes applied to WordPress, Shopify or GitHub", seokaroai: "Yes, with diff review and undo", competitor: "No, your team makes the changes" },
      { feature: "Page vs live top 3 comparison", seokaroai: "Keyword Battle with a ready-to-use brief", competitor: "Manual, using its research tools" },
      { feature: "AI search", seokaroai: "GEO readiness checks in every audit (crawler access, llms.txt, citability)", competitor: "AI visibility tracking: 25 prompts a day on Core" },
    ],
    chooseUs: [
      "You track up to a few hundred keywords and want daily positions with email alerts.",
      "Nobody on your team has time to turn audit warnings into website changes.",
      "You want a free plan to start, and a paid plan under $40 a month.",
    ],
    chooseThem: [
      "You track thousands of keywords or manage many client projects.",
      "You need keyword volumes and backlink research in the same tool.",
      "You want to track how often AI assistants mention your brand.",
    ],
    faqs: [
      { q: "Is SEOKaroAI cheaper than SE Ranking?", a: "Yes. SEOKaroAI Starter costs $39 a month or $390 a year, and there is a free plan. SE Ranking Core costs $129 a month, or $103.20 a month billed yearly, after a 14-day trial." },
      { q: "Which tool tracks more keywords?", a: "SE Ranking. Its Core plan tracks 2,000 keywords daily, while SEOKaroAI tracks 100 on Starter, 300 on Pro and 1,000 on Agency, all daily." },
      { q: "Can I use both?", a: "Yes. Some teams keep SE Ranking for research and use SEOKaroAI to audit pages, compare them with the top 3 and apply fixes through WordPress, Shopify or GitHub." },
    ],
  },
  {
    slug: "seokaroai-vs-ubersuggest",
    competitorName: "Ubersuggest",
    metaTitle: "SEOKaroAI vs Ubersuggest (2026): Compared",
    metaDescription: "Compare SEOKaroAI vs Ubersuggest on price, rank tracking, site audits and AI fixes. See which low-cost SEO tool suits your small business.",
    h1: "SEOKaroAI vs Ubersuggest: two low-cost SEO tools, two different jobs",
    tldr: "Ubersuggest starts at $29/mo and is strongest at keyword ideas, with a lifetime option from $290. SEOKaroAI starts free and costs $39/mo on Starter, with daily rank tracking for 100 keywords across 3 websites, AI audits, and fixes you can apply to WordPress, Shopify or GitHub.",
    intro: "Both tools are built for small businesses that do not want to pay $129 or more a month. Ubersuggest helps you find what to write about. SEOKaroAI helps you find what is holding your pages back and fix it. Prices below were checked on Ubersuggest's pricing page in December 2026.",
    rows: [
      { feature: "Starting paid price", seokaroai: "Free · Starter $39/mo ($390/yr)", competitor: "Individual $29/mo, or $290 lifetime" },
      { feature: "Websites on the cheapest paid plan", seokaroai: "3", competitor: "1 project" },
      { feature: "Tracked keywords", seokaroai: "100, checked daily", competitor: "125 per project (update frequency not published)" },
      { feature: "Keyword ideas with search volumes", seokaroai: "Not included", competitor: "Included, 150 searches a day" },
      { feature: "Site audit", seokaroai: "40 audits a month, up to 50 pages each, plus 2 AI deep audits", competitor: "1,000 page scans per project" },
      { feature: "Fixes applied to WordPress, Shopify or GitHub", seokaroai: "Yes, with diff review and undo", competitor: "No, your team makes the changes" },
      { feature: "Page vs live top 3 comparison", seokaroai: "Keyword Battle with a ready-to-use brief", competitor: "Competitor reports, 5 competitors per project" },
    ],
    chooseUs: [
      "You want to know exactly why a page ranks below competitors, and what to change.",
      "You manage up to three websites and want daily positions with email alerts.",
      "You want fixes proposed for WordPress, Shopify or GitHub, not just a list of warnings.",
    ],
    chooseThem: [
      "Your main need is keyword ideas and search volumes for new content.",
      "You prefer a one-time lifetime payment to a subscription.",
    ],
    faqs: [
      { q: "Is Ubersuggest cheaper than SEOKaroAI?", a: "On monthly billing, yes: Ubersuggest Individual costs $29 a month and SEOKaroAI Starter costs $39. SEOKaroAI also has a free plan, and its Starter plan covers 3 websites instead of 1." },
      { q: "Does SEOKaroAI do keyword research?", a: "Not as a keyword database. SEOKaroAI tracks the keywords you choose and compares your page with the current top 3 for each one. Use Ubersuggest or Google Keyword Planner for volume research." },
      { q: "Which is better for a small business?", a: "Choose Ubersuggest if you mainly need content ideas. Choose SEOKaroAI if you already know your keywords and want to fix the pages that should rank for them." },
    ],
  },
  {
    slug: "ahrefs-alternatives",
    competitorName: "Ahrefs Lite",
    label: "Ahrefs Alternatives",
    metaTitle: "Best Ahrefs Alternatives (2026): Cheaper Options",
    metaDescription: "Looking for an Ahrefs alternative? Compare free and low-cost options for site audits, daily rank tracking and SEO fixes, starting at $0.",
    h1: "Ahrefs alternatives for teams that need fixes, not a link database",
    tldr: "Ahrefs Lite costs $129/mo for 1 user, 750 tracked keywords with weekly updates, and its large backlink index. If you mainly audit your own site and track rankings, Ahrefs' own free Webmaster Tools or SEOKaroAI (free, or $39/mo for daily tracking) can cover the job for far less.",
    intro: "Ahrefs is the reference tool for backlink research, and many teams pay for it mainly to audit their own site and watch rankings. Those two jobs are cheaper elsewhere. Prices and limits below were checked on Ahrefs' pricing and Rank Tracker pages in December 2026.",
    rows: [
      { feature: "Starting price", seokaroai: "Free · Starter $39/mo ($390/yr)", competitor: "$129/mo, 1 user (extra users $40/mo each)" },
      { feature: "Rank tracking", seokaroai: "100 keywords, daily, with email alerts", competitor: "750 keywords, weekly updates" },
      { feature: "Site audit", seokaroai: "AI audit with a prioritised 90-day plan", competitor: "Site Audit, 100,000 crawl credits a month" },
      { feature: "Fixes applied to WordPress, Shopify or GitHub", seokaroai: "Yes, with diff review and undo", competitor: "No, your team makes the changes" },
      { feature: "Backlink database", seokaroai: "Not included", competitor: "One of the largest available" },
      { feature: "Free option", seokaroai: "Free plan: 1 website, 10 keywords weekly", competitor: "Ahrefs Webmaster Tools: Site Audit and Site Explorer for verified sites" },
    ],
    chooseUs: [
      "You mainly use Ahrefs to audit your own site and check rankings.",
      "You want daily rank checks instead of weekly ones.",
      "You want problems fixed in WordPress, Shopify or GitHub, not exported to a spreadsheet.",
    ],
    chooseThem: [
      "Link building and competitor backlink research are central to your strategy.",
      "You need years of historical data on competitors' rankings and links.",
    ],
    faqs: [
      { q: "Is there a free Ahrefs alternative?", a: "Ahrefs itself offers free Webmaster Tools for sites you verify, with Site Audit and Site Explorer. SEOKaroAI's free plan adds rank tracking for 10 keywords and 5 site audits a month. Google Search Console is free for everyone." },
      { q: "How often does Ahrefs update rankings?", a: "Ahrefs' Rank Tracker page lists weekly updates. SEOKaroAI checks rankings daily on paid plans and weekly on the free plan." },
      { q: "What will I lose if I leave Ahrefs?", a: "Mainly backlink research and historical competitor data. If you rely on those, keep Ahrefs and use a cheaper tool for daily tracking and fixes." },
    ],
  },
];

export const compareLabel = (p: ComparePageData) => p.label ?? `SEOKaroAI vs ${p.competitorName}`;
export const compareBySlug = (slug: string) => COMPARE_PAGES.find((p) => p.slug === slug);
