import { currentUser } from "@/lib/auth";
import { invoiceUrl } from "@/lib/billing/manage";

export const dynamic = "force-dynamic";

/** Download a PDF invoice: customers their own, admins any. */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const admin = user.role === "admin";
  if (!admin && !user.paddleCustomerId) return new Response("Not found", { status: 404 });
  const url = await invoiceUrl(new URL(req.url).searchParams.get("id") ?? "", admin ? null : user.paddleCustomerId).catch(() => null);
  return url ? Response.redirect(url, 302) : new Response("This invoice is not available. Please try again later.", { status: 404 });
}
