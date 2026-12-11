"use client";

import { useEffect, useState } from "react";

/** Relógio que atualiza a cada `everyMs` (padrão 15 s): tempos de espera e hora das TVs. */
export function useNow(everyMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);

  return now;
}

export function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
}

/** Tempo de espera por extenso: "12 min", "1 h", "4 h 13 min". */
export function waitLabel(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${rest} min`;
}

export function clock(now: number) {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(now);
}

/** "2 Carne", "1,5 Picanha": quantidade sem zeros sobrando. */
export function quantity(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(value);
}

/** Saudação pelo horário (Web-Login: "Boa noite! Vamos abrir a casa?"). */
export function greeting(now: number) {
  const hour = new Date(now).getHours();
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}
