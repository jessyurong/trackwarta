export const CATS = ["Food", "Transport", "Mobile Load", "School", "Bills", "Debt", "Salary", "Allowance", "Other"];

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