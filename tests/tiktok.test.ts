import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { sanearDatosTikTok } from "@/lib/tiktok/events-api";

describe("Events API de TikTok", () => {
  test("acepta solo los identificadores esperados", () => {
    const eventId = "123e4567-e89b-12d3-a456-426614174000";
    assert.deepEqual(sanearDatosTikTok({ eventId, ttclid: "E.C.P.abc123XYZ", ttp: "2abc.def" }), { eventId, ttclid: "E.C.P.abc123XYZ", ttp: "2abc.def" });
    assert.deepEqual(sanearDatosTikTok({ eventId, ttclid: "<script>", correo: "a@b.com" }), { eventId });
  });
  test("sin event_id válido no se manda nada", () => {
    assert.equal(sanearDatosTikTok({ ttclid: "E.C.P.abc123XYZ" }), null);
    assert.equal(sanearDatosTikTok("x"), null);
    assert.equal(sanearDatosTikTok({ eventId: "a b" }), null);
  });
});
