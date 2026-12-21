#!/usr/bin/env node
// Formula freeze test for both calculators.
//
// Runs the maths in steward_well/js/budget/formulas.js (with the tax tables in steward_well/data/province.js)
// and in steward_well/js/networth/formulas.js over a fixed grid of inputs, and compares every result with
// tools/expected/formulas.json.
// A difference means a formula or a tax rate changed. If that was intended (for example new tax-year rates),
// check the new numbers by hand, then save them with --update.
//
//   node tools/test-formulas.mjs            compare with the saved results
//   node tools/test-formulas.mjs --update   save the current results as the new expected ones
//
// No browser needed.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const toolsDir = dirname(fileURLToPath(import.meta.url));
const siteDir = resolve(toolsDir, "../steward_well");
const expectedFile = join(toolsDir, "expected/formulas.json");
const update = process.argv.includes("--update");

// The site files are plain browser scripts, so load them the way a page does: into one shared global scope.
const context = vm.createContext({});
context.window = context; // province.js also publishes the tax tables on window
for (const file of ["data/province.js", "js/budget/formulas.js", "js/networth/formulas.js"]) {
  vm.runInContext(readFileSync(join(siteDir, file), "utf8"), context, { filename: file });
}
const { calculateTaxes, calculateBudget, calculateFutureValue, calculateEndAmountWithCompound, provinces } =
  vm.runInContext(
    `({ calculateTaxes, calculateBudget, calculateFutureValue, calculateEndAmountWithCompound,
        provinces: Object.keys(TAX_CONFIG.canada.provinces) })`,
    context,
  );

const INCOMES = [0, 15000, 45000, 85000, 150000, 300000];
const RETIREMENT_PERCENTAGES = [0, 5, 10];
const EXPENSE_SETS = {
  none: {},
  modest: { rent: 1200, groceries: 500, phone: 80 },
  heavy: { rent: 2600, groceries: 900, car: 650, childcare: 1400, dining: 400 },
};
const ALLOCATIONS = [[0, 0], [10, 15], [40, 40]];

const results = {};
for (const province of provinces) {
  for (const income of INCOMES) {
    for (const retirement of RETIREMENT_PERCENTAGES) {
      results[`taxes | ${province} | income ${income} | retirement ${retirement}%`] =
        calculateTaxes(income, province, retirement);
    }
  }
}
for (const province of ["ON", "BC", "QC", "AB"].filter((code) => provinces.includes(code))) {
  for (const income of [45000, 85000, 150000]) {
    for (const [setName, expenses] of Object.entries(EXPENSE_SETS)) {
      for (const [savings, investments] of ALLOCATIONS) {
        results[`budget | ${province} | income ${income} | ${setName} expenses | save ${savings}% invest ${investments}%`] =
          calculateBudget(income, province, expenses, 5, savings, investments);
      }
    }
  }
}
for (const monthly of [0, 250, 1000]) {
  for (const years of [1, 5, 30]) {
    for (const rate of [0, 3, 10]) {
      for (const frequency of [1, 4, 12]) {
        results[`future value | ${monthly}/month | ${years} years | ${rate}% | compounding ${frequency}x`] =
          calculateFutureValue(monthly, years, rate, frequency);
      }
    }
  }
}

// Investment growth: every compounding option and every contribution schedule the page offers.
for (const starting of [0, 10000, 250000]) {
  for (const contribution of [0, 300]) {
    for (const rate of [-0.05, 0, 0.07]) {
      for (const years of [1, 10, 30]) {
        for (const compoundsPerYear of [12, 4, 2, 1]) {
          for (const timing of ["beginning", "end", "year-beginning", "year-end"]) {
            results[`investment | start ${starting} | add ${contribution} | rate ${rate} | ${years} years | compounding ${compoundsPerYear}x | ${timing}`] =
              calculateEndAmountWithCompound(starting, contribution, rate, years, compoundsPerYear, timing);
          }
        }
      }
    }
  }
}

// JSON has no Infinity or NaN; write them as text so a formula that starts producing them is still caught.
// One case per line keeps the saved file small and makes a changed number easy to spot in a diff.
const asText = (key, item) => (typeof item === "number" && !Number.isFinite(item) ? String(item) : item);
const serialise = (cases) =>
  `{\n${Object.entries(cases)
    .map(([name, value]) => ` ${JSON.stringify(name)}: ${JSON.stringify(value, asText)}`)
    .join(",\n")}\n}`;

if (update) {
  mkdirSync(dirname(expectedFile), { recursive: true });
  writeFileSync(expectedFile, `${serialise(results)}\n`);
  console.log(`Saved ${Object.keys(results).length} cases to ${expectedFile}`);
  process.exit(0);
}

const expected = JSON.parse(readFileSync(expectedFile, "utf8"));
const actual = JSON.parse(serialise(results));
const names = new Set([...Object.keys(expected), ...Object.keys(actual)]);
const different = [...names].filter((name) => JSON.stringify(expected[name]) !== JSON.stringify(actual[name]));
for (const name of different.slice(0, 10)) {
  console.log(`DIFFERENT: ${name}\n  expected: ${JSON.stringify(expected[name])}\n  actual:   ${JSON.stringify(actual[name])}`);
}
console.log(
  different.length
    ? `\n${different.length} of ${names.size} cases differ from the saved results.`
    : `All ${names.size} formula cases match the saved results.`,
);
process.exit(different.length ? 1 : 0);
