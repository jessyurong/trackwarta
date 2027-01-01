import Dexie, { Table } from "dexie";

export const db = new Dexie("walletTracker") as Dexie & Record<"wallets" | "transactions" | "templates" | "bills" | "debts" | "budgets", Table<any, number>>;

// v1 = lumang data. v2 adds budgets. Existing data ay hindi binubura.
db.version(1).stores({
  wallets: "++id",
  transactions: "++id,date",
  templates: "++id,useCount",
  bills: "++id,dueDate",
  debts: "++id,nextDueDate",
});
db.version(2).stores({
  wallets: "++id",
  transactions: "++id,date",
  templates: "++id,useCount",
  bills: "++id,dueDate",
  debts: "++id,nextDueDate",
  budgets: "++id,&category",
});

const SEED_WALLETS = ["Cash", "GCash", "Maya", "Bank"];

db.on("populate", async () => {
  await db.wallets.bulkAdd(SEED_WALLETS.map((name) => ({ name, initial: 0 })));
});

export const peso = (c: number) => "₱" + (c / 100).toLocaleString("en-PH", { minimumFractionDigits: 2 });
export const pesoShort = (c: number) =>
  "₱" +
  (c / 100).toLocaleString("en-PH", {
    minimumFractionDigits: c % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
export const cents = (v: any) => Math.round(Number(String(v ?? "").replace(/,/g, "")) * 100) || 0;
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// next payday: kung past na ang na-save, i-roll forward sa susunod na may ganoong date
export const nextPayday = (s: string) => {
  if (!s) return ymd();
  if (s >= ymd()) return s;
  const [y, m, d] = s.split("-").map(Number);
  // m ay 1-based; Date index m ay ang susunod na buwan
  return ymd(new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate())));
};

// default: kapag wala sa storage, ang huling araw ng susunod na buwan
export const defaultPayday = () => {
  const d = new Date();
  return ymd(new Date(d.getFullYear(), d.getMonth() + 2, 0));
};

// keeps the original due day (31 -> Feb 28 -> Mar 31)
export const nextMonth = (date: string, day: number) => {
  const [y, m] = date.split("-").map(Number);
  return ymd(new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())));
};

export const balance = (w: any, txs: any[]) =>
  txs.reduce((s, t) => {
    if (t.type === "income" && t.walletId === w.id) s += t.amount - (t.fee || 0);
    else if (t.walletId === w.id) s -= t.amount + (t.fee || 0); // expense o transfer out
    if (t.type === "transfer" && t.toWalletId === w.id) s += t.amount;
    return s;
  }, w.initial);

// natitirang bahagi ng isang hulog (hindi buong utang)
export const debtRemaining = (d: any) => Math.max(0, Math.min((d.monthly || 0) - (d.cyc || 0), (d.total || 0) - (d.paid || 0)));
export const dueNow = (d: any) => debtRemaining(d);

export async function payBill(b: any, amount: number, walletId: number) {
  if (!(amount > 0)) throw new Error("Enter a valid amount.");
  await db.transaction("rw", db.bills, db.transactions, async () => {
    await db.transactions.add({
      type: "expense",
      amount,
      walletId,
      category: "Bills",
      note: b.name,
      date: ymd(),
      fee: 0,
      link: { kind: "bill", id: b.id, prevDue: b.dueDate },
    });
    await db.bills.update(b.id, { dueDate: nextMonth(b.dueDate, b.day) });
  });
}

export async function payDebt(d: any, amount: number, walletId: number) {
  if (!(amount > 0)) throw new Error("Enter a valid amount.");
  if (!(d.monthly > 0)) throw new Error("Check the monthly debt payment.");
  const max = Math.max(0, d.total - d.paid);
  if (amount > max) throw new Error("Exceeds remaining debt.");

  await db.transaction("rw", db.debts, db.transactions, async () => {
    // Carry over any overpayment into the next cycle and advance the due date.
    let cyc = (d.cyc || 0) + amount;
    let next = d.nextDueDate;
    let steps = 0;
    while (cyc >= d.monthly && steps < 24) {
      cyc -= d.monthly;
      next = nextMonth(next, d.day);
      steps++;
    }
    if (steps === 24) throw new Error("Amount too large. Check the debt details.");

    await db.transactions.add({
      type: "expense",
      amount,
      walletId,
      category: "Debt",
      note: d.name,
      date: ymd(),
      fee: 0,
      link: { kind: "debt", id: d.id, prevDue: d.nextDueDate, prevCyc: d.cyc || 0 },
    });
    await db.debts.update(d.id, { paid: d.paid + amount, cyc, nextDueDate: next });
  });
}

export async function removeTx(t: any) {
  await db.transaction("rw", db.bills, db.debts, db.transactions, async () => {
    const l = t.link;
    if (l?.kind === "bill") await db.bills.update(l.id, { dueDate: l.prevDue });
    if (l?.kind === "debt") {
      const d = await db.debts.get(l.id);
      if (d) await db.debts.update(l.id, { paid: d.paid - t.amount, nextDueDate: l.prevDue, cyc: l.prevCyc });
    }
    await db.transactions.delete(t.id);
  });
}

const names = ["wallets", "transactions", "templates", "bills", "debts", "budgets"] as const;

export async function resetAll() {
  await db.transaction("rw", names.map((n) => db[n]), async () => {
    for (const n of names) await db[n].clear();
    await db.wallets.bulkAdd(SEED_WALLETS.map((name) => ({ name, initial: 0 })));
  });
  localStorage.removeItem("lastBackup");
  localStorage.removeItem("payday");
}

export function downloadFile(filename: string, content: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importData(file: File) {
  const data = JSON.parse(await file.text());
  if (!data || typeof data !== "object" || !Array.isArray(data.wallets) || !Array.isArray(data.transactions)) {
    throw new Error("Not a valid wallet backup file.");
  }
  const normalized: any = {};
  for (const n of names) normalized[n] = Array.isArray(data[n]) ? data[n] : [];
  await db.transaction("rw", names.map((n) => db[n]), async () => {
    for (const n of names) {
      await db[n].clear();
      await db[n].bulkAdd(normalized[n]);
    }
  });
}

export async function upsertBudget(category: string, amount: number) {
  const existing = await db.budgets.where("category").equals(category).first();
  if (existing) await db.budgets.update(existing.id!, { amount });
  else await db.budgets.add({ category, amount });
}

export function toCsv(txs: any[], wallets: any[]) {
  const w = (id: number) => wallets.find((x) => x.id === id)?.name ?? "?";
  const esc = (v: any) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [["date", "type", "wallet", "to_wallet", "category", "note", "amount", "fee"]];
  for (const t of txs) {
    rows.push([
      t.date,
      t.type,
      w(t.walletId),
      t.toWalletId ? w(t.toWalletId) : "",
      t.category || "",
      t.note || "",
      (t.amount / 100).toFixed(2),
      ((t.fee || 0) / 100).toFixed(2),
    ]);
  }
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}