"use client";

import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MenuIcon, XIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Moldura com menu lateral grafite, usada na gestão e no admin.
 * - Do `lg` (1024 px, tablet deitado) para cima: menu fixo à esquerda.
 * - Abaixo disso (celular e tablet em pé): barra no topo com o botão de menu (hambúrguer), que abre o menu como gaveta.
 *   A gaveta fecha ao trocar de página, no Esc e ao tocar fora.
 */
export function SideLayout({ brand, mobileBrand, title, nav, footer, children }: {
  /** Topo do menu (logo). */
  brand: React.ReactNode;
  /** Logo da barra do topo no celular (sobre fundo claro). */
  mobileBrand: React.ReactNode;
  /** Nome da página atual, mostrado na barra do topo no celular. */
  title?: string;
  nav: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const drawerId = useId();
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // Trocou de página: fecha a gaveta.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const trigger = openButton.current;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // Virou o tablet e o menu passou a ser fixo: fecha a gaveta para soltar a rolagem da página.
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
      trigger?.focus();
    };
  }, [open]);

  return (
    <div className="min-h-dvh bg-gray-100 lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-gray-400 bg-white/95 px-3 backdrop-blur sm:px-4 lg:hidden">
        <button
          ref={openButton}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={open}
          aria-controls={drawerId}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-gray-450 hover:bg-gray-200"
        >
          <MenuIcon className="size-6" />
        </button>
        <div className="shrink-0">{mobileBrand}</div>
        {title && <p className="min-w-0 flex-1 truncate text-right font-semibold text-gray-700">{title}</p>}
      </header>

      {open && <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-black-900/50 lg:hidden" />}

      <aside
        id={drawerId}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[min(288px,85vw)] flex-col gap-8 overflow-y-auto bg-black-800 px-4 py-6 text-white transition-[transform,visibility] duration-200",
          open ? "translate-x-0" : "invisible -translate-x-full",
          "lg:visible lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-auto lg:translate-x-0 lg:transition-none",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          {brand}
          <button
            ref={closeButton}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
            className="flex size-10 items-center justify-center rounded-lg text-gray-550 hover:bg-black-700 hover:text-white lg:hidden"
          >
            <XIcon className="size-5" />
          </button>
        </div>
        {nav}
        {footer}
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 xl:px-10">{children}</main>
    </div>
  );
}

/** Link do menu lateral (área de toque de 44 px no celular e no tablet). */
export const sideLinkClass = (active: boolean) =>
  cn(
    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-colors lg:py-2.5",
    active ? "bg-black-700 text-white" : "text-gray-550 hover:bg-black-700 hover:text-white",
  );
