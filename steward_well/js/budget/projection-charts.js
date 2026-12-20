// Budget calculator, file 8 of 12: savings and investment projection charts and their summaries.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

/**
 * Updates the projection chart based on the selected allocation type (savings, investments, or both)
 */
function updateProjectionChart() {
  const { years, compoundFrequency, currentChartType } =
    calculatorState.compoundInterest;

  // Get the chart instance
  const chartElement = document.getElementById("myPieChart2");

  // Check if chart element exists
  if (!chartElement) {
    return;
  }
  let chart = Chart.getChart(chartElement);

  // If no budget calculation has been performed yet, return early
  if (!calculatorState.currentBudget) {
    return;
  }

  const currentBudget = calculatorState.currentBudget;

  // Get the current input values to check if user has entered 0% or empty
  const savingsPercentageInput = document.getElementById("savingsPercentage");
  const investmentsPercentageInput = document.getElementById(
    "investmentsPercentage",
  );

  const savingsInputValue = savingsPercentageInput
    ? savingsPercentageInput.value
    : "";
  const investmentsInputValue = investmentsPercentageInput
    ? investmentsPercentageInput.value
    : "";

  // Determine the monthly contribution and return rate based on the selected chart type
  let monthlyContribution = 0;
  let returnRate = 0;

  if (currentChartType === "savings") {
    // Check if savings input is 0% or empty - if so, show $0.00
    if (savingsInputValue === "0" || savingsInputValue === "") {
      monthlyContribution = 0;
    } else {
      monthlyContribution =
        currentBudget.recommended_allocations.monthly_savings;
    }
    returnRate = 3; // 3% for savings
  } else if (currentChartType === "investments") {
    // Check if investments input is 0% or empty - if so, show $0.00
    if (investmentsInputValue === "0" || investmentsInputValue === "") {
      monthlyContribution = 0;
    } else {
      monthlyContribution =
        currentBudget.recommended_allocations.monthly_investments;
    }
    returnRate = 10; // 10% for investments
  } else if (currentChartType === "both") {
    const savingsAmount =
      savingsInputValue === "0" || savingsInputValue === ""
        ? 0
        : currentBudget.recommended_allocations.monthly_savings;
    const investmentsAmount =
      investmentsInputValue === "0" || investmentsInputValue === ""
        ? 0
        : currentBudget.recommended_allocations.monthly_investments;
    monthlyContribution = savingsAmount + investmentsAmount;
    // Use simple average of 3% and 10%
    returnRate = (3 + 10) / 2; // 6.5%
  }

  // Calculate the future value
  const { endingBalance, totalContributions, interestEarned } =
    calculateFutureValue(
      monthlyContribution,
      years,
      returnRate,
      compoundFrequency,
    );

  // Define color schemes for different chart types
  const colorSchemes = {
    savings: {
      backgroundColor: [
        "rgba(239, 68, 68, 0.8)", // Red for contributions
        "rgba(59, 130, 246, 0.8)", // Blue for interest
        "rgba(251, 191, 36, 0.8)", // Yellow for ending balance
      ],
      borderColor: [
        "rgba(239, 68, 68, 1)",
        "rgba(59, 130, 246, 1)",
        "rgba(251, 191, 36, 1)",
      ],
      borderWidth: 2,
    },
    investments: {
      backgroundColor: [
        "rgba(34, 197, 94, 0.8)", // Green for contributions
        "rgba(168, 85, 247, 0.8)", // Purple for interest
        "rgba(249, 115, 22, 0.8)", // Orange for ending balance
      ],
      borderColor: [
        "rgba(34, 197, 94, 1)",
        "rgba(168, 85, 247, 1)",
        "rgba(249, 115, 22, 1)",
      ],
      borderWidth: 2,
    },
    both: {
      backgroundColor: [
        "rgba(99, 102, 241, 0.8)", // Indigo for contributions
        "rgba(236, 72, 153, 0.8)", // Pink for interest
        "rgba(14, 165, 233, 0.8)", // Sky blue for ending balance
      ],
      borderColor: [
        "rgba(99, 102, 241, 1)",
        "rgba(236, 72, 153, 1)",
        "rgba(14, 165, 233, 1)",
      ],
      borderWidth: 2,
    },
  };

  const currentColors = colorSchemes[currentChartType] || colorSchemes.savings;

  // Update the chart data as percentages of ending balance
  const contributionPercentage = Math.round(
    (totalContributions / endingBalance) * 100,
  );
  const interestPercentage = Math.round((interestEarned / endingBalance) * 100);
  const chartData = [contributionPercentage, interestPercentage];
  const chartLabels = ["Total Contributions", "Interest Earned"];
  const chartTotal = 100; // Total is always 100%

  if (chart) {
    chart.data.datasets[0].data = chartData;
    chart.data.labels = chartLabels;
    chart.data.datasets[0].backgroundColor =
      currentColors.backgroundColor.slice(0, 2);
    chart.data.datasets[0].borderColor = currentColors.borderColor.slice(0, 2);
    chart.data.datasets[0].borderWidth = currentColors.borderWidth;
    chart.update();
  } else {
    // If chart doesn't exist yet, create it
    chart = new Chart(chartElement.getContext("2d"), {
      type: "pie",
      data: {
        labels: chartLabels,
        datasets: [
          {
            label: "Projection",
            data: chartData,
            backgroundColor: currentColors.backgroundColor.slice(0, 2),
            borderColor: currentColors.borderColor.slice(0, 2),
            borderWidth: currentColors.borderWidth,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          tooltip: {
            callbacks: {
              label: function (context) {
                const label = context.label || "";
                const percentage = context.raw || 0;
                const dollarValue =
                  label === "Total Contributions"
                    ? totalContributions
                    : interestEarned;
                return `${label}\n${formatCurrency(
                  dollarValue,
                )} (${percentage}%)`;
              },
            },
          },
          legend: {
            display: false,
          },
          title: {
            display: false,
          },
          datalabels: {
            color: "white",
            font: {
              weight: "bold",
              size: 12,
            },
            formatter: function (value, context) {
              return value + "%";
            },
          },
        },
        layout: {
          padding: 10,
        },
      },
    });
  }

  // Display a summary of the projection below the chart
  const summaryElement = document.getElementById("projectionSummary");
  if (summaryElement) {
    const contributionType =
      currentChartType === "savings"
        ? "Savings"
        : currentChartType === "investments"
          ? "Investments"
          : "Combined";

    // Create return rate description based on chart type
    let returnRateDescription = "";
    if (currentChartType === "savings") {
      returnRateDescription = `${returnRate}%
        return (savings rate)`;
    } else if (currentChartType === "investments") {
      returnRateDescription = `${returnRate}%
        return (investment rate)`;
    } else if (currentChartType === "both") {
      returnRateDescription = `${returnRate.toFixed(1)}%
        return (average of savings 3% and investments 10%)`;
    }

    summaryElement.innerHTML = `
      <div class="text-white text-sm">
        <p class="font-semibold mb-2 text-center">${contributionType} Projection</p>
        <p class="text-xs text-white/70 mb-2 text-center">${formatCurrency(
          monthlyContribution,
        )}/month for ${years} years at ${returnRateDescription}</p>
        <div class="space-y-1">
          <div class="flex items-center justify-between p-2 rounded bg-white/10 mb-3">
            <span class="text-sm font-bold">Ending Balance</span>
            <span class="font-bold text-lg">${formatCurrency(
              endingBalance,
            )}</span>
          </div>
          <div class="flex items-center justify-between p-1 rounded cursor-pointer hover:bg-white/5 transition-colors" onclick="toggleChartSegment(0)">
            <div class="flex items-center gap-2">
              <div class="w-4 h-3 rounded" style="background-color: ${
                currentColors.backgroundColor[0]
              }"></div>
              <span class="text-sm" id="legend-0">Total Contributions</span>
            </div>
            <span class="font-semibold">${formatCurrency(
              totalContributions,
            )}</span>
          </div>
          <div class="flex items-center justify-between p-1 rounded cursor-pointer hover:bg-white/5 transition-colors" onclick="toggleChartSegment(1)">
            <div class="flex items-center gap-2">
              <div class="w-4 h-3 rounded" style="background-color: ${
                currentColors.backgroundColor[1]
              }"></div>
              <span class="text-sm" id="legend-1">Interest Earned</span>
            </div>
            <span class="font-semibold">${formatCurrency(interestEarned)}</span>
          </div>
        </div>
      </div>
    `;
  }
}

/**
 * Updates the custom projection chart based on the selected allocation type (savings, investments, or both)
 */
// Render one chart + summary + title (stacked view)
function renderCustomProjection(chartType, canvasId, summaryId, titleId) {
  const { years, compoundFrequency } = calculatorState.compoundInterest;
  if (!calculatorState.currentBudget) return;
  const currentBudget = calculatorState.currentBudget;
  const remainder = Math.max(
    0,
    (currentBudget.monthly_disposable_income || 0) -
      (currentBudget.total_monthly_expenses || 0),
  );

  // Get the current input values to check if user has entered 0% or empty
  const savingsPercentageInput = document.getElementById("savingsPercentage");
  const investmentsPercentageInput = document.getElementById(
    "investmentsPercentage",
  );

  const savingsInputValue = savingsPercentageInput
    ? savingsPercentageInput.value
    : "";
  const investmentsInputValue = investmentsPercentageInput
    ? investmentsPercentageInput.value
    : "";

  // Fallback to recommended amounts when custom values are empty
  const rec = currentBudget.recommended_allocations || {
    monthly_savings: 0,
    monthly_investments: 0,
  };
  const cust = currentBudget.custom_allocations || null;

  let monthlyContribution = 0;
  let returnRate = 0;

  if (chartType === "savings") {
    // Check if savings input is 0% or empty - if so, show $0.00
    if (savingsInputValue === "0" || savingsInputValue === "") {
      monthlyContribution = 0;
    } else {
      // Use the actual current percentage value, not the cached allocation
      const currentSavingsPct = parseFloat(savingsInputValue) || 0;
      monthlyContribution = (currentSavingsPct / 100) * remainder;
    }
    returnRate = 3;
  } else if (chartType === "investments") {
    // Check if investments input is 0% or empty - if so, show $0.00
    if (investmentsInputValue === "0" || investmentsInputValue === "") {
      monthlyContribution = 0;
    } else {
      // Use the actual current percentage value, not the cached allocation
      const currentInvestmentsPct = parseFloat(investmentsInputValue) || 0;
      monthlyContribution = (currentInvestmentsPct / 100) * remainder;
    }
    returnRate = 10;
  } else {
    const currentSavingsPct = parseFloat(savingsInputValue) || 0;
    const currentInvestmentsPct = parseFloat(investmentsInputValue) || 0;
    const s = (currentSavingsPct / 100) * remainder;
    const i = (currentInvestmentsPct / 100) * remainder;
    monthlyContribution = s + i;
    const total = s + i;
    returnRate = total > 0 ? (s * 3 + i * 10) / total : 7;
    returnRate = Math.min(7, Math.round(returnRate * 10) / 10);
  }

  const { endingBalance, totalContributions, interestEarned } =
    calculateFutureValue(
      monthlyContribution,
      years,
      returnRate,
      compoundFrequency,
    );

  // Hide the chart container if monthly contribution is 0 and no data is available
  const containerId =
    chartType === "savings"
      ? "customSavingsView"
      : chartType === "investments"
        ? "customInvestmentsView"
        : "customBothView";
  const containerElements = getAllElements(containerId);
  containerElements.forEach((containerElement) => {
    // Only hide if truly no data (both input is 0/empty AND no recommended data)
    const hasData =
      chartType === "savings"
        ? currentBudget.recommended_savings_pct > 0 ||
          (currentBudget.custom_savings_pct &&
            currentBudget.custom_savings_pct > 0)
        : chartType === "investments"
          ? currentBudget.recommended_investments_pct > 0 ||
            (currentBudget.custom_investments_pct &&
              currentBudget.custom_investments_pct > 0)
          : true; // Both chart always shows if either has data

    if (monthlyContribution === 0 && !hasData) {
      containerElement.classList.add("hidden");
    } else {
      containerElement.classList.remove("hidden");
    }
  });
  if (
    monthlyContribution === 0 &&
    Array.from(containerElements).every((el) => el.classList.contains("hidden"))
  )
    return;

  // Avoid divide-by-zero
  const pctContrib =
    endingBalance > 0
      ? Math.round((totalContributions / endingBalance) * 100)
      : 0;
  const pctInterest =
    endingBalance > 0 ? Math.round((interestEarned / endingBalance) * 100) : 0;

  const colors = {
    savings: {
      background: ["#16815A", "#CDEEE2"],
      border: ["#16815A", "#CDEEE2"],
      borderWidth: 2,
    },
    investments: {
      background: ["#164A83", "#BBD4F0"],
      border: ["#164A83", "#BBD4F0"],
      borderWidth: 2,
    },
    both: {
      background: ["#A33047", "#ECC9D0"],
      border: ["#A33047", "#ECC9D0"],
      borderWidth: 2,
    },
  }[chartType];

  const labels =
    chartType === "savings"
      ? ["Total savings", "Interest earned"]
      : chartType === "investments"
        ? ["Total investments", "Interest earned"]
        : ["Total investments and savings", "Interest earned"];

  const chartElements = getAllElements(canvasId);
  if (chartElements.length === 0) return;

  chartElements.forEach((chartElement) => {
    let chart = Chart.getChart(chartElement);

    if (chart) {
      chart.data.labels = labels;
      chart.data.datasets[0].data = [pctContrib, pctInterest];
      chart.data.datasets[0].backgroundColor = colors.background;
      chart.data.datasets[0].borderColor = colors.border;
      chart.data.datasets[0].borderWidth = colors.borderWidth;
      chart.update();
    } else {
      chart = new Chart(chartElement.getContext("2d"), {
        type: "pie",
        data: {
          labels,
          datasets: [
            {
              label: "Custom Projection",
              data: [pctContrib, pctInterest],
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderWidth: colors.borderWidth,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            tooltip: {
              callbacks: {
                label: function (context) {
                  const lbl = context.label || "";
                  const percentage = context.raw || 0;
                  const dollarValue = lbl.toLowerCase().includes("interest")
                    ? interestEarned
                    : totalContributions;
                  return `${lbl}\n${formatCurrency(
                    dollarValue,
                  )} (${percentage}%)`;
                },
              },
            },
            legend: { display: false },
            title: { display: false },
            datalabels: {
              color: "white",
              font: { weight: "bold", size: 12 },
              formatter: () => "",
            },
          },
          layout: { padding: 10 },
        },
      });
    }
  });

  const titleElements = getAllElements(titleId);
  titleElements.forEach((titleElement) => {
    const titleText =
      chartType === "savings"
        ? `Savings projection for ${formatCurrency(
            monthlyContribution,
          )}/month for ${years} years at ${returnRate}% return (savings rate)`
        : chartType === "investments"
          ? `Investments Projection for ${formatCurrency(
              monthlyContribution,
            )}/month for ${years} years at ${returnRate}% return (investment rate)`
          : `Investment and savings projection for ${formatCurrency(
              monthlyContribution,
            )}/month for ${years} years at ${returnRate.toFixed(1)}% return`;
    titleElement.textContent = titleText;
  });

  const summaryElements = getAllElements(summaryId);
  summaryElements.forEach((summaryElement) => {
    const leader = `<span class="flex-1 border-t border-dotted border-gray-300 mx-2"></span>`;
    const greenAmt = (val) =>
      `<span class="font-semibold text-transparent" style="background-image: linear-gradient(to right, var(--base-color-brand--brand-green), var(--base-color-system--focus-state)); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;">${formatCurrency(
        val,
      )}</span>`;

    summaryElement.innerHTML = `
    <div class="space-y-2 text-sm text-gray-700">
      <div class="flex items-center justify-between p-1 rounded cursor-pointer hover:bg-white/5 transition-colors" onclick="toggleCustomChartSegmentFor('${canvasId}', 0)">
        <div class="flex items-center gap-2">
          <div class="w-4 h-3 rounded" style="background-color: ${colors.background[0]}"></div>
          <span class="text-sm" id="custom-legend-0">Total Contributions</span>
        </div>
        ${greenAmt(totalContributions)}
      </div>
      <div class="flex items-center justify-between p-1 rounded cursor-pointer hover:bg-white/5 transition-colors" onclick="toggleCustomChartSegmentFor('${canvasId}', 1)">
        <div class="flex items-center gap-2">
          <div class="w-4 h-3 rounded" style="background-color: ${colors.background[1]}"></div>
          <span class="text-sm" id="custom-legend-1">Interest Earned</span>
        </div>
        ${greenAmt(interestEarned)}
      </div>
      <div class="flex font-thin items-center">
        <span class="font-semibold">Ending balance</span>
        <span class="flex-1 border-t border-dotted border-gray-300 mx-2"></span>
        <span class="">
        ${leader}
        ${greenAmt(endingBalance)}
        </span>
      </div>
    </div>
  `;
  });
}

function initCombinedToggleSync() {
  const toggles = getAllElements("showCombinedToggle");

  const applyCombinedUi = (isCombined) => {
    const showCombinedTexts = getAllElements("showCombinedText");
    showCombinedTexts.forEach((el) => {
      el.textContent = isCombined
        ? "Show total of savings and investments"
        : "Switch to savings & investments projections";
    });

    const chartsContainers = getAllElements("customChartsContainer");
    chartsContainers.forEach((el) => {
      if (isCombined) {
        el.classList.remove("space-y-10");
        el.classList.add("space-y-0");
      } else {
        el.classList.remove("space-y-0");
        el.classList.add("space-y-10");
      }
    });

    const savingsViews = getAllElements("customSavingsView");
    const investmentsViews = getAllElements("customInvestmentsView");
    const bothViews = getAllElements("customBothView");

    savingsViews.forEach((el) => el.classList.toggle("hidden", isCombined));
    investmentsViews.forEach((el) => el.classList.toggle("hidden", isCombined));
    bothViews.forEach((el) => el.classList.toggle("hidden", !isCombined));
  };

  if (toggles.length > 0) {
    applyCombinedUi(toggles[0].checked);
  }

  toggles.forEach((toggle) => {
    toggle.addEventListener("change", (e) => {
      const isChecked = e.target.checked;
      // Sync all other toggles
      toggles.forEach((t) => {
        if (t !== e.target) t.checked = isChecked;
      });
      applyCombinedUi(isChecked);
      scheduleChartsUpdate({ force: false });
    });
  });
}

function scheduleChartsUpdate({ force = false } = {}) {
  if (!calculatorState.currentBudget) return;

  const perf = (window.__swPerf = window.__swPerf || Object.create(null));
  perf.scheduled = (perf.scheduled || 0) + 1;

  const state = (window.__swChartUpdateState =
    window.__swChartUpdateState || Object.create(null));
  state.force = !!state.force || !!force;

  if (state.timeoutId) return;

  const delayMs = state.force ? 0 : 120;
  state.timeoutId = setTimeout(() => {
    const doForce = !!state.force;
    state.force = false;
    state.timeoutId = null;

    const start =
      typeof performance !== "undefined" &&
      typeof performance.now === "function"
        ? performance.now()
        : Date.now();

    if (doForce) {
      forceRefreshCharts();
    } else {
      updateAllCustomProjectionCharts();
    }

    const end =
      typeof performance !== "undefined" &&
      typeof performance.now === "function"
        ? performance.now()
        : Date.now();
    perf.ran = (perf.ran || 0) + 1;
    perf.forced = (perf.forced || 0) + (doForce ? 1 : 0);
    perf.lastMs = Math.round((end - start) * 10) / 10;
  }, delayMs);
}

function debouncedChartUpdate() {
  scheduleChartsUpdate({ force: false });
}

function refreshCustomChartsSoon() {
  scheduleChartsUpdate({ force: true });
}

// Force refresh charts by destroying existing ones
function forceRefreshCharts() {
  // Destroy existing charts to prevent caching issues
  const chartIds = [
    "customSavingsPieChart",
    "customInvestmentsPieChart",
    "customBothPieChart",
  ];
  chartIds.forEach((chartId) => {
    const canvases = getAllElements(chartId);
    canvases.forEach((canvas) => {
      const existingChart = Chart.getChart(canvas);
      if (existingChart) {
        existingChart.destroy();
      }
    });
  });
  // Then update with fresh data
  updateAllCustomProjectionCharts({ bypassSignature: true });
}

// Handle expense changes that affect percentages and amounts
function handleExpenseChangeWithChartSync() {
  // Store previous percentages before recalculation
  const prevSavingsPct = savingsPercentageInput.value;
  const prevInvestmentsPct = investmentsPercentageInput.value;

  // Let the normal calculation happen
  handleExpenseOrAllocationChange();

  // After calculation, check if percentages changed to 0
  setTimeout(() => {
    const budget = calculatorState.currentBudget;
    if (!budget) return;

    // Check if percentages dropped to 0 and amounts need sync
    const currentSavingsPct = savingsPercentageInput.value;
    const currentInvestmentsPct = investmentsPercentageInput.value;

    // Force sync if percentages changed to 0
    if (
      (prevSavingsPct !== "0" && currentSavingsPct === "0") ||
      (prevInvestmentsPct !== "0" && currentInvestmentsPct === "0")
    ) {
      // Force amount fields to 0.00
      if (
        currentSavingsPct === "0" &&
        !customSavingsAmountInput.matches(":focus")
      ) {
        customSavingsAmountInput.value = (0).toFixed(2);
      }
      if (
        currentInvestmentsPct === "0" &&
        !customInvestmentsAmountInput.matches(":focus")
      ) {
        customInvestmentsAmountInput.value = (0).toFixed(2);
      }

      // Force chart refresh
      refreshCustomChartsSoon();
    }
  }, 400);
}

// Render all stacked charts/summaries and titles
function updateAllCustomProjectionCharts({ bypassSignature = false } = {}) {
  if (!calculatorState.currentBudget) return;

  // Get current budget data
  const budget = calculatorState.currentBudget;

  // Check if combined view is enabled
  const showCombinedToggles = getAllElements("showCombinedToggle");
  const isCombined =
    showCombinedToggles.length > 0 ? showCombinedToggles[0].checked : false;

  const sigParts = [
    isCombined ? "1" : "0",
    calculatorState.compoundInterest?.years ?? "",
    calculatorState.compoundInterest?.compoundFrequency ?? "",
    budget.monthly_disposable_income ?? "",
    budget.total_monthly_expenses ?? "",
    budget.recommended_savings_pct ?? "",
    budget.recommended_investments_pct ?? "",
    budget.custom_savings_pct ?? "",
    budget.custom_investments_pct ?? "",
    savingsPercentageInput?.value ?? "",
    investmentsPercentageInput?.value ?? "",
    customSavingsAmountInput?.value ?? "",
    customInvestmentsAmountInput?.value ?? "",
  ];
  const sig = sigParts.join("|");
  if (!bypassSignature && window.__swChartsLastSig === sig) return;
  window.__swChartsLastSig = sig;

  // Determine which charts should be shown based on available data
  const sPctLive = parseFloat(savingsPercentageInput?.value ?? "") || 0;
  const iPctLive = parseFloat(investmentsPercentageInput?.value ?? "") || 0;
  const sAmtLive = parseFloat(customSavingsAmountInput?.value ?? "") || 0;
  const iAmtLive = parseFloat(customInvestmentsAmountInput?.value ?? "") || 0;
  const hasLiveCustom =
    !!calculatorState.customSavingsToggleEnabled &&
    (sPctLive > 0 || iPctLive > 0 || sAmtLive > 0 || iAmtLive > 0);
  const hasSavingsData =
    budget.recommended_savings_pct > 0 ||
    (budget.custom_savings_pct && budget.custom_savings_pct > 0) ||
    (hasLiveCustom && (sPctLive > 0 || sAmtLive > 0));
  const hasInvestmentsData =
    budget.recommended_investments_pct > 0 ||
    (budget.custom_investments_pct && budget.custom_investments_pct > 0) ||
    (hasLiveCustom && (iPctLive > 0 || iAmtLive > 0));

  // Show/hide chart containers based on data availability
  const savingsViews = getAllElements("customSavingsView");
  const investmentsViews = getAllElements("customInvestmentsView");
  const bothViews = getAllElements("customBothView");

  savingsViews.forEach((el) => {
    const shouldHide = isCombined || !hasSavingsData;
    el.classList.toggle("hidden", shouldHide);
  });
  investmentsViews.forEach((el) => {
    const shouldHide = isCombined || !hasInvestmentsData;
    el.classList.toggle("hidden", shouldHide);
  });
  bothViews.forEach((el) => {
    const shouldHide = !isCombined || (!hasSavingsData && !hasInvestmentsData);
    el.classList.toggle("hidden", shouldHide);
  });

  if (isCombined) {
    // Show combined view - only render "both" chart if there's data
    if (hasSavingsData || hasInvestmentsData) {
      renderCustomProjection(
        "both",
        "customBothPieChart",
        "customBothProjectionSummary",
        "customBothTitle",
      );
    }
  } else {
    // Show individual views - render only charts with available data
    if (hasSavingsData) {
      renderCustomProjection(
        "savings",
        "customSavingsPieChart",
        "customSavingsProjectionSummary",
        "customSavingsTitle",
      );
    }
    if (hasInvestmentsData) {
      renderCustomProjection(
        "investments",
        "customInvestmentsPieChart",
        "customInvestmentsProjectionSummary",
        "customInvestmentsTitle",
      );
    }
  }

  // Show mobile save-invest content (find the one NOT in desktop sidebar)
  if (hasSavingsData || hasInvestmentsData) {
    const allSaveContents = getAllElements("save-invest-content");
    allSaveContents.forEach((el) => {
      if (!el.closest("#deductions-disposable-section")) {
        el.classList.remove("hidden");
      }
    });
  }
}

// Backward compatibility for existing calls
function updateCustomProjectionChart() {
  updateAllCustomProjectionCharts();
}

// Toggle a segment for a specific chart
function toggleCustomChartSegmentFor(chartId, segmentIndex) {
  const chartElements = getAllElements(chartId);
  chartElements.forEach((chartElement) => {
    const chart = Chart.getChart(chartElement);
    if (chart && chart.data.datasets[0]) {
      const meta = chart.getDatasetMeta(0);
      if (meta.data[segmentIndex]) {
        meta.data[segmentIndex].hidden = !meta.data[segmentIndex].hidden;
        chart.update();
      }
    }
  });
}

// Function to toggle chart segment visibility (for interactive legends)
function toggleChartSegment(segmentIndex) {
  const chartElement = document.getElementById("myPieChart2");
  const chart = Chart.getChart(chartElement);

  if (chart && chart.data.datasets[0]) {
    const meta = chart.getDatasetMeta(0);
    if (meta.data[segmentIndex]) {
      meta.data[segmentIndex].hidden = !meta.data[segmentIndex].hidden;

      // Toggle strikethrough on legend text
      const legendElement = document.getElementById(`legend-${segmentIndex}`);
      if (legendElement) {
        if (meta.data[segmentIndex].hidden) {
          legendElement.style.textDecoration = "line-through";
          legendElement.style.opacity = "0.5";
        } else {
          legendElement.style.textDecoration = "none";
          legendElement.style.opacity = "1";
        }
      }

      chart.update();
    }
  }
}

// Function to toggle custom chart segment visibility
function toggleCustomChartSegment(segmentIndex) {
  const chartElement = document.getElementById("customPieChart");
  const chart = Chart.getChart(chartElement);

  if (chart && chart.data.datasets[0]) {
    const meta = chart.getDatasetMeta(0);
    if (meta.data[segmentIndex]) {
      meta.data[segmentIndex].hidden = !meta.data[segmentIndex].hidden;

      // Toggle strikethrough on legend text
      const legendElement = document.getElementById(
        `custom-legend-${segmentIndex}`,
      );
      if (legendElement) {
        if (meta.data[segmentIndex].hidden) {
          legendElement.style.textDecoration = "line-through";
          legendElement.style.opacity = "0.5";
        } else {
          legendElement.style.textDecoration = "none";
          legendElement.style.opacity = "1";
        }
      }

      chart.update();
    }
  }
}

