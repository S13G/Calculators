// Budget calculator, file 6 of 12: connects inputs, buttons and dropdowns to their actions.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

// Attaches event listeners to DOM elements.

function setupEventListeners() {
  // Primary income and deduction inputs
  annualIncomeInput.addEventListener("focus", switchToTaxesTab);
  annualIncomeInput.addEventListener("input", () => {
    switchToTaxesTab();
    handlePrimaryInputChange();
  });
  provinceSelect.addEventListener("change", () => {
    switchToTaxesTab();
    handlePrimaryInputChange();
  });
  includeRetirementCheckbox.addEventListener("change", () => {
    switchToTaxesTab();
    toggleRetirementSection(true);
    handlePrimaryInputChange();
  });
  excludeRetirementCheckbox.addEventListener("change", () => {
    switchToTaxesTab();
    toggleRetirementSection(false);
    if (excludeRetirementCheckbox.checked) {
      retirementPercentageInput.value = "";
    }
    handlePrimaryInputChange();
  });
  retirementPercentageInput.addEventListener("input", () => {
    switchToTaxesTab();
    if (validateRetirementPercentage()) {
      handlePrimaryInputChange();
    }
  });

  // Custom Allocations Toggle Button
  const toggleCustomAllocationsBtn = document.getElementById(
    "toggleCustomAllocationsBtn",
  );

  const customAllocationsSection = document.getElementById(
    "customAllocationsSection",
  );

  // Ensure visible by default; no toggle behavior
  if (customAllocationsSection) {
    customAllocationsSection.classList.remove("hidden");
    customAllocationsSection.style.overflow = "visible";
    customAllocationsSection.style.maxHeight = "none";
    customAllocationsSection.style.opacity = "1";
  }

  if (toggleCustomAllocationsBtn && customAllocationsSection) {
    toggleCustomAllocationsBtn.addEventListener("click", () => {
      switchToSaveTab();
      const isHidden = customAllocationsSection.classList.contains("hidden");

      if (isHidden) {
        // Show with animation
        customAllocationsSection.classList.remove("hidden");
        // Set a small delay to ensure the hidden class is removed first
        setTimeout(() => {
          customAllocationsSection.style.maxHeight = "5000px"; // Large enough to contain all content
          customAllocationsSection.style.opacity = "1";
        }, 10);

        toggleCustomAllocationsBtn.innerHTML = `
          <span style="color: white; font-weight: 500">Hide Custom Allocations</span>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clip-rule="evenodd" />
          </svg>
        `;
      } else {
        // Hide with animation
        customAllocationsSection.style.maxHeight = "0";
        customAllocationsSection.style.opacity = "0";

        // Add the hidden class after animation completes
        setTimeout(() => {
          customAllocationsSection.classList.add("hidden");
        }, 500); // Match the transition duration

        toggleCustomAllocationsBtn.innerHTML = `
          <span>Enter Custom Allocations</span>
          <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
          </svg>
        `;
      }
    });
  }

  // All living expense inputs
  const expenseInputs = document.querySelectorAll(
    '#living-expenses-section input[type="number"]',
  );
  expenseInputs.forEach((input) => {
    input.addEventListener("focus", switchToExpensesTab);
    input.addEventListener("input", () => {
      if (input.value.length > 10) {
        input.value = input.value.slice(0, 10);
      }
      switchToExpensesTab();
      if (calculatorState.customSavingsToggleEnabled) {
        const customSavingsToggleEl = document.getElementById(
          "customSavingsToggle",
        );
        const siToggleTextEl = document.getElementById("si-toggle-text");
        if (customSavingsToggleEl) {
          customSavingsToggleEl.checked = false;
          calculatorState.customSavingsToggleEnabled = false;
          if (siToggleTextEl) {
            siToggleTextEl.textContent = "Set your custom allocations";
          }
          customSavingsToggleEl.dispatchEvent(new Event("change"));
        }
      }
      handleExpenseChangeWithChartSync();
    });
  });

  if (livingExpensesSection) {
    livingExpensesSection.addEventListener("click", switchToExpensesTab);
  }

  if (savingsInvestmentsSection) {
    savingsInvestmentsSection.addEventListener("click", switchToSaveTab);
  }

  if (annualIncomeSection) {
    annualIncomeSection.addEventListener("click", switchToTaxesTab);
  }

  if (savingsInvestmentsSection && livingExpensesSection) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const livingBottom =
            livingExpensesSection.offsetTop +
            livingExpensesSection.offsetHeight;
          const viewportCenter = window.scrollY + window.innerHeight / 2;
          if (entry.isIntersecting && viewportCenter > livingBottom) {
            collapseAllExpenses();
          }
        });
      },
      { threshold: 0.25 },
    );
    observer.observe(savingsInvestmentsSection);
  }

  if (savingsInvestmentsSection && livingExpensesSection) {
    const maybeCollapseExpensesOnScroll = () => {
      const savingsRect = savingsInvestmentsSection.getBoundingClientRect();
      const livingRect = livingExpensesSection.getBoundingClientRect();
      const nearSavings = savingsRect.top <= window.innerHeight * 0.65;
      const pastLiving = livingRect.bottom <= 0;
      if (nearSavings || pastLiving) collapseAllExpenses();
    };
    window.addEventListener("scroll", maybeCollapseExpensesOnScroll, {
      passive: true,
    });
    window.addEventListener("resize", maybeCollapseExpensesOnScroll);
  }

  // Income section collapse logic
  const incomeToggleBtn = document.getElementById("income-section-toggle");
  if (incomeToggleBtn) {
    incomeToggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleIncomeSection();
    });
  }

  if (livingExpensesSection && annualIncomeSection) {
    const maybeCollapseIncomeOnScroll = () => {
      const livingRect = livingExpensesSection.getBoundingClientRect();
      // Collapse income when scrolling down to expenses (living expenses near top of viewport)
      const nearLiving = livingRect.top <= window.innerHeight * 0.5;

      if (nearLiving) {
        collapseIncomeSection();
      }
    };

    window.addEventListener("scroll", maybeCollapseIncomeOnScroll, {
      passive: true,
    });
    window.addEventListener("resize", maybeCollapseIncomeOnScroll);
  }

  // Custom savings and investments inputs
  savingsPercentageInput.addEventListener("focus", switchToSaveTab);
  savingsPercentageInput.addEventListener("input", () => {
    // Process input regardless of toggle state for real-time updates
    switchToSaveTab();

    const budget = calculatorState.currentBudget;
    if (budget && budget.monthly_disposable_income > 0) {
      const mdi = budget.monthly_disposable_income;
      const expenses = budget.total_monthly_expenses || 0;
      const remainder = Math.max(0, mdi - expenses);
      const maxPctTotal = remainder > 0 ? 100 : 0;
      const otherPct = parseFloat(investmentsPercentageInput.value) || 0;
      let sPct = parseFloat(savingsPercentageInput.value) || 0;
      if (sPct + otherPct > maxPctTotal) {
        sPct = Math.max(0, maxPctTotal - otherPct);
        savingsPercentageInput.value = sPct.toFixed(1);
        const allocErr = document.getElementById("allocationError");
        if (allocErr) {
          allocErr.classList.remove("hidden");
          allocErr.textContent =
            "Total allocations cannot exceed remaining amount after expenses.";
        }
      } else {
        const allocErr = document.getElementById("allocationError");
        if (allocErr) allocErr.classList.add("hidden");
      }
    }

    // Only set custom flag if user enters a non-empty value
    if (savingsPercentageInput.value && savingsPercentageInput.value !== "0") {
      calculatorState.hasCustomSavings = true;
    } else {
      calculatorState.hasCustomSavings = false; // Field is cleared
    }

    // Update charts immediately for real-time rendering (use debounced version)
    debouncedChartUpdate();

    // Force refresh if percentage dropped to 0 to clear cached data
    if (
      savingsPercentageInput.value === "0" ||
      savingsPercentageInput.value === ""
    ) {
      setTimeout(() => {
        forceRefreshCharts();
      }, 150);
    }

    // Don't recalculate immediately if user is actively typing (debounce)
    clearTimeout(window.savingsInputTimeout);
    window.savingsInputTimeout = setTimeout(() => {
      handleExpenseOrAllocationChange();
    }, 300); // 300ms delay
  });
  investmentsPercentageInput.addEventListener("focus", switchToSaveTab);
  investmentsPercentageInput.addEventListener("input", () => {
    // Process input regardless of toggle state for real-time updates
    switchToSaveTab();

    const budget = calculatorState.currentBudget;
    if (budget && budget.monthly_disposable_income > 0) {
      const mdi = budget.monthly_disposable_income;
      const expenses = budget.total_monthly_expenses || 0;
      const remainder = Math.max(0, mdi - expenses);
      const maxPctTotal = remainder > 0 ? 100 : 0;
      const otherPct = parseFloat(savingsPercentageInput.value) || 0;
      let iPct = parseFloat(investmentsPercentageInput.value) || 0;
      if (iPct + otherPct > maxPctTotal) {
        iPct = Math.max(0, maxPctTotal - otherPct);
        investmentsPercentageInput.value = iPct.toFixed(1);
        const allocErr = document.getElementById("allocationError");
        if (allocErr) {
          allocErr.classList.remove("hidden");
          allocErr.textContent =
            "Total allocations cannot exceed remaining amount after expenses.";
        }
      } else {
        const allocErr = document.getElementById("allocationError");
        if (allocErr) allocErr.classList.add("hidden");
      }
    }

    // Only set custom flag if user enters a non-empty value
    if (
      investmentsPercentageInput.value &&
      investmentsPercentageInput.value !== "0"
    ) {
      calculatorState.hasCustomInvestments = true;
    } else {
      calculatorState.hasCustomInvestments = false; // Field is cleared
    }

    // Update charts immediately for real-time rendering (use debounced version)
    debouncedChartUpdate();

    // Force refresh if percentage dropped to 0 to clear cached data
    if (
      investmentsPercentageInput.value === "0" ||
      investmentsPercentageInput.value === ""
    ) {
      setTimeout(() => {
        forceRefreshCharts();
      }, 150);
    }

    // Don't recalculate immediately if user is actively typing (debounce)
    clearTimeout(window.investmentsInputTimeout);
    window.investmentsInputTimeout = setTimeout(() => {
      handleExpenseOrAllocationChange();
    }, 300); // 300ms delay
  });

  // Custom amount inputs
  customSavingsAmountInput.addEventListener("focus", switchToSaveTab);
  customSavingsAmountInput.addEventListener("input", (e) => {
    // Process input regardless of toggle state for real-time updates
    switchToSaveTab();
    // Only set custom flag if user enters a non-empty value
    if (
      customSavingsAmountInput.value &&
      customSavingsAmountInput.value !== ""
    ) {
      calculatorState.hasCustomSavings = true;
    } else {
      calculatorState.hasCustomSavings = false; // Field is cleared
    }
    const budget = calculatorState.currentBudget;
    if (budget && budget.monthly_disposable_income > 0) {
      const mdi = budget.monthly_disposable_income;
      const expenses = budget.total_monthly_expenses || 0;
      const available = Math.max(0, mdi - expenses);
      const otherAmt =
        parseFloat(customInvestmentsAmountInput.value || "") || 0;
      let sAmt = parseFloat(customSavingsAmountInput.value || "") || 0;
      if (sAmt + otherAmt > available) {
        sAmt = Math.max(0, available - otherAmt);
        customSavingsAmountInput.value = Number(sAmt).toFixed(2);
        const allocErr = document.getElementById("allocationError");
        if (allocErr) {
          allocErr.classList.remove("hidden");
          allocErr.textContent =
            "Total allocations cannot exceed remaining amount after expenses.";
        }
      } else {
        const allocErr = document.getElementById("allocationError");
        if (allocErr) allocErr.classList.add("hidden");
      }
    }
    handleCustomAmountChange(e);

    // Update charts immediately for real-time rendering (use debounced version)
    debouncedChartUpdate();
  });
  customInvestmentsAmountInput.addEventListener("focus", switchToSaveTab);
  customInvestmentsAmountInput.addEventListener("input", (e) => {
    // Process input regardless of toggle state for real-time updates
    switchToSaveTab();
    // Only set custom flag if user enters a non-empty value
    if (
      customInvestmentsAmountInput.value &&
      customInvestmentsAmountInput.value !== ""
    ) {
      calculatorState.hasCustomInvestments = true;
    } else {
      calculatorState.hasCustomInvestments = false; // Field is cleared
    }
    const budget2 = calculatorState.currentBudget;
    if (budget2 && budget2.monthly_disposable_income > 0) {
      const mdi = budget2.monthly_disposable_income;
      const expenses = budget2.total_monthly_expenses || 0;
      const available = Math.max(0, mdi - expenses);
      const otherAmt = parseFloat(customSavingsAmountInput.value || "") || 0;
      let iAmt = parseFloat(customInvestmentsAmountInput.value || "") || 0;
      if (iAmt + otherAmt > available) {
        iAmt = Math.max(0, available - otherAmt);
        customInvestmentsAmountInput.value = Number(iAmt).toFixed(2);
        const allocErr = document.getElementById("allocationError");
        if (allocErr) {
          allocErr.classList.remove("hidden");
          allocErr.textContent =
            "Total allocations cannot exceed remaining amount after expenses.";
        }
      } else {
        const allocErr = document.getElementById("allocationError");
        if (allocErr) allocErr.classList.add("hidden");
      }
    }
    handleCustomAmountChange(e);

    // Update charts immediately for real-time rendering (use debounced version)
    debouncedChartUpdate();
  });

  // Custom Savings Toggle functionality
  const customSavingsToggle = document.getElementById("customSavingsToggle");
  const siToggleText = document.getElementById("si-toggle-text");

  if (customSavingsToggle) {
    customSavingsToggle.addEventListener("change", () => {
      calculatorState.customSavingsToggleEnabled = customSavingsToggle.checked;

      // Update toggle text
      if (siToggleText) {
        siToggleText.textContent = customSavingsToggle.checked
          ? "Switch to recommended allocations"
          : "Set your custom allocations";
      }

      // Enable/disable input fields based on toggle state
      const isEnabled = customSavingsToggle.checked;
      savingsPercentageInput.disabled = !isEnabled;
      investmentsPercentageInput.disabled = !isEnabled;
      customSavingsAmountInput.disabled = !isEnabled;
      customInvestmentsAmountInput.disabled = !isEnabled;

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

      updateFieldAppearance(savingsPercentageInput, isEnabled);
      updateFieldAppearance(investmentsPercentageInput, isEnabled);
      updateFieldAppearance(customSavingsAmountInput, isEnabled);
      updateFieldAppearance(customInvestmentsAmountInput, isEnabled);

      // If toggle is turned off, reset to recommended numbers
      if (!isEnabled) {
        const budget = calculatorState.currentBudget;
        if (budget) {
          // Clear custom flags since we're resetting to recommended
          calculatorState.hasCustomSavings = false;
          calculatorState.hasCustomInvestments = false;

          // Set inputs to recommended percentages
          savingsPercentageInput.value =
            budget.recommended_savings_pct.toFixed(1);
          investmentsPercentageInput.value =
            budget.recommended_investments_pct.toFixed(1);

          // Set amount inputs to recommended monthly amounts
          customSavingsAmountInput.value = Number(
            budget.recommended_allocations.monthly_savings,
          ).toFixed(2);
          customInvestmentsAmountInput.value = Number(
            budget.recommended_allocations.monthly_investments,
          ).toFixed(2);

          // Recalculate with these values to update charts and cashflow
          handleExpenseOrAllocationChange();

          // Update charts immediately after toggle change
          updateAllCustomProjectionCharts();
        }
      }
    });

    // Initialize toggle state - disabled by default (recommended values mode)
    customSavingsToggle.checked = false;
    calculatorState.customSavingsToggleEnabled = false;
    if (siToggleText) {
      siToggleText.textContent = "Set your custom allocations";
    }
    savingsPercentageInput.disabled = true;
    investmentsPercentageInput.disabled = true;
    customSavingsAmountInput.disabled = true;
    customInvestmentsAmountInput.disabled = true;
    savingsPercentageInput.classList.add("opacity-50", "cursor-not-allowed");
    investmentsPercentageInput.classList.add(
      "opacity-50",
      "cursor-not-allowed",
    );
    customSavingsAmountInput.classList.add("opacity-50", "cursor-not-allowed");
    customInvestmentsAmountInput.classList.add(
      "opacity-50",
      "cursor-not-allowed",
    );
    savingsPercentageInput.classList.remove("cursor-text");
    investmentsPercentageInput.classList.remove("cursor-text");
    customSavingsAmountInput.classList.remove("cursor-text");
    customInvestmentsAmountInput.classList.remove("cursor-text");
  }

  // Chart projection buttons
  const savingsChartBtn = document.getElementById("savingsChartBtn");
  const investmentsChartBtn = document.getElementById("investmentsChartBtn");
  const bothChartBtn = document.getElementById("bothChartBtn");
  const projectionYearsInput = document.getElementById("projectionYears");
  const projectionRateInput = document.getElementById("projectionRate");

  if (savingsChartBtn && investmentsChartBtn && bothChartBtn) {
    // Helper function to update active button styling
    const updateActiveButton = (activeBtn) => {
      [savingsChartBtn, investmentsChartBtn, bothChartBtn].forEach((btn) => {
        btn.classList.remove("chart-btn-active");
        btn.classList.add("chart-btn-inactive");
        // Remove active styling classes
        btn.classList.remove("shadow-lg", "transform", "scale-110");
        btn.classList.add("shadow-md");
        btn.className = btn.className.replace(
          /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
          "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
        );
      });
      activeBtn.classList.remove("chart-btn-inactive");
      activeBtn.classList.add("chart-btn-active");
      // Add active styling classes
      activeBtn.classList.remove("shadow-md");
      activeBtn.classList.add("shadow-lg", "transform", "scale-110");
      activeBtn.className = activeBtn.className.replace(
        /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
        "bg-gradient-to-r from-emerald-600 to-emerald-700",
      );
    };

    savingsChartBtn.addEventListener("click", () => {
      calculatorState.compoundInterest.currentChartType = "savings";
      updateActiveButton(savingsChartBtn);
      updateProjectionChart();
    });

    investmentsChartBtn.addEventListener("click", () => {
      calculatorState.compoundInterest.currentChartType = "investments";
      updateActiveButton(investmentsChartBtn);
      updateProjectionChart();
    });

    bothChartBtn.addEventListener("click", () => {
      calculatorState.compoundInterest.currentChartType = "both";
      updateActiveButton(bothChartBtn);
      updateProjectionChart();
    });

    // Add event listeners for projection parameters
    if (projectionYearsInput) {
      projectionYearsInput.addEventListener("input", () => {
        const years = parseInt(projectionYearsInput.value) || 5;
        calculatorState.compoundInterest.years = Math.max(
          1,
          Math.min(50, years),
        );
        updateProjectionChart();
      });
    }

    if (projectionRateInput) {
      projectionRateInput.addEventListener("input", () => {
        const rate = parseFloat(projectionRateInput.value) || 6;
        calculatorState.compoundInterest.returnRate = Math.max(
          0,
          Math.min(20, rate),
        );
        updateProjectionChart();
      });
    }
  }

  // Custom Chart projection buttons
  const customSavingsChartBtn = document.getElementById(
    "customSavingsChartBtn",
  );
  const customInvestmentsChartBtn = document.getElementById(
    "customInvestmentsChartBtn",
  );
  const customBothChartBtn = document.getElementById("customBothChartBtn");
  // Custom projection now uses same parameters as recommended allocations
  // No need for separate input elements

  if (
    customSavingsChartBtn &&
    customInvestmentsChartBtn &&
    customBothChartBtn
  ) {
    // NEW: tabbed view toggling
    const customViews = {
      savings: document.getElementById("customSavingsView"),
      investments: document.getElementById("customInvestmentsView"),
      both: document.getElementById("customBothView"),
    };
    const showCustomView = (key) => {
      Object.entries(customViews).forEach(([name, el]) => {
        if (el) el.classList.toggle("hidden", name !== key);
      });
    };

    // Helper function to update active button styling for custom buttons
    const updateCustomActiveButton = (activeBtn) => {
      [
        customSavingsChartBtn,
        customInvestmentsChartBtn,
        customBothChartBtn,
      ].forEach((btn) => {
        btn.classList.remove("chart-btn-active");
        btn.classList.add("chart-btn-inactive");
        // Remove active styling classes
        btn.classList.remove("shadow-lg", "transform", "scale-110");
        btn.classList.add("shadow-md");
        btn.className = btn.className.replace(
          /bg-gradient-to-r from-emerald-600 to-emerald-700/g,
          "bg-gradient-to-r from-emerald-400/60 to-emerald-500/60",
        );
      });
      activeBtn.classList.remove("chart-btn-inactive");
      activeBtn.classList.add("chart-btn-active");
      // Add active styling classes
      activeBtn.classList.remove("shadow-md");
      activeBtn.classList.add("shadow-lg", "transform", "scale-110");
      activeBtn.className = activeBtn.className.replace(
        /bg-gradient-to-r from-emerald-400\/60 to-emerald-500\/60/g,
        "bg-gradient-to-r from-emerald-600 to-emerald-700",
      );
    };

    customSavingsChartBtn.addEventListener("click", () => {
      calculatorState.customCompoundInterest.currentChartType = "savings";
      updateCustomActiveButton(customSavingsChartBtn);
      showCustomView("savings");
      updateCustomProjectionChart();
    });

    customInvestmentsChartBtn.addEventListener("click", () => {
      calculatorState.customCompoundInterest.currentChartType = "investments";
      updateCustomActiveButton(customInvestmentsChartBtn);
      showCustomView("investments");
      updateCustomProjectionChart();
    });

    customBothChartBtn.addEventListener("click", () => {
      calculatorState.customCompoundInterest.currentChartType = "both";
      updateCustomActiveButton(customBothChartBtn);
      showCustomView("both");
      updateCustomProjectionChart();
    });

    // Default visible tab
    showCustomView("savings");

    // Custom projection now uses same parameters as recommended allocations
    // No separate event listeners needed
  }

  // UI Toggles
  const dropdownBtn = document.getElementById("dropdownBtn");
  const dropdownList = document.getElementById("customProvinceOptions");
  dropdownBtn.addEventListener("click", () => {
    switchToTaxesTab();
    toggleProvinceDropdown();
  });

  // deductonToggle.addEventListener("click", () => {
  //   toggleDeductionInputs();
  // });

  const toggleAllExpensesButton = document.getElementById(
    "toggle-all-expenses",
  );
  if (toggleAllExpensesButton) {
    toggleAllExpensesButton.addEventListener("click", toggleAllExpenses);
  }

  //this is the age drop down list
  const ageDropdownBtn = document.getElementById("ageDropdownBtn");
  const ageDropdownList = document.getElementById("customAgeOptions");

  // Toggle age dropdown visibility
  function toggleAgeDropdown() {
    const isOpen =
      ageDropdownList.style.maxHeight &&
      ageDropdownList.style.maxHeight !== "0px";
    if (isOpen) {
      ageDropdownList.style.maxHeight = "0";
      ageDropdownList.style.opacity = "0";
    } else {
      ageDropdownList.style.maxHeight = ageDropdownList.scrollHeight + "px";
      ageDropdownList.style.opacity = "1";
    }
  }

  // Handle dropdown toggle
  ageDropdownBtn.addEventListener("click", () => {
    switchToTaxesTab();
    toggleAgeDropdown();
  });

  // Handle selecting an age option
  const ageOptions = ageDropdownList.querySelectorAll("li");
  ageOptions.forEach((option) => {
    option.addEventListener("click", () => {
      document.getElementById("ageDropdownSelected").textContent =
        option.textContent;
      toggleAgeDropdown();
      switchToTaxesTab();
      handlePrimaryInputChange(); // Trigger validation and recalculation
    });
  });
  // Popup logic
  const infoButton = document.getElementById("infoButton");
  const infoPopup = document.getElementById("infoPopup");
  const closePopup = document.getElementById("closePopup");

  // New AllocationsBtn popup logic
  const allocationsBtn = document.getElementById("AllocationsBtn");
  const infoPopup2 = document.getElementById("infoPopup2");
  const closePopup2 = document.getElementById("closePopup2");

  if (infoButton) {
    infoButton.addEventListener("click", () => {
      infoPopup.classList.remove("hidden");
    });
  }
  if (closePopup) {
    closePopup.addEventListener("click", () =>
      infoPopup.classList.add("hidden"),
    );
  }
  if (infoPopup) {
    infoPopup.addEventListener("click", (e) => {
      if (e.target === infoPopup) infoPopup.classList.add("hidden");
    });
  }
  // Add event listeners for the new AllocationsBtn modal
  if (allocationsBtn) {
    allocationsBtn.addEventListener("click", () =>
      infoPopup2.classList.remove("hidden"),
    );
  }

  if (closePopup2) {
    closePopup2.addEventListener("click", () =>
      infoPopup2.classList.add("hidden"),
    );
  }

  if (infoPopup2) {
    infoPopup2.addEventListener("click", (e) => {
      if (e.target === infoPopup2) infoPopup2.classList.add("hidden");
    });
  }
}

