import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import {
  Adjustment,
  AdjustmentKind,
  AttendanceDay,
  AttendanceStatus,
  DayAttendanceResponse,
  PayProfile,
  PayrollResponse,
  SavePayProfilePayload,
  StaffMonthResponse,
  StaffPayment,
  StaffPaymentMethod,
  WeekResponse,
} from "@/lib/api/types/workforce";

/** Presença, diárias, vales e extras e pagamento da equipe (FP-01 a FP-32). */
export class WorkforceService extends Service {
  static week(start?: string) {
    return this.request(() => this.client.get<ApiResult<WeekResponse>>("/workforce/week", { params: { start } }));
  }

  static setAttendance(staffMemberId: string, date: string, status: AttendanceStatus | null) {
    return this.request(() => this.client.put<ApiResult<AttendanceDay>>("/workforce/attendance", { staffMemberId, date, status }));
  }

  static day(date?: string) {
    return this.request(() => this.client.get<ApiResult<DayAttendanceResponse>>("/workforce/attendance/day", { params: { date } }));
  }

  static payProfile(staffMemberId: string) {
    return this.request(() => this.client.get<ApiResult<PayProfile>>(`/workforce/staff/${staffMemberId}/pay-profile`));
  }

  static savePayProfile(staffMemberId: string, payload: SavePayProfilePayload) {
    return this.request(() => this.client.put<ApiResult<PayProfile>>(`/workforce/staff/${staffMemberId}/pay-profile`, payload));
  }

  static month(staffMemberId: string, month?: string) {
    return this.request(() => this.client.get<ApiResult<StaffMonthResponse>>(`/workforce/staff/${staffMemberId}/month`, { params: { month } }));
  }

  static createAdjustment(payload: { staffMemberId: string; kind: Exclude<AdjustmentKind, "bonus">; amountCents: number; reason: string; date?: string }) {
    return this.request(() => this.client.post<ApiResult<Adjustment>>("/workforce/adjustments", payload));
  }

  static deleteAdjustment(id: string) {
    return this.request(() => this.client.delete<ApiResult<boolean>>(`/workforce/adjustments/${id}`));
  }

  static payroll(start?: string) {
    return this.request(() => this.client.get<ApiResult<PayrollResponse>>("/workforce/payroll", { params: { start } }));
  }

  static pay(staffMemberId: string, weekStart: string, method: StaffPaymentMethod) {
    return this.request(() => this.client.post<ApiResult<StaffPayment>>("/workforce/payments", { staffMemberId, weekStart, method }));
  }

  static payAll(weekStart: string, method: StaffPaymentMethod) {
    return this.request(() => this.client.post<ApiResult<{ payments: StaffPayment[]; totalCents: number }>>("/workforce/payments/all", { weekStart, method }));
  }

  /** Recibo de um pagamento em PDF (FP-26). */
  static async receipt(paymentId: string) {
    const response = await this.client.get<Blob>(`/workforce/payments/${paymentId}/receipt`, { responseType: "blob" });
    return response.data;
  }

  /** "Baixar recibos": os recibos da semana num PDF só. */
  static async weekReceipts(start: string) {
    const response = await this.client.get<Blob>("/workforce/payments/receipts", { params: { start }, responseType: "blob" });
    return response.data;
  }
}
