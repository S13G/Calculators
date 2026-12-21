// Budget calculator: show or hide the deductions breakdown.
// One of the plain scripts that budget-calculator.html loads in a fixed order. They share one global scope.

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
