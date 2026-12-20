// Budget calculator, file 11 of 12: builds the PDF report.
// Plain scripts sharing one global scope; budget-calculator.html loads them in this order:
// state.js, formulas.js, elements.js, income-and-deductions.js, ui-updates.js, events.js, sections.js, projection-charts.js, results-panel.js, startup-and-email.js, pdf-report.js, deductions-visibility.js

async function getStewardWellLogoPngDataUrl() {
  const existing = window.__swLogoPngDataUrl;
  if (typeof existing === "string" && existing.length > 0) return existing;

  const svgUrl = new URL("./images/Logo.svg", window.location.href).toString();
  const res = await fetch(svgUrl, { cache: "force-cache" });
  if (!res.ok) throw new Error("Logo fetch failed");
  const svgText = await res.text();

  const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Logo image load failed"));
      i.src = blobUrl;
    });

    const naturalW = img.naturalWidth || img.width || 261;
    const naturalH = img.naturalHeight || img.height || 125;
    const scale = 3;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(naturalW * scale));
    canvas.height = Math.max(1, Math.floor(naturalH * scale));
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const pngDataUrl = canvas.toDataURL("image/png");
    window.__swLogoPngDataUrl = pngDataUrl;
    return pngDataUrl;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

async function generateBudgetReportPdf() {
  const lib = window.jspdf || {};
  const PDF = lib.jsPDF;
  if (!PDF) return false;
  const budget = calculatorState.currentBudget;
  if (!budget) return false;

  let logoDataUrl = null;
  try {
    logoDataUrl = await getStewardWellLogoPngDataUrl();
  } catch (e) {
    logoDataUrl = null;
  }

  const ts = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const doc = new PDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const marginX = 48;
  const headerH = 64;
  const topY = headerH + 44;
  const bottomMargin = 72;
  const contentW = pageW - marginX * 2;
  const lineH = 16;
  let y = topY;
  const brandGreen = { r: 23, g: 127, b: 91 };
  const brandBlue = { r: 21, g: 77, b: 128 };

  const drawWatermark = () => {
    if (!logoDataUrl) return;
    const aspect = 261 / 125;
    const w = pageW * 0.72;
    const h = w / aspect;
    const x = (pageW - w) / 2;
    const y0 = (pageH - h) / 2;
    const canOpacity =
      typeof doc.GState === "function" && typeof doc.setGState === "function";
    if (canOpacity) doc.setGState(new doc.GState({ opacity: 0.22 }));
    try {
      doc.addImage(logoDataUrl, "PNG", x, y0, w, h, undefined, "FAST");
    } finally {
      if (canOpacity) doc.setGState(new doc.GState({ opacity: 1 }));
    }
  };

  const drawHeader = () => {
    const steps = 10;
    const stepW = pageW / steps;
    for (let i = 0; i < steps; i++) {
      const t = steps <= 1 ? 0 : i / (steps - 1);
      const r = Math.round(brandGreen.r + (brandBlue.r - brandGreen.r) * t);
      const g = Math.round(brandGreen.g + (brandBlue.g - brandGreen.g) * t);
      const b = Math.round(brandGreen.b + (brandBlue.b - brandGreen.b) * t);
      doc.setFillColor(r, g, b);
      doc.rect(i * stepW, 0, stepW + 1, headerH, "F");
    }
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("Steward Well Capital — Budget Report", marginX, 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, marginX, 58);
    doc.setTextColor(0, 0, 0);
  };

  const ensureSpace = (lines = 1) => {
    if (y + lines * lineH > pageH - bottomMargin) {
      doc.addPage();
      y = topY;
      drawWatermark();
      drawHeader();
    }
  };

  const writeLines = (text, fontSize = 11, fontStyle = "normal") => {
    doc.setFont("helvetica", fontStyle);
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(String(text), contentW);
    ensureSpace(lines.length);
    doc.text(lines, marginX, y);
    y += lines.length * lineH;
  };

  const sectionTitle = (text) => {
    ensureSpace(2);
    y += 12;
    doc.setTextColor(brandBlue.r, brandBlue.g, brandBlue.b);
    writeLines(text, 12, "bold");
    doc.setTextColor(0, 0, 0);
    y += 2;
  };

  const writeKeyValue = (
    label,
    value,
    {
      labelColor = { r: 90, g: 90, b: 90 },
      valueColor = { r: 0, g: 0, b: 0 },
      valueStyle = "bold",
      fontSize = 11,
    } = {},
  ) => {
    ensureSpace(1);
    doc.setFontSize(fontSize);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(labelColor.r, labelColor.g, labelColor.b);
    doc.text(String(label), marginX, y);
    doc.setFont("helvetica", valueStyle);
    doc.setTextColor(valueColor.r, valueColor.g, valueColor.b);
    doc.text(String(value), pageW - marginX, y, { align: "right" });
    doc.setTextColor(0, 0, 0);
    y += lineH;
  };

  const writeTableRow = (label, value) => {
    const labelText = String(label);
    const valueText = String(value);
    const fontSize = 11;
    const valueGap = 14;
    const baselineOffset = 12;

    doc.setFontSize(fontSize);
    doc.setFont("helvetica", "bold");
    const valueW =
      typeof doc.getTextWidth === "function" ? doc.getTextWidth(valueText) : 0;
    const labelW = Math.max(120, contentW - valueW - valueGap);

    doc.setFont("helvetica", "normal");
    const labelLines = doc.splitTextToSize(labelText, labelW);
    const rowH = Math.max(22, labelLines.length * lineH);

    ensureSpace(Math.ceil((rowH + 4) / lineH));
    doc.setFont("helvetica", "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(35, 35, 35);
    doc.text(labelLines, marginX, y + baselineOffset);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text(valueText, pageW - marginX, y + baselineOffset, {
      align: "right",
    });
    doc.setTextColor(0, 0, 0);
    y += rowH + 4;
  };

  drawWatermark();
  drawHeader();

  sectionTitle("Income");
  writeKeyValue(
    "Annual take home pay",
    formatCurrency(budget.annual_disposable_income || 0),
  );
  writeKeyValue(
    "Total annual deductions",
    formatCurrency(budget.total_deductions || 0),
  );
  writeKeyValue(
    "Monthly take home pay",
    formatCurrency(budget.monthly_disposable_income || 0),
    { valueColor: brandBlue },
  );

  sectionTitle("Expenses");
  const living = budget.living_expenses || {};
  const sum = (ids) =>
    ids.reduce((acc, id) => acc + (parseFloat(living[id]) || 0), 0);

  const rows = [
    {
      label: "Housing and Utilities",
      ids: [
        "rent-mortgage",
        "electricity",
        "water",
        "gas-heating",
        "home-insurance",
        "housing-others",
      ],
    },
    {
      label: "Everyday Spending",
      ids: [
        "groceries",
        "phone-bills",
        "subscriptions",
        "internet",
        "clothing",
        "living-others",
      ],
    },
    {
      label: "Transportation",
      ids: [
        "car-payment",
        "gas-fuel",
        "car-insurance",
        "public-transit",
        "car-maintenance",
        "transport-others",
      ],
    },
    {
      label: "Loans and Insurance",
      ids: [
        "student-loans",
        "credit-cards",
        "personal-loans",
        "life-insurance",
        "line-of-credit",
        "loan-others",
      ],
    },
    {
      label: "Children and Education",
      ids: [
        "school-tuition",
        "childcare",
        "school-supplies",
        "kids-activities",
        "education-savings",
        "children-others",
      ],
    },
    {
      label: "Miscellaneous Expenses",
      ids: [
        "healthcare",
        "entertainment",
        "dining-out",
        "pets",
        "gifts-donations",
        "misc-others",
      ],
    },
  ];

  let anyExpense = false;
  rows.forEach((r) => {
    const total = sum(r.ids);
    if (total > 0) {
      anyExpense = true;
      writeTableRow(r.label, formatCurrency(total));
    }
  });
  if (!anyExpense) {
    writeLines("No monthly expenses entered.");
  } else {
    y += 8;
    writeKeyValue(
      "Total monthly expenses",
      formatCurrency(budget.total_monthly_expenses || 0),
      { valueColor: brandGreen, fontSize: 12 },
    );
    y += 6;
  }

  const allocation =
    budget.custom_allocations && typeof budget.custom_allocations === "object"
      ? budget.custom_allocations
      : budget.recommended_allocations || null;

  const savingsMonthly = allocation ? allocation.monthly_savings || 0 : 0;
  const investmentsMonthly = allocation
    ? allocation.monthly_investments || 0
    : 0;
  const combinedMonthly = savingsMonthly + investmentsMonthly;

  if (combinedMonthly > 0) {
    sectionTitle("Savings & Investments (5-year stats)");

    const years = 5;
    const freq = 12;

    const addStats = (label, monthly, rate) => {
      if (monthly <= 0) return;
      const { totalContributions, interestEarned, endingBalance } =
        calculateFutureValue(monthly, years, rate, freq);
      const cardH = 86;
      ensureSpace(Math.ceil((cardH + 10) / lineH));
      doc.setDrawColor(brandBlue.r, brandBlue.g, brandBlue.b);
      doc.setLineWidth(1);
      doc.line(marginX, y, marginX, y + cardH);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(brandBlue.r, brandBlue.g, brandBlue.b);
      doc.text(label, marginX + 10, y + 18);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("Monthly contribution", marginX + 10, y + 36);
      doc.setFont("helvetica", "bold");
      doc.text(formatCurrency(monthly), pageW - marginX - 10, y + 36, {
        align: "right",
      });
      doc.setFont("helvetica", "normal");
      doc.text("Total contributions", marginX + 10, y + 52);
      doc.setFont("helvetica", "bold");
      doc.text(
        formatCurrency(totalContributions),
        pageW - marginX - 10,
        y + 52,
        { align: "right" },
      );
      doc.setFont("helvetica", "normal");
      doc.text("Interest earned", marginX + 10, y + 68);
      doc.setFont("helvetica", "bold");
      doc.text(formatCurrency(interestEarned), pageW - marginX - 10, y + 68, {
        align: "right",
      });
      doc.setFont("helvetica", "normal");
      doc.text("Ending balance", marginX + 10, y + 84);
      doc.setFont("helvetica", "bold");
      doc.text(formatCurrency(endingBalance), pageW - marginX - 10, y + 84, {
        align: "right",
      });
      doc.setTextColor(0, 0, 0);
      y += cardH + 10;
    };

    addStats("Savings", savingsMonthly, 3);
    addStats("Investments", investmentsMonthly, 10);
    addStats("Savings + Investments (Combined)", combinedMonthly, 6.5);
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `Steward Well Capital  •  Page ${i} of ${totalPages}`,
      pageW / 2,
      pageH - 40,
      { align: "center" },
    );
  }
  doc.setTextColor(0, 0, 0);

  doc.save(`Steward Well Capital - Budget Report - ${ts}.pdf`);
  return true;
}

function saveElementAsPdf(el) {
  const lib = window.jspdf || {};
  const PDF = lib.jsPDF;
  if (!window.html2canvas || !PDF) return Promise.resolve(false);
  const opts = {
    scale: 2,
    useCORS: true,
    logging: false,
    letterRendering: true,
    allowTaint: false,
    backgroundColor: "#ffffff",
    scrollY: -window.scrollY,
    windowWidth: document.documentElement.scrollWidth,
    windowHeight: document.documentElement.scrollHeight,
  };
  return window
    .html2canvas(el, opts)
    .then((canvas) => {
      const doc = new PDF({
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const imgWpx = canvas.width;
      const imgHpx = canvas.height;
      const pxPerMm = imgWpx / pageW;
      const sliceHpx = Math.floor(pageH * pxPerMm);
      let y = 0;
      let page = 0;
      while (y < imgHpx) {
        const slice = document.createElement("canvas");
        slice.width = imgWpx;
        slice.height = Math.min(sliceHpx, imgHpx - y);
        const ctx = slice.getContext("2d");
        ctx.drawImage(
          canvas,
          0,
          y,
          imgWpx,
          slice.height,
          0,
          0,
          imgWpx,
          slice.height,
        );
        const imgData = slice.toDataURL("image/png", 0.95);
        if (page > 0) doc.addPage();
        doc.addImage(imgData, "PNG", 0, 0, pageW, slice.height / pxPerMm);
        y += sliceHpx;
        page += 1;
      }
      doc.save("Steward Well Capital - Budget Results.pdf");
      return true;
    })
    .catch(() => false);
}
