---
title: "How to Track Keyword Rankings: 4 Methods, Step by Step"
slug: how-to-track-keyword-rankings
excerpt: Four ways to check where you rank on Google, from a free manual search to automated daily tracking, with setup steps and the reasons two tools rarely show the same number.
metaTitle: "How to Track Keyword Rankings: 4 Methods, Step by Step"
metaDescription: Learn how to track keyword rankings with Google Search Console, a spreadsheet or a rank tracker, and why the positions they report rarely match.
focusKeyword: how to track keyword rankings
tags: Rank tracking, Keywords, Search Console
---

If you want to know how to track keyword rankings, start with Google Search Console. It is free, and it shows the average position your pages held when real people saw them. Add a rank tracker when you need a fixed position for a chosen keyword and country on a schedule, including keywords you do not rank for yet.

This guide covers the setup for each method. For choosing keywords, deciding between daily and weekly checks, and handling a drop, read our [keyword rank tracking guide](/blog/keyword-rank-tracking-guide).

## How to track keyword rankings: which method fits you?

| Method | Cost | Best for | Main weakness |
|---|---|---|---|
| Manual search | Free | Seeing what the results page looks like | One result, from your location, with no history |
| Google Search Console | Free | Queries you already appear for | An average, with no competitor data |
| Spreadsheet | Free | Recording up to about 20 keywords | Takes time and is easy to abandon |
| Rank tracker | Free to paid | Scheduled checks, competitors and alerts | A sampled check, not what every searcher sees |

Most small sites do well with Search Console plus a rank tracker limited to their most valuable keywords.

## Method 1: Search Google manually

A manual search tells you little about your exact position, but a lot about the competition.

1. Open a private browsing window and sign out of Google. This removes your account history, but Google still knows your approximate location.
2. Add the market to the search URL. For the UAE in English: `https://www.google.com/search?q=commercial+dishwasher&gl=ae&hl=en`.
3. Note what sits above the first organic result: ads, an AI Overview, a map, products or videos.
4. Note which page types rank. If the top results are category pages and yours is a blog post, fixing that mismatch matters more than the number.

Do this once when you add a keyword and again when its position changes sharply. Do not use it for daily tracking.

## Method 2: Use Google Search Console

Search Console is the best free source because it records positions from actual searches.

### Find your current rankings

1. Open your property and go to **Performance**, then **Search results**.
2. Turn on **Average position** next to clicks and impressions.
3. Add a **Country** filter for your main market. Skipping this is the most common mistake (see the example below).
4. Open the **Queries** tab and sort by impressions.
5. Click a query, then open **Pages** to see which URL ranks. Several URLs sharing the impressions can mean your pages compete with each other.

### Find keywords that are close to page one

1. Filter **Position** to greater than 7.
2. Sort by impressions and look for queries between positions 8 and 20.
3. Check that each one matches what the page offers.

These queries already have demand and a page Google considers relevant, so they are usually better candidates for improvement than brand-new keywords.

### Know what "average position" means

Google records [the topmost position of your property](https://support.google.com/webmasters/answer/7042828) for each query, and only when your result gets an impression. If you rank on page three and nobody goes there, no position is recorded.

The average can also hide two different realities. Here is an illustrative example for one query:

| Country | Position | Impressions |
|---|---|---|
| UAE | 3 | 100 |
| United States | 40 | 300 |
| **Blended average** | **30.75** | **400** |

Your position in the UAE is excellent, yet the unfiltered report says 30.75. The same thing happens when you start appearing for new searches: your average gets worse while your visibility grows. Read position together with clicks and impressions.

### Know the limits

- The interface exports [up to 1,000 rows](https://developers.google.com/search/blog/2022/10/performance-data-deep-dive), and rare or sensitive queries are left out.
- History goes back [16 months](https://developers.google.com/search/blog/2018/01/introducing-new-search-console), so export anything you want to keep longer.
- The newest data [can be preliminary](https://support.google.com/webmasters/answer/17011364) and may still change.

## Method 3: Keep a spreadsheet

A spreadsheet works for a short list if you update it on the same day each week. Use one row per keyword per check:

| Date | Keyword | Country | Position | Ranking URL | Change made |
|---|---|---|---|---|---|
| 2 Nov | commercial dishwasher | UAE | 14 | /dishwashers | None |
| 9 Nov | commercial dishwasher | UAE | 11 | /dishwashers | Added buying guide |

*Illustrative data.*

The **Change made** column is the valuable one. Without it, you can see that a position moved but not what you did beforehand. Take positions from one source throughout, because mixing manual checks with Search Console averages makes the trend meaningless.

## Method 4: Use a rank tracker

A rank tracker searches Google for your keywords on a schedule and stores the result. Whichever tool you choose, set it up in this order:

1. **Set the country and language** before adding keywords. Changing them later breaks the comparison with older data.
2. **Start with 20 to 50 keywords**, weighted towards searches that lead to a sale or an enquiry.
3. **Record the page you expect to rank** for each one, so you notice when Google picks another.
4. **Choose daily or weekly checks** based on how quickly you would act on a change.
5. **Set alerts for meaningful moves**, such as three or more places, or entering or leaving the top 10.
6. **Let it run for two to four weeks** before drawing conclusions.

Ask any provider how deep it checks. In September 2025 Google [stopped supporting the `num=100` parameter](https://searchengineland.com/google-num100-impact-data-462231) that returned 100 results in one request, so deep checks now take more requests. Compare depth, frequency and device before comparing prices.

In [SEOKaroAI's rank tracker](/features/rank-tracker) you choose the country and language per website, and each check looks for your site in the top 100 organic results. It stores the ranking URL and the top 10, so you can see who is ahead of you.

## Why do two tools show different rankings?

Different numbers are normal, because the tools measure different things:

- **Average or single check:** Search Console averages real impressions. A tracker records one search at one moment.
- **Location, language and device:** results vary with all three.
- **What counts as a position:** in Search Console, [an AI Overview occupies a single position](https://support.google.com/webmasters/answer/7042828) and every link in it shares that position. Some trackers, including ours, number only the organic results.
- **Timing:** rankings can change between two checks on the same day.

Pick one source for trends and use the other to investigate. Never put both in the same chart.

## How do you track visibility in AI answers?

A classic position does not tell you whether an AI answer showed your page. Google introduced [Search generative AI performance reports](https://developers.google.com/search/blog/2026/06/gen-ai-performance-reports) in Search Console in June 2026, covering AI Overviews and AI Mode.

The report shows impressions, not clicks. Google's [help page](https://support.google.com/webmasters/answer/16984139) says it reached all websites on August 31, 2026, but you may not see it if your site has had too few impressions in AI features. Clicks on links in AI Overviews and AI Mode [count as clicks](https://support.google.com/webmasters/answer/7042828) in the normal Performance report. Use the AI report to learn which pages appear, then see our [generative engine optimization guide](/blog/generative-engine-optimization-guide) for how to improve them.

## A simple weekly routine

1. **Look at the group first.** Count keywords in the top 3, top 10 and top 100 compared with last week.
2. **Check the big movers.** Investigate changes of three or more places that last for at least two checks.
3. **Check the ranking URLs** for unexpected swaps.
4. **Confirm the effect in Search Console.** Did clicks change too? A move from 48 to 35 rarely changes traffic.
5. **Choose one page to improve**, write down the change, and give it two to six weeks.

When a keyword is stuck, a [Keyword Battle](/features/keyword-battle) compares your page with the top three results. If the page does not appear at all, work through [why your page is not ranking](/blog/why-is-my-page-not-ranking).

## Frequently asked questions

### Can I track keyword rankings for free?

Yes. Search Console is free and covers the searches your site already appears for. A free rank tracker plan can add fixed checks for a handful of priority keywords.

### How often should I check keyword rankings?

Weekly is enough for most sites. Check daily for competitive, high-value keywords and for a few weeks after a migration or redesign.

### Why is my keyword missing from Search Console?

Either your result was not seen during that period, or the query was rare or sensitive enough for Google to leave it out. A rank tracker can still check the keyword directly.

### Is average position a good SEO metric?

Only in context. Filter it by country and query, and read it with clicks and impressions. A site-wide average is too blended to guide decisions.

## Start with ten keywords

List the ten searches most likely to bring you a customer, note their positions in Search Console, and check the same list every week. To automate it, the free SEOKaroAI plan tracks 10 keywords weekly for one website, and paid plans add daily checks. [Track your first ten keywords](/signup).
