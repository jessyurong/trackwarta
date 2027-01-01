import { useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { useLiveQuery } from "dexie-react-hooks";
import {
  db, peso, pesoShort, cents, ymd, balance, dueNow, debtRemaining, payBill, payDebt, removeTx,
  importData, nextPayday, defaultPayday, resetAll, upsertBudget, toCsv, downloadFile,
} from "./db";
import { catsFor, colorFor } from "./categories";
import { DailyChart, CategoryDonut } from "./Charts";
import { Modal } from "./Modal";
import { SettingsSection } from "./SettingsSection";
import { CalendarSection } from "./CalendarSection";
import { UpdatePrompt } from "./UpdatePrompt";
import { useAppUpdate } from "./useAppUpdate";
import "./styles.css";

const formatPayday = (s: string) => {
  const d = new Date(`${s}T00:00:00`);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" });
};

function NavIcon({ name }: { name: "Home" | "Add" | "Bills" | "Calendar" | "Settings" | "History" }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.85,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "Home") {
    return (
      <svg {...props}>
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  if (name === "Add") {
    return (
      <svg {...props}>
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  }
  if (name === "Bills") {
    return (
      <svg {...props}>
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-2.5-1.75L14 21l-2-1.75L10 21l-2.5-1.75L5 21V4a1 1 0 0 1 1-1Z" />
        <path d="M9 8.5h6M9 12.5h6" />
      </svg>
    );
  }
  if (name === "Calendar") {
    return (
      <svg {...props}>
        <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
        <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
      </svg>
    );
  }
  if (name === "Settings") {
    return (
      <svg {...props}>
        <path d="M4 7.5h4M12 7.5h8M4 16.5h8M16 16.5h4" />
        <circle cx="10" cy="7.5" r="2" />
        <circle cx="14" cy="16.5" r="2" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

function App() {
  const data = useLiveQuery(async () => ({
    wallets: await db.wallets.toArray(),
    txs: await db.transactions.orderBy("date").reverse().toArray(),
    templates: await db.templates.orderBy("useCount").reverse().toArray(),
    bills: await db.bills.orderBy("dueDate").toArray(),
    debts: await db.debts.orderBy("nextDueDate").toArray(),
    budgets: await db.budgets.toArray(),
  }));

  const [tab, setTab] = useState("Home");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const update = useAppUpdate();

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  function showToast(msg: string) {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }

  function switchTab(nextTab: string) {
    if (nextTab === "Add") {
      setForm({ type: "expense", key: Date.now() });
      setFormError("");
    }
    setTab(nextTab);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => headingRef.current?.focus());
  }
  const [days, setDays] = useState(7);
  const [settingsKey, setSettingsKey] = useState(0);
  const [form, setForm] = useState<any>({ type: "expense", key: 0 });
  const [formError, setFormError] = useState("");
  const [showRecent, setShowRecent] = useState(true);
  const [showBillForm, setShowBillForm] = useState(false);
  const [showDebtForm, setShowDebtForm] = useState(false);
  const [q, setQ] = useState("");
  const [typeF, setTypeF] = useState("all");
  const [walletF, setWalletF] = useState<number | "all">("all");
  const [periodF, setPeriodF] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [payTarget, setPayTarget] = useState<any>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payWallet, setPayWallet] = useState(0);
  const [payError, setPayError] = useState("");

  const [adjustId, setAdjustId] = useState<number | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustError, setAdjustError] = useState("");

  const busyRef = useRef(false);
  const lastSubmitRef = useRef(0);
  const SUBMIT_GUARD_MS = 1200;

  const [payday, setPayday] = useState(() => {
    const s = localStorage.getItem("payday");
    return s ? nextPayday(s) : defaultPayday();
  });

  if (!data) return <p className="loading">Loading…</p>;
  const { wallets, txs, templates, bills, debts, budgets } = data;

  const wName = (id: number) => wallets.find((w) => w.id === id)?.name ?? "?";
  const total = wallets.reduce((s, w) => s + balance(w, txs), 0);
  const open = debts.filter((d) => d.paid < d.total);
  const reserved =
    bills.filter((b) => b.dueDate <= payday).reduce((s, b) => s + b.amount, 0) +
    open.filter((d) => d.nextDueDate <= payday).reduce((s, d) => s + dueNow(d), 0);

  const prefix = ymd().slice(0, 7);
  const monthTxs = txs.filter((t) => t.date.startsWith(prefix));
  const income = monthTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount - (t.fee || 0), 0);
  const expense = monthTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount + (t.fee || 0), 0);
  const net = income - expense;

  const spentByCat = new Map<string, number>();
  for (const t of monthTxs) {
    if (t.type !== "expense") continue;
    spentByCat.set(t.category, (spentByCat.get(t.category) || 0) + t.amount + (t.fee || 0));
  }

  const catSlices = [...spentByCat.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, amount]) => ({ label: label || "Other", amount, color: colorFor(label || "Other") }));

  const dayData = Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - (days - 1 - i));
    const key = ymd(d);
    const items = txs.filter((t) => t.type === "expense" && t.date === key);
    const total = items.reduce((s, t) => s + t.amount + (t.fee || 0), 0);
    const byCat = new Map<string, number>();
    for (const t of items) byCat.set(t.category || "Other", (byCat.get(t.category || "Other") || 0) + t.amount + (t.fee || 0));
    let topCategory = "";
    let topAmt = -1;
    for (const [c, a] of byCat) if (a > topAmt) { topAmt = a; topCategory = c; }
    return {
      key,
      full: d.toLocaleDateString("en-PH", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
      compactDate: d.toLocaleDateString("en-PH", { day: "numeric", month: "short" }),
      short: String(d.getDate()),
      total,
      topCategory,
      count: items.length,
    };
  });
  const maxDay = dayData.reduce((m, d) => (d.total > m.total ? d : m), dayData[0]);

  const today = ymd();
  const visible = txs.filter((t) => {
    const hay = `${t.note} ${t.category} ${t.date} ${wName(t.walletId)} ${t.toWalletId ? wName(t.toWalletId) : ""}`.toLowerCase();
    const okQ = hay.includes(q.trim().toLowerCase());
    const okT = typeF === "all" || t.type === typeF;
    const okW = walletF === "all" || t.walletId === walletF || t.toWalletId === walletF;
    const okP =
      periodF === "all" ||
      (periodF === "month" && t.date.startsWith(prefix)) ||
      (periodF === "year" && t.date.startsWith(today.slice(0, 4))) ||
      (periodF === "30d" && t.date >= ymd(new Date(Date.now() - 29 * 864e5)));
    return okQ && okT && okW && okP;
  });
  const activeFilterCount =
    (typeF !== "all" ? 1 : 0) + (walletF !== "all" ? 1 : 0) + (periodF !== "all" ? 1 : 0);

  const lastBackup = Number(localStorage.getItem("lastBackup") || 0);
  const walletSelect = (name: string, value?: number) => (
    <select name={name} defaultValue={value ?? wallets[0]?.id}>
      {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
    </select>
  );

  const load = (v: any) => {
    setForm({ ...v, key: Date.now() });
    setFormError("");
    setTab("Add");
    window.scrollTo(0, 0);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  async function saveTx(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const now = Date.now();
    if (busyRef.current || now - lastSubmitRef.current < SUBMIT_GUARD_MS) return;
    busyRef.current = true;
    setFormError("");
    try {
      const f = new FormData(e.currentTarget);
      const amount = cents(f.get("amount"));
      const t: any = {
        type: form.type,
        amount,
        walletId: Number(f.get("walletId")),
        category: form.type === "transfer" ? "" : String(f.get("category") || ""),
        note: String(f.get("note") || "").trim(),
        date: String(f.get("date")),
        fee: cents(f.get("fee") || 0),
      };
      if (form.type === "transfer") t.toWalletId = f.get("toWalletId") ? Number(f.get("toWalletId")) : undefined;
      else delete t.toWalletId;

      if (amount <= 0) return setFormError("Enter a valid amount.");
      if (wallets.length === 0) return setFormError("Add a wallet first.");
      if (t.type === "transfer" && t.walletId === t.toWalletId) return setFormError("Choose different wallets.");

      if (form.id) await db.transactions.put({ ...t, id: form.id });
      else await db.transactions.add(t);
      if (form.templateId) await db.templates.where(":id").equals(form.templateId).modify((x: any) => { x.useCount++; });
      if (f.get("asTemplate")) {
        await db.templates.add({ name: t.note || t.category || "Template", amount, category: t.category, walletId: t.walletId, useCount: 0 });
      }
      lastSubmitRef.current = Date.now();
      showToast(form.id ? "Transaction updated" : "Transaction saved");
      setForm({ type: "expense", key: Date.now() });
      setTab("Home");
    } finally {
      busyRef.current = false;
    }
  }

  async function handleRemoveTx(t: any) {
    const msg = t.link ? "Delete this payment? The due date will be restored." : "Delete this transaction?";
    if (!confirm(msg)) return;
    await removeTx(t);
    showToast("Transaction deleted");
  }

  function openPay(kind: "bill" | "debt", item: any) {
    const amt = kind === "bill" ? item.amount : dueNow(item);
    setPayTarget({ kind, item });
    setPayAmount(String((amt / 100).toFixed(2)));
    setPayWallet(wallets[0]?.id ?? 0);
    setPayError("");
  }

  async function submitPay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const now = Date.now();
    if (!payTarget || busyRef.current || now - lastSubmitRef.current < SUBMIT_GUARD_MS) return;
    busyRef.current = true;
    try {
      const amount = cents(payAmount);
      const max = payTarget.kind === "debt" ? Math.max(0, payTarget.item.total - payTarget.item.paid) : Number.POSITIVE_INFINITY;
      if (amount <= 0) return setPayError("Enter a valid amount.");
      if (amount > max) return setPayError(`Exceeds limit. Max is ${peso(max)}.`);
      try {
        if (payTarget.kind === "bill") await payBill(payTarget.item, amount, payWallet);
        else await payDebt(payTarget.item, amount, payWallet);
        lastSubmitRef.current = Date.now();
        setPayTarget(null);
        setPayAmount("");
        setPayError("");
        showToast("Payment saved");
      } catch (err: any) {
        setPayError(err?.message || "Could not save. Check the amount and wallet.");
      }
    } finally {
      busyRef.current = false;
    }
  }

  function openAdjust(id: number) {
    const w = wallets.find((x) => x.id === id);
    if (!w) return;
    setAdjustId(w.id);
    setAdjustAmount(String((balance(w, txs) / 100).toFixed(2)));
    setAdjustError("");
  }

  async function submitAdjust(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const w = wallets.find((x) => x.id === adjustId);
    if (!w) return;
    const next = cents(adjustAmount);
    const current = balance(w, txs);
    if (next < 0) return setAdjustError("Balance cannot be negative.");
    if (next === current) {
      setAdjustId(null);
      setAdjustAmount("");
      return;
    }
    await db.wallets.update(w.id, { initial: w.initial + next - current });
    setAdjustId(null);
    setAdjustAmount("");
    setAdjustError("");
    showToast("Balance updated");
  }

  const txRow = (t: any) => {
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
              {t.date}, {wName(t.walletId)}
              {t.type === "transfer" && ` to ${wName(t.toWalletId)}`}
              {t.fee ? `, fee ${peso(t.fee)}` : ""}
            </small>
          </span>
        </div>
        <span className={t.type}>
          {t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}
          {peso(t.amount)}
        </span>
        {!t.link && <button className="tx-action" onClick={() => load(t)}>Edit</button>}
        {(!t.link || !later) && (
          <button className="tx-action" onClick={() => handleRemoveTx(t)}>Delete</button>
        )}
      </li>
    );
  };

  const dueRow = (kind: "bill" | "debt", x: any) => {
    const date = kind === "bill" ? x.dueDate : x.nextDueDate;
    const amt = kind === "bill" ? x.amount : dueNow(x);
    return (
      <li key={kind + x.id}>
        <div>
          <b>{x.name}</b>
          <small className={date < ymd() ? "expense" : ""}>
            {date < ymd() ? "Overdue, " : "Due "}
            {date}
            {kind === "debt" && `, ${peso(x.total - x.paid)} left`}
          </small>
        </div>
        <span>{peso(amt)}</span>
        <button onClick={() => openPay(kind, x)}>Pay</button>
        <button onClick={() => confirm(`Delete ${x.name}?`) && (kind === "bill" ? db.bills : db.debts).delete(x.id)}>
          Delete
        </button>
      </li>
    );
  };

  const dueList = [
    ...bills.filter((b) => b.dueDate <= payday).map((b) => dueRow("bill", b)),
    ...open.filter((d) => d.nextDueDate <= payday).map((d) => dueRow("debt", d)),
  ];

  const adjustWallet = adjustId != null ? wallets.find((w) => w.id === adjustId) : null;
  const addCats = catsFor(form.type);
  const addCatDefault = addCats.includes(form.category) ? form.category : addCats[0];

  function exportBackup() {
    const backup = { wallets, transactions: txs, templates, bills, debts, budgets };
    downloadFile(`wallet-backup-${ymd()}.json`, JSON.stringify(backup), "application/json");
    localStorage.setItem("lastBackup", String(Date.now()));
  }

  function exportCsv() {
    downloadFile(`wallet-csv-${ymd()}.csv`, "\ufeff" + toCsv(txs, wallets), "text/csv;charset=utf-8;");
  }

  async function handleImportFile(file: File) {
    await importData(file);
    setSettingsKey((k) => k + 1);
  }

  async function handleEraseAll() {
    await resetAll();
    setPayday(defaultPayday());
    setSettingsKey((k) => k + 1);
    setTab("Home");
  }

  function changePayday(v: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    const eff = nextPayday(v);
    setPayday(eff);
    localStorage.setItem("payday", eff);
  }

  async function addWallet(name: string, initial: number) {
    if (wallets.some((w) => w.name.toLowerCase() === name.toLowerCase())) return alert("A wallet with this name already exists.");
    await db.wallets.add({ name, initial });
  }

  async function renameWallet(id: number, name: string) {
    if (wallets.some((w) => w.name.toLowerCase() === name.toLowerCase() && w.id !== id)) {
      return alert("A wallet with this name already exists.");
    }
    await db.wallets.update(id, { name });
  }

  async function deleteWallet(w: any) {
    const used =
      txs.some((t) => t.walletId === w.id || t.toWalletId === w.id) ||
      templates.some((t) => t.walletId === w.id);
    if (used) return alert("This wallet has transactions or templates.");
    await db.wallets.delete(w.id);
  }

  return (
    <main>
      {tab === "Home" ? (
        <header>
          <small>Safe to spend</small>
          <h1 ref={headingRef} tabIndex={-1}>{pesoShort(total - reserved)}</h1>
          <p>Total {pesoShort(total)} · reserved {pesoShort(reserved)}</p>
          <button type="button" className="payday-chip" onClick={() => switchTab("Settings")}>
            Payday {formatPayday(payday)} <span aria-hidden="true">›</span>
          </button>
        </header>
      ) : tab === "Add" ? (
        <header className="compact-header compact-banner">
          <div className="banner-top">
            <h1 ref={headingRef} tabIndex={-1}>Add</h1>
            <div className="banner-safe">
              <small>Safe to spend</small>
              <b>{pesoShort(total - reserved)}</b>
            </div>
          </div>
          <p className="banner-sub">Total {pesoShort(total)} · reserved {pesoShort(reserved)}</p>
        </header>
      ) : (
        <header className="compact-header">
          <h1 ref={headingRef} tabIndex={-1}>
            {tab === "Bills"
              ? "Bills & Debts"
              : tab === "Calendar"
                ? "Calendar"
                : tab === "Settings"
                  ? "Settings"
                  : "History"}
          </h1>
        </header>
      )}

      {(tab === "Home" || tab === "Settings") && txs.length > 0 && Date.now() - lastBackup > 7 * 864e5 && (
        <button className="warn" onClick={exportBackup}>Back up your data now, tap here</button>
      )}

      {tab === "Home" && (
        <>
          {wallets.length === 0 ? (
            <section className="card onboarding">
              <h2>Welcome!</h2>
              <p className="muted small">Wala ka pang wallet. Magdagdag ng unang wallet mo para makapagsimula.</p>
              <button className="primary wide" onClick={() => switchTab("Settings")}>
                Add your first wallet
              </button>
            </section>
          ) : (
            <>
              <div className="grid">
                {wallets.map((w) => (
                  <button key={w.id} onClick={() => openAdjust(w.id)}>
                    <small>{w.name}</small>
                    <b>{pesoShort(balance(w, txs))}</b>
                  </button>
                ))}
              </div>
              <p className="muted small wallet-hint">Tap a wallet to adjust its balance.</p>
            </>
          )}

          {txs.length > 0 && (
            <div className="stats">
              <div><small>In</small><b>{pesoShort(income)}</b></div>
              <div><small>Out</small><b>{pesoShort(expense)}</b></div>
              <div><small>Net</small><b className={net > 0 ? "income" : net < 0 ? "expense" : ""}>{pesoShort(net)}</b></div>
            </div>
          )}

          {dueList.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>Due soon</h2>
                <span className="muted">before payday</span>
              </div>
              <ul>{dueList}</ul>
            </section>
          )}

          {txs.length > 0 && (
            <section className="card" id="analytics-card">
              <div className="card-head">
                <h2>Analytics</h2>
              </div>
              <div className="top-day">
                <span className="tag">Top day</span>
                {maxDay.total > 0 ? (
                  <>
                    <b>{pesoShort(maxDay.total)}</b>
                    <small title={maxDay.full}>
                      {maxDay.compactDate} · {maxDay.topCategory || "None"} · {maxDay.count}{" "}
                      {maxDay.count === 1 ? "tx" : "txs"}
                    </small>
                  </>
                ) : (
                  <>
                    <b>None</b>
                    <small>No spending in the period.</small>
                  </>
                )}
              </div>
              <DailyChart data={dayData} days={days} onDaysChange={setDays} format={pesoShort} />
              <h3>By category</h3>
              {catSlices.length ? <CategoryDonut slices={catSlices} total={expense} format={pesoShort} /> : <p className="empty">No spending this month.</p>}
            </section>
          )}

          <div className="section-head">
            <h2>Recent</h2>
            {txs.length > 0 && (
              <button
                type="button"
                className="text-btn"
                onClick={() => setShowRecent((v) => !v)}
                aria-expanded={showRecent}
                aria-controls="recent-list"
              >
                {showRecent ? "Hide" : "Show"}
              </button>
            )}
          </div>
          {(showRecent || txs.length === 0) && (
            <ul id="recent-list">
              {txs.length ? txs.slice(0, 5).map(txRow) : <li className="empty">No transactions yet. Tap Add to start.</li>}
            </ul>
          )}
        </>
      )}

      {tab === "Add" && (
        <>
          {templates.length > 0 && (
            <div className="chips">
              {templates.map((t) => (
                <span key={t.id}>
                  <button
                    onClick={() =>
                      load({ type: "expense", templateId: t.id, amount: t.amount, category: t.category, walletId: t.walletId, note: t.name })
                    }
                  >
                    {t.name}
                  </button>
                  <button
                    aria-label={`Delete ${t.name}`}
                    onClick={() => confirm(`Delete template ${t.name}?`) && db.templates.delete(t.id)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {form.id && (
            <div className="edit-banner" role="status">
              <span>
                Editing: {form.note || form.category || "Transaction"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setForm({ type: "expense", key: Date.now() });
                  setFormError("");
                }}
              >
                Cancel
              </button>
            </div>
          )}

          {wallets.length === 0 ? (
            <p className="warn">No wallets yet. Add one in Settings.</p>
          ) : (
            <form key={form.key} onSubmit={saveTx}>
              <div className="form-seg" role="group" aria-label="Transaction type">
                {(["expense", "income", "transfer"] as const).map((t) => (
                  <button
                    type="button"
                    key={t}
                    data-type={t}
                    aria-pressed={form.type === t}
                    className={form.type === t ? "on" : ""}
                    onClick={() => {
                      setForm({ ...form, type: t, category: undefined });
                      setFormError("");
                    }}
                  >
                    {t === "expense" ? "Expense" : t === "income" ? "Income" : "Transfer"}
                  </button>
                ))}
              </div>

              <input
                name="amount"
                inputMode="decimal"
                placeholder="Amount (₱)"
                aria-label="Amount"
                required
                defaultValue={form.amount ? form.amount / 100 : ""}
              />

              {walletSelect("walletId", form.walletId)}

              {form.type === "transfer" ? (
                <label>To {walletSelect("toWalletId", form.toWalletId ?? wallets[1]?.id)}</label>
              ) : (
                <select name="category" key={form.type} defaultValue={addCatDefault} aria-label="Category">
                  {addCats.map((c) => <option key={c}>{c}</option>)}
                </select>
              )}

              <input name="note" placeholder="Name or note" defaultValue={form.note} />
              <input name="fee" inputMode="decimal" placeholder="Fee (optional)" defaultValue={form.fee ? form.fee / 100 : ""} />
              <input name="date" type="date" required defaultValue={form.date || ymd()} />

              {form.type === "expense" && !form.id && (
                <label>
                  <input type="checkbox" name="asTemplate" /> Save as template
                </label>
              )}

              {formError && (
                <small className="field-error" role="alert">
                  {formError}
                </small>
              )}

              <button className="primary">{form.id ? "Update" : "Save"}</button>
            </form>
          )}
        </>
      )}

      {tab === "Bills" && (
        <>
          <h2>Bills</h2>
          <ul>{bills.map((b) => dueRow("bill", b))}</ul>
          <button
            type="button"
            className="add-toggle"
            onClick={() => setShowBillForm((v) => !v)}
            aria-expanded={showBillForm}
          >
            {showBillForm ? "Cancel" : "＋ Add bill"}
          </button>
          {showBillForm && (
            <form
              className="add-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const formEl = e.currentTarget;
                const f = new FormData(formEl);
                if (cents(f.get("amount")) <= 0) return showToast("Enter a positive amount.");
                await db.bills.add({
                  name: String(f.get("name")).trim(),
                  amount: cents(f.get("amount")),
                  dueDate: String(f.get("due")),
                  day: Number(String(f.get("due")).slice(8)),
                });
                formEl.reset();
                setShowBillForm(false);
                showToast("Bill added");
              }}
            >
              <input name="name" placeholder="Bill, e.g. Internet" required />
              <input name="amount" inputMode="decimal" placeholder="Monthly amount" required />
              <label>
                Next due date <input name="due" type="date" required />
              </label>
              <button className="primary">Add bill</button>
            </form>
          )}

          <h2>Debts / installments</h2>
          <ul>{open.map((d) => dueRow("debt", d))}</ul>
          <button
            type="button"
            className="add-toggle"
            onClick={() => setShowDebtForm((v) => !v)}
            aria-expanded={showDebtForm}
          >
            {showDebtForm ? "Cancel" : "＋ Add debt"}
          </button>
          {showDebtForm && (
            <form
              className="add-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const formEl = e.currentTarget;
                const f = new FormData(formEl);
                if (cents(f.get("total")) <= 0 || cents(f.get("monthly")) <= 0) {
                  return showToast("Enter positive amounts.");
                }
                await db.debts.add({
                  name: String(f.get("name")).trim(),
                  total: cents(f.get("total")),
                  monthly: cents(f.get("monthly")),
                  paid: 0,
                  cyc: 0,
                  nextDueDate: String(f.get("due")),
                  day: Number(String(f.get("due")).slice(8)),
                });
                formEl.reset();
                setShowDebtForm(false);
                showToast("Debt added");
              }}
            >
              <input name="name" placeholder="e.g. Credit card" required />
              <input name="total" inputMode="decimal" placeholder="Total debt" required />
              <input name="monthly" inputMode="decimal" placeholder="Monthly payment" required />
              <label>
                Next due date <input name="due" type="date" required />
              </label>
              <button className="primary">Add debt</button>
            </form>
          )}
        </>
      )}

      {tab === "Calendar" && (
        <CalendarSection
          txs={txs}
          bills={bills}
          debts={open}
          wallets={wallets}
          payday={payday}
          onPay={openPay}
          onEditTx={load}
          onDeleteTx={handleRemoveTx}
        />
      )}

      {tab === "Settings" && (
        <SettingsSection
          key={settingsKey}
          wallets={wallets}
          txs={txs}
          templates={templates}
          budgets={budgets}
          spentByCat={spentByCat}
          payday={payday}
          onPaydayChange={changePayday}
          onAddWallet={addWallet}
          onRenameWallet={renameWallet}
          onDeleteWallet={deleteWallet}
          onSaveBudget={async (category, amount) => {
            if (amount <= 0) return alert("Enter a positive amount.");
            await upsertBudget(category, amount);
          }}
          onDeleteBudget={(id) => db.budgets.delete(id)}
          onExportJson={exportBackup}
          onExportCsv={exportCsv}
          onImportFile={handleImportFile}
          onEraseAll={handleEraseAll}
          onCheckForUpdates={update.checkForUpdates}
        />
      )}

      {tab === "History" && (
        <>
          <div className="card">
            <input placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search transactions" />
            <div className="filter-bar">
              <button
                type="button"
                className="filter-toggle"
                onClick={() => setFiltersOpen((v) => !v)}
                aria-expanded={filtersOpen}
              >
                Filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ""}
              </button>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    setTypeF("all");
                    setWalletF("all");
                    setPeriodF("all");
                  }}
                >
                  Clear
                </button>
              )}
              <span className="muted small filter-count">
                {visible.length} {visible.length === 1 ? "transaction" : "transactions"}
              </span>
            </div>
            {filtersOpen && (
              <div className="row filter-row">
                <select value={typeF} onChange={(e) => setTypeF(e.target.value)} aria-label="Type">
                  <option value="all">All types</option>
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                  <option value="transfer">Transfer</option>
                </select>
                <select
                  value={walletF}
                  onChange={(e) => setWalletF(e.target.value === "all" ? "all" : Number(e.target.value))}
                  aria-label="Wallet"
                >
                  <option value="all">All wallets</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <select value={periodF} onChange={(e) => setPeriodF(e.target.value)} aria-label="Period">
                  <option value="all">All time</option>
                  <option value="month">This month</option>
                  <option value="30d">Last 30 days</option>
                  <option value="year">This year</option>
                </select>
              </div>
            )}
          </div>
          <ul>{visible.length ? visible.map(txRow) : <li className="empty">No matching transactions.</li>}</ul>
        </>
      )}

      <nav>
        {(["Home", "Add", "Bills", "Calendar", "History", "Settings"] as const).map((id) => (
          <button
            key={id}
            aria-current={tab === id}
            onClick={() => switchTab(id)}
          >
            <span className="nav-ico" aria-hidden="true">
              <NavIcon name={id} />
            </span>
            <span>{id}</span>
          </button>
        ))}
      </nav>

      {payTarget && wallets.length > 0 && (
        <Modal
          title={payTarget.kind === "bill" ? `Pay bill: ${payTarget.item.name}` : `Pay debt: ${payTarget.item.name}`}
          onClose={() => {
            setPayTarget(null);
            setPayError("");
          }}
        >
          {payTarget.kind === "debt" && (
            <p className="muted">
              Remaining: {peso(payTarget.item.total - payTarget.item.paid)} · Due now:{" "}
              {peso(debtRemaining(payTarget.item))} · Monthly payment: {peso(payTarget.item.monthly)}
            </p>
          )}
          <form onSubmit={submitPay}>
            <label>
              Payment amount
              <input
                autoFocus
                inputMode="decimal"
                placeholder="Amount"
                value={payAmount}
                onChange={(e) => {
                  setPayAmount(e.target.value);
                  setPayError("");
                }}
                required
              />
            </label>
            <select value={payWallet} onChange={(e) => setPayWallet(Number(e.target.value))}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
            {payError && <small className="expense">{payError}</small>}
            <div className="row">
              <button className="primary">Save payment</button>
              <button type="button" onClick={() => { setPayTarget(null); setPayError(""); }}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      {adjustWallet && (
        <Modal title="Adjust balance" onClose={() => { setAdjustId(null); setAdjustError(""); }}>
          <form onSubmit={submitAdjust}>
            <p className="muted">
              {adjustWallet.name}: current {peso(balance(adjustWallet, txs))}. Enter the actual balance now.
            </p>
            <input
              inputMode="decimal"
              placeholder="New balance"
              value={adjustAmount}
              onChange={(e) => {
                setAdjustAmount(e.target.value);
                setAdjustError("");
              }}
              required
            />
            {adjustError && <small className="expense">{adjustError}</small>}
            <div className="row">
              <button className="primary">Save</button>
              <button type="button" onClick={() => { setAdjustId(null); setAdjustError(""); }}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}

      <UpdatePrompt update={update} />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      )}
    </main>
  );
}

navigator.storage?.persist?.();
createRoot(document.getElementById("root")!).render(<App />);