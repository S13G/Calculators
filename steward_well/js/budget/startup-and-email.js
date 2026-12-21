// Budget calculator: starts the calculator when the page is ready, print button, email capture, Mailchimp.
// One of the plain scripts that budget-calculator.html loads in a fixed order. They share one global scope.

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

// Start the application once the DOM is fully loaded.
document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
  initDeductionsNav();
  initCombinedToggleSync();

  // Set up visibility observer for save & invest tab to ensure charts render properly
  const saveInvestTabs = getAllElements("save-invest-content");
  saveInvestTabs.forEach((saveInvestTab) => {
    let wasVisible = !saveInvestTab.classList.contains("hidden");
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (
          mutation.type === "attributes" &&
          mutation.attributeName === "class"
        ) {
          const isVisible = !saveInvestTab.classList.contains("hidden");
          if (isVisible && !wasVisible) refreshCustomChartsSoon();
          wasVisible = isVisible;
        }
      });
    });

    observer.observe(saveInvestTab, {
      attributes: true,
      attributeFilter: ["class"],
    });
  });

  const printDownloadBtn = document.getElementById("print-download-btn");
  const printDownloadBtnMobile = document.getElementById(
    "print-download-btn-mobile",
  );
  const resultsWrapper = document.getElementById(
    "deductions-disposable-section",
  );
  const taxesContent = document.getElementById("taxes-content");

  updatePrintDownloadButtonState();

  function handlePrint() {
    if (resultsWrapper && resultsWrapper.classList.contains("hidden")) {
      resultsWrapper.classList.remove("hidden");
    }

    const expensesContent = document.getElementById("expenses-content");
    const saveInvestContent = document.getElementById("save-invest-content");

    let activeTabKey = "taxes";
    if (saveInvestContent && !saveInvestContent.classList.contains("hidden")) {
      activeTabKey = "save";
    } else if (
      expensesContent &&
      !expensesContent.classList.contains("hidden")
    ) {
      activeTabKey = "expenses";
    } else if (taxesContent && !taxesContent.classList.contains("hidden")) {
      activeTabKey = "taxes";
    }

    const initialStates = {
      taxes: taxesContent ? !taxesContent.classList.contains("hidden") : false,
      expenses: expensesContent
        ? !expensesContent.classList.contains("hidden")
        : false,
      save: saveInvestContent
        ? !saveInvestContent.classList.contains("hidden")
        : false,
    };

    if (taxesContent)
      taxesContent.classList.toggle("hidden", activeTabKey !== "taxes");
    if (expensesContent)
      expensesContent.classList.toggle("hidden", activeTabKey !== "expenses");
    if (saveInvestContent)
      saveInvestContent.classList.toggle("hidden", activeTabKey !== "save");

    const prevPosition = resultsWrapper ? resultsWrapper.style.position : "";
    const prevTop = resultsWrapper ? resultsWrapper.style.top : "";
    if (resultsWrapper) {
      resultsWrapper.style.position = "static";
      resultsWrapper.style.top = "auto";
    }

    const delay = activeTabKey === "save" ? 400 : 200;
    if (activeTabKey === "save") refreshCustomChartsSoon();
    if (activeTabKey === "expenses") {
      try {
        handleExpenseOrAllocationChange();
      } catch (e) {}
    }

    const restore = () => {
      if (resultsWrapper) {
        resultsWrapper.style.position = prevPosition || "";
        resultsWrapper.style.top = prevTop || "";
      }
      if (taxesContent)
        taxesContent.classList.toggle("hidden", !initialStates.taxes);
      if (expensesContent)
        expensesContent.classList.toggle("hidden", !initialStates.expenses);
      if (saveInvestContent)
        saveInvestContent.classList.toggle("hidden", !initialStates.save);
      window.removeEventListener("afterprint", restore);
    };

    window.addEventListener("beforeprint", () => {
      if (activeTabKey === "save") debouncedChartUpdate();
    });
    window.addEventListener("afterprint", restore);

    setTimeout(() => {
      window.print();
    }, delay);

    setTimeout(restore, delay + 800);
  }

  async function handleDirectDownloadPDF() {
    updatePrintDownloadButtonState();
    if (!isPrintDownloadReady()) {
      showToast(
        "Please enter your annual income and at least one monthly expense before downloading results.",
      );
      return;
    }
    const ok = await generateBudgetReportPdf();
    if (!ok) {
      showToast("Unable to generate the PDF report right now.");
    }
  }

  // Email Collection Logic
  const emailModal = document.getElementById("email-modal");
  const emailModalBackdrop = document.getElementById("email-modal-backdrop");
  const userEmailInput = document.getElementById("user-email-input");
  const emailErrorMsg = document.getElementById("email-error-msg");
  const submitEmailBtn = document.getElementById("submit-email-btn");
  const cancelEmailBtn = document.getElementById("cancel-email-btn");

  // Debug: Check if email elements are found
  console.log("Email modal elements:", {
    emailModal: !!emailModal,
    emailModalBackdrop: !!emailModalBackdrop,
    userEmailInput: !!userEmailInput,
    emailErrorMsg: !!emailErrorMsg,
    submitEmailBtn: !!submitEmailBtn,
    cancelEmailBtn: !!cancelEmailBtn,
  });

  const showEmailModal = () => {
    console.log("Showing email modal");
    if (emailModal) {
      emailModal.classList.remove("hidden");
      if (userEmailInput) {
        userEmailInput.value = ""; // Clear previous input
        userEmailInput.focus();
      }
      console.log("Email modal shown successfully");
    } else {
      console.error("Email modal element not found");
    }
  };

  const hideEmailModal = () => {
    if (emailModal) emailModal.classList.add("hidden");
    if (emailErrorMsg) emailErrorMsg.classList.add("hidden");
  };

  function getFinancialHealthTag() {
    const budget = calculatorState.currentBudget;
    if (!budget || !budget.expenses_percentage) {
      return "Healthy";
    }

    const expensePercentage = budget.expenses_percentage;

    // Determine financial health based on expense percentage thresholds
    if (expensePercentage <= 70) {
      return "Healthy";
    } else if (expensePercentage <= 85) {
      return "Cautious";
    } else {
      return "Critical";
    }
  }

  async function submitToMailchimp(email) {
    const actionUrl =
      "https://stewardwellcapital.us14.list-manage.com/subscribe/post?u=060d01fcccabd39539e51f425&id=f1650c082d&f_id=009a5de1f0";

    try {

      // Get the financial health tag
      const financialHealthTag = getFinancialHealthTag();

      // Create FormData for the Mailchimp submission
      const formData = new FormData();
      formData.append("EMAIL", email);
      formData.append("FNAME", "Subscriber");
      formData.append("LNAME", "Friend");
      formData.append("CALCULATOR", financialHealthTag);
      formData.append("tags", "7016281");
      formData.append("b_060d01fcccabd39539e51f425_f1650c082d", "");
      formData.append("subscribe", "Subscribe");

      // Use fetch API for more reliable submission
      const response = await fetch(actionUrl, {
        method: "POST",
        body: formData,
        mode: "no-cors", // This is important for cross-origin requests to Mailchimp
      });

      console.log("Mailchimp submission response received");
      console.log(`Response status: ${response.status}`);
      console.log(`Response ok: ${response.ok}`);
      console.log("Mailchimp form submitted successfully");

      // Note: With mode: 'no-cors', we can't read the response, but we know the request was sent
      return true;
    } catch (error) {
      console.error("Error during Mailchimp submission:", error);
      console.log("Continuing with download despite Mailchimp error");
      return false;
    }
  }

  if (printDownloadBtn) {
    printDownloadBtn.addEventListener("click", (evt) => {
      evt.preventDefault();
      updatePrintDownloadButtonState();
      if (!isPrintDownloadReady()) {
        showToast(
          "Please enter your annual income and at least one monthly expense before downloading results.",
        );
        return;
      }
      showEmailModal();
    });
  }

  if (printDownloadBtnMobile) {
    printDownloadBtnMobile.addEventListener("click", (evt) => {
      evt.preventDefault();
      updatePrintDownloadButtonState();
      if (!isPrintDownloadReady()) {
        showToast(
          "Please enter your annual income and at least one monthly expense before downloading results.",
        );
        return;
      }
      showEmailModal();
    });
  }

  if (cancelEmailBtn) {
    cancelEmailBtn.addEventListener("click", hideEmailModal);
  }

  if (emailModalBackdrop) {
    emailModalBackdrop.addEventListener("click", hideEmailModal);
  }

  if (submitEmailBtn) {
    submitEmailBtn.addEventListener("click", async () => {
      console.log("Email submit button clicked");
      if (!userEmailInput) {
        console.error("User email input not found");
        return;
      }

      const email = userEmailInput.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!email || !emailRegex.test(email)) {
        console.log("Invalid email format");
        if (emailErrorMsg) {
          emailErrorMsg.classList.remove("hidden");
          emailErrorMsg.textContent = "Please enter a valid email address.";
        }
        return;
      }

      if (emailErrorMsg) emailErrorMsg.classList.add("hidden");

      // Update UI state
      const originalText = submitEmailBtn.textContent;
      submitEmailBtn.textContent = "Processing...";
      submitEmailBtn.disabled = true;

      try {
        console.log("Starting Mailchimp submission process...");
        // Send to Mailchimp
        const result = await submitToMailchimp(email);
        console.log(`Mailchimp submission completed with result: ${result}`);
      } catch (error) {
        console.error("Error during Mailchimp submission:", error);
      } finally {
        // Always proceed to download regardless of Mailchimp result
        console.log("Proceeding to download PDF...");
        submitEmailBtn.textContent = originalText;
        submitEmailBtn.disabled = false;
        hideEmailModal();
        handleDirectDownloadPDF();
      }
    });
  }
});

