#!/usr/bin/env node
// Regression check for the calculator pages.
//
// Opens the home page and both calculators in a headless Chromium-family browser, types fixed inputs, and compares
// what comes out with tools/expected/pages.json. Run it after any change to steward_well/.
//
// Compared: every piece of text that contains a number, every field value, chart data, the words inside the
// downloaded PDF, which controls are visible, which stylesheets loaded, and any failed request or script error.
// Not compared: how the page looks (colours, spacing, layout) and wording that has no number in it.
// So a pass means "the numbers and the plumbing are the same", not "the page looks the same".
//
//   node tools/verify-pages.mjs            compare with the saved results
//   node tools/verify-pages.mjs --update   save the current results as the new expected ones
//
// Needs Node 22+, an internet connection (the pages load libraries from CDNs) and Chrome, Brave, Edge or
// Chromium. Set BROWSER_PATH if the browser is not found.
// Nothing is ever sent to the real mailing list. The calculators' Mailchimp request is faked inside the page,
// and the browser is told to stop and record every request to Mailchimp of any kind (script, fetch, or a plain
// form post). If the browser refuses that instruction, the check stops instead of carrying on unprotected.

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
      .filter((el) => !el.hasAttribute("data-current-year")) // changes every January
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
    // A missing or empty stylesheet, or a hidden page, changes none of the text above, so record those too.
    const stylesheets = [...document.styleSheets]
      .filter((sheet) => sheet.href && new URL(sheet.href).origin === location.origin)
      .map((sheet) => ({ file: new URL(sheet.href).pathname, hasRules: sheet.cssRules.length > 0 }));
    const visibleControls = [...document.querySelectorAll("input[id], select[id], button[id], canvas[id]")]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden")
      .map((el) => el.id);
    const bodyOpacity = getComputedStyle(document.body).opacity;
    return { text, fields, charts, stylesheets, visibleControls, bodyOpacity, mailchimpPosts: window.__mailchimpPosts };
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
    name: "home: newsletter form sends email and names to the right Mailchimp list",
    page: "index.html",
    steps: `await wait(1000); type("EMAIL-4", "visitor@example.com"); type("FNAME-4", "Test"); type("LNAME-4", "Visitor");
      byId("EMAIL-4").form.querySelector("input[type=submit]").click(); await wait(2500);`,
  },
  {
    name: "home: loads, mobile menu opens and a menu link closes it",
    page: "index.html",
    phone: true, // the menu button only exists at phone and tablet widths
    steps: `await wait(1500); const menuButton = document.querySelector(".nav_button");
      menuButton.click(); await wait(900);
      const menuOpenedFirst = menuButton.classList.contains("w--open");
      [...document.querySelectorAll(".nav_menu_link")].find((a) => a.getAttribute("href") === "#services").click();
      await wait(2000);
      window.__homeChecks = {
        menuOpenedFirst,
        menuOpen: menuButton.classList.contains("w--open"),
        scrolledToServices: Math.abs(document.querySelector("#services").getBoundingClientRect().top) < 150,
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
    steps: `${fillBudget("ON", 85000)}
      const openSections = () => [...document.querySelectorAll(".expense-category .category-content")]
        .filter((el) => el.getBoundingClientRect().height > 5).length;
      const label = () => byId("toggle-all-expenses-text").textContent.trim();
      const seen = [[label(), openSections()]];
      click("toggle-all-expenses"); await wait(900); seen.push([label(), openSections()]);
      click("toggle-all-expenses"); await wait(900); seen.push([label(), openSections()]);
      window.__expandChecks = seen;`,
    extra: "window.__expandChecks",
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
  if (!existsSync(portFile)) {
    child.kill();
    throw new Error(`The browser at ${path} did not start. Set BROWSER_PATH to a working Chrome, Brave or Edge.`);
  }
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
  const failedRequests = [];
  const mailchimpRequests = [];
  const requestUrls = new Map();
  const isMailchimp = (url) => url.includes("list-manage.com");
  // Local files are named by path alone so the random test port does not show up in the saved results.
  const nameOf = (url) => (url.startsWith("http://127.0.0.1") ? new URL(url).pathname : url.split("?")[0]);
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && waiting.has(message.id)) {
      const { done, fail, method: sentMethod } = waiting.get(message.id);
      waiting.delete(message.id);
      // A refused instruction must stop the run: carrying on could mean running without the Mailchimp block.
      if (message.error) fail(new Error(`The browser refused ${sentMethod}: ${message.error.message}`));
      else done(message);
    }
    const { method, params } = message;
    if (method === "Runtime.exceptionThrown") {
      const details = params.exceptionDetails;
      errors.push((details.exception?.description || details.text).split("\n")[0]);
    }
    if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      errors.push(`console.error: ${params.args.map((arg) => arg.value ?? arg.description ?? "").join(" ").slice(0, 200)}`);
    }
    if (method === "Network.requestWillBeSent") requestUrls.set(params.requestId, params.request.url);
    if (method === "Fetch.requestPaused") {
      // Only Mailchimp requests are paused (see Fetch.enable in runScenario). Record what would have gone out,
      // then fail it.
      const url = new URL(params.request.url);
      const posted = new URLSearchParams(params.request.postData || "");
      // Kept as a list of pairs so a field sent twice would show. "c" and "_" are jQuery's random callback
      // name and cache-buster.
      const sent = [...url.searchParams, ...posted].filter(([name]) => name !== "c" && name !== "_");
      mailchimpRequests.push({ how: `${params.request.method} ${params.resourceType}`, address: url.origin + url.pathname, sent });
      send("Fetch.failRequest", { requestId: params.requestId, errorReason: "BlockedByClient" }).catch(() => {});
    }
    if (method === "Network.responseReceived" && params.response.status >= 400) {
      failedRequests.push(`${params.response.status} ${nameOf(params.response.url)}`);
    }
    if (method === "Network.loadingFailed" && !params.canceled) {
      const url = requestUrls.get(params.requestId) || "unknown";
      if (!isMailchimp(url)) failedRequests.push(`failed ${nameOf(url)}`); // Mailchimp is blocked on purpose
    }
  };
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      waiting.set(++nextId, { done, fail, method });
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
  const run = async (expression) => {
    const reply = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    const failure = reply.result?.exceptionDetails;
    if (failure) throw new Error(failure.exception?.description || failure.text);
    return reply.result.result.value;
  };
  return { send, run, errors, failedRequests, mailchimpRequests, close: () => socket.close() };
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
  // jsPDF writes each piece of text as "(the text) Tj". The "Generated:" line carries the time, so leave it out.
  const text = [...bytes.toString("latin1").matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)]
    .map((match) => match[1])
    .filter((item) => !item.startsWith("Generated:"));
  return {
    text,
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
    await tab.send("Network.enable");
    await tab.send("Fetch.enable", { patterns: [{ urlPattern: "*list-manage.com*" }] });
    await tab.send("Page.enable");
    await tab.send("Emulation.setDeviceMetricsOverride", scenario.phone
      ? { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }
      : { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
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
    return {
      ...snapshot, extra, pdf,
      pageErrors: tab.errors, failedRequests: tab.failedRequests, mailchimpRequests: tab.mailchimpRequests,
    };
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
const results = {};
let browser;
try {
  browser = await startBrowser(profileDir);
  for (const scenario of SCENARIOS) {
    process.stdout.write(`${scenario.name} ... `);
    results[scenario.name] = await runScenario(scenario, browser.port, origin);
    console.log("ran");
  }
} catch (problem) {
  console.error(`\nCould not finish the check: ${problem.message}`);
  process.exitCode = 2;
} finally {
  browser?.child.kill();
  server.close();
  await sleep(300);
  rmSync(profileDir, { recursive: true, force: true });
}

if (process.exitCode === 2) process.exit(2);

if (update) {
  mkdirSync(dirname(expectedFile), { recursive: true });
  writeFileSync(expectedFile, `${JSON.stringify(results, null, 1)}\n`);
  console.log(`\nSaved ${Object.keys(results).length} scenarios to ${expectedFile}`);
  process.exit(0);
}

if (!existsSync(expectedFile)) {
  console.error(`\nNo saved results at ${expectedFile}. Run with --update once to create them.`);
  process.exit(2);
}
const expected = JSON.parse(readFileSync(expectedFile, "utf8"));
let failures = 0;
for (const name of new Set([...Object.keys(expected), ...Object.keys(results)])) {
  const difference = firstDifference(expected[name], results[name]);
  if (difference) {
    failures++;
    console.log(`\nDIFFERENT: ${name}\n    first difference at ${difference}`);
  }
}
console.log(failures ? `\n${failures} scenario(s) differ from the saved results.` : "\nAll scenarios match the saved results.");
process.exit(failures ? 1 : 0);
