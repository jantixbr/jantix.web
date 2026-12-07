const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 7890 → "R$ 78,90". */
export function formatMoney(cents: number) {
  return money.format(cents / 100);
}

/** "78,90", "78.90", "R$ 1.240,00" → centavos. Vazio ou inválido → null. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[^\d,.-]/g, "");
  if (!clean) return null;
  // Com vírgula, ela é a decimal e os pontos são milhar; sem vírgula, o ponto é decimal.
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

/** Centavos → texto para um campo editável ("1240,00"). */
export function moneyInput(cents: number) {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

/** "Hoje 20:58", "Ontem 23:10", "03/12 19:40". */
export function formatWhen(iso: string, now = Date.now()) {
  const date = new Date(iso);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(new Date(now)) - day(date)) / 86_400_000);
  const time = formatTime(iso);
  if (diff === 0) return `Hoje ${time}`;
  if (diff === 1) return `Ontem ${time}`;
  return `${new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(date)} ${time}`;
}

/** Data aaaa-mm-dd no fuso do navegador. */
export function isoDate(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Dia operacional de hoje pela hora de virada (RG-29, padrão 06:00): de madrugada ainda é o dia anterior.
 * O turno de caixa aberto manda; isto é só o padrão das telas.
 */
export function businessToday(now = new Date(), cutoffHour = 6) {
  const date = new Date(now);
  if (date.getHours() < cutoffHour) date.setDate(date.getDate() - 1);
  return isoDate(date);
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

/** Minutos desde a abertura: "48 min", "1 h 05". */
export function elapsed(iso: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}
