// Budget calculator, file 5 of 12: reads the inputs, runs the maths, and redraws every part of the page.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

function handlePrimaryInputChange() {
  if (
    !validateAgeGroup() ||
    !validateAnnualIncome() ||
    !validateProvince() ||
    !validateRetirementPercentage()
  ) {
    return;
  }

  // Read inputs from DOM and update state
  calculatorState.annualIncome = parseFloat(annualIncomeInput.value);
  calculatorState.province = provinceSelect.value;
  calculatorState.ageGroup = ageDropdownSelected.textContent;
  calculatorState.retirementPercentage = includeRetirementCheckbox.checked
    ? parseFloat(retirementPercentageInput.value) || 0
    : 0;

  // Perform calculations
  const { deductions, totalDeductions } = calculateTaxes(
    calculatorState.annualIncome,
    calculatorState.province,
    calculatorState.retirementPercentage,
  );

  // Update state with calculation results
  calculatorState.annualDisposable =
    calculatorState.annualIncome - totalDeductions;
  calculatorState.monthlyDisposableIncome =
    calculatorState.annualDisposable / 12;

  // Update UI
  createDeductionInputs(deductions);
  renderDeductionsProgressBar(deductions);
  // totalAnnualDeductionsSpan.textContent = formatCurrency(totalDeductions);
  // annualDisposableIncomeSpan.textContent = formatCurrency(
  //   calculatorState.annualDisposable
  // );
  // monthlyDisposableIncomeSpan.textContent = formatCurrency(
  //   calculatorState.monthlyDisposableIncome
  // );

  // If deduction details are currently expanded, update their max-height
  const deductionInputsContainers = getAllElements(
    "deduction-inputs-container",
  );
  deductionInputsContainers.forEach((container) => {
    if (container.style.maxHeight && container.style.maxHeight !== "0px") {
      container.style.maxHeight = container.scrollHeight + "px";
    }
  });

  // Show/enable subsequent sections
  deductionsDisposableSection.classList.remove("hidden"); // Desktop sidebar

  // Show mobile taxes content (find the one NOT in desktop sidebar)
  const allTaxesContents = getAllElements("taxes-content");
  allTaxesContents.forEach((el) => {
    if (!el.closest("#deductions-disposable-section")) {
      el.classList.remove("hidden");
    }
  });

  livingExpensesSection.classList.remove("opacity-50", "pointer-events-none");
  livingExpensesSection.classList.add("animate-fade-in");

  // Trigger a full recalculation of expenses and recommendations
  handleExpenseOrAllocationChange();
  updatePrintDownloadButtonState();
}

/**
 * Handles changes from any expense or allocation input. Triggers full budget recalculation and UI update.
 */
function handleExpenseOrAllocationChange() {
  // Don't return early - let the function run to update UI even with no income

  // 1. Gather all current living expenses from inputs
  let totalExpenses = 0;
  const currentExpenses = {};
  const expenseInputs = document.querySelectorAll(
    '#living-expenses-section input[type="number"]',
  );
  if (expenseInputs && expenseInputs.length > 0) {
    expenseInputs.forEach((input) => {
      const value = parseFloat(input.value) || 0;
      // Use the id as the key (e.g., 'rent-mortgage')
      const key = input.id;
      currentExpenses[key] = value;
      totalExpenses += value;
    });
  }
  calculatorState.totalMonthlyExpensesEntered = totalExpenses;
  calculatorState.livingExpenses = currentExpenses;
  calculatorState.hasEnteredExpenses = totalExpenses > 0;

  // 2. Gather custom allocation percentages (percentages of REMAINDER after expenses)
  const useCustomAllocations = !!calculatorState.customSavingsToggleEnabled;
  const userSavingsPct = useCustomAllocations
    ? parseFloat(savingsPercentageInput.value)
    : NaN;
  const userInvestmentsPct = useCustomAllocations
    ? parseFloat(investmentsPercentageInput.value)
    : NaN;

  // 3. Perform the main budget calculation with all current data
  const budget = calculateBudget(
    calculatorState.annualIncome,
    calculatorState.province,
    calculatorState.livingExpenses,
    calculatorState.retirementPercentage,
    userSavingsPct,
    userInvestmentsPct,
  );

  // Store the current budget in calculatorState for access by other functions
  calculatorState.currentBudget = budget;

  // 4. Update all UI elements with the new budget data
  updateAllUI(budget);

  // Show mobile expenses content if expenses entered
  if (totalExpenses > 0) {
    const allExpensesContents = getAllElements("expenses-content");
    allExpensesContents.forEach((el) => {
      if (!el.closest("#deductions-disposable-section")) {
        el.classList.remove("hidden");
      }
    });
  } else {
    // Optional: Hide if 0? User didn't ask to hide on reset, but good practice.
    // Keeping it simple as per request "untill calculation is being done"
  }

  updatePrintDownloadButtonState();
}

/**
 * Updates all UI components based on the comprehensive budget object.
 */
function updateChartButtonStates(budget) {
  // Get button elements for recommended allocations
  const savingsChartBtn = document.getElementById("savingsChartBtn");
  const investmentsChartBtn = document.getElementById("investmentsChartBtn");
  const bothChartBtn = document.getElementById("bothChartBtn");

  // Get button elements for custom allocations
  const customSavingsChartBtn = document.getElementById(
    "customSavingsChartBtn",
  );
  const customInvestmentsChartBtn = document.getElementById(
    "customInvestmentsChartBtn",
  );
  const customBothChartBtn = document.getElementById("customBothChartBtn");

  // Helper function to disable/enable a button
  const setButtonState = (button, isEnabled) => {
    if (!button) return;

    if (isEnabled) {
      button.disabled = false;
      button.style.opacity = "1";
      button.style.cursor = "pointer";
      button.style.pointerEvents = "auto";
    } else {
      button.disabled = true;
      button.style.opacity = "0.5";
      button.style.cursor = "not-allowed";
      button.style.pointerEvents = "none";
    }
  };

  // Check recommended allocations percentages
  const recommendedSavingsAmount =
    budget.recommended_allocations.monthly_savings;
  const recommendedInvestmentsAmount =
    budget.recommended_allocations.monthly_investments;
  const hasSavings = recommendedSavingsAmount > 0;
  const hasInvestments = recommendedInvestmentsAmount > 0;

  // Update recommended allocation buttons
  setButtonState(savingsChartBtn, hasSavings);
  setButtonState(investmentsChartBtn, hasInvestments);
  setButtonState(bothChartBtn, hasSavings && hasInvestments);

  // If all buttons are disabled, we need to handle the chart display
  if (!hasSavings && !hasInvestments) {
    // Disable all buttons
    setButtonState(savingsChartBtn, false);
    setButtonState(investmentsChartBtn, false);
    setButtonState(bothChartBtn, false);
  }

  // Check custom allocations percentages (fallback to recommended if custom is not set)
  let customSavingsAmount = 0;
  let customInvestmentsAmount = 0;

  if (budget.custom_allocations) {
    customSavingsAmount = budget.custom_allocations.monthly_savings;
    customInvestmentsAmount = budget.custom_allocations.monthly_investments;
  } else {
    // Fallback so custom tabs stay usable
    customSavingsAmount = budget.recommended_allocations.monthly_savings;
    customInvestmentsAmount =
      budget.recommended_allocations.monthly_investments;
  }

  const hasCustomSavings = customSavingsAmount > 0;
  const hasCustomInvestments = customInvestmentsAmount > 0;

  // Update custom allocation buttons (now stay enabled with fallback)
  setButtonState(customSavingsChartBtn, hasCustomSavings);
  setButtonState(customInvestmentsChartBtn, hasCustomInvestments);
  setButtonState(customBothChartBtn, hasCustomSavings && hasCustomInvestments);

  // If all custom buttons are disabled
  if (!hasCustomSavings && !hasCustomInvestments) {
    setButtonState(customSavingsChartBtn, false);
    setButtonState(customInvestmentsChartBtn, false);
    setButtonState(customBothChartBtn, false);
  }

  // Switch to an enabled button if current selection is disabled
  const currentChartType = calculatorState.compoundInterest.currentChartType;
  const customCurrentChartType =
    calculatorState.customCompoundInterest.currentChartType;

  // Handle recommended allocations chart type switching
  if (currentChartType === "investments" && !hasInvestments && hasSavings) {
    calculatorState.compoundInterest.currentChartType = "savings";
    if (savingsChartBtn) {
      const updateActiveButton = (activeBtn) => {
        [savingsChartBtn, investmentsChartBtn, bothChartBtn].forEach((btn) => {
          if (btn) {
            btn.classList.remove("chart-btn-active");
            btn.classList.add("chart-btn-inactive");
            btn.classList.remove("shadow-lg", "transform", "scale-110");
            btn.classList.add("shadow-md");
            btn.className = btn.className.replace(
              /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
              "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
            );
          }
        });
        if (activeBtn) {
          activeBtn.classList.remove("chart-btn-inactive");
          activeBtn.classList.add("chart-btn-active");
          activeBtn.classList.remove("shadow-md");
          activeBtn.classList.add("shadow-lg", "transform", "scale-110");
          activeBtn.className = activeBtn.className.replace(
            /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
            "bg-gradient-to-r from-emerald-600 to-emerald-700",
          );
        }
      };
      updateActiveButton(savingsChartBtn);
    }
  } else if (currentChartType === "both" && (!hasSavings || !hasInvestments)) {
    if (hasSavings) {
      calculatorState.compoundInterest.currentChartType = "savings";
      if (savingsChartBtn) {
        const updateActiveButton = (activeBtn) => {
          [savingsChartBtn, investmentsChartBtn, bothChartBtn].forEach(
            (btn) => {
              if (btn) {
                btn.classList.remove("chart-btn-active");
                btn.classList.add("chart-btn-inactive");
                btn.classList.remove("shadow-lg", "transform", "scale-110");
                btn.classList.add("shadow-md");
                btn.className = btn.className.replace(
                  /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
                  "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
                );
              }
            },
          );
          if (activeBtn) {
            activeBtn.classList.remove("chart-btn-inactive");
            activeBtn.classList.add("chart-btn-active");
            activeBtn.classList.remove("shadow-md");
            activeBtn.classList.add("shadow-lg", "transform", "scale-110");
            activeBtn.className = activeBtn.className.replace(
              /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
              "bg-gradient-to-r from-emerald-600 to-emerald-700",
            );
          }
        };
        updateActiveButton(savingsChartBtn);
      }
    } else if (hasInvestments) {
      calculatorState.compoundInterest.currentChartType = "investments";
      if (investmentsChartBtn) {
        const updateActiveButton = (activeBtn) => {
          [savingsChartBtn, investmentsChartBtn, bothChartBtn].forEach(
            (btn) => {
              if (btn) {
                btn.classList.remove("chart-btn-active");
                btn.classList.add("chart-btn-inactive");
                btn.classList.remove("shadow-lg", "transform", "scale-110");
                btn.classList.add("shadow-md");
                btn.className = btn.className.replace(
                  /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
                  "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
                );
              }
            },
          );
          if (activeBtn) {
            activeBtn.classList.remove("chart-btn-inactive");
            activeBtn.classList.add("chart-btn-active");
            activeBtn.classList.remove("shadow-md");
            activeBtn.classList.add("shadow-lg", "transform", "scale-110");
            activeBtn.className = activeBtn.className.replace(
              /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
              "bg-gradient-to-r from-emerald-600 to-emerald-700",
            );
          }
        };
        updateActiveButton(investmentsChartBtn);
      }
    }
  }

  // Handle custom allocations chart type switching
  if (
    customCurrentChartType === "investments" &&
    !hasCustomInvestments &&
    hasCustomSavings
  ) {
    calculatorState.customCompoundInterest.currentChartType = "savings";
    if (customSavingsChartBtn) {
      const updateCustomActiveButton = (activeBtn) => {
        [
          customSavingsChartBtn,
          customInvestmentsChartBtn,
          customBothChartBtn,
        ].forEach((btn) => {
          if (btn) {
            btn.classList.remove("chart-btn-active");
            btn.classList.add("chart-btn-inactive");
            btn.classList.remove("shadow-lg", "transform", "scale-110");
            btn.classList.add("shadow-md");
            btn.className = btn.className.replace(
              /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
              "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
            );
          }
        });
        if (activeBtn) {
          activeBtn.classList.remove("chart-btn-inactive");
          activeBtn.classList.add("chart-btn-active");
          activeBtn.classList.remove("shadow-md");
          activeBtn.classList.add("shadow-lg", "transform", "scale-110");
          activeBtn.className = activeBtn.className.replace(
            /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
            "bg-gradient-to-r from-emerald-600 to-emerald-700",
          );
        }
      };
      updateCustomActiveButton(customSavingsChartBtn);
    }
  } else if (
    customCurrentChartType === "both" &&
    (!hasCustomSavings || !hasCustomInvestments)
  ) {
    if (hasCustomSavings) {
      calculatorState.customCompoundInterest.currentChartType = "savings";
      if (customSavingsChartBtn) {
        const updateCustomActiveButton = (activeBtn) => {
          [
            customSavingsChartBtn,
            customInvestmentsChartBtn,
            customBothChartBtn,
          ].forEach((btn) => {
            if (btn) {
              btn.classList.remove("chart-btn-active");
              btn.classList.add("chart-btn-inactive");
              btn.classList.remove("shadow-lg", "transform", "scale-110");
              btn.classList.add("shadow-md");
              btn.className = btn.className.replace(
                /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
                "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
              );
            }
          });
          if (activeBtn) {
            activeBtn.classList.remove("chart-btn-inactive");
            activeBtn.classList.add("chart-btn-active");
            activeBtn.classList.remove("shadow-md");
            activeBtn.classList.add("shadow-lg", "transform", "scale-110");
            activeBtn.className = activeBtn.className.replace(
              /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
              "bg-gradient-to-r from-emerald-600 to-emerald-700",
            );
          }
        };
        updateCustomActiveButton(customSavingsChartBtn);
      }
    } else if (hasCustomInvestments) {
      calculatorState.customCompoundInterest.currentChartType = "investments";
      if (customInvestmentsChartBtn) {
        const updateCustomActiveButton = (activeBtn) => {
          [
            customSavingsChartBtn,
            customInvestmentsChartBtn,
            customBothChartBtn,
          ].forEach((btn) => {
            if (btn) {
              btn.classList.remove("chart-btn-active");
              btn.classList.add("chart-btn-inactive");
              btn.classList.remove("shadow-lg", "transform", "scale-110");
              btn.classList.add("shadow-md");
              btn.className = btn.className.replace(
                /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
                "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
              );
            }
          });
          if (activeBtn) {
            activeBtn.classList.remove("chart-btn-inactive");
            activeBtn.classList.add("chart-btn-active");
            activeBtn.classList.remove("shadow-md");
            activeBtn.classList.add("shadow-lg", "transform", "scale-110");
            activeBtn.className = activeBtn.className.replace(
              /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
              "bg-gradient-to-r from-emerald-600 to-emerald-700",
            );
          }
        };
        updateCustomActiveButton(customInvestmentsChartBtn);
      }
    }
  }
}

function updateAllUI(budget) {
  // Update category summary if it exists
  updateExpenseCategorySummary(budget);

  // Update Progress Bar Indicator
  updateProgressBar(budget.expenses_percentage);

  // Update the new simple bar under the legend
  updateExpenseHealthBar(budget);

  // Update Budget Zone coloring
  const zoneColors = {
    GREEN: { bg: "bg-green-500/20", border: "border-green-500/50" },
    MODERATE: { bg: "bg-yellow-500/20", border: "border-yellow-500/50" },
    RED: { bg: "bg-red-500/20", border: "border-red-500/50" },
    "EXTREME RED": { bg: "bg-red-900/30", border: "border-red-700/70" },
  };
  const zoneColor = budget.budget_zone
    ? zoneColors[budget.budget_zone]
    : { bg: "", border: "" };

  // Enable/disable and configure the Savings & Investments section
  // Only unlock Savings & Investments once the user has typed at least one expense
  const hasAnyExpense = budget.total_monthly_expenses > 0;
  if (hasAnyExpense) {
    if (savingsInvestmentsSection) {
      savingsInvestmentsSection.classList.remove(
        "opacity-50",
        "pointer-events-none",
      );
      savingsInvestmentsSection.classList.add("animate-fade-in");
    }
  }
  const isEnabledInputs = !!calculatorState.customSavingsToggleEnabled;
  savingsPercentageInput.disabled = !isEnabledInputs;
  investmentsPercentageInput.disabled = !isEnabledInputs;
  customSavingsAmountInput.disabled = !isEnabledInputs;
  customInvestmentsAmountInput.disabled = !isEnabledInputs;

  // Apply field appearance updates
  const isCustomToggleEnabled =
    calculatorState.customSavingsToggleEnabled || false;
  // Update field appearance based on enabled state
  const updateFieldAppearance = (input, enabled) => {
    if (enabled) {
      input.classList.remove("opacity-50", "cursor-not-allowed");
      input.classList.add("cursor-text");
    } else {
      input.classList.add("opacity-50", "cursor-not-allowed");
      input.classList.remove("cursor-text");
    }
  };

  // Apply field appearance updates
  updateFieldAppearance(
    savingsPercentageInput,
    !savingsPercentageInput.disabled,
  );
  updateFieldAppearance(
    investmentsPercentageInput,
    !investmentsPercentageInput.disabled,
  );
  updateFieldAppearance(
    customSavingsAmountInput,
    !customSavingsAmountInput.disabled,
  );
  updateFieldAppearance(
    customInvestmentsAmountInput,
    !customInvestmentsAmountInput.disabled,
  );

  if (siGuidanceP) {
    siGuidanceP.textContent =
      "For sustainable wealth creation, view our recommended allocations below.";
  }

  // Update Recommended Allocations Display (only update elements that exist)
  const recommendedSavingsAmountEl = document.getElementById(
    "recommended-savings-amount",
  );
  const recommendedInvestmentsAmountEl = document.getElementById(
    "recommended-investments-amount",
  );
  const recommendedCashflowAmountEl = document.getElementById(
    "recommended-cashflow-amount",
  );
  const recommendedSavingsPctEl = document.getElementById(
    "recommended-savings-percentage",
  );
  const recommendedInvestmentsPctEl = document.getElementById(
    "recommended-investments-percentage",
  );
  const recommendedCashflowPctEl = document.getElementById(
    "recommended-cashflow-percentage",
  );

  if (recommendedSavingsAmountEl)
    recommendedSavingsAmountEl.textContent = formatCurrency(
      budget.recommended_allocations.monthly_savings,
    );
  if (recommendedInvestmentsAmountEl)
    recommendedInvestmentsAmountEl.textContent = formatCurrency(
      budget.recommended_allocations.monthly_investments,
    );
  if (recommendedCashflowAmountEl)
    recommendedCashflowAmountEl.textContent = formatCurrency(
      budget.recommended_allocations.monthly_cashflow,
    );
  if (recommendedSavingsPctEl)
    recommendedSavingsPctEl.textContent = `${budget.recommended_savings_pct.toFixed(
      1,
    )}%`;
  if (recommendedInvestmentsPctEl)
    recommendedInvestmentsPctEl.textContent = `${budget.recommended_investments_pct.toFixed(
      1,
    )}%`;
  if (recommendedCashflowPctEl)
    recommendedCashflowPctEl.textContent = `(${budget.recommended_cashflow_pct.toFixed(
      1,
    )}%)`;

  // Auto-populate defaults when user has not entered custom values yet
  const isSavingsPctEmpty =
    savingsPercentageInput.value === "" || savingsPercentageInput.value === "0";
  const isInvestPctEmpty =
    investmentsPercentageInput.value === "" ||
    investmentsPercentageInput.value === "0";
  const isSavingsAmtEmpty =
    !customSavingsAmountInput.value ||
    customSavingsAmountInput.value.trim() === "";
  const isInvestAmtEmpty =
    !customInvestmentsAmountInput.value ||
    customInvestmentsAmountInput.value.trim() === "";

  // Check if this is the first time auto-populating (fields are empty) OR if recommended values have changed
  const currentSavingsPct = parseFloat(savingsPercentageInput.value) || 0;
  const currentInvestPct = parseFloat(investmentsPercentageInput.value) || 0;
  const recommendedSavingsPct = budget.recommended_savings_pct;
  const recommendedInvestPct = budget.recommended_investments_pct;

  // Check if recommended values have changed significantly (more than 0.01%)
  // BUT skip this check if the user is currently editing the field
  const isUserEditingSavings = savingsPercentageInput.matches(":focus");
  const isUserEditingInvestments = investmentsPercentageInput.matches(":focus");

  const hasRecommendedValuesChanged =
    (!isUserEditingSavings &&
      Math.abs(currentSavingsPct - recommendedSavingsPct) > 0.01) ||
    (!isUserEditingInvestments &&
      Math.abs(currentInvestPct - recommendedInvestPct) > 0.01);

  // Auto-populate recommended values when:
  // 1. Fields are empty/0 (first time), OR
  // 2. Recommended values have changed due to expense updates AND user hasn't entered custom values
  // 3. BUT NOT when user is actively editing (difference is due to user input, not expense changes)
  // 4. AND only when custom toggle is disabled (user wants recommended values)
  const shouldAutoPopulate =
    !calculatorState.customSavingsToggleEnabled &&
    (isSavingsPctEmpty ||
      isInvestPctEmpty ||
      isSavingsAmtEmpty ||
      isInvestAmtEmpty ||
      (hasRecommendedValuesChanged &&
        !calculatorState.hasCustomSavings &&
        !calculatorState.hasCustomInvestments));

  if (shouldAutoPopulate) {
    // Only update fields if user hasn't entered custom values (unless fields are empty)
    // AND don't update if user is currently editing that field
    if (
      (isSavingsPctEmpty && !isUserEditingSavings) ||
      (!calculatorState.hasCustomSavings &&
        hasRecommendedValuesChanged &&
        !isUserEditingSavings)
    ) {
      savingsPercentageInput.value = budget.recommended_savings_pct.toFixed(1);
    }
    if (
      (isInvestPctEmpty && !isUserEditingInvestments) ||
      (!calculatorState.hasCustomInvestments &&
        hasRecommendedValuesChanged &&
        !isUserEditingInvestments)
    ) {
      investmentsPercentageInput.value =
        budget.recommended_investments_pct.toFixed(1);
    }
    if (
      isSavingsAmtEmpty ||
      (!calculatorState.hasCustomSavings && hasRecommendedValuesChanged)
    ) {
      customSavingsAmountInput.value = Number(
        budget.recommended_allocations.monthly_savings,
      ).toFixed(2);
    }
    if (
      isInvestAmtEmpty ||
      (!calculatorState.hasCustomInvestments && hasRecommendedValuesChanged)
    ) {
      customInvestmentsAmountInput.value = Number(
        budget.recommended_allocations.monthly_investments,
      ).toFixed(2);
    }
  }

  // Store monthly investment amount in localStorage for use in investment calculator
  const monthlyInvestmentAmount = budget.custom_allocations
    ? budget.custom_allocations.monthly_investments
    : budget.recommended_allocations.monthly_investments;

  // Convert monthly to annual amount (investment calculator expects annual contributions)
  const annualInvestmentAmount = monthlyInvestmentAmount * 12;
  localStorage.setItem(
    "budgetMonthlyInvestment",
    monthlyInvestmentAmount.toString(),
  );
  localStorage.setItem(
    "budgetAnnualInvestment",
    annualInvestmentAmount.toString(),
  );

  // Update Custom Allocations Display (Amounts and Percentages)
  const userEnteredSavingsPct = parseFloat(savingsPercentageInput.value);
  const userEnteredInvestmentsPct = parseFloat(
    investmentsPercentageInput.value,
  );

  // Check if this is the first time we're showing recommended values (auto-population case)
  const isFirstTimeRecommended =
    (savingsPercentageInput.value === "" ||
      savingsPercentageInput.value === "0") &&
    (investmentsPercentageInput.value === "" ||
      investmentsPercentageInput.value === "0") &&
    budget.total_monthly_expenses > 0;

  // Custom Savings Amount - ensure synchronization with percentage
  if (
    savingsPercentageInput.value === "0" ||
    savingsPercentageInput.value === ""
  ) {
    // If percentage is explicitly 0 or empty, show $0.00
    if (!customSavingsAmountInput.matches(":focus")) {
      customSavingsAmountInput.value = (0).toFixed(2);
    }
  } else if (
    !isNaN(userEnteredSavingsPct) &&
    savingsPercentageInput.value !== "" &&
    !isFirstTimeRecommended &&
    calculatorState.customSavingsToggleEnabled
  ) {
    // Only update the amount field if the user hasn't directly edited it
    if (!customSavingsAmountInput.matches(":focus")) {
      customSavingsAmountInput.value = Number(
        budget.custom_allocations
          ? budget.custom_allocations.monthly_savings
          : 0,
      ).toFixed(2);
    }
  } else {
    // If user hasn't provided a custom percentage, keep showing recommended amount
    if (!customSavingsAmountInput.matches(":focus")) {
      customSavingsAmountInput.value = Number(
        budget.recommended_allocations.monthly_savings || 0,
      ).toFixed(2);
    }
  }

  // Custom Investments Amount - ensure synchronization with percentage
  if (
    investmentsPercentageInput.value === "0" ||
    investmentsPercentageInput.value === ""
  ) {
    // If percentage is explicitly 0 or empty, show $0.00
    if (!customInvestmentsAmountInput.matches(":focus")) {
      customInvestmentsAmountInput.value = (0).toFixed(2);
    }
  } else if (
    !isNaN(userEnteredInvestmentsPct) &&
    investmentsPercentageInput.value !== "" &&
    !isFirstTimeRecommended &&
    calculatorState.customSavingsToggleEnabled
  ) {
    // Only update the amount field if the user hasn't directly edited it
    if (!customInvestmentsAmountInput.matches(":focus")) {
      customInvestmentsAmountInput.value = Number(
        budget.custom_allocations
          ? budget.custom_allocations.monthly_investments
          : 0,
      ).toFixed(2);
    }
  } else {
    // If user hasn't provided a custom percentage, keep showing recommended amount
    if (!customInvestmentsAmountInput.matches(":focus")) {
      customInvestmentsAmountInput.value = Number(
        budget.recommended_allocations.monthly_investments || 0,
      ).toFixed(2);
    }
  }

  if (!calculatorState.customSavingsToggleEnabled) {
    const remainder = Math.max(
      0,
      (budget.monthly_disposable_income || 0) -
        (budget.total_monthly_expenses || 0),
    );
    const sPctVal = parseFloat(savingsPercentageInput.value) || 0;
    const iPctVal = parseFloat(investmentsPercentageInput.value) || 0;

    // Update savings amount based on percentage (including 0%)
    if (!customSavingsAmountInput.matches(":focus")) {
      if (sPctVal > 0) {
        const sAmtVal = (sPctVal / 100) * remainder;
        customSavingsAmountInput.value = Number(sAmtVal).toFixed(2);
      } else {
        customSavingsAmountInput.value = (0).toFixed(2);
      }
    }

    // Update investments amount based on percentage (including 0%)
    if (!customInvestmentsAmountInput.matches(":focus")) {
      if (iPctVal > 0) {
        const iAmtVal = (iPctVal / 100) * remainder;
        customInvestmentsAmountInput.value = Number(iAmtVal).toFixed(2);
      } else {
        customInvestmentsAmountInput.value = (0).toFixed(2);
      }
    }
  }

  // Custom Cashflow Amount and Percentage
  const displayCashflowAmt = budget.custom_allocations
    ? budget.custom_allocations.monthly_cashflow
    : budget.recommended_allocations.monthly_cashflow;
  const displayCashflowPct = budget.custom_allocations
    ? budget.custom_cashflow_pct
    : budget.recommended_cashflow_pct;
  document.getElementById("customCashflowAmount").textContent = formatCurrency(
    displayCashflowAmt || 0,
  );
  document.getElementById("customCashflowPercentage").textContent = `(${(
    displayCashflowPct || 0
  ).toFixed(1)}%)`;

  // === START: CTA DISPLAY LOGIC ===
  const ctaSection = document.getElementById("recommended-cashflow-cta");
  const ctaMessage = document.getElementById("cta-message");
  const MIN_CASHFLOW_PCT = 10;

  if (budget.monthly_disposable_income > 0) {
    ctaSection.classList.remove("hidden");

    const cashflowToCheck = budget.custom_allocations
      ? budget.custom_allocations.monthly_cashflow
      : budget.recommended_allocations.monthly_cashflow;
    const cashflowPctToCheck = budget.custom_allocations
      ? budget.custom_cashflow_pct
      : budget.recommended_cashflow_pct;

    if (cashflowPctToCheck < MIN_CASHFLOW_PCT) {
      // Caution message
      ctaMessage.innerHTML = `<strong class="font-semibold">Great Job, lets walk you through a clear next step to build sustainable wealth</strong>`;

      // Remove any background colors; only use border for emphasis
      ctaSection.classList.remove("bg-white/5", "bg-red-900/30");
      ctaSection.classList.remove("border-white/10");
      ctaSection.classList.add("border-red-500/50");
    } else {
      // Standard message
      ctaMessage.innerHTML = `<strong class="font-semibold">Great Job, lets walk you through a clear next step to build sustainable wealth</strong>`;

      // Remove any background colors; only use border for normal state
      ctaSection.classList.remove("bg-white/5", "bg-red-900/30");
      ctaSection.classList.remove("border-red-500/50");
      ctaSection.classList.add("border-white/10");
    }
  } else {
    ctaSection.classList.add("hidden");
  }
  // === END: CTA DISPLAY LOGIC ===

  // Update individual expense percentage labels
  updateExpensePercentageLabels(budget.monthly_disposable_income);

  // Update chart button states based on budget data
  updateChartButtonStates(budget);
  updateProjectionChart();

  // Render all custom projection charts stacked
  scheduleChartsUpdate({ force: false });
}

/**
 * Updates percentage display for each expense item and category total.
 */
function updateExpensePercentageLabels(monthlyDisposableIncome) {
  if (monthlyDisposableIncome <= 0) return;

  const categories = {
    housing: [
      "rent-mortgage",
      "electricity",
      "water",
      "gas-heating",
      "home-insurance",
      "housing-others",
    ],
    transportation: [
      "car-payment",
      "gas-fuel",
      "car-insurance",
      "public-transit",
      "car-maintenance",
      "transport-others",
    ],
    loans: [
      "student-loans",
      "credit-cards",
      "personal-loans",
      "life-insurance",
      "line-of-credit",
      "loan-others",
    ],
    living: [
      "groceries",
      "phone-bills",
      "subscriptions",
      "internet",
      "clothing",
      "living-others",
    ],
    miscellaneous: [
      "healthcare",
      "entertainment",
      "dining-out",
      "pets",
      "gifts-donations",
      "misc-others",
    ],
    children: [
      "school-tuition",
      "childcare",
      "school-supplies",
      "kids-activities",
      "education-savings",
      "children-others",
    ],
  };

  for (const categoryName in categories) {
    let categoryTotal = 0;
    categories[categoryName].forEach((inputId) => {
      const input = document.getElementById(inputId);
      const value = parseFloat(input.value) || 0;
      categoryTotal += value;
      const percentageSpan = document.getElementById(
        `${inputId.replace(/-/g, "_")}-percentage`,
      );
      if (percentageSpan) {
        if (value > 0) {
          const percentage = (value / monthlyDisposableIncome) * 100;
          percentageSpan.textContent = `(${formatPercentage(percentage)})`;
        } else {
          percentageSpan.textContent = "";
        }
      }
    });

    const categoryTotalSpan = document.getElementById(`${categoryName}-total`);
    if (categoryTotalSpan) {
      if (categoryTotal > 0) {
        const totalPercentage = (categoryTotal / monthlyDisposableIncome) * 100;
        categoryTotalSpan.textContent = `${formatCurrency(
          categoryTotal,
        )} (${formatPercentage(totalPercentage)} of your Take-Home Pay)`;
      } else {
        categoryTotalSpan.textContent = "";
      }
    }
  }
}

