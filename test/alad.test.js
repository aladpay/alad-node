import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Alad, AladError, parseWebhook, isPaid } from "../dist/index.js";

function withServer(handler, fn) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handler);
    server.listen(0, async () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      try {
        await fn(new Alad("lk_test_key", { baseUrl: base }));
        resolve();
      } catch (e) {
        reject(e);
      } finally {
        server.close();
      }
    });
  });
}

test("createCheckout maps data + top-level fields", async () => {
  await withServer(
    (req, res) => {
      assert.equal(req.url, "/api/v1/checkout/session");
      assert.equal(req.method, "POST");
      assert.equal(req.headers["authorization"], "Bearer lk_test_key");
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({
        success: true,
        order_id: "LK123",
        pay_url: "https://pay.alad.et/LK123",
        data: { sessionId: "LK123", token: "tok_1", paymentUrl: "https://pay.alad.et/LK123", totalAmount: 250, currency: "ETB" },
      }));
    },
    async (client) => {
      const co = await client.createCheckout({ amount: 250, successUrl: "https://x/ok" });
      assert.equal(co.orderId, "LK123");
      assert.equal(co.token, "tok_1");
      assert.equal(co.payUrl, "https://pay.alad.et/LK123");
      assert.equal(co.amount, 250);
      assert.equal(co.currency, "ETB");
    },
  );
});

test("verify hits v2 and maps result", async () => {
  await withServer(
    (req, res) => {
      assert.ok(req.url.startsWith("/api/v2/verify"));
      assert.ok(req.url.includes("reference=FT123"));
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ valid: true, status: "valid", bank: "cbe", data: { amount: 100 } }));
    },
    async (client) => {
      const r = await client.verify({ bank: "cbe", reference: "FT123" });
      assert.equal(r.valid, true);
      assert.equal(r.status, "valid");
      assert.equal(r.bank, "cbe");
    },
  );
});

test("non-2xx throws AladError", async () => {
  await withServer(
    (req, res) => {
      res.statusCode = 401;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: true, msg: "invalid or missing API key" }));
    },
    async (client) => {
      await assert.rejects(
        () => client.listInstitutions(),
        (e) => e instanceof AladError && e.statusCode === 401 && e.message === "invalid or missing API key",
      );
    },
  );
});

test("parseWebhook + isPaid", () => {
  const e = parseWebhook('{"order_id":"LK1","status":"paid","amount":250,"customer":{"name":"Abebe"}}');
  assert.equal(e.order_id, "LK1");
  assert.equal(isPaid(e), true);
});
