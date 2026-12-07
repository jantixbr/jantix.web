"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { ReadyPanel } from "@/components/tv/ready-panel";
import { StationScreen } from "@/components/tv/station-screen";
import { TvStatus } from "@/components/tv/tv-status";
import { useSession } from "@/components/session/session-provider";

/**
 * Abre a tela do aparelho pareado: TV de estação (churrasqueira ou cozinha, pela estação do pareamento)
 * ou painel do cliente. Sem pareamento, vai para /tv/parear.
 */
export default function TvPage() {
  const router = useRouter();
  const { isReady, session, signOut } = useSession();

  useEffect(() => {
    if (isReady && !session) {
      router.replace("/tv/parear");
    }
  }, [isReady, router, session]);

  if (!isReady || !session) {
    return <TvStatus dark loading />;
  }

  if (session.deviceKind === "station" && session.stationId) {
    return <StationScreen stationId={session.stationId} />;
  }

  if (session.deviceKind === "ready_display") {
    return <ReadyPanel />;
  }

  return (
    <TvStatus dark message="Este aparelho foi pareado como aparelho do salão. As telas grandes precisam de um aparelho do tipo TV da estação ou painel do cliente.">
      <button type="button" onClick={() => signOut().then(() => router.replace("/tv/parear"))} className="rounded-2xl bg-black-700 px-6 py-4 text-xl font-semibold text-white hover:bg-black-600">
        Desparear este navegador
      </button>
    </TvStatus>
  );
}
