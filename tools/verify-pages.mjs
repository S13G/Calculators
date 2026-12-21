#!/usr/bin/env node
// Regression check for the calculator pages.
//
// Opens each calculator in a headless Chromium-family browser, types fixed inputs, and compares everything the
// page then shows (text with numbers, field values, chart data, the downloaded PDF) with tools/expected/pages.json.
// Run it after any change to steward_well/. A difference means the page now behaves differently.
//
//   node tools/verify-pages.mjs            compare with the saved results
//   node tools/verify-pages.mjs --update   save the current results as the new expected ones
//
// Needs Node 22+ and Chrome, Brave, Edge or Chromium. Set BROWSER_PATH if it is not found.
// The Mailchimp request is faked, so nothing is ever sent to the real mailing list.

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const toolsDir = dirname(fileURLToPath(import.meta.url));
const siteDir = resolve(toolsDir, "../steward_well");
const expectedFile = join(toolsDir, "expected/pages.json");
const update = process.argv.includes("--update");

const BROWSERS = [
  process.env.BROWSER_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".avif": "image/avif", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2",
};

// ---- Code that runs inside the page ---------------------------------------------------------------------------

// Runs before any page script: fake the Mailchimp request and record what would have been sent.
const BEFORE_PAGE_SCRIPTS = `
  window.__mailchimpPosts = [];
  const realFetch = window.fetch;
  window.fetch = (url, options) => {
    if (!String(url).includes("list-manage.com")) return realFetch(url, options);
    const body = options && options.body instanceof FormData ? Object.fromEntries(options.body) : null;
    window.__mailchimpPosts.push(body);
    return Promise.resolve(new Response("", { status: 200 }));
  };
`;

// Helpers available to every scenario step.
const PAGE_HELPERS = `
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const byId = (id) => {
    const el = document.getElementById(id);
    if (!el) throw new Error("No element with id " + id);
    return el;
  };
  const type = (id, value) => {
    const el = byId(id);
    el.value = value;
    ["input", "change", "blur"].forEach((name) => el.dispatchEvent(new Event(name, { bubbles: true })));
  };
  const choose = (id, value) => {
    const el = byId(id);
    el.value = value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const click = (id) => byId(id).click();
  const clickOption = (listId, label) => {
    const option = [...byId(listId).querySelectorAll("li")].find((li) => li.textContent.trim() === label);
    if (!option) throw new Error("No option " + label + " in " + listId);
    option.click();
  };
`;

// Everything a visitor could read off the page, in document order.
const SNAPSHOT = `
  (() => {
    const skip = new Set(["SCRIPT", "STYLE", "OPTION", "NOSCRIPT"]);
    const text = [...document.querySelectorAll("body *")]
      .filter((el) => el.children.length === 0 && !skip.has(el.tagName) && /\\d/.test(el.textContent))
      .map((el) => el.textContent.trim().replace(/\\s+/g, " "))
      .filter(Boolean);
    const fields = Object.fromEntries(
      [...document.querySelectorAll("input[id], select[id]")].map((el) => [
        el.id,
        el.type === "checkbox" || el.type === "radio" ? el.checked : el.value,
      ]),
    );
    const charts = typeof Chart === "undefined" ? [] : Object.values(Chart.instances).map((chart) => ({
      canvas: chart.canvas.id,
      type: chart.config.type,
      data: chart.data.datasets.map((set) => set.data),
    }));
    return { text, fields, charts, mailchimpPosts: window.__mailchimpPosts };
  })()
`;

// ---- Scenarios ------------------------------------------------------------------------------------------------

const BUDGET_EXPENSES = {
  "rent-mortgage": "1500", electricity: "120", groceries: "600", "phone-bills": "80",
  "car-payment": "350", "gas-fuel": "160", "student-loans": "200", childcare: "400", "dining-out": "200",
};
const fillBudget = (province, income) => `
  choose("provinceSelect", "${province}");
  type("annualIncome", "${income}");
  await wait(600);
  ${Object.entries(BUDGET_EXPENSES).map(([id, value]) => `type("${id}", "${value}");`).join("\n  ")}
  await wait(1500);
`;

const SCENARIOS = [
  {
    name: "home: loads, mobile menu opens and a menu link closes it",
    page: "index.html",
    steps: `await wait(1500); document.querySelector(".nav_button").click(); await wait(900);
      [...document.querySelectorAll(".nav_menu_link")].find((a) => a.getAttribute("href") === "#services").click();
      await wait(2000);
      window.__homeChecks = {
        menuOpen: document.querySelector(".nav_button").classList.contains("w--open"),
        libraries: [typeof jQuery, typeof Swiper, typeof Lenis],
        slides: document.querySelectorAll(".swiper-slide").length,
      };`,
    extra: "window.__homeChecks",
  },
  {
    name: "budget: Ontario, 85000 income, typical expenses",
    page: "budget-calculator.html",
    steps: fillBudget("ON", 85000),
  },
  {
    name: "budget: British Columbia, 150000 income, workplace retirement plan at 5%",
    page: "budget-calculator.html",
    steps: `${fillBudget("BC", 150000)} click("includeRetirement"); await wait(400); type("retirementPercentage", "5"); await wait(1500);`,
  },
  {
    name: "budget: custom savings 10% and investments 15%, combined projection",
    page: "budget-calculator.html",
    steps: `${fillBudget("ON", 85000)} click("customSavingsToggle"); await wait(600);
      type("savingsPercentage", "10"); type("investmentsPercentage", "15"); await wait(1500);
      click("showCombinedToggle"); await wait(2000);`,
  },
  {
    name: "budget: expand all, collapse all",
    page: "budget-calculator.html",
    steps: `${fillBudget("ON", 85000)} click("toggle-all-expenses"); await wait(900); click("toggle-all-expenses"); await wait(900);`,
  },
  {
    name: "budget: email capture then PDF download",
    page: "budget-calculator.html",
    steps: `${fillBudget("ON", 85000)} click("print-download-btn"); await wait(500);
      type("user-email-input", "visitor@example.com"); click("submit-email-btn");`,
    expectDownload: true,
  },
  {
    name: "net worth: assets, liabilities and a 5 year investment",
    page: "networth-and-investment.html",
    steps: `[...document.querySelectorAll("input[type=number]")].filter((el) => !el.id.startsWith("investment"))
        .forEach((el, i) => type(el.id, String(2500 * (i + 1))));
      type("investment-starting-amount", "10000"); type("investment-return-rate", "7");
      type("investment-contribution", "500"); await wait(1500);`,
  },
  {
    name: "net worth: 10 years, monthly compounding, investment tab",
    page: "networth-and-investment.html",
    steps: `type("investment-starting-amount", "25000"); type("investment-contribution", "300");
      click("yearsDropdownBtn"); await wait(300); clickOption("customYearsOptions", "10 Years"); await wait(300);
      click("compoundDropdownBtn"); await wait(300); clickOption("customCompoundOptions", "Monthly"); await wait(300);
      click("tab-investment"); await wait(1500);`,
  },
  {
    name: "net worth: email capture then PDF download",
    page: "networth-and-investment.html",
    steps: `type("registered-retirement", "40000"); type("home-mortgage", "250000");
      type("investment-starting-amount", "10000"); type("investment-contribution", "500"); await wait(1000);
      click("print-download-btn"); await wait(500);
      type("user-email-input", "visitor@example.com"); click("submit-email-btn");`,
    expectDownload: true,
  },
];

// ---- Plumbing -------------------------------------------------------------------------------------------------

function startServer() {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname));
    const file = join(siteDir, path === "/" ? "index.html" : path);
    if (!file.startsWith(siteDir) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    response.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

async function startBrowser(profileDir) {
  const path = BROWSERS.find((candidate) => existsSync(candidate));
  if (!path) throw new Error("No Chromium-family browser found. Set BROWSER_PATH.");
  const child = spawn(path, [
    "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0",
    `--user-data-dir=${profileDir}`, "--window-size=1280,900", "about:blank",
  ], { stdio: "ignore" });
  const portFile = join(profileDir, "DevToolsActivePort");
  for (let tries = 0; tries < 100 && !existsSync(portFile); tries++) await sleep(100);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  return { child, port };
}

async function openTab(port) {
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));
  let nextId = 0;
  const waiting = new Map();
  const errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && waiting.has(message.id)) waiting.get(message.id)(message);
    if (message.method === "Runtime.exceptionThrown") {
      const details = message.params.exceptionDetails;
      errors.push((details.exception?.description || details.text).split("\n")[0]);
    }
  };
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(++nextId, done);
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
  const run = async (expression) => {
    const reply = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    const failure = reply.result?.exceptionDetails;
    if (failure) throw new Error(failure.exception?.description || failure.text);
    return reply.result.result.value;
  };
  return { send, run, errors, close: () => socket.close() };
}

async function waitFor(check, what, timeoutMs = 40000) {
  for (let waited = 0; waited < timeoutMs; waited += 250) {
    if (await check()) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}`);
}

function describePdf(dir) {
  const [file] = readdirSync(dir).filter((name) => name.endsWith(".pdf"));
  if (!file) return null;
  const bytes = readFileSync(join(dir, file));
  return {
    // The file name carries today's date and time; keep only the fixed part.
    file: file.replace(/\d{4}-\d{2}-\d{2}(-\d{2}-\d{2}-\d{2})?/, "<date>"),
    isPdf: bytes.subarray(0, 5).toString() === "%PDF-",
    pages: (bytes.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length,
  };
}

async function runScenario(scenario, port, origin) {
  const tab = await openTab(port);
  const downloads = mkdtempSync(join(tmpdir(), "calc-downloads-"));
  try {
    await tab.send("Runtime.enable");
    await tab.send("Page.enable");
    await tab.send("Page.addScriptToEvaluateOnNewDocument", { source: BEFORE_PAGE_SCRIPTS });
    await tab.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
    await tab.send("Page.navigate", { url: `${origin}/${scenario.page}` });
    await waitFor(() => tab.run(`document.readyState === "complete"`).catch(() => false), `${scenario.page} to load`);
    await sleep(1500);
    await tab.run(`(async () => { ${PAGE_HELPERS} ${scenario.steps} })()`);
    let pdf = null;
    if (scenario.expectDownload) {
      await waitFor(() => describePdf(downloads) !== null, "the PDF download", 60000);
      await sleep(500);
      pdf = describePdf(downloads);
    }
    const snapshot = await tab.run(SNAPSHOT);
    const extra = scenario.extra ? await tab.run(scenario.extra) : null;
    return { ...snapshot, extra, pdf, pageErrors: tab.errors };
  } finally {
    tab.close();
    rmSync(downloads, { recursive: true, force: true });
  }
}

function firstDifference(expected, actual, path = "") {
  if (JSON.stringify(expected) === JSON.stringify(actual)) return null;
  if (expected && actual && typeof expected === "object" && typeof actual === "object") {
    for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
      const found = firstDifference(expected[key], actual[key], `${path}/${key}`);
      if (found) return found;
    }
  }
  return `${path}\n      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`;
}

const profileDir = mkdtempSync(join(tmpdir(), "calc-browser-"));
const server = await startServer();
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await startBrowser(profileDir);
const results = {};
try {
  for (const scenario of SCENARIOS) {
    process.stdout.write(`${scenario.name} ... `);
    results[scenario.name] = await runScenario(scenario, browser.port, origin);
    console.log("ran");
  }
} finally {
  browser.child.kill();
  server.close();
  await sleep(300);
  rmSync(profileDir, { recursive: true, force: true });
}

if (update) {
  mkdirSync(dirname(expectedFile), { recursive: true });
  writeFileSync(expectedFile, `${JSON.stringify(results, null, 1)}\n`);
  console.log(`\nSaved ${Object.keys(results).length} scenarios to ${expectedFile}`);
  process.exit(0);
}

const expected = JSON.parse(readFileSync(expectedFile, "utf8"));
let failures = 0;
for (const name of Object.keys(results)) {
  const difference = firstDifference(expected[name], results[name]);
  if (difference) {
    failures++;
    console.log(`\nDIFFERENT: ${name}\n    first difference at ${difference}`);
  }
}
console.log(failures ? `\n${failures} scenario(s) differ from the saved results.` : "\nAll scenarios match the saved results.");
process.exit(failures ? 1 : 0);
