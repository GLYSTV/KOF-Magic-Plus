export type Quality = "high" | "medium" | "low";
const KEY = "kof_quality";
let current: Quality | null = null;

export function getQuality(): Quality {
  if (current) return current;
  try {
    const saved = localStorage.getItem(KEY) as Quality | null;
    if (saved === "high" || saved === "medium" || saved === "low") {
      current = saved;
      return current;
    }
  } catch {}
  const mem = (navigator as any).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const touch = navigator.maxTouchPoints > 0;
  current = cores <= 4 || mem <= 2 ? "low" : touch ? "medium" : "high";
  return current;
}

export function setQuality(q: Quality) {
  current = q;
  try { localStorage.setItem(KEY, q); } catch {}
}
