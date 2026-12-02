export interface Customer {
  name?: string;
  phone?: string;
  email?: string;
}

export interface Item {
  name: string;
  quantity: number;
  price: number;
}

export interface SettlementAccount {
  bank: string;
  account_number: string;
  account_name?: string;
}

export interface CheckoutParams {
  /** Amount in ETB. Required unless items are priced. */
  amount?: number;
  items?: Item[];
  successUrl?: string;
  failureUrl?: string;
  cancelUrl?: string;
  /** Receives the webhook when the payment completes. */
  callbackUrl?: string;
  nonce?: string;
  expiresMinutes?: number;
  customer?: Customer;
  metadata?: Record<string, unknown>;
  settlementAccounts?: SettlementAccount[];
  savedAccountIds?: number[];
}

export interface Checkout {
  orderId: string;
  token: string;
  status: string;
  amount: number;
  currency: string;
  paymentMethod?: string;
  paymentReference?: string;
  payUrl?: string;
  expiresAt?: string;
  customer?: Customer;
  items?: Item[];
  metadata?: Record<string, unknown>;
  /** The full decoded response object. */
  raw: Record<string, unknown>;
}

export interface ConfirmParams {
  paymentMethod?: string;
  paymentReference?: string;
  phone?: string;
  accountNumber?: string;
}

export interface ConfirmResult {
  ok: boolean;
  error?: string;
  redirect?: string;
  checkout?: Checkout;
}

export interface VerifyParams {
  url?: string;
  bank?: string;
  reference?: string;
  phone?: string;
  accountNumber?: string;
  settlementAccount?: string;
  expectedAmount?: number;
}

export interface VerifyResult {
  valid: boolean;
  status: string;
  bank?: string;
  logoUrl?: string;
  cached: boolean;
  data?: Record<string, unknown>;
  error?: string;
  raw: Record<string, unknown>;
}

export interface Institution {
  slug: string;
  name: string;
  logo_url?: string;
  enabled?: boolean;
  needs_account?: boolean;
}

export interface WebhookEvent {
  sessionId: string;
  order_id: string;
  order_number?: string;
  nonce?: string;
  status: string;
  amount: number;
  totalAmount: number;
  currency: string;
  payment_method?: string;
  payment_reference?: string;
  failure_reason?: string;
  paid_at?: string | null;
  expires_at?: string;
  customer: Customer;
  items: Item[];
  metadata: Record<string, unknown>;
}
