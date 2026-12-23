import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { activityPage, KEEP_DAYS } from "@/lib/activity";
import { Icon } from "@/components/icons";
import { Card } from "@/components/ui";

export const metadata = { title: "Activity" };
const PAGE = 50;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const user = await requireUser();
  const before = Number((await searchParams).before) || 0;
  const rows = await activityPage(user.id, before, PAGE + 1);
  const shown = rows.slice(0, PAGE);
  const days = new Map<string, typeof rows>();
  for (const r of shown) {
    const day = r.createdAt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    days.set(day, [...(days.get(day) ?? []), r]);
  }
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-semibold tracking-[-0.02em]">Activity</h1>
        <p className="muted mt-1 text-[13.5px]">What happened in your account in the last {KEEP_DAYS} days. Times are in UTC.</p></div>
      {shown.length === 0 && <Card><p className="muted text-[14px]">{before ? "No older activity." : "Nothing here yet. Reports, changes and settings you save from now on are listed here."}</p></Card>}
      {[...days].map(([day, list]) => (
        <Card key={day} title={day}>
          <ul className="-my-2">{list.map((r) => (
            <li key={r.id} className="flex items-start gap-3 border-b line py-2.5 text-[13.5px] last:border-0">
              <Icon name={r.icon} size={16} className="mt-0.5 shrink-0 text-brand-500" />
              <span className="min-w-0 flex-1 break-words">{r.link ? <Link href={r.link} className="hover:text-brand-500">{r.title}</Link> : r.title}</span>
              <time className="muted shrink-0 text-[12.5px]" dateTime={r.createdAt.toISOString()}>{r.createdAt.toISOString().slice(11, 16)}</time>
            </li>
          ))}</ul>
        </Card>
      ))}
      <div className="flex gap-2">
        {before > 0 && <Link href="/app/activity" className="btn">Newest</Link>}
        {rows.length > PAGE && <Link href={`/app/activity?before=${shown[PAGE - 1].id}`} className="btn">Older</Link>}
      </div>
    </div>
  );
}
