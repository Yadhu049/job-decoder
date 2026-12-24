// The "is it in the text?" checks: facts the model made up are removed,
// real facts are kept exactly as written.
import { test } from "node:test";
import assert from "node:assert/strict";
import { amounts, sameAmount, verify } from "../lib/verify.ts";
import type { JobAnalysis } from "../lib/job-schema.ts";

const base = (over: Partial<JobAnalysis> = {}): JobAnalysis => ({
  role_title: "Junior Developer",
  company: null,
  seniority: "junior",
  years_experience: { min: null, max: null },
  must_have_skills: [],
  nice_to_have_skills: [],
  salary: null,
  work_mode: "onsite",
  location: null,
  employment_type: "full-time",
  red_flags: [],
  summary: "A junior developer role.",
  ...over,
});

test("amounts: Indian and international number styles", () => {
  assert.deepEqual(amounts("₹3 LPA"), [300000]);
  assert.deepEqual(amounts("3,00,000"), [300000]);
  assert.deepEqual(amounts("25k"), [25000]);
  assert.deepEqual(amounts("1.2 crore"), [12000000]);
  assert.deepEqual(amounts("3-5 LPA"), [300000, 500000]); // unit applies to both ends
  assert.deepEqual(amounts("55.000 EUR"), [55000]); // European thousands dot
  assert.ok(sameAmount(300000, 300000));
});

test("salary: the same amount written differently is kept", () => {
  const { data, removed } = verify(base({ salary: "₹3 LPA" }), "Pay: 3,00,000 per year in Pune.");
  assert.equal(data.salary, "₹3 LPA");
  assert.equal(removed.length, 0);
});

test("salary: an amount not in the posting is removed", () => {
  const { data, removed } = verify(base({ salary: "₹12 LPA" }), "Salary 4 to 6 LPA, Pune.");
  assert.equal(data.salary, null);
  assert.equal(removed[0].field, "salary");
});

test("company: kept only when it appears in the posting", () => {
  assert.equal(verify(base({ company: "Acme Analytics" }), "Acme Analytics is hiring.").data.company, "Acme Analytics");
  assert.equal(verify(base({ company: "Globex" }), "Acme Analytics is hiring.").data.company, null);
});

test("location: kept when any part appears (the model may add the country)", () => {
  assert.equal(verify(base({ location: "Amsterdam, Netherlands" }), "Office in Amsterdam.").data.location, "Amsterdam, Netherlands");
  assert.equal(verify(base({ location: "Berlin" }), "Office in Amsterdam.").data.location, null);
});

test("years: numbers must appear; '30,000' is not a zero", () => {
  assert.equal(verify(base({ years_experience: { min: 2, max: 4 } }), "2 to 4 years of experience").data.years_experience.max, 4);
  assert.equal(verify(base({ years_experience: { min: 0, max: null } }), "Salary 30,000 a month").data.years_experience.min, null);
  assert.equal(verify(base({ years_experience: { min: 3, max: null } }), "At least three years").data.years_experience.min, 3);
});

test("red flags: the quote must really be in the posting", () => {
  const flags = [
    { quote: "6 days a week", why: "Long week." },
    { quote: "unpaid overtime expected", why: "Invented." },
  ];
  const { data } = verify(base({ red_flags: flags }), "Work 6 days a week in Pune.");
  assert.deepEqual(data.red_flags.map((f) => f.quote), ["6 days a week"]);
});

test("placeholders become null, skills are de-duplicated", () => {
  const { data } = verify(
    base({ company: "unclear", must_have_skills: ["React", " react", "Node"], nice_to_have_skills: ["Node", "AWS"] }),
    "React and Node developer, AWS a plus.",
  );
  assert.equal(data.company, null);
  assert.deepEqual(data.must_have_skills, ["React", "Node"]);
  assert.deepEqual(data.nice_to_have_skills, ["AWS"]);
});

test("verify never rewrites kept text", () => {
  const { data } = verify(base({ salary: "4 to 6 LPA, plus bonus." }), "Salary 4 to 6 LPA, plus bonus.");
  assert.equal(data.salary, "4 to 6 LPA, plus bonus.");
});
