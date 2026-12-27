import type { Metadata } from "next";

import { AttendanceScreen } from "@/components/equipe/attendance-screen";

export const metadata: Metadata = { title: "Presença da equipe" };

export default function PresencaPage() {
  return <AttendanceScreen />;
}
