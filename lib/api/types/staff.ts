export type StaffStatus = "active" | "day_off" | "inactive";

export const STATUS_LABELS: Record<StaffStatus, string> = { active: "Ativo", day_off: "Folga", inactive: "Inativo" };

export type StaffMember = {
  id: string;
  name: string;
  nickname: string | null;
  phone: string | null;
  roles: string[];
  active: boolean;
  status: StaffStatus;
  hasPin: boolean;
  hasAccount: boolean;
  hiredAt: string | null;
};

export type SaveStaffPayload = {
  name?: string;
  phone?: string | null;
  roles?: string[];
  pin?: string | null;
  status?: StaffStatus;
  /** Data de início (FP-06), aaaa-mm-dd. */
  hiredAt?: string | null;
};

export type RolePermissions = { role: string; label: string; permissions: string[]; customized: boolean };
