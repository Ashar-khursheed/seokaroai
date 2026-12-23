export type ConnectorKind = "wordpress" | "shopify" | "github" | "local" | "folder";

/** A piece of CMS content the AI may propose changes to. `fields` holds the current values. */
export interface ContentItem {
  type: string; // page | post | product | collection | image | media
  id: string; // driver-specific id, e.g. "page:12" or "image:123:456"
  label: string;
  url?: string;
  fields: Record<string, string>;
  editable: string[]; // field names the driver can write
  html?: string; // the full body as stored, for fixes that add text to the end
}

export interface TestResult { ok: boolean; message: string }

export interface CmsDriver {
  kind: "wordpress" | "shopify";
  test(cfg: Record<string, string>, secret: string): Promise<TestResult>;
  listContent(cfg: Record<string, string>, secret: string, limit: number): Promise<ContentItem[]>;
  /** The item behind one public address, or null when this CMS connection cannot edit that page. */
  findByUrl(cfg: Record<string, string>, secret: string, url: string): Promise<ContentItem | null>;
  /** `expect`: the body this change was made from. It is not written when someone edited the page since. */
  apply(cfg: Record<string, string>, secret: string, resourceId: string, field: string, value: string, expect?: string): Promise<void>;
}

/** Same text, whatever the CMS did to spaces and line ends. */
export const sameBody = (a: string, b: string) => a.replace(/\s+/g, "") === b.replace(/\s+/g, "");
export const EDITED = "Someone edited this page after the change was prepared. Start the fix again so nothing gets lost.";

export interface ChangedFile { path: string; content: string | null } // null = deleted

export interface CodeDriver {
  kind: "github" | "folder";
  test(cfg: Record<string, string>, secret: string): Promise<TestResult>;
  /** Copy the code into `dest` (a folder that does not exist yet). */
  fetchCode(cfg: Record<string, string>, secret: string, dest: string): Promise<void>;
}

export const CONNECTOR_INFO: Record<ConnectorKind, { label: string; blurb: string }> = {
  wordpress: { label: "WordPress", blurb: "Fix titles, excerpts and image alt text through the WordPress REST API (Application Password)." },
  shopify: { label: "Shopify", blurb: "Fix product titles, SEO titles, meta descriptions and image alt text through the Admin API." },
  github: { label: "GitHub repository", blurb: "AI edits the code (meta tags, canonicals, sitemap, schema, alt text) and opens a pull request for you to review." },
  local: { label: "Computer folder", blurb: "Pick your website folder in the browser (Chrome or Edge). AI fixes a copy; you review the diff and the browser writes approved changes back, with a backup." },
  folder: { label: "Server folder", blurb: "Self-hosted only: AI edits a copy of a folder on this server; you review the diff and apply it with a backup." },
};
