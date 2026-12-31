export type DayPoint = {
  key: string;
  full: string;
  short: string;
  total: number;
  topCategory: string;
  count: number;
};

export type CategorySlice = {
  label: string;
  amount: number;
  color: string;
};

export function DailyChart({
  data,
  days,
  onDaysChange,
  format,
}: {
  data: DayPoint[];
  days: number;
  onDaysChange: (n: number) => void;
  format: (n: number) => string;
}) {
  const max = data.reduce((m, d) => (d.total > m.total ? d : m), data[0]);
  const maxTotal = Math.max(1, max.total);

  return (
    <>
      <div className="chart-head">
        <h3>Daily spending</h3>
        <div className="seg" role="group" aria-label="Timeframe">
          <button className={days === 7 ? "on" : ""} onClick={() => onDaysChange(7)}>7 d</button>
          <button className={days === 30 ? "on" : ""} onClick={() => onDaysChange(30)}>30 d</button>
        </div>
      </div>

      {max.total <= 0 ? (
        <p className="chart-empty">No spending in the selected period.</p>
      ) : (
        <div
          className="chart"
          role="img"
          aria-label={`Daily spending. Highest ${format(max.total)} on ${max.full}.`}
        >
          {data.map((d) => {
            const pct = Math.max(d.total > 0 ? 2 : 0, Math.round((d.total / maxTotal) * 100));
            const isMax = d.key === max.key && max.total > 0;
            return (
              <div key={d.key} className={`col${isMax ? " is-max" : ""}`} title={`${d.full}: ${format(d.total)}`}>
                <div className="col-track">
                  <i style={{ height: `${pct}%`, background: isMax ? "#e8b84a" : "#0f4c3a" }} />
                </div>
                <small>{d.short}</small>
              </div>
            );
          })}
        </div>
      )}

      <p className="chart-legend">
        {max.total > 0 ? (
          <>
            Highest: <b>{max.full}</b>: {format(max.total)}
            {max.topCategory ? ` · ${max.topCategory}` : ""} · {max.count}{" "}
            {max.count === 1 ? "transaction" : "transactions"}
          </>
        ) : (
          <>No spending in the selected period.</>
        )}
      </p>
    </>
  );
}

export function CategoryDonut({
  slices,
  total,
  format,
}: {
  slices: CategorySlice[];
  total: number;
  format: (n: number) => string;
}) {
  if (total <= 0) return <p className="chart-empty">No spending this month.</p>;

  let acc = 0;
  const stops = slices.map((s) => {
    const start = acc;
    acc += s.amount;
    return `${s.color} ${(start / total) * 360}deg ${(acc / total) * 360}deg`;
  });

  return (
    <div className="donut-row">
      <div
        className="donut"
        style={{ background: `conic-gradient(${stops.join(",")})` }}
        role="img"
        aria-label={`Spending by category. Total ${format(total)}.`}
      >
        <div className="donut-center">
          <small>This month</small>
          <b>{format(total)}</b>
        </div>
      </div>
      <ul className="donut-legend">
        {slices.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} />
            <span className="dn-label">{s.label}</span>
            <b>{format(s.amount)}</b>
            <em>{Math.round((s.amount / total) * 100)}%</em>
          </li>
        ))}
      </ul>
    </div>
  );
}