// Budget calculator, file 4 of 12: province list, deduction rows, input checks, money formatting, deductions bar.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

// Populates the province dropdown from the TAX_CONFIG object.
function initializeProvinceDropdown() {
  const provinces = TAX_CONFIG.canada.provinces;
  const dropdownList = document.getElementById("customProvinceOptions");
  const dropdownSelected = document.getElementById("dropdownSelected");

  provinceSelect.innerHTML =
    '<option value="">Choose your province...</option>';
  dropdownList.innerHTML = "";

  for (const provinceCode in provinces) {
    const province = provinces[provinceCode];

    // Add to hidden <select>
    const option = document.createElement("option");
    option.value = provinceCode;
    option.textContent = province.name;
    provinceSelect.appendChild(option);

    // Add to custom dropdown
    const li = document.createElement("li");
    li.textContent = province.name;
    li.setAttribute("data-value", provinceCode);
    li.className = "cursor-pointer px-4 py-2 hover:bg-white/10 rounded-lg";

    li.addEventListener("click", () => {
      dropdownSelected.textContent = province.name;
      provinceSelect.value = provinceCode;
      provinceSelect.dispatchEvent(new Event("change")); // Trigger change event
      toggleProvinceDropdown(); // Use the animation function to close
    });

    dropdownList.appendChild(li);
  }
}

/**
 * Creates read-only input fields to display tax deduction breakdown.
 */
function createDeductionInputs(deductions) {
  const containers = getAllElements("deduction-inputs-container");
  containers.forEach((el) => (el.innerHTML = ""));

  const deductionHexColors = {
    federal_tax: "#D6426C",
    provincial_tax: "#9D88E1",
    cpp: "#8DE188",
    ei: "#3364E1",
    retirement: "#94a3b8",
  };

  const gradientStyle = "linear-gradient(to right, #177F5B, #154D80)";

  function buildDeductionRow(key, deduction) {
    const row = document.createElement("div");
    row.className = "flex items-center justify-between py-2";
    row.setAttribute("data-row-type", "deduction");

    const left = document.createElement("div");
    left.className = "flex items-center gap-3";

    const dot = document.createElement("span");
    dot.className = "w-3 h-3 rounded-sm";
    dot.style.backgroundColor = deductionHexColors[key] || "#94a3b8";
    left.appendChild(dot);

    const name = key === "provincial_tax" ? "Provincial tax" : deduction.name;

    const labelText = document.createElement("span");
    labelText.className = "text-gray-200 text-sm ";
    labelText.innerHTML = `${name} <span class="text-zinc-400">(${deduction.percentage.toFixed(
      2,
    )}%)</span>`;
    left.appendChild(labelText);

    if (key === "cpp" || key === "ei") {
      const infoWrap = document.createElement("span");
      infoWrap.style.position = "relative";
      infoWrap.style.display = "inline-flex";
      infoWrap.style.alignItems = "center";
      infoWrap.style.marginLeft = "6px";

      const info = document.createElement("span");
      info.className =
        "text-xs inline-flex items-center justify-center w-5 h-5 border border-slate-300 rounded-full text-slate-700 cursor-help";
      info.textContent = "i";

      const tooltip = document.createElement("div");
      tooltip.textContent =
        key === "cpp"
          ? "Canada Pension Plan contribution (up to annual max)."
          : "Employment Insurance premium (up to annual max).";
      tooltip.style.position = "absolute";
      tooltip.style.left = "24px";
      tooltip.style.top = "50%";
      tooltip.style.transform = "translateY(-50%)";
      tooltip.style.background = "#ffffff";
      tooltip.style.color = "#0f172a";
      tooltip.style.border = "1px solid #cbd5e1";
      tooltip.style.borderRadius = "6px";
      tooltip.style.boxShadow = "0 2px 8px rgba(0,0,0,0.08)";
      tooltip.style.padding = "6px 8px";
      tooltip.style.whiteSpace = "nowrap";
      tooltip.style.zIndex = "50";
      tooltip.style.opacity = "0";
      tooltip.style.visibility = "hidden";
      tooltip.style.transition = "opacity 150ms ease, visibility 150ms ease";
      tooltip.style.pointerEvents = "none";

      const showTooltip = () => {
        tooltip.style.opacity = "1";
        tooltip.style.visibility = "visible";
      };
      const hideTooltip = () => {
        tooltip.style.opacity = "0";
        tooltip.style.visibility = "hidden";
      };

      infoWrap.addEventListener("mouseenter", showTooltip);
      infoWrap.addEventListener("mouseleave", hideTooltip);
      infoWrap.addEventListener("click", (e) => {
        e.stopPropagation();
        tooltip.style.visibility === "visible" ? hideTooltip() : showTooltip();
      });

      infoWrap.appendChild(info);
      infoWrap.appendChild(tooltip);
      left.appendChild(infoWrap);
    }

    const dotted = document.createElement("div");
    dotted.className = "flex-1 border-t border-dashed border-emerald-200 mx-3";

    const amount = document.createElement("span");
    amount.style.background = gradientStyle;
    amount.style.webkitBackgroundClip = "text";
    amount.style.webkitTextFillColor = "transparent";
    amount.style.fontWeight = "600";
    amount.textContent = formatCurrency(deduction.amount);

    row.appendChild(left);
    row.appendChild(dotted);
    row.appendChild(amount);
    return row;
  }

  Object.entries(deductions).forEach(([key, deduction]) => {
    containers.forEach((container) => {
      container.appendChild(buildDeductionRow(key, deduction));
    });
  });

  // Summary rows: Total Annual Deduction, Annual & Monthly Take Home Pay
  const totalAmount = Object.values(deductions).reduce(
    (sum, d) => sum + d.amount,
    0,
  );
  const totalPct =
    calculatorState.annualIncome > 0
      ? (totalAmount / calculatorState.annualIncome) * 100
      : 0;

  const summaryRows = [
    { name: "Total Annual Deduction", pct: totalPct, value: totalAmount },
    {
      name: "Annual Take Home Pay",
      pct: null,
      value: calculatorState.annualDisposable,
    },
    {
      name: "Monthly Take Home Pay",
      pct: null,
      value: calculatorState.monthlyDisposableIncome,
    },
  ];

  summaryRows.forEach(({ name, pct, value }) => {
    const row = document.createElement("div");
    row.className = "flex items-center justify-between py-2";
    row.setAttribute("data-row-type", "summary");

    const left = document.createElement("div");
    left.className = "flex items-center gap-2";

    // Dot for Annual Take Home Pay with your specified color
    if (name === "Annual Take Home Pay") {
      const dot = document.createElement("span");
      dot.className = "w-3 h-3 rounded-sm";
      dot.style.backgroundColor = "#FB725A";
      left.appendChild(dot);
    }

    const labelText = document.createElement("span");
    labelText.className = "text-gray-200 ";
    labelText.innerHTML =
      pct != null
        ? `${name}<span class="text-zinc-400">(${pct.toFixed(2)}%)</span>`
        : name;
    left.appendChild(labelText);

    const dotted = document.createElement("div");
    dotted.className = "flex-1 border-t border-dashed border-emerald-200 mx-3";

    const amount = document.createElement("span");
    amount.style.background = gradientStyle;
    amount.style.webkitBackgroundClip = "text";
    amount.style.webkitTextFillColor = "transparent";
    amount.style.fontWeight = "600";
    amount.textContent = formatCurrency(value);

    row.appendChild(left);
    row.appendChild(dotted);
    row.appendChild(amount);

    containers.forEach((container) =>
      container.appendChild(row.cloneNode(true)),
    );
  });

  applyDeductionsVisibility();
}
// Utility functions for validation and formatting.

function validateAnnualIncome() {
  const value = parseFloat(annualIncomeInput.value);
  if (isNaN(value) || value <= 0) {
    showError(annualIncomeError, "Please enter a valid annual income.");
    return false;
  }
  if (value > 10000000) {
    showError(
      annualIncomeError,
      "Annual income seems unrealistic. Please check.",
    );
    return false;
  }
  clearError(annualIncomeError);
  return true;
}

function validateAgeGroup() {
  const selectedAge = ageDropdownSelected.textContent;
  if (!selectedAge || selectedAge === "Choose your age range") {
    showError(ageRangeError, "Please select your age group.");
    return false;
  }
  clearError(ageRangeError);
  return true;
}

function validateProvince() {
  if (!provinceSelect.value) {
    showError(provinceError, "Please select your province.");
    return false;
  }
  clearError(provinceError);
  return true;
}

function validateRetirementPercentage() {
  if (!includeRetirementCheckbox.checked) {
    clearError(retirementPercentageError);
    return true;
  }

  const value = parseFloat(retirementPercentageInput.value);

  if (retirementPercentageInput.value === "" || isNaN(value)) {
    clearError(retirementPercentageError);
    return true;
  }

  if (value < 0 || value > 10) {
    showError(
      retirementPercentageError,
      "Contribution must be between 0% and 10%.",
    );
    // Cap the value and then trigger a recalculation
    if (value > 10) {
      retirementPercentageInput.value = "10";
    } else if (value < 0) {
      retirementPercentageInput.value = "0";
    }
    handlePrimaryInputChange(); // Trigger recalculation after capping
    return false;
  }

  clearError(retirementPercentageError);
  return true;
}

function showError(element, message) {
  element.textContent = message;
  element.style.display = "block";
  element.classList.add("text-red-500");
}

function clearError(element) {
  element.textContent = "";
  element.style.display = "none";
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

// Updates UI based on user input.

/**
 * Main handler for income/province/retirement changes. Recalculates taxes and disposable income.
 */
function renderDeductionsProgressBar(deductions) {
  const segmentsEls = getAllElements("taxes-bar-segments");
  if (segmentsEls.length === 0) return;

  const gross = calculatorState.annualIncome || 0;
  if (gross <= 0) {
    segmentsEls.forEach((el) => (el.innerHTML = ""));
    return;
  }

  const hexMap = {
    federal_tax: "#D6426C",
    provincial_tax: "#9D88E1",
    cpp: "#8DE188",
    ei: "#3364E1",
    take_home: "#FB725A",
  };

  // Build ordered segments
  const orderedKeys = ["federal_tax", "provincial_tax", "cpp", "ei"];
  const widths = [];
  let totalDeductPct = 0;

  orderedKeys.forEach((key) => {
    const d = deductions[key];
    if (!d) return;
    const pct = Math.max(0, Math.min(100, (d.amount / gross) * 100));
    totalDeductPct += pct;
    widths.push({ key, pct });
  });

  const takeHomePct = Math.max(0, 100 - totalDeductPct);
  segmentsEls.forEach((el) => (el.innerHTML = ""));
  // Render deduction segments with exact hex colors
  widths.forEach(({ key, pct }) => {
    // Create segment template
    const seg = document.createElement("div");
    seg.className = "h-full";
    seg.style.background = hexMap[key] || "#64748b"; // slate fallback
    seg.style.width = `${pct}%`;

    // Append clone to all containers
    segmentsEls.forEach((el) => el.appendChild(seg.cloneNode(true)));
  });

  // Render take-home segment last with exact hex color
  const takeHomeSeg = document.createElement("div");
  takeHomeSeg.className = "h-full";
  takeHomeSeg.style.background = hexMap.take_home;
  takeHomeSeg.style.width = `${takeHomePct}%`;

  segmentsEls.forEach((el) => el.appendChild(takeHomeSeg.cloneNode(true)));
}

