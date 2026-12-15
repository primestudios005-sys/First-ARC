import assert from "node:assert/strict";
import test from "node:test";
import {
  cancelPartnerInvite, cheerPresets, createPartnerInvite, loadPartners, loadReceivedCheers,
  redeemPartnerInvite, removePartner, sendPartnerCheer,
} from "../app/partners/partner-data.ts";

test("partner operations use restricted RPCs without a supplied user ID", async () => {
  const calls = [];
  const client = {
    rpc(name, args) {
      calls.push([name, args]);
      return Promise.resolve({ data: name === "accept_partner_invite" ? "limited" : null });
    },
  };

  await loadPartners(client);
  await createPartnerInvite(client);
  await cancelPartnerInvite(client);
  assert.equal(await redeemPartnerInvite(client, "ACDE3479"), "limited");
  await removePartner(client, "connection");
  await sendPartnerCheer(client, "connection", cheerPresets[0]);
  await loadReceivedCheers(client);

  assert.deepEqual(calls, [
    ["get_first_arc_partners", undefined],
    ["create_partner_invite", undefined],
    ["cancel_partner_invite", undefined],
    ["accept_partner_invite", { p_code: "ACDE3479" }],
    ["remove_partner", { p_connection_id: "connection" }],
    ["send_partner_cheer", { p_connection_id: "connection", p_preset: "Keep going!" }],
    ["list_received_partner_cheers", undefined],
  ]);
});

test("partner data loading propagates errors and supports cancellation", async () => {
  const { signal } = new AbortController();
  const error = new Error("Request failed");
  const client = {
    rpc() {
      return {
        abortSignal(requestSignal) {
          assert.equal(requestSignal, signal);
          return Promise.resolve({ error });
        },
      };
    },
  };

  await assert.rejects(loadPartners(client, signal), error);
});
