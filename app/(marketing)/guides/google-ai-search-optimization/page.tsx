import type { Metadata } from "next";
import Link from "next/link";
import { config } from "@/lib/config";
import { CtaBand, FaqList, JsonLd, SectionHead } from "@/components/marketing";
import { Icon } from "@/components/icons";

const TITLE = "Optimizing Your Website for Generative AI Features on Google Search (AI Overviews & AI Mode) | SEOKaroAI";
const DESC =
  "Practical, no-hype guide to succeeding in Google AI Overviews and AI Mode: RAG, query fan-out, non-commodity content, technical structure, Agentic Web UX, Search Console GenAI reports, and AEO/GEO mythbusting.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: {
    canonical: "/guides/google-ai-search-optimization",
    languages: {
      en: "/guides/google-ai-search-optimization",
      "x-default": "/guides/google-ai-search-optimization",
    },
  },
  openGraph: { title: TITLE, description: DESC, images: [`${config.appUrl}/opengraph-image`] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [`${config.appUrl}/opengraph-image`] },
};

const MYTHS = [
  {
    myth: "Creating llms.txt or special AI Markdown files boosts Google AI Overviews",
    reality: "Google Search officially ignores llms.txt and special AI text files. Keeping one is harmless for third-party AI tools, but it does not help or hurt Google Search rankings.",
  },
  {
    myth: "You must “chunk” articles into tiny fragments so AI can read them",
    reality: "Google’s systems natively understand nuance across multi-topic pages. Organize content clearly for human readers—there is no magic paragraph length.",
  },
  {
    myth: "Publish separate pages for every query fan-out variation",
    reality: "Mass-producing thin pages for every phrasing variation violates Google’s scaled content abuse spam policy. Build one authoritative, people-first page that covers the topic deeply.",
  },
  {
    myth: "Buying or manufacturing “brand mentions” tricks generative AI",
    reality: "Core Search quality systems reward genuine high-quality content while spam systems filter inauthentic mentions. Earn authentic discussions by adding real value.",
  },
  {
    myth: "Special secret Schema.org markup is required for AI Overviews",
    reality: "No special schema is required for generative AI search. Keep using valid standard JSON-LD (Organization, Product, FAQ, Breadcrumb) for Rich Results and overall SEO clarity.",
  },
];

const CHECKLIST = [
  {
    icon: "Sparkles" as const,
    title: "1. Non-Commodity, First-Hand Content",
    points: [
      "Share a unique point of view backed by personal experience, original benchmarks, or real audit diffs—never recycled summaries.",
      "Support text with high-quality, relevant images and short walkthrough videos (following Google Image & Video SEO best practices).",
      "Satisfy core intent and natural follow-up questions on one strong page instead of creating scaled fan-out doorway pages.",
    ],
  },
  {
    icon: "Code2" as const,
    title: "2. Clear Technical Structure & JS SEO",
    points: [
      "Ensure pages meet Search technical requirements, return HTTP 200, are indexable with a snippet, and avoid duplicate URL traps.",
      "Follow JavaScript SEO best practices so primary navigation links, headings, and main content render reliably without being blocked.",
      "Deliver fast page experience across mobile and desktop (Core Web Vitals: LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1).",
    ],
  },
  {
    icon: "ShoppingBag" as const,
    title: "3. E-Commerce & Local Business Details",
    points: [
      "Keep Google Merchant Center product feeds accurate (pricing, stock, specs) so generative AI shopping responses show current listings.",
      "Maintain a verified, up-to-date Google Business Profile (hours, services, reviews, address) for local AI responses.",
      "Explore merchant experiences like Google Business Agent where conversational support fits your customer journey.",
    ],
  },
  {
    icon: "Bot" as const,
    title: "4. Agentic Web & Browser Agent UX",
    points: [
      "Use clear semantic HTML landmarks (<main>, <nav>, <article>, <header>) so screen readers and browser agents parse pages accurately.",
      "Provide explicit accessible names, labels, and predictable DOM states for forms, filters, and checkout flows.",
      "Stay ready for emerging agentic standards like the Universal Commerce Protocol (UCP) as browser agents evolve.",
    ],
  },
];

const FAQS = [
  {
    q: "Is traditional SEO still relevant for Google AI Overviews and AI Mode?",
    a: "Yes. Google’s generative AI features are built directly on core Search ranking and quality systems using Retrieval-Augmented Generation (RAG) and Query Fan-Out. Strong technical SEO, crawlability, and unique people-first content remain the primary drivers of visibility.",
  },
  {
    q: "What is Query Fan-Out in Google AI Search?",
    a: "When a user asks a complex question, Google’s AI issues multiple concurrent related sub-queries (fan-out queries) to pull supporting facts from across the Search index. Comprehensive, authoritative pages naturally satisfy both the core query and related sub-questions without creating spammy doorway pages.",
  },
  {
    q: "How can I measure my site’s visibility in Google’s generative AI features?",
    a: "Verify your site in Google Search Console and review the Generative AI performance report alongside core Search performance. Avoid third-party tools that claim access to internal Google AI ranking metrics.",
  },
  {
    q: "How does SEOKaroAI help implement these best practices?",
    a: "SEOKaroAI audits your technical crawlability, server-rendered HTML, Core Web Vitals, non-commodity content depth vs SERP leaders, image/media hygiene, and semantic accessibility—and lets you ship approved fixes directly to WordPress, Shopify, or GitHub PRs.",
  },
];

export default function GoogleAiSearchGuidePage() {
  const url = `${config.appUrl}/guides/google-ai-search-optimization`;
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: `${config.appUrl}/` },
              { "@type": "ListItem", position: 2, name: "AI Search Optimization", item: `${config.appUrl}/features/ai-search-optimization` },
              { "@type": "ListItem", position: 3, name: "Google AI Search Guide", item: url },
            ],
          },
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: TITLE,
            description: DESC,
            url,
            author: { "@type": "Organization", name: "SEOKaroAI", url: config.appUrl },
            publisher: {
              "@type": "Organization",
              name: "SEOKaroAI",
              logo: { "@type": "ImageObject", url: `${config.appUrl}/brand/app-icon-512.png` },
            },
            datePublished: "2026-12-01",
            dateModified: "2026-12-01",
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ]}
      />

      <section className="hero-mesh relative overflow-hidden border-b line">
        <div className="mx-auto max-w-5xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
          <nav className="muted flex flex-wrap items-center gap-2 text-[13px]" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-[var(--ink)]">Home</Link>
            <span>/</span>
            <Link href="/features/ai-search-optimization" className="hover:text-[var(--ink)]">AI Search Optimization</Link>
            <span>/</span>
            <span className="text-[var(--ink)]">Google AI Search Guide</span>
          </nav>

          <div className="mt-6 max-w-3xl">
            <span className="chip text-brand-600"><Icon name="BookOpen" size={14} />Official Best Practices · No Hype</span>
            <h1 className="mt-4 text-[2.1rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-[var(--ink)] sm:text-[3.3rem]">
              Optimizing Your Website for Generative AI Features on Google Search
            </h1>
            <p className="muted mt-5 text-base leading-relaxed sm:text-lg">
              A practical playbook for succeeding in Google <strong>AI Overviews</strong> and <strong>AI Mode</strong>—grounded in RAG, query fan-out, non-commodity people-first content, clean technical SEO, Agentic Web accessibility, and Search Console measurement.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/website-seo-checker" className="btn btn-brand justify-center px-6 py-3 text-[15px]">
                Run free SEO &amp; technical check <Icon name="ArrowRight" size={16} />
              </Link>
              <Link href="/seo-audit-tool" className="btn justify-center px-6 py-3 text-[15px]">
                Explore Full AI SEO Audit
              </Link>
            </div>
          </div>

          {/* Core Mechanism Box: RAG + Query Fan-Out */}
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <div className="panel p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-600">How Google AI Grounds Answers</div>
              <h2 className="mt-2 text-lg font-semibold">Retrieval-Augmented Generation (RAG)</h2>
              <p className="muted mt-2 text-[14.5px] leading-relaxed">
                Google’s generative AI features rely on core Search ranking systems to retrieve fresh, trustworthy web pages from the Search index, verify facts against them, and display prominent clickable source links.
              </p>
            </div>
            <div className="panel p-6">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-600">How Complex Questions Expand</div>
              <h2 className="mt-2 text-lg font-semibold">Query Fan-Out</h2>
              <p className="muted mt-2 text-[14.5px] leading-relaxed">
                For multi-part queries, the model fires concurrent related sub-queries to gather deeper context. One thorough, well-structured page can earn citations across multiple fan-out sub-topics without creating spammy doorway pages.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Foundational Pillars */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
        <SectionHead
          eyebrow="What actually moves the needle"
          title="Four foundational pillars for Generative AI Search & Agentic UX"
          text="Skip short-lived hacks. Focus on the technical clarity, original expertise, business feeds, and browser-agent accessibility that compound in both classic Search and AI Mode."
        />
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {CHECKLIST.map((item) => (
            <article key={item.title} className="panel card-3d p-6">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon name={item.icon} size={18} />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
              <ul className="mt-3.5 space-y-2.5 text-[14px]">
                {item.points.map((pt) => (
                  <li key={pt} className="flex gap-2.5">
                    <Icon name="Check" size={15} className="mt-0.5 shrink-0 text-low" />
                    <span className="muted leading-relaxed">{pt}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Mythbusting Table */}
      <section className="border-y line bg-[var(--panel2)]/50 py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <SectionHead
            eyebrow="Mythbusting AEO & GEO"
            title="What you do NOT need to waste time on for Google Search"
            text="Many viral “AI SEO hacks” contradict how Google Search actually works. Here is what you can safely ignore."
          />
          <div className="panel mt-8 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b line bg-[var(--panel2)] text-xs uppercase tracking-wider muted">
                  <th className="px-5 py-3.5 font-semibold">Common “AEO / GEO” Myth</th>
                  <th className="px-5 py-3.5 font-semibold">How Google Search Actually Works</th>
                </tr>
              </thead>
              <tbody className="divide-y line">
                {MYTHS.map((row) => (
                  <tr key={row.myth}>
                    <td className="px-5 py-4 font-semibold text-rose-700">{row.myth}</td>
                    <td className="muted px-5 py-4 leading-relaxed">{row.reality}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Search Console Measurement Callout */}
          <div className="panel mt-8 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-wider text-brand-600">Measure With First-Party Data</div>
              <h3 className="mt-1 text-lg font-semibold">Track visibility in Google Search Console’s Generative AI performance report</h3>
              <p className="muted mt-1.5 text-[14px] leading-relaxed">
                No third-party tool has access to Google’s internal AI ranking metrics. Always pair SEOKaroAI’s technical, Core Web Vitals, and content audits with your verified Google Search Console performance data.
              </p>
            </div>
            <Link href="/features/ai-search-optimization" className="btn btn-brand shrink-0">
              Audit AI Readiness <Icon name="ArrowRight" size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">
        <SectionHead eyebrow="FAQ" title="Generative AI Search questions" />
        <div className="mt-8">
          <FaqList faqs={FAQS} />
        </div>
      </section>

      <CtaBand
        title="Audit your site against Google’s foundational & AI Search standards"
        text="Check crawlability, Core Web Vitals, non-commodity content gaps, and semantic accessibility—free, no card required."
        button="Start free audit"
      />
    </>
  );
}
