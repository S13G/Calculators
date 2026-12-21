// Budget calculator: the calculator's current values, money and percentage formatting, and a few small helpers.
// One of the plain scripts that budget-calculator.html loads in a fixed order. They share one global scope.

// Register Chart.js datalabels plugin
Chart.register(ChartDataLabels);

// A central object to hold the results of calculations to be used across different functions.
const calculatorState = {
  annualIncome: 0,
  province: "",
  ageGroup: "", // Added age group tracking
  retirementPercentage: 0,
  monthlyDisposableIncome: 0,
  livingExpenses: {},
  totalMonthlyExpensesEntered: 0,
  annualDisposable: 0,
  // Track if user has entered custom savings/investment values
  hasCustomSavings: false,
  hasCustomInvestments: false,
  // Track if any expense field has been touched
  hasEnteredExpenses: false,
  // Track if custom savings/investments toggle is on
  customSavingsToggleEnabled: false,
  // Default values for compound interest calculation
  compoundInterest: {
    years: 5, // Default number of years
    returnRate: 6, // Default annual return rate (6%)
    compoundFrequency: 12, // Monthly compounding
    currentChartType: "savings", // Default chart type (savings, investments, or both)
  },
  customCompoundInterest: {
    years: 5,
    returnRate: 6, // percentage
    compoundFrequency: 12, // monthly
    currentChartType: "savings", // 'savings', 'investments', 'both'
  },
  // Store the current budget calculation results
  currentBudget: null,
  deductionsExpanded: false,
};

// Helper to target all elements with a specific ID (handling duplicate IDs)
function getAllElements(id) {
  return document.querySelectorAll(`[id="${id}"]`);
}

function isPrintDownloadReady() {
  return (
    calculatorState.annualIncome > 0 && !!calculatorState.hasEnteredExpenses
  );
}

function updatePrintDownloadButtonState() {
  const btns = getAllElements("print-download-btn").length
    ? getAllElements("print-download-btn")
    : document.querySelectorAll(
        "#print-download-btn, #print-download-btn-mobile",
      );

  if (!btns.length) return;
  const ready = isPrintDownloadReady();

  btns.forEach((btn) => {
    btn.classList.toggle("opacity-50", !ready);
    btn.classList.toggle("cursor-not-allowed", !ready);
    btn.setAttribute("aria-disabled", ready ? "false" : "true");
    btn.style.opacity = ready ? "" : "0.5";
    btn.style.cursor = ready ? "" : "not-allowed";
  });
}

function showToast(message) {
  const existing = document.getElementById("sw-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "sw-toast";
  toast.textContent = message;
  toast.style.position = "fixed";
  toast.style.left = "50%";
  toast.style.bottom = "24px";
  toast.style.transform = "translateX(-50%)";
  toast.style.backgroundColor = "#0f172a";
  toast.style.backgroundImage = "linear-gradient(to right, #177F5B, #154D80)";
  toast.style.color = "#ffffff";
  toast.style.padding = "12px 18px";
  toast.style.borderRadius = "16px";
  toast.style.border = "1px solid rgba(255, 255, 255, 0.22)";
  toast.style.boxShadow = "0 14px 38px rgba(2, 6, 23, 0.28)";
  toast.style.zIndex = "9999";
  toast.style.fontSize = "14px";
  toast.style.lineHeight = "1.3";
  toast.style.maxWidth = "90vw";
  toast.style.opacity = "0";
  toast.style.transition = "opacity 180ms ease";
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = "1";
  });

  const hide = () => {
    toast.style.opacity = "0";
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 220);
  };

  setTimeout(hide, 3200);
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(amount);
}

function formatPercentage(percentage) {
  return isFinite(percentage) ? `${percentage.toFixed(1)}%` : "N/A";
}
