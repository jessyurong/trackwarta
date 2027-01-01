import raw from "./changelog.json";

export type ChangelogEntry = {
  version: string;
  date?: string;
  title: string;
  changes: string[];
};

export const CHANGELOG: ChangelogEntry[] = raw as ChangelogEntry[];
export const APP_VERSION = CHANGELOG[0]?.version ?? "0.0.0";

function cmp(a: string, b: string) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

export const isNewer = (version: string, than: string) => cmp(version, than) > 0;

/** Entries na mas bago kaysa sa binigay na version, newest first. */
export const changesSince = (version: string, list: ChangelogEntry[] = CHANGELOG) =>
  list.filter((e) => isNewer(e.version, version));

export function formatReleaseDate(date?: string) {
  if (!date) return "";
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? date
    : d.toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" });
}
