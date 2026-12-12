import { MarketPage, marketMetadata } from "@/components/market-page";
import { marketBySlug } from "@/lib/content/markets";

const m = marketBySlug("us")!;
export const metadata = marketMetadata(m);

export default function Page() {
  return <MarketPage m={m} />;
}
