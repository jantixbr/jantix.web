import { AppShell } from "@/components/gestao/app-shell";

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
