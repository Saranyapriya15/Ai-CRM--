import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  defaults,
  score,
  classify,
  move,
  series,
  shift,
  isOpen,
  priority,
  suggestion,
  totalValue,
} from "../crm/model.ts";
import { seed } from "../crm/seed.ts";

const day = "2026-12-13";
const data = seed(day);
test("fictional workspace and due dates are internally consistent", () => {
  assert.equal(data.customers.length, 128);
  assert.equal(new Set(data.customers.map((x) => x.email)).size, 128);
  assert.equal(data.customers.filter(isOpen).length, 86);
  assert.equal(data.customers.filter((c) => c.follow_up && c.follow_up <= day).length, 6);
  assert.equal(priority(data.customers.filter(isOpen), defaults)[0].name, "Priya Sharma");
  for (const c of data.customers) {
    assert.equal(c.won_at === null, isOpen(c));
    assert.ok(c.created_at <= c.last_contact && c.last_contact <= day);
    assert.ok(c.email.endsWith("@example.com"));
  }
});
test("keyword sentiment handles neutral text and gives negative feedback priority", () => {
  assert.equal(classify("I am READY").label, "Positive");
  assert.equal(classify("Please call tomorrow.").label, "Neutral");
  assert.equal(classify("Not interested, thanks").label, "Negative");
  assert.equal(classify("Great, but worried about delays").label, "Negative");
});
test("weighted scoring has 0 and 100 endpoints, threshold cap and zero-weight support", () => {
  const low = { ...blank(1, "New lead", day), last_message: "Expensive", engagement: 0 };
  assert.equal(score(low, defaults).total, 0);
  const high = {
    ...low,
    engagement: 100,
    stage: "Negotiation",
    decision_maker: true,
    last_message: "Great",
    deal_value: 999999,
  };
  assert.equal(score(high, defaults).total, 100);
  assert.equal(
    score({ ...high, last_message: "Too expensive" }, { ...defaults, sentiment: 0 }).total,
    100,
  );
  assert.equal(score({ ...high, deal_value: 25000 }, defaults).total, 90);
  assert.equal(score(data.customers[0], defaults).total, 96);
  for (const c of data.customers)
    for (const r of [defaults, { ...defaults, stage: 100 }, { ...defaults, sentiment: 0, target: 1 }]) {
      const n = score(c, r).total;
      assert.ok(Number.isInteger(n) && n >= 0 && n <= 100);
    }
});
test("a win leaves the pipeline, books exactly once, and reverses on reopening", () => {
  const deal = data.customers[0];
  const won = move(deal, "Won", day);
  assert.equal(won.won_at, day);
  assert.equal(move(won, "Won", shift(day, 1)).won_at, day);
  assert.equal(totalValue([won].filter(isOpen)), 0);
  assert.equal(series([won], day, 30).at(-1).value, deal.deal_value);
  const reopened = move(won, "Proposal", day);
  assert.equal(reopened.won_at, null);
  assert.equal(series([reopened], day, 30).at(-1).value, 0);
});
test("chart comparisons cover adjacent periods without double counting", () => {
  for (const n of [7, 30, 90]) {
    const prev = series(data.customers, day, n, true),
      now = series(data.customers, day, n);
    assert.equal(prev.at(-1).to, shift(now[0].from, -1));
    assert.equal(now.at(-1).to, day);
    assert.equal(
      now.reduce((s, b) => s + b.value, 0),
      totalValue(data.customers.filter((c) => c.won_at && c.won_at >= now[0].from)),
    );
  }
});
test("tone, deal stage and sentiment drive follow-up suggestions", () => {
  const c = data.customers[0];
  assert.match(suggestion(c, "Formal"), /Dear Priya Sharma/);
  assert.match(suggestion(c), /final terms/);
  assert.match(suggestion(move(c, "Won", day)), /onboarding/);
  assert.match(suggestion({ ...c, last_message: "Unhappy" }), /sorry/);
});
