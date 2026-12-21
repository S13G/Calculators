// Net worth and investment calculator: the compound growth maths. Touches nothing on the page.
// Loaded before investment-calculator.js and pdf-report.js, which both use it. Change it only when the
// numbers are meant to change, then run tools/test-formulas.mjs.

function calculateEndAmountWithCompound(
  startingAmount,
  additionalContribution,
  annualRate,
  years,
  compoundPerYear,
  contributionTiming,
) {
  const PV = startingAmount;
  const isMonthlyContrib =
    contributionTiming === "beginning" || contributionTiming === "end";

  // Compound interest on principal
  const r_compound = annualRate / compoundPerYear;
  const n_compound = compoundPerYear * years;
  const fvOfPV = PV * Math.pow(1 + r_compound, n_compound);

  // Contributions
  let fvOfAnnuity = 0;
  let totalContributions = 0;

  if (additionalContribution > 0) {
    let r_contrib, n_contrib, pmt;
    if (isMonthlyContrib) {
      // Effective monthly rate derived from compound frequency
      r_contrib = Math.pow(1 + r_compound, compoundPerYear / 12) - 1;
      n_contrib = 12 * years;
      pmt = additionalContribution; // per-month amount
    } else {
      // Effective annual rate derived from compound frequency
      r_contrib = Math.pow(1 + r_compound, compoundPerYear) - 1;
      n_contrib = years;
      pmt = additionalContribution; // per-year amount
    }

    totalContributions = pmt * n_contrib;

    if (r_contrib > 0) {
      fvOfAnnuity =
        pmt * ((Math.pow(1 + r_contrib, n_contrib) - 1) / r_contrib);
      if (
        contributionTiming === "beginning" ||
        contributionTiming === "year-beginning"
      ) {
        fvOfAnnuity *= 1 + r_contrib;
      }
    } else {
      fvOfAnnuity = totalContributions;
    }
  }

  const endBalance = fvOfPV + fvOfAnnuity;
  const totalInterest = endBalance - PV - totalContributions;

  return {
    endBalance,
    startingAmount: PV,
    totalContributions,
    totalInterest: Math.max(0, totalInterest),
  };
}
