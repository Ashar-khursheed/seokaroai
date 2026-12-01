import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FEATURES, featureBySlug } from "@/lib/content/features";
import { config } from "@/lib/config";
import { CtaBand, FaqList, JsonLd, SectionHead } from "@/components/marketing";
import { Reveal, Spotlight } from "@/components/motion";
import { Icon } from "@/components/icons";
import { TutorialPlayer } from "@/components/tutorial-player";
import { TUTORIALS } from "@/lib/content/tutorials";

import InstantChecker from "@/components/instant-checker";

export function generateStaticParams() {
  return FEATURES.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const f = featureBySlug((await params).slug);
  if (!f) return {};
  const canonicalPath = f.slug === "website-seo-checker" ? "/website-seo-checker" : `/features/${f.slug}`;
  return {
    title: f.metaTitle,
    description: f.metaDescription,
    alternates: { canonical: canonicalPath, languages: { en: canonicalPath, "x-default": canonicalPath } },
    openGraph: { title: f.metaTitle, description: f.metaDescription, images: [`${config.appUrl}/opengraph-image`] },
    twitter: { card: "summary_large_image", title: f.metaTitle, description: f.metaDescription, images: [`${config.appUrl}/opengraph-image`] },
  };
}

export default async function FeaturePage({ params }: { params: Promise<{ slug: string }> }) {
  const f = featureBySlug((await params).slug);
  if (!f) notFound();
  const others = FEATURES.filter((x) => x.slug !== f.slug);
  const tutorial = TUTORIALS.find((t) => t.slug === f.slug);

  const faqStructured = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: f.faqs.map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.a } })),
  };

  const appStructured = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "SEOKaroAI",
    url: config.appUrl,
    description: f.metaDescription,
    applicationCategory: "BusinessApplication",
    operatingSystem: "All",
    screenshot: [`${config.appUrl}/opengraph-image`],
  };

  const pageStructured = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: f.name,
    url: `${config.appUrl}/features/${f.slug}`,
    description: f.metaDescription,
    image: `${config.appUrl}/opengraph-image`,
  };

  return (
    <>
      <JsonLd data={[
        { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${config.appUrl}/` },
          { "@type": "ListItem", position: 2, name: "Features", item: `${config.appUrl}/features` },
          { "@type": "ListItem", position: 3, name: f.name },
        ] },
        appStructured,
        pageStructured,
        faqStructured,
      ]} />

      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" />
        <div className="glow-top pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-10 sm:px-6 sm:pb-10 sm:pt-16">
          <nav className="muted flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-[var(--ink)]">Home</Link><span>/</span><Link href="/features" className="hover:text-[var(--ink)]">Product</Link><span>/</span><span className="text-[var(--ink)]">{f.name}</span>
          </nav>
          <div className="mt-8 grid items-start gap-8 sm:mt-10 sm:gap-12 lg:grid-cols-[1.25fr_1fr]">
            <div className="animate-fade-up min-w-0">
              <span className="chip text-brand-500"><Icon name={f.icon} size={14} />{f.name}</span>
              <h1 className="text-gradient mt-5 break-words text-[2rem] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-[3.4rem]">{f.h1}</h1>
              <p className="muted mt-5 text-base leading-relaxed sm:mt-6 sm:text-lg">{f.intro}</p>
              <div className="mt-7 flex flex-col gap-3 sm:mt-9 sm:flex-row sm:flex-wrap">
                <Link href="/signup" className="btn btn-brand w-full justify-center px-5 py-3 text-[15px] sm:w-auto">{f.cta} <Icon name="ArrowRight" size={16} /></Link>
                <Link href="/pricing" className="btn w-full justify-center px-5 py-3 text-[15px] sm:w-auto">Pricing</Link>
              </div>
            </div>
            <div className="panel animate-fade-up min-w-0 p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
              <div className="muted text-[12px] font-medium uppercase tracking-wider">What you get</div>
              <ul className="mt-5 space-y-4">{f.bullets.map((b) => (
                <li key={b} className="flex gap-3 text-[15px]"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-low/15 text-low"><Icon name="Check" size={12} /></span>{b}</li>
              ))}</ul>
            </div>
          </div>

          {/* Instant checker for the free checker page */}
          {f.slug === "website-seo-checker" && (
            <div className="mt-8">
              <InstantChecker />
            </div>
          )}

          {/* Interactive walkthrough video for this feature */}
          {tutorial && (
            <div className="mt-8 sm:mt-10">
              <TutorialPlayer tutorial={tutorial} />
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-3xl space-y-10 px-4 sm:mt-16 sm:space-y-14 sm:px-6">
        {f.sections.map((s, i) => (
          <Reveal key={s.h2} delay={i * 40}>
            <h2 className="break-words text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{s.h2}</h2>
            <p className="muted mt-3 text-[15.5px] leading-relaxed sm:text-[17px]">{s.body}</p>
            {s.points && <ul className="mt-5 space-y-3">{s.points.map((p) => <li key={p} className="flex gap-3 text-[15px]"><Icon name="ArrowRight" size={15} className="mt-1 shrink-0 text-brand-500" />{p}</li>)}</ul>}
          </Reveal>
        ))}
        <Reveal>
          <div className="panel p-5 sm:p-6">
            <div className="text-xs font-bold uppercase tracking-wider text-brand-500">Sample Audit Proof &amp; Shipped Diff</div>
            <h2 className="mt-2 text-lg font-semibold sm:text-xl">Real evidence — not vague warnings</h2>
            <p className="muted mt-1.5 text-[14px]">Every finding cites the exact URL, observed value, and ready-to-merge fix. Here is an example of what SEOKaroAI catches and ships via Pull Request:</p>
            <div className="table-wrap mt-4">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead><tr className="muted border-b line text-left text-xs"><th className="py-2 pr-3">Category</th><th className="pr-3">Observed issue</th><th>Action shipped</th></tr></thead>
                <tbody>
                  <tr className="border-b line"><td className="py-2 pr-3 font-medium">On-Page SEO</td><td className="wrap pr-3 muted">/pricing meta description 198 chars (truncated in SERP)</td><td className="wrap text-low">Trimmed to 146 chars with CTA via PR</td></tr>
                  <tr className="border-b line"><td className="py-2 pr-3 font-medium">Schema</td><td className="wrap pr-3 muted">Missing Product/Offer &amp; FAQPage JSON-LD on pricing</td><td className="wrap text-low">Injected validated JSON-LD graph</td></tr>
                  <tr><td className="py-2 pr-3 font-medium">AI Search (GEO)</td><td className="wrap pr-3 muted">No TL;DR answer block or llms.txt index</td><td className="wrap text-low">Published /llms.txt + direct-answer summary</td></tr>
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium">
              <Link href="/features/website-seo-checker" className="text-brand-500 hover:underline">Run free instant SEO checker →</Link>
              <Link href="/compare/seokaroai-vs-semrush" className="text-brand-500 hover:underline">Compare SEOKaroAI vs Semrush →</Link>
              <Link href="/integrations/github" className="text-brand-500 hover:underline">See GitHub Auto-Fix PR security →</Link>
            </div>
          </div>
        </Reveal>
        <Reveal>
          <h2 className="mb-6 break-words text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{f.name}: common questions</h2>
          <FaqList faqs={f.faqs} />
        </Reveal>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:mt-28 sm:px-6">
        <SectionHead title="Works together with" />
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((o) => (
            <Spotlight key={o.slug} className="panel card-hover">
              <Link href={`/features/${o.slug}`} className="flex items-start gap-3 p-4 sm:p-5">
                <Icon name={o.icon} size={18} className="mt-0.5 text-brand-500" />
                <span><span className="block font-medium">{o.name}</span><span className="muted mt-1 block text-[13px] leading-snug">{o.metaDescription.split(". ")[0]}.</span></span>
              </Link>
            </Spotlight>
          ))}
        </div>
      </section>
      <CtaBand />
    </>
  );
}
