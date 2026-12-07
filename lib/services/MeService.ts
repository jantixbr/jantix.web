import { Service } from "@/lib/api/client";
import { ApiResult } from "@/lib/api/types/ApiResult";
import { Me } from "@/lib/api/types/me";

export class MeService extends Service {
  static get() {
    return this.request(() => this.client.get<ApiResult<Me>>("/me"));
  }
}
