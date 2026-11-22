// 2026-11-22 — final software push before the admin handoff.
//
// Software-only gaps found by a read-only audit of HEAD 8d47386 and closed here:
//   1. CRM: a double-submitted lead / customer made two rows; two "create
//      customer" clicks on one lead could make two accounts.
//   2. Staging (QuickBooks boundary): two syncs staging the same outside
//      transaction at once threw on the unique key.
//   3. A cost-calculator-only jar name fell into the sellable Jars sales rule.
//   4. A double-submitted manual stock adjustment moved stock twice.
// (The reprint "second layer" fix is in shared-production-backbone; the watcher
// v1.12 pins are in print-intake-watcher-recovery.)

import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { CRM_REPLAY_WINDOW_MS, convertLeadToAccount, createLead, isRecentReplay } from "../app/lib/crm.server";
import { ACCOUNT_REPLAY_WINDOW_MS, createAccount } from "../app/lib/crm-accounts.server";
import { stageTransaction } from "../app/lib/staged-transaction.server";
import { productFamilySalesRuleFor } from "../app/lib/product-family-sales-rules";

const src = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

// A small in-memory Prisma stand-in. Every call is async, so two requests
// started together really do interleave at each await.
let tables: Record<string, any[]> = {};
let seq = 0;
const same = (a: any, b: any) => (a ?? null) === (b ?? null);
const match = (row: any, where: any = {}) => Object.entries(where || {}).every(([key, value]) => same(row[key], value));
function fakeDb(): any {
  const model = (name: string) => ({
    findFirst: async (args: any = {}) => { const found = (tables[name] ||= []).find((row) => match(row, args.where)); return found ? { ...found } : null; },
    findMany: async (args: any = {}) => (tables[name] ||= []).filter((row) => match(row, args.where)).sort((a, b) => b.createdAt - a.createdAt).slice(0, args.take ?? 1000).map((row) => ({ ...row })),
    create: async (args: any) => { const row = { id: `${name}_${++seq}`, createdAt: new Date(), ...args.data }; (tables[name] ||= []).push(row); return { ...row }; },
    update: async (args: any) => { const found = (tables[name] ||= []).find((row) => match(row, args.where)); Object.assign(found, args.data); return { ...found }; },
    updateMany: async (args: any) => { const found = (tables[name] ||= []).filter((row) => match(row, args.where)); found.forEach((row) => Object.assign(row, args.data)); return { count: found.length }; },
  });
  return new Proxy({}, { get: (_t, key: string) => model(key) });
}
const SHOP = "shop-1";
const lead = { company: "Krud Cafe", contactName: "Sam", email: "sam@krud.test", phone: "555-0100", source: "phone", productInterest: "4x5 bags", notes: "wants 500" };

beforeEach(() => { tables = {}; seq = 0; });

describe("1. CRM duplicate protection", () => {
  it("the same lead submitted twice is ONE lead; the second answer says so", async () => {
    const db = fakeDb();
    const first = await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    const second = await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    expect(first.ok && second.ok).toBe(true);
    expect(tables.crmLead).toHaveLength(1);
    expect((second as any).lead.id).toBe((first as any).lead.id);
    expect(second.message).toContain("already created a moment ago");
    expect(tables.crmLeadEvent).toHaveLength(1); // no second "created" history line
  });

  it("a different enquiry, another shop, or the same enquiry later is still a new lead", async () => {
    const db = fakeDb();
    await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    await createLead(db, { shop: SHOP, actor: "u1", fields: { ...lead, notes: "now wants 1,000" } });
    await createLead(db, { shop: SHOP, actor: "u1", fields: { ...lead, productInterest: "jars" } });
    await createLead(db, { shop: "shop-2", actor: "u1", fields: lead });
    expect(tables.crmLead).toHaveLength(4);
    tables.crmLead.forEach((row) => { row.createdAt = new Date(Date.now() - CRM_REPLAY_WINDOW_MS - 1000); });
    await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    expect(tables.crmLead).toHaveLength(5);
  });

  it("a lead that has moved on (not 'new') never swallows a fresh identical enquiry", async () => {
    const db = fakeDb();
    await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    tables.crmLead[0].status = "contacted";
    await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    expect(tables.crmLead).toHaveLength(2);
  });

  it("the replay window: only a readable time inside the window counts", () => {
    const now = new Date("2026-11-22T12:00:00Z");
    expect(isRecentReplay(new Date(now.getTime() - 1000), now)).toBe(true);
    expect(isRecentReplay(new Date(now.getTime() - CRM_REPLAY_WINDOW_MS - 1), now)).toBe(false);
    expect(isRecentReplay(new Date(now.getTime() + 5000), now)).toBe(false);
    expect(isRecentReplay(null, now)).toBe(false);
    expect(isRecentReplay("not a date", now)).toBe(false);
  });

  it("two 'create customer' clicks on one lead at the same moment leave ONE active customer", async () => {
    const db = fakeDb();
    const created = await createLead(db, { shop: SHOP, actor: "u1", fields: { ...lead, email: "" } }); // no email = nothing to match on
    const id = (created as any).lead.id;
    const [a, b] = await Promise.all([convertLeadToAccount(db, { shop: SHOP, id, actor: "u1" }), convertLeadToAccount(db, { shop: SHOP, id, actor: "u2" })]);
    expect(a.ok && b.ok).toBe(true);
    const active = tables.crmAccount.filter((row) => row.active);
    expect(active).toHaveLength(1);
    expect(tables.crmLead[0].accountId).toBe(active[0].id);
    expect((a as any).accountId).toBe(active[0].id);
    expect((b as any).accountId).toBe(active[0].id);
    expect([(a as any).created, (b as any).created].filter(Boolean)).toHaveLength(1);
    expect(tables.crmLeadEvent.filter((row) => row.event === "account_linked")).toHaveLength(1);
    // a third click later is the plain idempotent answer
    const again = await convertLeadToAccount(db, { shop: SHOP, id, actor: "u1" });
    expect(again).toMatchObject({ ok: true, accountId: active[0].id, created: false });
    expect(tables.crmAccount.filter((row) => row.active)).toHaveLength(1);
  });

  it("an existing customer reused by e-mail is never switched off by a lost race", async () => {
    const db = fakeDb();
    const existing = await createAccount(db, { shop: SHOP, actor: "u1", fields: { company: "Krud Cafe", email: "sam@krud.test" } });
    const created = await createLead(db, { shop: SHOP, actor: "u1", fields: lead });
    const id = (created as any).lead.id;
    await Promise.all([convertLeadToAccount(db, { shop: SHOP, id, actor: "u1" }), convertLeadToAccount(db, { shop: SHOP, id, actor: "u2" })]);
    expect(tables.crmAccount).toHaveLength(1);
    expect(tables.crmAccount[0]).toMatchObject({ id: (existing as any).accountId, active: true });
  });

  it("a customer with no e-mail added twice is ONE customer; a different phone or a later entry is not merged", async () => {
    const db = fakeDb();
    const fields = { company: "Leaf Labs", contactName: "Lee", phone: "555-0101" };
    const first = await createAccount(db, { shop: SHOP, actor: "u1", fields });
    const second = await createAccount(db, { shop: SHOP, actor: "u1", fields });
    expect(tables.crmAccount).toHaveLength(1);
    expect(second).toMatchObject({ ok: true, created: false, accountId: (first as any).accountId });
    expect(tables.crmAccountEvent).toHaveLength(1);
    await createAccount(db, { shop: SHOP, actor: "u1", fields: { ...fields, phone: "555-0199" } });
    expect(tables.crmAccount).toHaveLength(2);
    tables.crmAccount.forEach((row) => { row.createdAt = new Date(Date.now() - ACCOUNT_REPLAY_WINDOW_MS - 1000); });
    await createAccount(db, { shop: SHOP, actor: "u1", fields }); // same name weeks later is the owner's call, not ours
    expect(tables.crmAccount).toHaveLength(3);
  });

  it("no CRM path deletes a customer or a lead", () => {
    for (const file of ["app/lib/crm.server.ts", "app/lib/crm-accounts.server.ts"]) expect(src(file)).not.toMatch(/\.delete\(|\.deleteMany\(/);
  });
});

describe("2. Staging boundary — two syncs at once", () => {
  const input = { shop: SHOP, source: "quickbooks_invoice" as const, externalId: "INV-1001", docNumber: "1001", customerName: "Krud Cafe", totalAmount: 250, lines: [] as any[] };

  function racingDb() {
    const stored: any[] = [];
    let finds = 0;
    const calls = { create: 0, update: 0 };
    const db = {
      stagedTransaction: {
        // the first look sees nothing (the other sync has not committed yet)
        findUnique: async () => (finds++ === 0 ? null : stored[0] ? { ...stored[0] } : null),
        create: async (args: any) => {
          calls.create++;
          if (!stored.length) stored.push({ id: "st_other", ...args.data, totalAmount: 1 }); // the other sync wins
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
        },
        update: async (args: any) => { calls.update++; Object.assign(stored[0], args.data); return { ...stored[0] }; },
      },
    };
    return { db, stored, calls };
  }

  it("the loser of the race refreshes the winner's row instead of throwing", async () => {
    const { db, stored, calls } = racingDb();
    await expect(stageTransaction(db, input)).resolves.toEqual({ result: "refreshed", id: "st_other" });
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ totalAmount: 250, status: "staged" });
    expect(calls).toEqual({ create: 1, update: 1 });
  });

  it("any other database error is still raised, and so is a unique error with no row behind it", async () => {
    const boom = { stagedTransaction: { findUnique: async () => null, create: async () => { throw Object.assign(new Error("connection lost"), { code: "P1001" }); } } };
    await expect(stageTransaction(boom, input)).rejects.toThrow("connection lost");
    const ghost = { stagedTransaction: { findUnique: async () => null, create: async () => { throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" }); } } };
    await expect(stageTransaction(ghost, input)).rejects.toThrow("Unique constraint failed");
  });

  it("the QuickBooks adapter is still read-only and unconnected: no network, no credentials, no write method", () => {
    const adapter = src("app/lib/quickbooks-adapter.server.ts");
    expect(adapter).not.toMatch(/\bfetch\(|axios|intuit\.com|client_secret|refresh_token|access_token/i);
    expect(adapter).not.toMatch(/\b(create|update|delete|send|void)(Invoice|Estimate|Customer|Payment)\b/);
    expect(adapter).toContain("QUICKBOOKS_NOT_CONNECTED");
  });
});

describe("3. A cost-calculator-only jar never takes the sellable Jars rule", () => {
  it("Eris names go to manual review; real jar names are unchanged", () => {
    for (const name of ["Eris 60ml jar", "eris 120 ml Jar", "60ml ERIS jar with label", "Jar - Eris 120ML"]) {
      const rule = productFamilySalesRuleFor(name);
      expect(rule.key, name).toBe("custom-other");
      expect(rule.agentFirmPricingAllowed, name).toBe(false);
    }
    for (const name of ["jars", "Miron 50ml jar", "100ml tall jar", "60ml jar"]) expect(productFamilySalesRuleFor(name).key, name).toBe("jars");
  });
});

describe("4. A double-submitted stock adjustment moves stock once", () => {
  it("the replay check runs before the stock movement, on the same material, quantity, job and note", () => {
    const route = src("app/routes/app.erp.production.tsx");
    const start = route.indexOf('if (intent === "adjustInventory") {');
    const block = route.slice(start, route.indexOf('if (intent === "addNote") {', start));
    const guard = block.indexOf("const adjustReplay = await db.materialInventoryMovement.findFirst({");
    const move = block.indexOf("applyStockMovement(tx, {");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(move);
    expect(block).toContain('where: { shop, materialId: material.id, movementType: "adjustment", source: "manual", quantity, jobId: jobId || null, notes, createdAt: { gte: new Date(Date.now() - MATERIAL_USAGE_REPLAY_WINDOW_MS) } }');
    expect(block).toContain("if (adjustReplay) return Response.json({ ok: true,");
    // a replay is answered before anything is written
    expect(block.slice(0, guard)).not.toMatch(/\.create\(|\.update\(|applyStockMovement/);
  });
});
