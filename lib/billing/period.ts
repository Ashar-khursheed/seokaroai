/** Reporting period from the address bar: a preset or two days. Always valid, at most two years. */
export function period(o: { range?: string; from?: string; to?: string }) {
  const DAY = 864e5, iso = (t: number) => new Date(t).toISOString().slice(0, 10), now = Date.now(), today = iso(now);
  const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  if (o.range === "custom" && ok(o.from) && ok(o.to)) {
    const [a, b] = [o.from!, o.to!].sort();
    const to = b > today ? today : b;
    const from = a > to ? to : a;
    return { from: Date.parse(to) - Date.parse(from) > 731 * DAY ? iso(Date.parse(to) - 731 * DAY) : from, to, preset: "custom" };
  }
  if (o.range === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today, preset: "year" };
  const days = ["90", "365"].includes(o.range ?? "") ? Number(o.range) : 30;
  return { from: iso(now - (days - 1) * DAY), to: today, preset: String(days) };
}
