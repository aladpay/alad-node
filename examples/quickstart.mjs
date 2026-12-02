// Minimal end-to-end example for the Alad Node SDK.
// Run:  npm run build && ALAD_API_KEY=lk_live_... node examples/quickstart.mjs
import { Alad } from "@aladpay/sdk";

const alad = new Alad(process.env.ALAD_API_KEY ?? "lk_live_...");

// 1. Create a hosted checkout and send the payer to payUrl.
const checkout = await alad.createCheckout({
  amount: 250, // ETB
  successUrl: "https://shop.example/success",
  callbackUrl: "https://shop.example/webhooks/alad",
  customer: { name: "Abebe", phone: "0911000000" },
});
console.log("Pay URL:", checkout.payUrl);
console.log("Order:", checkout.orderId, "status:", checkout.status);

// 2. Later, confirm status (poll or from your webhook).
const latest = await alad.getCheckout(checkout.token);
console.log("Latest status:", latest.status);

// 3. Verify a bank reference directly.
const result = await alad.verify({ bank: "cbe", reference: "FT25ABC123" });
console.log("Verify:", result.status, "valid:", result.valid);
