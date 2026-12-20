// Budget calculator, file 2 of 12: the maths: tax, CPP, EI, budget split, future value. No page access.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

/**
 * Calculates tax based on progressive (marginal) tax brackets.
 */

function calculateProgressiveTax(income, brackets) {
  let totalTax = 0;
  for (const bracket of brackets) {
    if (income > bracket.min) {
      const taxableInBracket = Math.min(income, bracket.max) - bracket.min;
      totalTax += taxableInBracket * bracket.rate;
    }
  }
  return totalTax;
}

/**
 * Calculates Canada Pension Plan (CPP) contribution.
 */
function calculateCPP(income, cppConfig) {
  if (income <= cppConfig.basicExemption) {
    return 0;
  }
  const contributoryEarnings =
    Math.min(income, cppConfig.maxEarnings) - cppConfig.basicExemption;
  const contribution = contributoryEarnings * cppConfig.rate;
  return Math.min(contribution, cppConfig.maxContribution);
}

/**
 * Calculates Employment Insurance (EI) contribution.
 */
function calculateEI(income, eiConfig) {
  const contribution = Math.min(income, eiConfig.maxEarnings) * eiConfig.rate;
  return Math.min(contribution, eiConfig.maxContribution);
}

/**
 * Calculates all federal and provincial taxes, CPP, and EI deductions.
 */
function calculateTaxes(grossIncome, province, retirementPercentage = 0) {
  const config = TAX_CONFIG.canada;
  const retirementContribution = grossIncome * (retirementPercentage / 100);
  const taxableIncome = grossIncome - retirementContribution;
  const deductions = {};

  // Federal Tax
  const federalTax = calculateProgressiveTax(
    taxableIncome,
    config.federal.brackets,
  );
  deductions.federal_tax = {
    amount: federalTax,
    percentage: (federalTax / grossIncome) * 100,
    name: "Federal Tax",
  };

  // Define custom color schemes for custom charts
  const customColorSchemes = {
    savings: {
      backgroundColor: [
        "rgba(233, 30, 99, 0.8)", // Pink for contributions
        "rgba(0, 188, 212, 0.8)", // Cyan for interest
        "rgba(63, 81, 181, 0.8)", // Indigo for ending balance
      ],
      borderColor: [
        "rgba(233, 30, 99, 1)",
        "rgba(0, 188, 212, 1)",
        "rgba(63, 81, 181, 1)",
      ],
      borderWidth: 2,
    },
    investments: {
      backgroundColor: [
        "rgba(255, 87, 34, 0.8)", // Deep orange for contributions
        "rgba(139, 195, 74, 0.8)", // Light green for interest
        "rgba(156, 39, 176, 0.8)", // Purple for ending balance
      ],
      borderColor: [
        "rgba(255, 87, 34, 1)",
        "rgba(139, 195, 74, 1)",
        "rgba(156, 39, 176, 1)",
      ],
      borderWidth: 3,
    },
    both: {
      backgroundColor: [
        "rgba(121, 85, 72, 0.8)", // Brown for contributions
        "rgba(96, 125, 139, 0.8)", // Blue grey for interest
        "rgba(255, 152, 0, 0.8)", // Orange for ending balance
      ],
      borderColor: [
        "rgba(121, 85, 72, 1)",
        "rgba(96, 125, 139, 1)",
        "rgba(255, 152, 0, 1)",
      ],
      borderWidth: 1,
    },
  };

  // Provincial Tax
  if (province && config.provinces[province]) {
    const provincialTax = calculateProgressiveTax(
      taxableIncome,
      config.provinces[province].brackets,
    );
    deductions.provincial_tax = {
      amount: provincialTax,
      percentage: (provincialTax / grossIncome) * 100,
      name: `${config.provinces[province].name} Tax`,
    };
  }

  // CPP (on gross income)
  const cppContribution = calculateCPP(grossIncome, config.cpp);
  deductions.cpp = {
    amount: cppContribution,
    percentage: (cppContribution / grossIncome) * 100,
    name: "CPP",
  };

  // EI (on gross income)
  const eiContribution = calculateEI(grossIncome, config.ei);
  deductions.ei = {
    amount: eiContribution,
    percentage: (eiContribution / grossIncome) * 100,
    name: "EI",
  };

  // Retirement Contribution
  if (retirementPercentage > 0) {
    deductions.retirement = {
      amount: retirementContribution,
      percentage: retirementPercentage,
      name: "Retirement Contribution",
    };
  }

  const totalDeductions = Object.values(deductions).reduce(
    (sum, deduction) => sum + deduction.amount,
    0,
  );

  return { deductions, totalDeductions };
}

/**
 * Calculates all budget allocations (taxes, expenses, savings, investments, cashflow).
 */
function calculateBudget(
  annualIncome,
  province,
  livingExpenses,
  retirementPercentage,
  userSavingsPct = 0,
  userInvestmentsPct = 0,
) {
  // Calculate taxes and deductions
  const { deductions, totalDeductions } = calculateTaxes(
    annualIncome,
    province,
    retirementPercentage,
  );

  // Calculate disposable income
  const annualDisposableIncome = annualIncome - totalDeductions;
  const monthlyDisposableIncome = annualDisposableIncome / 12;

  // Calculate total monthly expenses
  const totalMonthlyExpenses = Object.values(livingExpenses).reduce(
    (sum, expense) => sum + (parseFloat(expense) || 0),
    0,
  );

  // Calculate expenses as a percentage of disposable income
  const expensesPercentage =
    monthlyDisposableIncome > 0
      ? (totalMonthlyExpenses / monthlyDisposableIncome) * 100
      : 0;

  const monthlyTakeHomePay = monthlyDisposableIncome;
  // Calculate 10% base cashflow (reserved first)
  const baseCashflowAmt = monthlyTakeHomePay > 0 ? 0.1 * monthlyTakeHomePay : 0;
  // Allocatable remainder is TakeHome - Expenses
  // This pool is used for savings and investment percentages
  const remainder = Math.max(0, monthlyTakeHomePay - totalMonthlyExpenses);

  // === RECOMMENDED ALLOCATIONS ===
  const recommendedSavingsPct = remainder > 0 ? 15 : 0;
  const recommendedInvestmentsPct = remainder > 0 ? 20 : 0;

  // Amounts
  const recSavingsAmt = remainder > 0 ? 0.15 * remainder : 0;
  const recInvestmentsAmt = remainder > 0 ? 0.2 * remainder : 0;
  // Surplus after savings and investments
  const recSurplusAmt =
    remainder > 0
      ? Math.max(0, remainder - recSavingsAmt - recInvestmentsAmt)
      : 0;

  // Total Cashflow = Surplus after savings and investments
  const totalRecCashflowAmt = recSurplusAmt;

  // Calculate percentage for display:
  // "10% + the remaining amount percentage relative to the original monthly take-home pay"
  // If remainder > 0, this is 10 + (recSurplusAmt / TakeHome * 100)
  // If remainder == 0, it's just (grossSurplus / TakeHome * 100)
  const recommendedCashflowPct =
    monthlyTakeHomePay > 0
      ? (totalRecCashflowAmt / monthlyTakeHomePay) * 100
      : 0;

  const recommendedAllocations = {
    monthly_cashflow: totalRecCashflowAmt,
    monthly_savings: recSavingsAmt,
    monthly_investments: recInvestmentsAmt,
  };

  const zone = null;
  const status = null;
  const savingsAllowed = true;
  const investmentsAllowed = true;

  // === CUSTOM ALLOCATIONS ===
  let customAllocations = null;
  let finalUserSavingsPct = parseFloat(userSavingsPct) || 0;
  let finalUserInvestmentsPct = parseFloat(userInvestmentsPct) || 0;
  let customCashflowPct = 0;

  // Check if user has entered any valid custom savings or investment percentage
  const hasUserCustomInput =
    (!isNaN(userSavingsPct) && String(userSavingsPct) !== "") ||
    (!isNaN(userInvestmentsPct) && String(userInvestmentsPct) !== "");

  if (hasUserCustomInput) {
    finalUserSavingsPct = Math.max(0, finalUserSavingsPct);
    finalUserInvestmentsPct = Math.max(0, finalUserInvestmentsPct);

    const pctTotal = finalUserSavingsPct + finalUserInvestmentsPct;
    if (pctTotal > 100 && pctTotal > 0) {
      const scale = 100 / pctTotal;
      finalUserSavingsPct *= scale;
      finalUserInvestmentsPct *= scale;
    }

    // Amounts based on allocatable remainder
    let sAmt = remainder > 0 ? (finalUserSavingsPct / 100) * remainder : 0;
    let iAmt = remainder > 0 ? (finalUserInvestmentsPct / 100) * remainder : 0;

    sAmt = Math.floor(sAmt * 100) / 100;
    iAmt = Math.floor(iAmt * 100) / 100;

    // Custom Surplus
    const cSurplusAmt =
      remainder > 0 ? Math.max(0, remainder - sAmt - iAmt) : 0;

    // Total Custom Cashflow
    const totalCustomCashflowAmt = cSurplusAmt;

    // Custom Cashflow Percentage for display
    customCashflowPct =
      monthlyTakeHomePay > 0
        ? (totalCustomCashflowAmt / monthlyTakeHomePay) * 100
        : 0;

    customAllocations = {
      monthly_cashflow: totalCustomCashflowAmt,
      monthly_savings: sAmt,
      monthly_investments: iAmt,
    };
  } else {
    // If no custom input, default custom cashflow pct to recommended
    customCashflowPct = recommendedCashflowPct;
  }

  return {
    annual_income: annualIncome,
    province: province,
    deductions: deductions,
    total_deductions: totalDeductions,
    annual_disposable_income: annualDisposableIncome,
    monthly_disposable_income: monthlyDisposableIncome,
    living_expenses: livingExpenses,
    total_monthly_expenses: totalMonthlyExpenses,
    expenses_percentage: expensesPercentage,
    budget_zone: zone,
    status_message: status,
    savings_allowed: savingsAllowed, // Still for UI feedback/disabling inputs for recommended
    investments_allowed: investmentsAllowed, // Still for UI feedback/disabling inputs for recommended
    retirement_percentage: retirementPercentage,

    // These percentages are now of the DISPOSABLE INCOME
    recommended_savings_pct: recommendedSavingsPct,
    recommended_investments_pct: recommendedInvestmentsPct,
    recommended_cashflow_pct: recommendedCashflowPct,
    recommended_allocations: recommendedAllocations,

    // Custom allocations also use percentages of disposable income
    custom_savings_pct: finalUserSavingsPct,
    custom_investments_pct: finalUserInvestmentsPct,
    custom_cashflow_pct: customCashflowPct,
    custom_allocations: customAllocations, // This will be null if no custom input
  };
}

/**
 * Calculates the future value of an investment using compound interest.
 * FV = PMT * ((1 + r)^n - 1) / r
 * where:
 * - PMT is the monthly contribution
 * - r is the monthly interest rate (annual rate / 12)
 * - n is the total number of periods (years * 12)
 */
function calculateFutureValue(
  monthlyContribution,
  years,
  annualRate,
  compoundFrequency,
) {
  // Convert annual rate to decimal
  const r = annualRate / 100;

  // Calculate the rate per period
  const ratePerPeriod = r / compoundFrequency;

  // Calculate total number of periods
  const totalPeriods = years * compoundFrequency;

  // Calculate future value using the compound interest formula
  // FV = PMT * ((1 + r)^n - 1) / r
  const futureValue =
    monthlyContribution *
    ((Math.pow(1 + ratePerPeriod, totalPeriods) - 1) / ratePerPeriod);

  // Calculate total contributions
  const totalContributions = monthlyContribution * totalPeriods;

  // Calculate interest earned
  const interestEarned = futureValue - totalContributions;

  return {
    endingBalance: futureValue,
    totalContributions: totalContributions,
    interestEarned: interestEarned,
  };
}

