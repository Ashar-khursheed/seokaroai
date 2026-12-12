import type { Metadata } from "next";
import Link from "next/link";
import { config } from "@/lib/config";
import { MARKET_PAGES, type MarketPageData } from "@/lib/content/markets";
import { CtaBand, FaqList, JsonLd } from "@/components/marketing";
import { Icon } from "@/components/icons";

/** Metadata for a country landing page; all country pages point to each other with hreflang. */
export function marketMetadata(m: MarketPageData): Metadata {
  const path = `/${m.slug}`;
  const og = `${config.appUrl}/opengraph-image`;
  return {
    title: m.metaTitle,
    description: m.metaDescription,
    alternates: {
      canonical: path,
      languages: Object.fromEntries(MARKET_PAGES.map((x) => [x.locale, `/${x.slug}`])),
    },
    openGraph: { title: m.metaTitle, description: m.metaDescription, locale: m.locale.replace("-", "_"), images: [og] },
    twitter: { card: "summary_large_image", title: m.metaTitle, description: m.metaDescription, images: [og] },
  };
}

/** Country landing page (/us, /uk, /ca, /au). Content lives in lib/content/markets.ts. */
export function MarketPage({ m }: { m: MarketPageData }) {
  const url = `${config.appUrl}/${m.slug}`;
  const others = MARKET_PAGES.filter((x) => x.slug !== m.slug);
  return (
    <>
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${config.appUrl}/` },
          { "@type": "ListItem", position: 2, name: `For ${m.name}` },
        ] },
        {
          "@context": "https://schema.org", "@type": "WebPage", name: m.metaTitle, url, description: m.metaDescription, inLanguage: m.locale,
          about: { "@type": "SoftwareApplication", name: "SEOKaroAI", applicationCategory: "BusinessApplication", operatingSystem: "All", url: config.appUrl },
          audience: { "@type": "BusinessAudience", geographicArea: { "@type": "Country", name: m.country } },
        },
        { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: m.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      ]} />

      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="glow-top pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-16">
          <nav className="muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-[var(--ink)]">Home</Link><span>/</span><span className="text-[var(--ink)]">For {m.name}</span>
          </nav>
          <div className="mt-8 grid items-start gap-8 sm:mt-10 sm:gap-12 lg:grid-cols-[1.25fr_1fr]">
            <div className="min-w-0">
              <span className="chip text-brand-500"><Icon name="Globe" size={14} />{m.country}</span>
              <h1 className="text-gradient mt-5 break-words text-[2rem] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-[3.2rem]">{m.h1}</h1>
              <p className="muted mt-5 text-base leading-relaxed sm:mt-6 sm:text-lg">{m.intro}</p>
              <div className="mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap">
                <Link href="/signup" className="btn btn-brand w-full justify-center px-5 py-3 text-[15px] sm:w-auto">Start free <Icon name="ArrowRight" size={16} /></Link>
                <Link href="/website-seo-checker" className="btn w-full justify-center px-5 py-3 text-[15px] sm:w-auto">Check a page free</Link>
              </div>
            </div>
            <div className="panel min-w-0 p-5 sm:p-6">
              <div className="muted text-[12px] font-medium uppercase tracking-wider">What you get</div>
              <ul className="mt-5 space-y-4">{m.bullets.map((b) => (
                <li key={b} className="flex gap-3 text-[15px]"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-low/15 text-low"><Icon name="Check" size={12} /></span>{b}</li>
              ))}</ul>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-3xl space-y-10 px-4 sm:mt-16 sm:space-y-14 sm:px-6">
        {m.sections.map((s) => (
          <div key={s.h2}>
            <h2 className="break-words text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{s.h2}</h2>
            <p className="muted mt-3 text-[15.5px] leading-relaxed sm:text-[17px]">{s.body}</p>
            {s.points && <ul className="mt-5 space-y-3">{s.points.map((p) => <li key={p} className="flex gap-3 text-[15px]"><Icon name="ArrowRight" size={15} className="mt-1 shrink-0 text-brand-500" />{p}</li>)}</ul>}
          </div>
        ))}

        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] sm:text-2xl">Explore the tools</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {[["Rank Tracker", "/features/rank-tracker"], ["AI SEO Audit", "/features/ai-seo-audit"], ["Keyword Battle", "/features/keyword-battle"], ["SEO Auto-Fix", "/features/seo-auto-fix"]].map(([l, h]) => (
              <Link key={h} href={h} className="panel card-hover flex items-center justify-between p-4 font-semibold">{l}<Icon name="ArrowRight" size={15} className="text-brand-500" /></Link>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-5 text-xl font-semibold tracking-[-0.025em] sm:text-2xl">Frequently asked questions</h2>
          <FaqList faqs={m.faqs} />
        </div>

        <p className="muted text-sm">Also selling elsewhere? See SEOKaroAI for {others.map((o, i) => <span key={o.slug}>{i > 0 && (i === others.length - 1 ? " and " : ", ")}<Link href={`/${o.slug}`} className="text-brand-500 hover:underline">{o.name}</Link></span>)}.</p>
      </section>

      <CtaBand title={`See how your site ranks in the ${m.country}`} text="Free plan, no card. Add your website, choose your country and run your first audit in minutes." />
    </>
  );
}
