// Budget calculator, file 7 of 12: opening and closing the income, expense and dropdown sections.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

// Function to toggle category expansion/collapse
function toggleCategory(categoryName) {
  const allCategoryContents = document.querySelectorAll(
    ".expense-category .category-content",
  );
  const allCategoryArrows = document.querySelectorAll(
    ".expense-category .category-arrow",
  );
  const allCategoryButtons = document.querySelectorAll(
    ".expense-category .category-toggle",
  );

  const currentButton = document.querySelector(
    `[onclick="toggleCategory('${categoryName}')"]`,
  );
  const currentContent = currentButton.nextElementSibling;
  const currentArrow = currentButton.querySelector(".category-arrow");
  const isExpanded =
    currentContent.style.maxHeight && currentContent.style.maxHeight !== "0px";

  // First, close all categories
  allCategoryContents.forEach((content, index) => {
    content.style.maxHeight = "0px";
    allCategoryArrows[index].style.transform = "rotate(0deg)";
  });

  // If the clicked category was not already expanded, open it
  if (!isExpanded) {
    currentContent.style.maxHeight = currentContent.scrollHeight + "px";
    currentArrow.style.transform = "rotate(180deg)";
  }
  // If it was expanded, the above loop already closed it.
}

// Function to toggle all expense categories at once
function toggleAllExpenses() {
  const toggleAllButton = document.getElementById("toggle-all-expenses");
  const label = document.getElementById("toggle-all-expenses-text");
  const expenseCategories = document.querySelectorAll(".expense-category");

  const isExpanding = label
    ? label.textContent.trim().toLowerCase().includes("expand")
    : true; // default to expanding if label not found

  expenseCategories.forEach((category) => {
    const categoryContent = category.querySelector(".category-content");
    const arrow = category.querySelector(".category-arrow");
    const isExpanded =
      categoryContent.style.maxHeight &&
      categoryContent.style.maxHeight !== "0px";

    if (isExpanding && !isExpanded) {
      categoryContent.style.maxHeight = categoryContent.scrollHeight + "px";
      arrow.style.transform = "rotate(180deg)";
    } else if (!isExpanding && isExpanded) {
      categoryContent.style.maxHeight = "0px";
      arrow.style.transform = "rotate(0deg)";
    }
  });

  // Update only the label text so icons never disappear
  if (label) {
    label.textContent = isExpanding ? "Collapse all" : "Expand all";
  }
  // DO NOT set toggleAllButton.textContent (it would remove the icons)
}

function collapseAllExpenses() {
  const contents = document.querySelectorAll(
    ".expense-category .category-content",
  );
  const arrows = document.querySelectorAll(".expense-category .category-arrow");
  contents.forEach((content, index) => {
    content.style.maxHeight = "0px";
    if (arrows[index]) arrows[index].style.transform = "rotate(0deg)";
  });
  const label = document.getElementById("toggle-all-expenses-text");
  if (label) label.textContent = "Expand all";
}

function collapseIncomeSection() {
  const content = document.getElementById("income-section-content");
  const arrow = document.getElementById("income-section-arrow");
  const livingExpensesSection = document.getElementById(
    "living-expenses-section",
  );

  if (content) {
    content.style.maxHeight = "0px";
    content.style.opacity = "0";
  }
  if (arrow) {
    arrow.style.transform = "rotate(0deg)";
  }
  if (livingExpensesSection) {
    livingExpensesSection.classList.remove("border-t-0");
  }
}

function expandIncomeSection() {
  const content = document.getElementById("income-section-content");
  const arrow = document.getElementById("income-section-arrow");
  const livingExpensesSection = document.getElementById(
    "living-expenses-section",
  );

  if (content) {
    content.style.maxHeight = "3000px";
    content.style.opacity = "1";
  }
  if (arrow) {
    arrow.style.transform = "rotate(180deg)";
  }
  if (livingExpensesSection) {
    livingExpensesSection.classList.add("border-t-0");
  }
}

function toggleIncomeSection() {
  const content = document.getElementById("income-section-content");
  if (!content) return;

  const isCollapsed = content.style.maxHeight === "0px";

  if (isCollapsed) {
    expandIncomeSection();
  } else {
    collapseIncomeSection();
  }
}

function toggleRetirementSection(isShown) {
  const retirementSection = document.getElementById(
    "retirement-percentage-section",
  );
  if (isShown) {
    retirementSection.style.maxHeight = retirementSection.scrollHeight + "px";
    retirementSection.style.opacity = "1";
  } else {
    retirementSection.style.maxHeight = "0";
    retirementSection.style.opacity = "0";
  }
}

function toggleProvinceDropdown() {
  const dropdownList = document.getElementById("customProvinceOptions");
  const isExpanded =
    dropdownList.style.maxHeight && dropdownList.style.maxHeight !== "0px";

  if (isExpanded) {
    dropdownList.style.maxHeight = "0";
    dropdownList.style.opacity = "0";
  } else {
    dropdownList.style.maxHeight = dropdownList.scrollHeight + "px";
    dropdownList.style.opacity = "1";
  }
}

// Initializes the application on DOM load.
