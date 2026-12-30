/** Equipe no dia a dia: presença, diárias, vales e extras e pagamento (10-equipe-pagamentos-metas.md). */

export type AttendanceStatus = "worked" | "half" | "absent" | "day_off";
export type PayFrequency = "daily" | "weekly" | "biweekly" | "monthly";
export type AdjustmentKind = "advance" | "extra" | "bonus";
export type StaffPaymentMethod = "pix" | "cash" | "cash_drawer";
/** due: a pagar; paid: pago na semana; accumulating: recebe por quinzena ou mês (FP-27); none: sem diária ou nada a receber. */
export type PayStatus = "due" | "paid" | "accumulating" | "none";

export type AttendanceDay = { date: string; status: AttendanceStatus | null; source: "pin" | "manual" | null; locked: boolean };

export type WeekStaff = {
  staffMemberId: string;
  name: string;
  roles: string[];
  status: "active" | "day_off" | "inactive";
  dailyRateCents: number | null;
  frequency: PayFrequency | null;
  halfDayPercent: number;
  days: AttendanceDay[];
  daysWorked: number;
  daysCents: number;
  dueCents: number;
  payStatus: PayStatus;
};

export type WeekResponse = {
  start: string;
  end: string;
  today: string;
  pinMarkedToday: number;
  peopleCount: number;
  peopleWithRate: number;
  totalDays: number;
  totalCents: number;
  paidCents: number;
  dueCents: number;
  staff: WeekStaff[];
};

export type DayAttendanceRow = {
  staffMemberId: string;
  name: string;
  roles: string[];
  status: AttendanceStatus | null;
  source: "pin" | "manual" | null;
  dailyRateCents: number | null;
  halfDayPercent: number;
  locked: boolean;
};

export type DayAttendanceResponse = { date: string; workedCount: number; days: number; totalCents: number; staff: DayAttendanceRow[] };

export type PayProfile = {
  staffMemberId: string;
  dailyRateCents: number | null;
  rateValidFrom: string | null;
  frequency: PayFrequency;
  pixKey: string | null;
  halfDayPercent: number;
  history: { validFrom: string; dailyRateCents: number }[];
};

export type SavePayProfilePayload = {
  dailyRateCents: number | null;
  rateValidFrom?: string | null;
  frequency: PayFrequency;
  pixKey: string | null;
  halfDayPercent: number;
};

export type Adjustment = {
  id: string;
  staffMemberId: string;
  kind: AdjustmentKind;
  amountCents: number;
  reason: string;
  date: string;
  paymentId: string | null;
  fromGoal: boolean;
  createdAt: string;
};

export type StaffPayment = {
  id: string;
  staffMemberId: string;
  staffName: string | null;
  periodStart: string;
  periodEnd: string;
  days: number;
  daysCents: number;
  extrasCents: number;
  bonusCents: number;
  advancesCents: number;
  totalCents: number;
  method: StaffPaymentMethod;
  paidAt: string;
};

export type PayrollRow = {
  staffMemberId: string;
  name: string;
  roles: string[];
  frequency: PayFrequency | null;
  pixKey: string | null;
  periodStart: string | null;
  periodEnd: string;
  days: number;
  dailyRateCents: number | null;
  daysCents: number;
  extrasCents: number;
  bonusCents: number;
  advancesCents: number;
  totalCents: number;
  status: PayStatus;
  adjustments: Adjustment[];
  paidThisWeek: StaffPayment[];
};

export type PayrollResponse = {
  start: string;
  end: string;
  totalCents: number;
  totalDays: number;
  paidCents: number;
  paidPeople: number;
  dueCents: number;
  duePeople: number;
  rows: PayrollRow[];
};

export type StaffMonthResponse = {
  staffMemberId: string;
  name: string;
  roles: string[];
  status: "active" | "day_off" | "inactive";
  hiredAt: string | null;
  dailyRateCents: number | null;
  frequency: PayFrequency | null;
  pixKey: string | null;
  halfDayPercent: number;
  month: string;
  today: string;
  days: AttendanceDay[];
  daysWorked: number;
  earnedCents: number;
  advancesCents: number;
  dueNowCents: number;
  adjustments: Adjustment[];
  payments: StaffPayment[];
};

// ===========================================================================
// Metas por cargo (MT-01 a MT-21)
// ===========================================================================

export type GoalScope = "role" | "team";
export type GoalPeriod = "day" | "week" | "month";
export type GoalUnit = "money_per_day" | "money" | "percent" | "per_tab" | "count";
export type GoalIndicatorKey =
  | "waiter_sales"
  | "waiter_upsell"
  | "waiter_on_time"
  | "waiter_tabs"
  | "waiter_cancellations"
  | "grill_on_time"
  | "cook_on_time"
  | "cashier_no_difference"
  | "team_revenue";

export type GoalIndicator = { key: GoalIndicatorKey; scope: GoalScope; role: string | null; unit: GoalUnit; lowerIsBetter: boolean; label: string; description: string };

export type GoalPerson = {
  staffMemberId: string;
  name: string;
  days: number;
  actual: number | null;
  target: number;
  percent: number;
  achieved: boolean;
  numerator: number | null;
  denominator: number | null;
  conditionActual: number | null;
  conditionMet: boolean | null;
  bonusEarned: boolean;
};

export type Goal = {
  id: string;
  name: string;
  scope: GoalScope;
  role: string | null;
  appliesTo: "all" | "selected";
  memberIds: string[];
  indicator: GoalIndicatorKey;
  unit: GoalUnit;
  lowerIsBetter: boolean;
  target: number;
  period: GoalPeriod;
  bonusCents: number;
  conditionIndicator: GoalIndicatorKey | null;
  conditionTarget: number | null;
  tip: string | null;
  rankingEnabled: boolean;
  active: boolean;
  periodStart: string;
  periodEnd: string;
  teamActual: number | null;
  people: GoalPerson[];
};

export type GoalBonus = { adjustmentId: string; staffMemberId: string; staffName: string; goalId: string; goalName: string; amountCents: number; periodEnd: string; paid: boolean };

export type GoalsResponse = {
  today: string;
  weekStart: string;
  weekEnd: string;
  goals: Goal[];
  recentBonuses: GoalBonus[];
  indicators: GoalIndicator[];
  deliveryOnTimeMinutes: number;
  stationLateMinutes: number;
};

export type CreateGoalPayload = {
  name?: string | null;
  scope: GoalScope;
  role: string | null;
  appliesTo: "all" | "selected";
  memberIds: string[] | null;
  indicator: GoalIndicatorKey;
  target: number;
  period: GoalPeriod;
  bonusCents: number;
  conditionIndicator: GoalIndicatorKey | null;
  conditionTarget: number | null;
  tip: string | null;
  rankingEnabled: boolean;
};

export type GoalPreview = {
  periodStart: string;
  periodEnd: string;
  people: { staffMemberId: string; name: string; days: number; target: number }[];
  recentAverage: number | null;
  recentWeeks: number;
};
