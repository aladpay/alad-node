# @aladpay/sdk

Official Node.js / TypeScript client for the [Alad](https://alad.et) payments
API — hosted checkout and payment verification for Ethiopian banks and wallets.

```bash
npm install @aladpay/sdk
```

## Usage

```ts
import { Alad } from "@aladpay/sdk";

const alad = new Alad("lk_live_..."); // your API key

const checkout = await alad.createCheckout({
  amount: 250, // ETB
  successUrl: "https://shop.example/success",
  callbackUrl: "https://shop.example/webhooks/alad",
  customer: { name: "Abebe", phone: "0911000000" },
});

console.log("Send the payer to:", checkout.payUrl);
```

Point at a sandbox with `new Alad(key, { baseUrl: "https://sandbox.api.alad.et" })`.

## API

| Method | Description |
|---|---|
| `createCheckout(params)` | Create a hosted checkout; redirect to `checkout.payUrl`. |
| `getCheckout(token)` | Fetch a session by token or order id. |
| `cancelCheckout(token)` | Cancel an open session. |
| `confirmCheckout(token, params)` | Submit a payment reference. |
| `verify(params)` | Verify a payment at the source. |
| `listInstitutions()` | Supported banks and wallets. |
| `listPlans()` | Public pricing plans. |
| `getStatus()` | Platform status. |

Non-2xx responses throw `AladError` (`statusCode`, `message`, `body`).

## Webhooks

```ts
import { parseWebhook, isPaid } from "@aladpay/sdk";

const event = parseWebhook(requestBody);
if (isPaid(event)) {
  // fulfil order event.order_id
}
```

Webhooks are not yet signed — confirm with `getCheckout` before fulfilling.

## Examples

- [`examples/quickstart.mjs`](examples/quickstart.mjs) — create, fetch and verify from a script.
- [`examples/shop.mjs`](examples/shop.mjs) — a small `node:http` web shop with a pay button,
  success page, webhook handler and a `/verify` endpoint.

```bash
npm run build
ALAD_API_KEY=lk_test_... PUBLIC_URL=https://your-tunnel.example node examples/shop.mjs
```

## License

MIT
