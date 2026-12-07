import { Onboarding } from "./establishment";
import { DeviceKind, SessionKind } from "./session";

export type MeSession = {
  kind: SessionKind;
  name: string;
  initials: string;
  staffMemberId: string | null;
  deviceId: string | null;
  deviceKind: DeviceKind | null;
  stationId: string | null;
  roles: string[];
  permissions: string[];
};

export type MeEstablishment = {
  id: string;
  tradeName: string;
  segment: string;
  logoPath: string | null;
  roles: string[];
};

export type MeUser = {
  id: string;
  email: string;
  fullName: string;
  firstName: string;
  phone: string | null;
};

export type Me = {
  session: MeSession;
  user: MeUser | null;
  establishment: MeEstablishment | null;
  establishments: MeEstablishment[];
  subscriptionStatus: string | null;
  /** Só na conta do dono (AS-08). */
  onboarding: Onboarding | null;
};
