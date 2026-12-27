import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { CreateGoalPayload, Goal, GoalPreview, GoalsResponse } from "@/lib/api/types/workforce";

/** Metas por cargo (MT-08 a MT-16). */
export class GoalService extends Service {
  static list(date?: string) {
    return this.request(() => this.client.get<ApiResult<GoalsResponse>>("/goals", { params: { date } }));
  }

  static create(payload: CreateGoalPayload) {
    return this.request(() => this.client.post<ApiResult<Goal>>("/goals", payload));
  }

  static update(id: string, payload: Partial<{ name: string; target: number; bonusCents: number; tip: string; rankingEnabled: boolean; active: boolean; clearCondition: boolean }>) {
    return this.request(() => this.client.patch<ApiResult<Goal>>(`/goals/${id}`, payload));
  }

  static preview(payload: Pick<CreateGoalPayload, "scope" | "role" | "appliesTo" | "memberIds" | "indicator" | "target" | "period">) {
    return this.request(() => this.client.post<ApiResult<GoalPreview>>("/goals/preview", payload));
  }
}
