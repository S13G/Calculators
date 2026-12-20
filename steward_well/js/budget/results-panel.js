// Budget calculator, file 9 of 12: app start-up steps, progress bars, expense summary, result tabs.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

function hideMobileResultsInitially() {
  const ids = ["taxes-content", "expenses-content", "save-invest-content"];
  ids.forEach((id) => {
    const els = getAllElements(id);
    els.forEach((el) => {
      // If it is NOT inside the desktop sidebar, it is mobile. Hide it.
      if (!el.closest("#deductions-disposable-section")) {
        el.classList.add("hidden");
      }
    });
  });
}

function initializeApp() {
  hideMobileResultsInitially();
  initializeProvinceDropdown();
  setupEventListeners();
}

/**
 * Handles changes from custom amount inputs. Updates percentages and triggers budget recalculation.
 */
function handleCustomAmountChange(event) {
  if (calculatorState.monthlyDisposableIncome <= 0) return;

  // Get the current input field and its value
  const input = event.target;

  const value = parseFloat(input.value) || 0;

  const mdi =
    calculatorState.currentBudget?.monthly_disposable_income ||
    calculatorState.monthlyDisposableIncome ||
    0;
  const expenses =
    calculatorState.currentBudget?.total_monthly_expenses ||
    calculatorState.totalMonthlyExpensesEntered ||
    0;
  const remainder = Math.max(0, mdi - expenses);

  // Calculate the percentage based on the amount
  const percentage = remainder > 0 ? (value / remainder) * 100 : 0;

  // Update the corresponding percentage input
  if (input.id === "customSavingsAmount") {
    savingsPercentageInput.value = percentage.toFixed(1);
  } else if (input.id === "customInvestmentsAmount") {
    investmentsPercentageInput.value = percentage.toFixed(1);
  }

  // Keep raw numeric value during typing; no currency formatting here

  // Trigger budget recalculation
  handleExpenseOrAllocationChange();
}

// Add new function to update progress bar
function updateProgressBar(expensesPercentage) {
  const progressIndicator = document.getElementById("progressIndicator");
  const indicatorValue = document.getElementById("indicatorValue");

  if (!progressIndicator || !indicatorValue) return;

  // Calculate position based on percentage
  let position;

  if (expensesPercentage <= 70) {
    // Green zone: 0-70% maps to 0-70% of the bar
    position = (expensesPercentage / 70) * 70;
  } else if (expensesPercentage <= 85) {
    // Amber zone: 70-85% maps to 70-85% of the bar
    position = 70 + ((expensesPercentage - 70) / 15) * 15;
  } else {
    // Red zone: 85%+ maps to 85-100% of the bar
    position = 85 + Math.min((expensesPercentage - 85) / 15, 1) * 15;
  }

  // Ensure position doesn't exceed 100%
  position = Math.min(position, 100);

  // Update indicator position and value
  progressIndicator.style.left = `${position}%`;
  indicatorValue.textContent = `${expensesPercentage.toFixed(1)}%`;

  // Add dynamic color to indicator based on zone
  const indicatorDot = progressIndicator.querySelector(".indicator-dot");
  if (indicatorDot) {
    if (expensesPercentage <= 70) {
      indicatorDot.style.background =
        "linear-gradient(135deg, #10b981, #059669)";
      indicatorDot.style.borderColor = "#047857";
    } else if (expensesPercentage <= 85) {
      indicatorDot.style.background =
        "linear-gradient(135deg, #f59e0b, #d97706)";
      indicatorDot.style.borderColor = "#b45309";
    } else {
      indicatorDot.style.background =
        "linear-gradient(135deg, #ef4444, #dc2626)";
      indicatorDot.style.borderColor = "#b91c1c";
    }
  }
}

function updateExpenseHealthBar(budget) {
  // ... existing code ...
  const hasUserCustomInput = !!(budget && budget.custom_allocations);

  const percentUsed = Math.max(
    0,
    Math.min(100, budget?.expenses_percentage || 0),
  );
  const leftAmount = Math.max(
    0,
    (budget?.monthly_disposable_income || 0) -
      (budget?.total_monthly_expenses || 0),
  );

  // Update only the percentage value for all matching elements
  const usedValueSpans = getAllElements("expenseUsedValue");
  usedValueSpans.forEach(
    (el) => (el.textContent = `${percentUsed.toFixed(0)}%`),
  );

  // Right-side label
  const leftTexts = getAllElements("expenseLeftText");
  leftTexts.forEach((el) => {
    el.textContent = `${formatCurrency(leftAmount)} left of ${formatCurrency(budget?.monthly_disposable_income || 0)}`;
  });

  // Grey overlay covers the unused portion from the right
  const overlays = getAllElements("expenseHealthBar");
  overlays.forEach((el) => {
    const remainder = 100 - percentUsed;
    el.style.width = `${remainder}%`;
  });

  // If no custom input, set the simple cashflow display from current budget
  if (!hasUserCustomInput) {
    const currentCashflowAmount =
      budget?.recommended_allocations?.monthly_cashflow || 0;
    const currentCashflowPct = budget?.recommended_cashflow_pct || 0;

    const cashflowAmtEl = document.getElementById("customCashflowAmount");
    const cashflowPctEl = document.getElementById("customCashflowPercentage");
    if (cashflowAmtEl) {
      cashflowAmtEl.textContent = formatCurrency(currentCashflowAmount);
    }
    if (cashflowPctEl) {
      cashflowPctEl.textContent = `(${currentCashflowPct.toFixed(1)}%)`;
    }
  }
  // ... existing code ...
}

function updateExpenseCategorySummary(budget) {
  const mdi = budget?.monthly_disposable_income || 0;
  const exp = budget?.living_expenses || {};
  const sum = (ids) => ids.reduce((s, id) => s + (parseFloat(exp[id]) || 0), 0);

  const rows = [
    {
      key: "housing",
      ids: [
        "rent-mortgage",
        "electricity",
        "water",
        "gas-heating",
        "home-insurance",
        "housing-others",
      ],
    },
    {
      key: "living",
      ids: [
        "groceries",
        "phone-bills",
        "subscriptions",
        "internet",
        "clothing",
        "living-others",
      ],
    },
    {
      key: "transportation",
      ids: [
        "car-payment",
        "gas-fuel",
        "car-insurance",
        "public-transit",
        "car-maintenance",
        "transport-others",
      ],
    },
    {
      key: "loans",
      ids: [
        "student-loans",
        "credit-cards",
        "personal-loans",
        "life-insurance",
        "line-of-credit",
        "loan-others",
      ],
    },
    {
      key: "children",
      ids: [
        "school-tuition",
        "childcare",
        "school-supplies",
        "kids-activities",
        "education-savings",
        "children-others",
      ],
    },
    {
      key: "miscellaneous",
      ids: [
        "healthcare",
        "entertainment",
        "dining-out",
        "pets",
        "gifts-donations",
        "misc-others",
      ],
    },
  ];

  rows.forEach(({ key, ids }) => {
    const total = sum(ids);
    const pct = mdi > 0 ? (total / mdi) * 100 : 0;

    const pctEls = getAllElements(`summary-${key}-pct`);
    const amtEls = getAllElements(`summary-${key}-amt`);
    pctEls.forEach((el) => (el.textContent = `${pct.toFixed(0)}%`));
    amtEls.forEach((el) => (el.textContent = formatCurrency(total)));
  });

  const totalExpEls = getAllElements("summary-total-expenses");
  totalExpEls.forEach((el) => {
    el.textContent = formatCurrency(budget?.total_monthly_expenses || 0);
  });
}

function initDeductionsNav() {
  const nav = document.getElementById("deductions-nav");
  if (!nav) return;

  const desktopContainer = document.getElementById(
    "deductions-disposable-section",
  );
  if (!desktopContainer) return;

  const tabs = nav.querySelectorAll(".deductions-tab");
  const contents = {
    taxes: desktopContainer.querySelector("#taxes-content"),
    expenses: desktopContainer.querySelector("#expenses-content"),
    save: desktopContainer.querySelector("#save-invest-content"),
  };

  const setActive = (key) => {
    tabs.forEach((btn) => {
      const active = btn.dataset.tab === key;
      btn.classList.toggle("bg-[#dbece6]", active);
      btn.classList.toggle("font-semibold", active);
      btn.classList.remove("font-semibold");
    });
    Object.entries(contents).forEach(([name, el]) => {
      if (!el) return;
      el.classList.toggle("hidden", name !== key);
    });

    // Auto-render charts when switching to save & invest tab
    if (key === "save") {
      // Use a small delay to ensure the tab content is visible before rendering
      setTimeout(() => {
        refreshCustomChartsSoon();
      }, 50);
    }
  };

  tabs.forEach((btn) =>
    btn.addEventListener("click", () => setActive(btn.dataset.tab)),
  );

  // Default active tab
  setActive("taxes");
}

function switchToExpensesTab() {
  const nav = document.getElementById("deductions-nav");
  if (!nav) return;
  const btn = nav.querySelector('.deductions-tab[data-tab="expenses"]');
  if (btn) btn.click();
}

function switchToTaxesTab() {
  const nav = document.getElementById("deductions-nav");
  if (!nav) return;
  const btn = nav.querySelector('.deductions-tab[data-tab="taxes"]');
  if (btn) btn.click();
}

function switchToSaveTab() {
  const nav = document.getElementById("deductions-nav");
  if (!nav) return;
  const btn = nav.querySelector('.deductions-tab[data-tab="save"]');
  if (btn) btn.click();
  if (typeof livingExpensesSection !== "undefined" && livingExpensesSection) {
    const rect = livingExpensesSection.getBoundingClientRect();
    const nearThreshold = window.innerHeight * 0.6;
    if (rect.bottom <= nearThreshold || rect.bottom <= 0) {
      collapseAllExpenses();
    }
  }

  const saveInvestTab = document.getElementById("save-invest-content");
  if (saveInvestTab && !saveInvestTab.classList.contains("hidden")) {
    debouncedChartUpdate();
  }
}

