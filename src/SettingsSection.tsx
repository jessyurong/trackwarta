import { useState, type FormEvent, type ChangeEvent } from "react";
import { EXPENSE_CATS } from "./categories";
import { APP_VERSION, CHANGELOG } from "./changelog";
import { ChangelogList } from "./ChangelogView";
import { balance, cents, peso } from "./db";

type Props = {
  wallets: any[];
  txs: any[];
  templates: any[];
  budgets: any[];
  spentByCat: Map<string, number>;
  payday: string;
  onPaydayChange: (v: string) => void;
  onAddWallet: (name: string, initial: number) => Promise<void>;
  onRenameWallet: (id: number, name: string) => Promise<void>;
  onDeleteWallet: (w: any) => Promise<void>;
  onSaveBudget: (category: string, amount: number) => Promise<void>;
  onDeleteBudget: (id: number) => Promise<void>;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportFile: (file: File) => Promise<void>;
  onEraseAll: () => Promise<void>;
  onCheckForUpdates: () => Promise<"update" | "current" | "error">;
};

type SectionKey = "payday" | "wallets" | "budgets" | "data" | "about";

export function SettingsSection(props: Props) {
  const { wallets, txs, templates, budgets, spentByCat, payday, onPaydayChange, onAddWallet, onRenameWallet, onDeleteWallet, onSaveBudget, onDeleteBudget, onExportJson, onExportCsv, onImportFile, onEraseAll, onCheckForUpdates } = props;

  const [open, setOpen] = useState<SectionKey | null>(() => (wallets.length === 0 ? "wallets" : "payday"));
  const toggleSection = (key: SectionKey) => setOpen((cur) => (cur === key ? null : key));

  const [newName, setNewName] = useState("");
  const [newInitial, setNewInitial] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [renameName, setRenameName] = useState("");
  const [bCat, setBCat] = useState(EXPENSE_CATS[0]);
  const [bAmount, setBAmount] = useState("");
  const [confirmErase, setConfirmErase] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkMsg, setCheckMsg] = useState("");

  async function checkUpdates() {
    if (checking) return;
    setChecking(true);
    setCheckMsg("Checking for updates…");
    const result = await onCheckForUpdates();
    setChecking(false);
    setCheckMsg(
      result === "update"
        ? "Update available. Review the changes to update."
        : result === "current"
          ? `You're on the latest version (v${APP_VERSION}).`
          : "Couldn't check for updates. You may be offline."
    );
  }

  const used = (w: any) =>
    txs.some((t: any) => t.walletId === w.id || t.toWalletId === w.id) ||
    templates.some((t: any) => t.walletId === w.id);

  const budgetRows = budgets
    .map((b: any) => ({ ...b, spent: spentByCat.get(b.category) || 0 }))
    .sort((a: any, b: any) => a.category.localeCompare(b.category));
  const totalBudget = budgets.reduce((s: number, b: any) => s + b.amount, 0);
  const spentBudget = budgetRows.reduce((s: number, b: any) => s + b.spent, 0);

  async function addWallet(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return alert("Enter a name.");
    if (wallets.some((w: any) => w.name.toLowerCase() === name.toLowerCase())) {
      return alert("A wallet with this name already exists.");
    }
    await onAddWallet(name, cents(newInitial));
    setNewName("");
    setNewInitial("");
  }

  async function saveRename(e: FormEvent) {
    e.preventDefault();
    const name = renameName.trim();
    if (!name) return alert("Enter a name.");
    if (wallets.some((w: any) => w.name.toLowerCase() === name.toLowerCase() && w.id !== renaming)) {
      return alert("A wallet with this name already exists.");
    }
    if (renaming === null) return;
    await onRenameWallet(renaming, name);
    setRenaming(null);
  }

  async function deleteWallet(w: any) {
    if (used(w)) return alert("This wallet has transactions or templates.");
    if (!confirm(`Delete ${w.name}? This cannot be undone.`)) return;
    await onDeleteWallet(w);
  }

  async function saveBudget(e: FormEvent) {
    e.preventDefault();
    const amount = cents(bAmount);
    if (amount <= 0) return alert("Enter a positive amount.");
    await onSaveBudget(bCat, amount);
    setBAmount("");
  }

  async function deleteBudget(b: any) {
    if (!confirm(`Remove the ${b.category} budget?`)) return;
    await onDeleteBudget(b.id);
  }

  async function onImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (confirm("This will replace all current data with this file. Continue?")) {
      try {
        await onImportFile(file);
      } catch (err: any) {
        alert("Import failed: " + err.message);
      }
    }
    e.target.value = "";
  }

  async function eraseAll() {
    if (
      !confirm(
        "Erase ALL data: wallets, transactions, bills, debts, and budgets. This cannot be undone. Continue?"
      )
    ) {
      return;
    }
    await onEraseAll();
  }

  function accHead(key: SectionKey, title: string, meta?: string) {
    const isOpen = open === key;
    return (
      <button
        type="button"
        className="acc-head"
        onClick={() => toggleSection(key)}
        aria-expanded={isOpen}
        aria-controls={`acc-${key}`}
      >
        <span>{title}</span>
        {meta && <span className="acc-meta">{meta}</span>}
        <span className="acc-chev" aria-hidden="true">{isOpen ? "−" : "+"}</span>
      </button>
    );
  }

  return (
    <>
      <section className="card acc">
        {accHead("payday", "Next payday")}
        {open === "payday" && (
          <div className="acc-body" id="acc-payday">
            <p className="hint">
              Used for "Safe to spend": bills and debts due before this date are reserved. Past dates
              roll forward to next month automatically.
            </p>
            <input type="date" value={payday} onChange={(e) => onPaydayChange(e.target.value)} aria-label="Next payday" />
          </div>
        )}
      </section>

      <section className="card acc">
        {accHead("wallets", "Wallets", String(wallets.length))}
        {open === "wallets" && (
          <div className="acc-body" id="acc-wallets">
            <p className="hint">
              Add, rename, or delete wallets here. On Home, tap a wallet to set its actual balance.
            </p>
            <form className="grid-form" onSubmit={addWallet}>
              <input
                placeholder="Name (e.g. Revolut)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={24}
                required
              />
              <input
                inputMode="decimal"
                placeholder="Starting balance (optional)"
                value={newInitial}
                onChange={(e) => setNewInitial(e.target.value)}
              />
              <button className="primary">Add wallet</button>
            </form>

            {wallets.length === 0 ? (
              <p className="empty">No wallets yet. Add your first wallet.</p>
            ) : (
              <ul className="manage-list">
                {wallets.map((w: any) => (
                  <li key={w.id}>
                    {renaming === w.id ? (
                      <form className="row rename-form" onSubmit={saveRename}>
                        <input
                          value={renameName}
                          onChange={(e) => setRenameName(e.target.value)}
                          maxLength={24}
                          required
                          aria-label="Wallet name"
                        />
                        <button className="primary">Save</button>
                        <button type="button" onClick={() => setRenaming(null)}>
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <div>
                          <b>{w.name}</b>
                          <small>{peso(balance(w, txs))}</small>
                        </div>
                        <button
                          onClick={() => {
                            setRenaming(w.id);
                            setRenameName(w.name);
                          }}
                        >
                          Rename
                        </button>
                        {used(w) ? (
                          <small className="muted">in use</small>
                        ) : (
                          <button onClick={() => deleteWallet(w)}>Delete</button>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="card acc">
        {accHead("budgets", "Monthly budgets", String(budgets.length))}
        {open === "budgets" && (
          <div className="acc-body" id="acc-budgets">
            <p className="hint">Limit per category. Shows remaining or over-budget for this month.</p>
            <form className="grid-form" onSubmit={saveBudget}>
              <select value={bCat} onChange={(e) => setBCat(e.target.value)} aria-label="Category">
                {EXPENSE_CATS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                inputMode="decimal"
                placeholder="Limit (e.g. 3000)"
                value={bAmount}
                onChange={(e) => setBAmount(e.target.value)}
                required
              />
              <button className="primary">{budgets.some((b: any) => b.category === bCat) ? "Update" : "Add budget"}</button>
            </form>

            {budgetRows.length === 0 ? (
              <p className="empty">No budgets yet. Add your first one.</p>
            ) : (
              <ul className="budget-list">
                {budgetRows.map((b: any) => {
                  const pct = b.amount > 0 ? Math.min(100, (b.spent / b.amount) * 100) : 0;
                  const over = b.spent > b.amount;
                  return (
                    <li key={b.id}>
                      <div>
                        <b>{b.category}</b>
                        <small>{over ? `Over by ${peso(b.spent - b.amount)}` : `${peso(b.amount - b.spent)} left`}</small>
                      </div>
                      <span className="muted">
                        {peso(b.spent)} / {peso(b.amount)}
                      </span>
                      <div className="bar">
                        <i
                          style={{
                            width: `${pct}%`,
                            background: over ? "#b3261e" : b.spent > b.amount * 0.9 ? "#e8a33d" : "#0f4c3a",
                          }}
                        />
                      </div>
                      <button className="icon" onClick={() => deleteBudget(b)} aria-label={`Delete budget ${b.category}`}>
                        ×
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="muted small">
              Total budget: {peso(totalBudget)} · spent in budgeted categories: {peso(spentBudget)}
            </p>
          </div>
        )}
      </section>

      <section className="card acc">
        {accHead("data", "Data and backup")}
        {open === "data" && (
          <div className="acc-body" id="acc-data">
            <p className="hint">
              Your data stays in this browser only. Export a backup regularly, as this is your only copy.
            </p>
            <div className="row">
              <button className="primary" onClick={onExportJson}>
                Export JSON
              </button>
              <button onClick={onExportCsv}>Export CSV</button>
            </div>
            <label className="muted small">
              Import JSON (replaces all current data)
              <input type="file" accept=".json,application/json" onChange={onImport} />
            </label>

            {!confirmErase ? (
              <button className="danger" onClick={() => setConfirmErase(true)}>
                Erase all data
              </button>
            ) : (
              <div className="danger-box">
                <p>
                  <strong>This cannot be undone.</strong> Erase all wallets, transactions, bills, debts, and
                  budgets.
                </p>
                <div className="row">
                  <button
                    className="danger"
                    onClick={async () => {
                      await eraseAll();
                      setConfirmErase(false);
                    }}
                  >
                    Erase everything
                  </button>
                  <button type="button" onClick={() => setConfirmErase(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card acc">
        {accHead("about", "About", `v${APP_VERSION}`)}
        {open === "about" && (
          <div className="acc-body" id="acc-about">
            <p className="muted small">
              Wallet Tracker {APP_VERSION}. Offline-first PWA. Data is stored in this browser&apos;s IndexedDB with
              no server or account. The app requests persistent storage, but you should still export backups
              regularly.
            </p>
            <div className="row about-actions">
              <button type="button" onClick={checkUpdates} disabled={checking}>
                {checking ? "Checking…" : "Check for updates"}
              </button>
              <button type="button" onClick={() => setHistoryOpen((v) => !v)} aria-expanded={historyOpen}>
                {historyOpen ? "Hide version history" : "Version history"}
              </button>
            </div>
            {checkMsg && (
              <p className="muted small" role="status">
                {checkMsg}
              </p>
            )}
            {historyOpen && <ChangelogList entries={CHANGELOG} />}
          </div>
        )}
      </section>

      <footer className="settings-footer">
        Developed by <b>jessiemyurong</b>
      </footer>
    </>
  );
}
