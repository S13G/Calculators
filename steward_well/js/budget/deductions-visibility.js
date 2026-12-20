// Budget calculator, file 12 of 12: show or hide the deductions breakdown.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

function applyDeductionsVisibility() {
  const expanded = !!calculatorState.deductionsExpanded;
  const containers = getAllElements("deduction-inputs-container");
  containers.forEach((container) => {
    Array.from(container.children).forEach((row) => {
      const t = row.getAttribute("data-row-type");
      if (t === "deduction") {
        row.classList.toggle("hidden", !expanded);
      } else if (t === "summary") {
        row.classList.remove("hidden");
      }
    });
  });

  const buttons = getAllElements("toggle-deductions-btn");
  buttons.forEach((btn) => {
    const label = btn.querySelector("span");
    if (!label) return;
    label.textContent = expanded ? "Collapse deductions" : "Expand deductions";
  });
}
getAllElements("toggle-deductions-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    calculatorState.deductionsExpanded = !calculatorState.deductionsExpanded;
    applyDeductionsVisibility();
  });
});
