import assert from "node:assert/strict";
import test from "node:test";
import { parseCsvLine, parseFinanceAmount } from "../src/modules/finance/rules.js";

test("finance CSV parser preserves quoted commas", () => {
  assert.deepEqual(parseCsvLine('"Salário, principal","5.250,00",Renda,2026-12,INCOME'), ["Salário, principal", "5.250,00", "Renda", "2026-12", "INCOME"]);
});

test("finance amount parser handles Brazilian currency safely", () => {
  assert.equal(parseFinanceAmount("R$ 1.234,56"), 1234.56);
  assert.throws(() => parseFinanceAmount("abc"));
  assert.throws(() => parseFinanceAmount("0"));
});
