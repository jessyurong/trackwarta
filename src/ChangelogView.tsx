import { formatReleaseDate, type ChangelogEntry } from "./changelog";

export function ChangelogList({ entries }: { entries: ChangelogEntry[] }) {
  if (!entries.length) return <p className="empty">No release notes yet.</p>;
  return (
    <div className="changelog">
      {entries.map((entry) => (
        <section key={entry.version} className="changelog-entry">
          <div className="changelog-head">
            <b>v{entry.version}</b>
            {entry.date && <small className="muted">{formatReleaseDate(entry.date)}</small>}
          </div>
          <p className="changelog-title">{entry.title}</p>
          <ul>
            {entry.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
