import { useMemo, useState } from "react";
import { colorFor } from "./categories";
import { dueNow, peso, ymd } from "./db";

type FilterKind = "all" | "expense" | "income" | "transfer" | "due";

type Props = {
  txs: any[];
  bills: any[];
  debts: any[];
  wallets: any[];
  payday: string;
  onPay: (kind: "bill" | "debt", item: any) => void;
  onEditTx: (tx: any) => void;
  onDeleteTx: (tx: any) => void;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const FILTERS: { id: FilterKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "expense", label: "Expenses" },
  { id: "income", label: "Income" },
  { id: "transfer", label: "Transfers" },
  { id: "due", label: "Due dates" },
];

function formatDayHeading(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMonthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString("en-PH", {
    month: "long",
    year: "numeric",
  });
}

export function CalendarSection({
  txs,
  bills,
  debts,
  wallets,
  payday,
  onPay,
  onEditTx,
  onDeleteTx,
}: Props) {
  const today = ymd();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(today);
  const [filter, setFilter] = useState<FilterKind>("all");
  const [walletFilter, setWalletFilter] = useState<number | "all">("all");

  const wName = (id: number) => wallets.find((w) => w.id === id)?.name ?? "?";

  const filteredTxs = useMemo(() => {
    if (filter === "due") return [];
    return txs.filter((t) => {
      const okType = filter === "all" || t.type === filter;
      const okWallet =
        walletFilter === "all" || t.walletId === walletFilter || t.toWalletId === walletFilter;
      return okType && okWallet;
    });
  }, [txs, filter, walletFilter]);

  const showDue = (filter === "all" || filter === "due") && walletFilter === "all";

  const dayMap = useMemo(() => {
    const map = new Map<
      string,
      {
        expense: boolean;
        income: boolean;
        transfer: boolean;
        due: boolean;
        txs: any[];
        dues: { kind: "bill" | "debt"; item: any; amount: number }[];
      }
    >();

    const ensure = (date: string) => {
      let entry = map.get(date);
      if (!entry) {
        entry = { expense: false, income: false, transfer: false, due: false, txs: [], dues: [] };
        map.set(date, entry);
      }
      return entry;
    };

    for (const t of filteredTxs) {
      const entry = ensure(t.date);
      entry.txs.push(t);
      if (t.type === "expense") entry.expense = true;
      else if (t.type === "income") entry.income = true;
      else if (t.type === "transfer") entry.transfer = true;
    }

    if (showDue) {
      for (const b of bills) {
        const entry = ensure(b.dueDate);
        entry.due = true;
        entry.dues.push({ kind: "bill", item: b, amount: b.amount });
      }
      for (const d of debts) {
        const entry = ensure(d.nextDueDate);
        entry.due = true;
        entry.dues.push({ kind: "debt", item: d, amount: dueNow(d) });
      }
    }

    return map;
  }, [filteredTxs, bills, debts, showDue]);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const items: ({ day: number; key: string } | null)[] = [];
    for (let i = 0; i < firstDay; i++) items.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      items.push({ day, key });
    }
    return items;
  }, [viewYear, viewMonth]);

  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth();

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function goToday() {
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(today);
  }

  const selectedEntry = dayMap.get(selectedDate);
  const selectedTxs = selectedEntry?.txs ?? [];
  const selectedDues = selectedEntry?.dues ?? [];
  const isPayday = showDue && selectedDate === payday;

  const dayExpense = selectedTxs
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount + (t.fee || 0), 0);
  const dayIncome = selectedTxs
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount - (t.fee || 0), 0);

  return (
    <>
      <section className="card">
        <div className="cal-head">
          <button
            type="button"
            className="cal-nav"
            onClick={prevMonth}
            aria-label="Previous month"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <div className="cal-title">
            <h2>{formatMonthLabel(viewYear, viewMonth)}</h2>
            {!isCurrentMonth && (
              <button type="button" className="cal-today-btn" onClick={goToday}>
                Today
              </button>
            )}
          </div>
          <button
            type="button"
            className="cal-nav"
            onClick={nextMonth}
            aria-label="Next month"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        <div className="cal-filters" role="group" aria-label="Calendar filter">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={filter === f.id ? "on" : ""}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filter !== "due" && wallets.length > 0 && (
          <select
            className="cal-wallet"
            value={walletFilter}
            onChange={(e) =>
              setWalletFilter(e.target.value === "all" ? "all" : Number(e.target.value))
            }
            aria-label="Filter by wallet"
          >
            <option value="all">All wallets</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        )}

        <div className="cal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div className="cal-grid" role="grid" aria-label={formatMonthLabel(viewYear, viewMonth)}>
          {cells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="cal-empty" aria-hidden="true" />;
            const info = dayMap.get(cell.key);
            const isSelected = cell.key === selectedDate;
            const isToday = cell.key === today;
            const isPay = showDue && cell.key === payday;
            return (
              <button
                key={cell.key}
                type="button"
                className={`cal-day${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}`}
                onClick={() => setSelectedDate(cell.key)}
                aria-label={formatDayHeading(cell.key)}
                aria-pressed={isSelected}
              >
                <span>{cell.day}</span>
                <span className="cal-dots" aria-hidden="true">
                  {info?.expense && <i className="dot-expense" />}
                  {info?.income && <i className="dot-income" />}
                  {info?.transfer && <i className="dot-transfer" />}
                  {(info?.due || isPay) && <i className="dot-due" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cal-legend">
          {(filter === "all" || filter === "expense") && (
            <span><i className="dot-expense" /> Expense</span>
          )}
          {(filter === "all" || filter === "income") && (
            <span><i className="dot-income" /> Income</span>
          )}
          {(filter === "all" || filter === "transfer") && (
            <span><i className="dot-transfer" /> Transfer</span>
          )}
          {showDue && (
            <span><i className="dot-due" /> Due / Payday</span>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{formatDayHeading(selectedDate)}</h2>
          <span className="muted small">
            {dayIncome > 0 && `+${peso(dayIncome)}`}
            {dayIncome > 0 && dayExpense > 0 && " · "}
            {dayExpense > 0 && `−${peso(dayExpense)}`}
          </span>
        </div>

        {isPayday && (
          <div className="cal-payday">
            <b>Next payday</b>
            <span className="muted small">Bills and debts before this date are reserved.</span>
          </div>
        )}

        {selectedDues.length > 0 && (
          <div className="cal-group">
            <h3>Due dates</h3>
            <ul>
              {selectedDues.map(({ kind, item, amount }) => {
                const overdue = selectedDate < today;
                return (
                  <li key={`${kind}-${item.id}`}>
                    <div>
                      <b>{item.name}</b>
                      <small className={overdue ? "expense" : "muted"}>
                        {overdue ? "Overdue" : kind === "bill" ? "Bill due" : "Debt due"}
                        {kind === "debt" && `, ${peso(item.total - item.paid)} left`}
                      </small>
                    </div>
                    <span>{peso(amount)}</span>
                    <button type="button" onClick={() => onPay(kind, item)}>
                      Pay
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {selectedTxs.length > 0 && (
          <div className="cal-group">
            <h3>Transactions</h3>
            <ul>
              {selectedTxs.map((t) => {
                const later = t.link
                  ? txs.some((x) => x.link?.kind === t.link.kind && x.link.id === t.link.id && x.id > t.id)
                  : false;
                const dot = t.type === "transfer" ? "#7d8c87" : colorFor(t.category || "Other");
                return (
                  <li key={t.id}>
                    <div className="tx-main">
                      <i className="cat-dot" style={{ background: dot }} />
                      <span className="tx-text">
                        <b>{t.note || t.category || "Transfer"}</b>
                        <small>
                          {wName(t.walletId)}
                          {t.type === "transfer" && ` to ${wName(t.toWalletId)}`}
                          {t.fee ? `, fee ${peso(t.fee)}` : ""}
                        </small>
                      </span>
                    </div>
                    <span className={t.type}>
                      {t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}
                      {peso(t.amount)}
                    </span>
                    {!t.link && (
                      <button type="button" onClick={() => onEditTx(t)}>
                        Edit
                      </button>
                    )}
                    {(!t.link || !later) && (
                      <button type="button" onClick={() => onDeleteTx(t)}>
                        Delete
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {selectedDues.length === 0 && selectedTxs.length === 0 && !isPayday && (
          <p className="empty">No transactions or due dates on this day for this filter.</p>
        )}
      </section>
    </>
  );
}
