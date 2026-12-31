export const CATS = ["Pagkain", "Pamasahe", "Load", "School", "Bills", "Utang", "Sahod", "Allowance", "Iba pa"];

export const CATEGORY_COLORS: Record<string, string> = {
  Pagkain: "#e07a5f",
  Pamasahe: "#3d8bfd",
  Load: "#f2a541",
  School: "#9b6bd8",
  Bills: "#4c9f70",
  Utang: "#d95d5d",
  Sahod: "#2a9d8f",
  Allowance: "#8ab17d",
  "Iba pa": "#7d8c87",
};

export const colorFor = (c: string) => CATEGORY_COLORS[c] ?? "#7d8c87";