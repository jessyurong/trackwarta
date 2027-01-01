export const EXPENSE_CATS = ["Food", "Transport", "Mobile Load", "School", "Bills", "Debt", "Other"];

export const INCOME_CATS = ["Salary", "Allowance", "Other"];

/** Union ng lahat ng categories (colors, legacy data). */
export const CATS = [...EXPENSE_CATS, ...INCOME_CATS.filter((c) => !EXPENSE_CATS.includes(c))];

export const catsFor = (type: string) => (type === "income" ? INCOME_CATS : EXPENSE_CATS);

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "#e07a5f",
  Transport: "#3d8bfd",
  "Mobile Load": "#f2a541",
  School: "#9b6bd8",
  Bills: "#4c9f70",
  Debt: "#d95d5d",
  Salary: "#2a9d8f",
  Allowance: "#8ab17d",
  Other: "#7d8c87",
};

export const colorFor = (c: string) => CATEGORY_COLORS[c] ?? "#7d8c87";
