// Budget calculator, file 3 of 12: references to the page elements the other files use.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

// Cached DOM element references.
const annualIncomeInput = document.getElementById("annualIncome");
const provinceSelect = document.getElementById("provinceSelect");
const annualIncomeError = document.getElementById("annualIncomeError");
const provinceError = document.getElementById("provinceError");
const ageRangeError = document.getElementById("ageRangeError");
const ageDropdownSelected = document.getElementById("ageDropdownSelected");
const includeRetirementCheckbox = document.getElementById("includeRetirement");
const deductonToggle = document.getElementById("deduction-toggle");
const excludeRetirementCheckbox = document.getElementById("excludeRetirement");

const retirementPercentageSection = document.getElementById(
  "retirement-percentage-section",
);
const retirementPercentageInput = document.getElementById(
  "retirementPercentage",
);
const retirementPercentageError = document.getElementById(
  "retirementPercentageError",
);

const deductionsDisposableSection = document.getElementById(
  "deductions-disposable-section",
);
// const totalAnnualDeductionsSpan = document.getElementById(
//   "totalAnnualDeductions"
// );
const deductionInputsContainer = document.getElementById(
  "deduction-inputs-container",
);
// const annualDisposableIncomeSpan = document.getElementById(
//   "annualDisposableIncome"
// );
// const monthlyDisposableIncomeSpan = document.getElementById(
//   "monthlyDisposableIncome"
// );

const currentTotalExpensesSpan = document.getElementById(
  "currentTotalExpenses",
);
const currentExpensesPercentageSpan = document.getElementById(
  "currentExpensesPercentage",
);
const currentBudgetZoneSpan = document.getElementById("currentBudgetZone");
const currentZoneMessageP = document.getElementById("currentZoneMessage");

const savingsInvestmentsSection = document.getElementById(
  "savings-investments-section",
);
const siGuidanceP = document.getElementById("si-guidance");
const savingsPercentageInput = document.getElementById("savingsPercentage");
const investmentsPercentageInput = document.getElementById(
  "investmentsPercentage",
);
const livingExpensesSection = document.getElementById(
  "living-expenses-section",
);

const annualIncomeSection = document.getElementById("annual-income-section");

const customSavingsAmountInput = document.getElementById("customSavingsAmount");
const customInvestmentsAmountInput = document.getElementById(
  "customInvestmentsAmount",
);

