import { useState, type FormEvent, type ChangeEvent } from "react";
import { CATS } from "./categories";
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
};

export function SettingsSection(props: Props) {
  const { wallets, txs, templates, budgets, spentByCat, payday, onPaydayChange, onAddWallet, onRenameWallet, onDeleteWallet, onSaveBudget, onDeleteBudget, onExportJson, onExportCsv, onImportFile, onEraseAll } = props;

  const [newName, setNewName] = useState("");
  const [newInitial, setNewInitial] = useState("");
  const [renaming, setRenaming] = useState<number | null>(null);
  const [renameName, setRenameName] = useState("");
  const [bCat, setBCat] = useState(CATS[0]);
  const [bAmount, setBAmount] = useState("");
  const [confirmErase, setConfirmErase] = useState(false);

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
    if (!name) return alert("Lagyan ng pangalan.");
    if (wallets.some((w: any) => w.name.toLowerCase() === name.toLowerCase())) {
      return alert("May wallet na may pangalan na ito.");
    }
    await onAddWallet(name, cents(newInitial));
    setNewName("");
    setNewInitial("");
  }

  async function saveRename(e: FormEvent) {
    e.preventDefault();
    const name = renameName.trim();
    if (!name) return alert("Lagyan ng pangalan.");
    if (wallets.some((w: any) => w.name.toLowerCase() === name.toLowerCase() && w.id !== renaming)) {
      return alert("May wallet na may pangalan na ito.");
    }
    if (renaming === null) return;
    await onRenameWallet(renaming, name);
    setRenaming(null);
  }

  async function deleteWallet(w: any) {
    if (used(w)) return alert("May transaksyon o template sa wallet na ito.");
    if (!confirm(`Burahin ang ${w.name}? Hindi maibabalik.`)) return;
    await onDeleteWallet(w);
  }

  async function saveBudget(e: FormEvent) {
    e.preventDefault();
    const amount = cents(bAmount);
    if (amount <= 0) return alert("Lagyan ng positibong amount.");
    await onSaveBudget(bCat, amount);
    setBAmount("");
  }

  async function deleteBudget(b: any) {
    if (!confirm(`Alisin ang budget na ${b.category}?`)) return;
    await onDeleteBudget(b.id);
  }

  async function onImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (confirm("Papalitan ang lahat ng data sa file na ito. Ituloy?")) {
      try {
        await onImportFile(file);
      } catch (err: any) {
        alert("Hindi na-import: " + err.message);
      }
    }
    e.target.value = "";
  }

  async function eraseAll() {
    if (
      !confirm(
        "Burahin LAHAT ng data: wallets, transaksyon, bills, utang, at budgets. Hindi maibabalik. Klurutin?"
      )
    ) {
      return;
    }
    await onEraseAll();
  }

  return (
    <>
      <section className="card">
        <h2>Payday / next sahod</h2>
        <p className="hint">
          Ginagamit sa "safe to spend" — ang mga bill at utang na bago ito ay nakalaan. Kung past ang
          date, awtomatikong sa susunod na buwan.
        </p>
        <input type="date" value={payday} onChange={(e) => onPaydayChange(e.target.value)} />
      </section>

      <section className="card">
        <h2>Mga wallet</h2>
        <p className="hint">
          Dito mo magdagdag, palitan ang pangalan, o bumura. Sa Home, ang tap sa wallet ay nag-set ng
          actual balance.
        </p>
        <form className="grid-form" onSubmit={addWallet}>
          <input
            placeholder="Pangalan (hal. Revolut)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={24}
            required
          />
          <input
            inputMode="decimal"
            placeholder="Simula sa balance (optional)"
            value={newInitial}
            onChange={(e) => setNewInitial(e.target.value)}
          />
          <button className="primary">Add wallet</button>
        </form>

        {wallets.length === 0 ? (
          <p className="empty">Walang wallet. Magdagdag ng unang wallet.</p>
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
                      aria-label="Pangalan ng wallet"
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
                      <small className="muted">may history</small>
                    ) : (
                      <button onClick={() => deleteWallet(w)}>Delete</button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>Budgets kada buwan</h2>
        <p className="hint">
          Limit kada kategorya. Ang label ay "pwede pa" o "sobra" base sa itong buwan.
        </p>
        <form className="grid-form" onSubmit={saveBudget}>
          <select value={bCat} onChange={(e) => setBCat(e.target.value)} aria-label="Kategorya">
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input
            inputMode="decimal"
            placeholder="Limit (hal. 3000)"
            value={bAmount}
            onChange={(e) => setBAmount(e.target.value)}
            required
          />
          <button className="primary">{budgets.some((b: any) => b.category === bCat) ? "I-update" : "Maglagay"}</button>
        </form>

        {budgetRows.length === 0 ? (
          <p className="empty">Walang budget pa. Maglagay ng unang one.</p>
        ) : (
          <ul className="budget-list">
            {budgetRows.map((b: any) => {
              const pct = b.amount > 0 ? Math.min(100, (b.spent / b.amount) * 100) : 0;
              const over = b.spent > b.amount;
              return (
                <li key={b.id}>
                  <div>
                    <b>{b.category}</b>
                    <small>{over ? `Sobra ${peso(b.spent - b.amount)}` : `Pwede pa ${peso(b.amount - b.spent)}`}</small>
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
          Budget total: {peso(totalBudget)} · gasto sa may budget: {peso(spentBudget)}
        </p>
      </section>

      <section className="card">
        <h2>Data at backup</h2>
        <p className="hint">
          Ang data ay nasa browser lang. Mag-export ng backup regular — ito ang mo na lang ang kopya.
        </p>
        <div className="row">
          <button className="primary" onClick={onExportJson}>
            Export JSON
          </button>
          <button onClick={onExportCsv}>Export CSV</button>
        </div>
        <label className="muted small">
          Import JSON (papalitan ang lahat ng data)
          <input type="file" accept=".json,application/json" onChange={onImport} />
        </label>

        {!confirmErase ? (
          <button className="danger" onClick={() => setConfirmErase(true)}>
            Erase lahat ng data
          </button>
        ) : (
          <div className="danger-box">
            <p>
              <strong>Hindi ka na makakabalik.</strong> Burahin ang wallets, transaksyon, bills, utang, at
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
                Kluturin lahat
              </button>
              <button type="button" onClick={() => setConfirmErase(false)}>
                Baka
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Tungkol</h2>
        <p className="muted small">
          Wallet Tracker 1.2.0. Offline-first PWA. Ang data ay nasa IndexedDB ng browser na ito; walang
          server o account. Tinutulungan ng app na permanizehin ang storage, pero kahit ganoon, mag-export
          ng backup palagi.
        </p>
      </section>
    </>
  );
}