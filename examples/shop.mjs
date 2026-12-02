// Example shop: a tiny web app that takes payments through Alad, using only
// node:http so it has no dependencies besides the SDK.
//
//   GET  /                 product page with a "Pay" button
//   POST /checkout         creates a hosted checkout and redirects to Alad
//   GET  /success          where Alad sends the payer back
//   POST /webhooks/alad    Alad's callback; re-checks the session before fulfilling
//   GET  /verify?bank=cbe&reference=FT...   verify a transfer reference
//
// Run:  npm run build && ALAD_API_KEY=lk_test_... PUBLIC_URL=https://your-tunnel.example node examples/shop.mjs
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Alad, AladError, parseWebhook } from "@aladpay/sdk";

const PORT = Number(process.env.PORT ?? 8000);
const PUBLIC_URL = (process.env.PUBLIC_URL ?? `http://localhost:${PORT}`).replace(/\/+$/, "");
const alad = new Alad(process.env.ALAD_API_KEY ?? "lk_test_replace_me", {
  baseUrl: process.env.ALAD_BASE_URL,
});

const product = { name: "Habesha coffee, 500g", price: 250 };
const paidOrders = new Set(); // use your database in a real app

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = `<!doctype html><meta charset="utf-8"><title>Alad example shop</title>
<body style="font-family:system-ui;max-width:32rem;margin:4rem auto">
<h1>${escape(product.name)}</h1><p>${product.price.toFixed(2)} ETB</p>
<form method="post" action="/checkout"><button>Pay with Alad</button></form></body>`;

function send(res, status, body, type = "text/html") {
  res.writeHead(status, { "Content-Type": `${type}; charset=utf-8` });
  res.end(body);
}
const json = (res, status, obj) => send(res, status, JSON.stringify(obj), "application/json");

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, PUBLIC_URL);
  try {
    if (req.method === "GET" && url.pathname === "/") return send(res, 200, page);

    if (req.method === "POST" && url.pathname === "/checkout") {
      const checkout = await alad.createCheckout({
        amount: product.price,
        items: [{ name: product.name, quantity: 1, price: product.price }],
        successUrl: `${PUBLIC_URL}/success`,
        cancelUrl: `${PUBLIC_URL}/`,
        callbackUrl: `${PUBLIC_URL}/webhooks/alad`,
        nonce: randomUUID(), // idempotency key
      });
      res.writeHead(303, { Location: checkout.payUrl ?? "/" });
      return res.end();
    }

    if (req.method === "GET" && url.pathname === "/success") {
      return send(res, 200, `<p>Thanks! Order ${escape(url.searchParams.get("order_id") ?? "")} is being confirmed.</p>`);
    }

    if (req.method === "POST" && url.pathname === "/webhooks/alad") {
      const event = parseWebhook(await readBody(req));
      // Webhooks are unsigned: always re-check with the API before fulfilling.
      const checkout = await alad.getCheckout(event.order_id || event.sessionId);
      const paid = checkout.status === "paid" || checkout.status === "completed";
      if (paid && !paidOrders.has(checkout.orderId)) {
        paidOrders.add(checkout.orderId);
        console.log(`fulfil order ${checkout.orderId}: ${checkout.amount} ${checkout.currency}`);
      }
      return json(res, 200, { received: true });
    }

    if (req.method === "GET" && url.pathname === "/verify") {
      const q = url.searchParams;
      const r = await alad.verify({
        url: q.get("url") ?? undefined,
        bank: q.get("bank") ?? undefined,
        reference: q.get("reference") ?? undefined,
      });
      return json(res, 200, { valid: r.valid, status: r.status, bank: r.bank, data: r.data ?? null });
    }

    send(res, 404, "not found", "text/plain");
  } catch (err) {
    if (err instanceof AladError) return json(res, err.statusCode || 502, { error: err.message });
    console.error(err);
    json(res, 400, { error: String(err?.message ?? err) });
  }
});

server.listen(PORT, () => console.log(`Example shop on http://localhost:${PORT}`));
