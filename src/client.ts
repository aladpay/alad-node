import type {
  Checkout,
  CheckoutParams,
  ConfirmParams,
  ConfirmResult,
  Institution,
  VerifyParams,
  VerifyResult,
} from "./types.js";

export const DEFAULT_BASE_URL = "https://api.alad.et";
export const VERSION = "0.1.0";

export class AladError extends Error {
  readonly statusCode: number;
  readonly body?: Record<string, unknown>;
  constructor(statusCode: number, message: string, body?: Record<string, unknown>) {
    super(message);
    this.name = "AladError";
    this.statusCode = statusCode;
    this.body = body;
  }
}

export interface ClientOptions {
  baseUrl?: string;
  /** Custom fetch implementation (defaults to global fetch). */
  fetch?: typeof fetch;
  /** Per-request timeout in milliseconds (default 30000). */
  timeoutMs?: number;
}

function str(o: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v !== "") return v;
  }
  return undefined;
}

function num(o: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number") return v;
  }
  return undefined;
}

function toCheckout(o: Record<string, unknown>): Checkout {
  return {
    orderId: str(o, "order_id", "sessionId", "session_id") ?? "",
    token: str(o, "token") ?? "",
    status: str(o, "status") ?? "",
    amount: num(o, "amount", "totalAmount", "total_amount") ?? 0,
    currency: str(o, "currency") ?? "",
    paymentMethod: str(o, "payment_method"),
    paymentReference: str(o, "payment_reference"),
    payUrl: str(o, "pay_url", "paymentUrl", "payment_url"),
    expiresAt: str(o, "expires_at"),
    customer: o.customer as Checkout["customer"],
    items: o.items as Checkout["items"],
    metadata: o.metadata as Record<string, unknown> | undefined,
    raw: o,
  };
}

function obj(o: Record<string, unknown>, ...keys: string[]): Record<string, unknown> {
  for (const k of keys) {
    const v = o[k];
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  }
  return {};
}

/** Alad payments API client. */
export class Alad {
  readonly #apiKey: string;
  readonly #baseUrl: string;
  readonly #fetch: typeof fetch;
  readonly #timeoutMs: number;

  constructor(apiKey: string, options: ClientOptions = {}) {
    if (!apiKey) throw new Error("Alad: apiKey is required");
    this.#apiKey = apiKey;
    this.#baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.#fetch = options.fetch ?? globalThis.fetch;
    this.#timeoutMs = options.timeoutMs ?? 30_000;
  }

  async #request<T = Record<string, unknown>>(
    method: string,
    path: string,
    opts: { query?: Record<string, string | number | undefined>; body?: unknown } = {},
  ): Promise<T> {
    const url = new URL(this.#baseUrl + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    let res: Response;
    try {
      res = await this.#fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.#apiKey}`,
          Accept: "application/json",
          "User-Agent": `alad-node/${VERSION}`,
          ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    let json: Record<string, unknown> = {};
    if (text) {
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        json = {};
      }
    }
    if (!res.ok) {
      throw new AladError(res.status, str(json, "msg", "error", "message") ?? `HTTP ${res.status}`, json);
    }
    return json as T;
  }

  async createCheckout(params: CheckoutParams): Promise<Checkout> {
    const body: Record<string, unknown> = {
      amount: params.amount,
      items: params.items,
      success_url: params.successUrl,
      failure_url: params.failureUrl,
      cancel_url: params.cancelUrl,
      callback_url: params.callbackUrl,
      nonce: params.nonce,
      expires_minutes: params.expiresMinutes,
      metadata: params.metadata,
      settlement_accounts: params.settlementAccounts,
      saved_account_ids: params.savedAccountIds,
      name: params.customer?.name,
      phone: params.customer?.phone,
      email: params.customer?.email,
    };
    const env = await this.#request("POST", "/api/v1/checkout/session", { body });
    const data = obj(env, "data");
    if (data.order_id === undefined && env.order_id !== undefined) data.order_id = env.order_id;
    if (data.pay_url === undefined && env.pay_url !== undefined) data.pay_url = env.pay_url;
    return toCheckout(data);
  }

  async getCheckout(token: string): Promise<Checkout> {
    const env = await this.#request("GET", `/api/v1/checkouts/${encodeURIComponent(token)}`);
    return toCheckout(obj(env, "checkout", "data"));
  }

  async cancelCheckout(token: string): Promise<Checkout> {
    const env = await this.#request("POST", `/api/v1/checkouts/${encodeURIComponent(token)}/cancel`);
    return toCheckout(obj(env, "checkout", "data"));
  }

  async confirmCheckout(token: string, params: ConfirmParams): Promise<ConfirmResult> {
    const env = await this.#request("POST", `/api/v1/checkouts/${encodeURIComponent(token)}/confirm`, {
      body: {
        payment_method: params.paymentMethod,
        payment_reference: params.paymentReference,
        phone: params.phone,
        account_number: params.accountNumber,
      },
    });
    const checkoutObj = obj(env, "checkout", "data");
    return {
      ok: env.ok === true,
      error: str(env, "error"),
      redirect: str(env, "redirect"),
      checkout: Object.keys(checkoutObj).length ? toCheckout(checkoutObj) : undefined,
    };
  }

  async verify(params: VerifyParams): Promise<VerifyResult> {
    const o = await this.#request("GET", "/api/v2/verify", {
      query: {
        url: params.url,
        bank: params.bank,
        reference: params.reference,
        phone: params.phone,
        account_number: params.accountNumber,
        settlement_account: params.settlementAccount,
        expected_amount: params.expectedAmount,
      },
    });
    return {
      valid: o.valid === true,
      status: str(o, "status") ?? "",
      bank: str(o, "bank"),
      logoUrl: str(o, "logo_url"),
      cached: o.cached === true,
      data: o.data as Record<string, unknown> | undefined,
      error: str(o, "error"),
      raw: o,
    };
  }

  async listInstitutions(): Promise<Institution[]> {
    const env = await this.#request<{ data?: Institution[] }>("GET", "/api/v1/institutions");
    return env.data ?? [];
  }

  async listPlans(): Promise<Record<string, unknown>[]> {
    const env = await this.#request<{ data?: Record<string, unknown>[] }>("GET", "/api/v1/plans");
    return env.data ?? [];
  }

  async getStatus(): Promise<Record<string, unknown>> {
    return this.#request("GET", "/api/v1/status");
  }
}
