"use strict";

const STORAGE_KEY = "ledgerly-transactions-v1";
const BUDGET_KEY = "ledgerly-monthly-budget-v1";
const CATEGORIES = ["Food", "Shopping", "Travel", "Bills", "Education", "Entertainment", "Others"];
const CATEGORY_COLORS = ["#6e83e9", "#48b78f", "#e7a848", "#8f80d9", "#49a5bd", "#df7888", "#a9b3c2"];
const CATEGORY_RULES = [
  ["Food", /\b(food|restaurant|cafe|coffee|grocery|groceries|market|dining|takeout|swiggy|zomato|bakery)\b/i],
  ["Shopping", /\b(shop|shopping|store|amazon|flipkart|clothing|apparel|retail|purchase)\b/i],
  ["Travel", /\b(travel|flight|airline|hotel|taxi|uber|lyft|train|bus|metro|fuel|petrol|gas station|parking)\b/i],
  ["Bills", /\b(bill|utility|electric|electricity|water|internet|phone|mobile|rent|insurance|subscription)\b/i],
  ["Education", /\b(education|school|college|university|tuition|course|books|learning)\b/i],
  ["Entertainment", /\b(entertainment|movie|cinema|concert|music|streaming|netflix|game|gaming)\b/i]
];

const elements = {};
const state = { transactions: [], budget: 0, range: "daily", search: "", dateFrom: "", dateTo: "", category: "", anomalyOnly: false };
const charts = {};
let toastTimer;

document.addEventListener("DOMContentLoaded", init);

function init() {
  cacheElements();
  state.transactions = loadTransactions();
  state.budget = loadBudget();
  bindEvents();
  setTodayLabel();
  renderAll();
}

function cacheElements() {
  [
    "csv-file", "top-import", "transactions-import", "empty-import", "export-button", "table-export",
    "total-income", "total-expenses", "total-savings", "total-transactions", "savings-caption",
    "nav-transaction-count", "spending-chart", "category-chart", "cashflow-chart", "spending-empty",
    "category-empty", "cashflow-empty", "category-legend", "recent-transactions", "recent-empty",
    "transactions-body", "transactions-empty", "transaction-empty-title", "transaction-empty-copy",
    "table-count", "transaction-search", "date-from", "date-to", "category-filter", "reset-filters",
    "anomaly-banner", "anomaly-message", "show-anomalies", "edit-budget", "budget-period",
    "budget-spent", "budget-total", "budget-progress", "budget-left", "budget-percent", "budget-insight",
    "top-category-insight", "top-category-copy", "savings-rate-insight", "savings-rate-copy",
    "anomaly-insight", "anomaly-insight-copy", "insights-breakdown", "page-breadcrumb", "toast",
    "sidebar", "menu-toggle", "mobile-scrim", "today-label", "budget-dialog", "budget-form",
    "budget-input", "budget-cancel", "budget-cancel-secondary", "clear-budget"
  ].forEach((id) => { elements[id] = document.getElementById(id); });
}

function bindEvents() {
  document.querySelectorAll("[data-page]").forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    navigateTo(link.dataset.page);
  }));
  document.querySelectorAll(".segment").forEach((button) => button.addEventListener("click", () => {
    state.range = button.dataset.range;
    document.querySelectorAll(".segment").forEach((segment) => segment.classList.toggle("active", segment === button));
    renderSpendingChart();
  }));
  [elements["top-import"], elements["transactions-import"], elements["empty-import"]].forEach((button) => {
    button.addEventListener("click", () => elements["csv-file"].click());
  });
  elements["csv-file"].addEventListener("change", handleFileSelection);
  [elements["export-button"], elements["table-export"]].forEach((button) => button.addEventListener("click", exportTransactions));
  elements["transaction-search"].addEventListener("input", () => { state.search = elements["transaction-search"].value.trim().toLowerCase(); renderTransactionTable(); });
  elements["date-from"].addEventListener("change", () => { state.dateFrom = elements["date-from"].value; renderTransactionTable(); });
  elements["date-to"].addEventListener("change", () => { state.dateTo = elements["date-to"].value; renderTransactionTable(); });
  elements["category-filter"].addEventListener("change", () => { state.category = elements["category-filter"].value; renderTransactionTable(); });
  elements["reset-filters"].addEventListener("click", resetFilters);
  elements["show-anomalies"].addEventListener("click", () => {
    state.anomalyOnly = !state.anomalyOnly;
    elements["show-anomalies"].textContent = state.anomalyOnly ? "Show all" : "Review flagged";
    renderTransactionTable();
    navigateTo("transactions");
  });
  elements["edit-budget"].addEventListener("click", openBudgetDialog);
  elements["budget-form"].addEventListener("submit", saveBudgetFromDialog);
  elements["budget-cancel"].addEventListener("click", closeBudgetDialog);
  elements["budget-cancel-secondary"].addEventListener("click", closeBudgetDialog);
  elements["clear-budget"].addEventListener("click", clearBudget);
  elements["budget-dialog"].addEventListener("click", (event) => {
    if (event.target === elements["budget-dialog"]) closeBudgetDialog();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements["budget-dialog"].hidden) closeBudgetDialog();
  });
  elements["menu-toggle"].addEventListener("click", toggleMobileMenu);
  elements["mobile-scrim"].addEventListener("click", closeMobileMenu);
  window.addEventListener("hashchange", () => navigateTo(location.hash.slice(1) || "dashboard", false));
}

function loadTransactions() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Saved transactions are not in the expected format.");
    return parsed.filter((item) => item && typeof item === "object" && Number.isFinite(Number(item.amount)) && !Number.isNaN(new Date(item.date).getTime()))
      .map((item) => ({ ...item, amount: Number(item.amount), date: new Date(item.date).toISOString().slice(0, 10) }));
  } catch (error) {
    console.error("Could not load saved transactions:", error);
    showToast("Saved transactions could not be read. You can import your CSV again.", true);
    return [];
  }
}

function loadBudget() {
  try {
    const value = Number(localStorage.getItem(BUDGET_KEY) || 0);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  } catch (error) {
    console.error("Could not load the saved budget:", error);
    return 0;
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
  } catch (error) {
    console.error("Could not save transactions:", error);
    showToast("Could not save transactions. Browser storage may be full.", true);
  }
}

function saveBudget() {
  try {
    localStorage.setItem(BUDGET_KEY, String(state.budget));
  } catch (error) {
    console.error("Could not save the monthly budget:", error);
    showToast("Could not save your budget in this browser.", true);
  }
}

async function handleFileSelection(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (!window.Papa) {
    showToast("CSV reader did not load. Check your internet connection and reload.", true);
    event.target.value = "";
    return;
  }
  try {
    const text = await file.text();
    const result = Papa.parse(text, { header: true, skipEmptyLines: "greedy", transformHeader: (header) => header.trim().toLowerCase() });
    if (result.errors.length) {
      const fatal = result.errors.find((error) => error.code !== "TooFewFields");
      if (fatal) throw new Error(`Could not read CSV row ${fatal.row + 1}: ${fatal.message}`);
    }
    const { transactions: parsed, skippedRows } = normalizeRows(result.data);
    if (!parsed.length) throw new Error("No usable transactions found. Check the CSV headers and transaction rows.");
    state.transactions = [...state.transactions, ...parsed];
    saveTransactions();
    renderAll();
    const skippedMessage = skippedRows ? ` ${skippedRows} invalid row${skippedRows === 1 ? " was" : "s were"} skipped.` : "";
    showToast(`Imported ${parsed.length} transaction${parsed.length === 1 ? "" : "s"} from ${file.name}.${skippedMessage}`);
  } catch (error) {
    console.error("CSV import failed:", error);
    showToast(error.message || "Could not import this CSV file.", true);
  } finally {
    event.target.value = "";
  }
}

function normalizeRows(rows) {
  if (!rows.length) return { transactions: [], skippedRows: 0 };
  const headers = Object.keys(rows[0] || {});
  const dateKey = findColumn(headers, ["date", "transaction date", "posted date", "posting date", "timestamp"]);
  const descriptionKey = findColumn(headers, ["description", "merchant", "name", "details", "memo", "payee", "transaction"]);
  const amountKey = findColumn(headers, ["amount", "transaction amount", "value"]);
  const typeKey = findColumn(headers, ["type", "transaction type", "debit/credit", "direction"]);
  const debitKey = findColumn(headers, ["debit", "withdrawal", "withdrawals", "money out"]);
  const creditKey = findColumn(headers, ["credit", "deposit", "deposits", "money in"]);
  const categoryKey = findColumn(headers, ["category", "transaction category"]);
  if (!dateKey || (!amountKey && !debitKey && !creditKey)) {
    throw new Error("CSV needs a date column and an amount, debit, or credit column. See sample.csv for header names.");
  }

  let skippedRows = 0;
  const normalized = [];
  rows.forEach((row, index) => {
    const rawDate = row[dateKey];
    const date = parseDate(rawDate);
    const rawAmount = amountKey ? parseAmount(row[amountKey]) : null;
    const debit = debitKey ? parseAmount(row[debitKey]) : null;
    const credit = creditKey ? parseAmount(row[creditKey]) : null;
    let amount;
    let type;
    if ((debitKey || creditKey) && (debit !== null || credit !== null)) {
      const debitAmount = Math.abs(debit || 0);
      const creditAmount = Math.abs(credit || 0);
      if (debitAmount > 0 && creditAmount > 0) { skippedRows += 1; return; }
      amount = debitAmount || creditAmount;
      type = creditAmount > 0 ? "income" : "expense";
    } else {
      amount = rawAmount === null ? null : Math.abs(rawAmount);
      type = inferType(typeKey ? row[typeKey] : "", rawAmount, descriptionKey ? row[descriptionKey] : "");
    }
    if (!date || amount === null || !Number.isFinite(amount) || amount <= 0) {
      skippedRows += 1;
      return;
    }
    const description = String(row[descriptionKey] || "").trim() || "Unspecified transaction";
    const categoryText = categoryKey ? String(row[categoryKey] || "").trim() : "";
    const category = type === "income" ? "Income" : categorize(`${categoryText} ${description}`);
    normalized.push({
      id: createId(),
      date,
      description,
      category,
      type,
      amount: roundMoney(amount)
    });
  });
  return { transactions: normalized, skippedRows };
}

function findColumn(headers, candidates) {
  for (const candidate of candidates) {
    const match = headers.find((header) => header === candidate);
    if (match) return match;
  }
  return "";
}

function parseAmount(value) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  let text = String(value).trim().replace(/[,$£€₹\s]/g, "");
  const isParentheticalNegative = /^\(.*\)$/.test(text);
  if (isParentheticalNegative) text = text.slice(1, -1);
  const amount = Number(text);
  if (!Number.isFinite(amount)) return null;
  return isParentheticalNegative ? -Math.abs(amount) : amount;
}

function parseDate(value) {
  if (!value) return "";
  const text = String(value).trim();
  let match = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) return validDate(Number(match[1]), Number(match[2]), Number(match[3]));
  match = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (match) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);
    // Ambiguous numeric dates default to month/day/year; use ISO dates to avoid ambiguity.
    return first > 12 ? validDate(year, second, first) : validDate(year, first, second);
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function validDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : "";
}

function inferType(rawType, amount, description = "") {
  const value = String(rawType || "").trim().toLowerCase();
  if (/income|credit|deposit|inflow|received/.test(value)) return "income";
  if (/expense|debit|withdrawal|outflow|payment/.test(value)) return "expense";
  if (Number(amount) < 0) return "expense";
  if (/\b(salary|payroll|interest|refund|cashback|dividend|income|deposit|transfer in)\b/i.test(description)) return "income";
  return "expense";
}

function categorize(text) {
  for (const [category, pattern] of CATEGORY_RULES) {
    if (pattern.test(text)) return category;
  }
  return "Others";
}

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function renderAll() {
  renderSummary();
  renderSpendingChart();
  renderCategoryChart();
  renderCashflowChart();
  renderBudget();
  renderRecentTransactions();
  renderTransactionTable();
  renderInsights();
}

function renderSummary() {
  const income = sumTransactions("income");
  const expenses = sumTransactions("expense");
  const savings = income - expenses;
  elements["total-income"].textContent = formatCurrency(income);
  elements["total-expenses"].textContent = formatCurrency(expenses);
  elements["total-savings"].textContent = formatCurrency(savings);
  elements["total-savings"].classList.toggle("type-expense", savings < 0);
  elements["total-savings"].classList.toggle("type-income", savings >= 0);
  elements["total-transactions"].textContent = String(state.transactions.length);
  elements["nav-transaction-count"].textContent = String(state.transactions.length);
  elements["savings-caption"].textContent = state.transactions.length ? "Income minus expenses" : "Income minus expenses";
}

function renderSpendingChart() {
  const expenses = state.transactions.filter((transaction) => transaction.type === "expense");
  const buckets = groupTransactions(expenses, state.range);
  const hasData = expenses.length > 0 && window.Chart;
  elements["spending-empty"].hidden = Boolean(hasData);
  if (!window.Chart) return;
  const labels = buckets.map((bucket) => bucket.label);
  const values = buckets.map((bucket) => bucket.amount);
  const context = elements["spending-chart"].getContext("2d");
  if (!charts.spending) {
    charts.spending = new Chart(context, {
      type: "line",
      data: { labels, datasets: [{ data: values, borderColor: "#6079e9", backgroundColor: (ctx) => {
        const chart = ctx.chart;
        const gradient = chart.ctx.createLinearGradient(0, 0, 0, chart.height);
        gradient.addColorStop(0, "rgba(96,121,233,.20)");
        gradient.addColorStop(1, "rgba(96,121,233,0)");
        return gradient;
      }, borderWidth: 2, pointRadius: values.length < 2 ? 3 : 0, pointHoverRadius: 4, fill: true, tension: .38 }] },
      options: chartOptions({ yPrefix: "$", showLegend: false })
    });
  } else {
    charts.spending.data.labels = labels;
    charts.spending.data.datasets[0].data = values;
    charts.spending.data.datasets[0].pointRadius = values.length < 2 ? 3 : 0;
    charts.spending.update();
  }
}

function renderCategoryChart() {
  const totals = CATEGORIES.map((category) => sumTransactions("expense", category));
  const hasData = totals.some((total) => total > 0) && window.Chart;
  elements["category-empty"].hidden = Boolean(hasData);
  elements["category-legend"].innerHTML = "";
  if (!window.Chart) return;
  if (!charts.category) {
    charts.category = new Chart(elements["category-chart"].getContext("2d"), {
      type: "doughnut",
      data: { labels: CATEGORIES, datasets: [{ data: totals, backgroundColor: CATEGORY_COLORS, borderWidth: 2, borderColor: "#fff", hoverOffset: 3 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: "70%", plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => ` ${context.label}: ${formatCurrency(context.raw)}` } } } }
    });
  } else {
    charts.category.data.datasets[0].data = totals;
    charts.category.update();
  }
  CATEGORIES.forEach((category, index) => {
    const item = document.createElement("div");
    item.className = "legend-item";
    item.innerHTML = `<i class="legend-swatch" style="background:${CATEGORY_COLORS[index]}"></i><span>${escapeHtml(category)}</span><strong class="legend-value">${formatCompactCurrency(totals[index])}</strong>`;
    elements["category-legend"].appendChild(item);
  });
}

function renderCashflowChart() {
  const buckets = groupTransactions(state.transactions, "monthly");
  const hasData = state.transactions.length > 0 && window.Chart;
  elements["cashflow-empty"].hidden = Boolean(hasData);
  if (!window.Chart) return;
  const labels = buckets.map((bucket) => bucket.label);
  const income = buckets.map((bucket) => bucket.income || 0);
  const expenses = buckets.map((bucket) => bucket.expense || 0);
  if (!charts.cashflow) {
    charts.cashflow = new Chart(elements["cashflow-chart"].getContext("2d"), {
      type: "bar",
      data: { labels, datasets: [
        { label: "Income", data: income, backgroundColor: "#4ab990", borderRadius: 3, maxBarThickness: 20 },
        { label: "Expenses", data: expenses, backgroundColor: "#e8797e", borderRadius: 3, maxBarThickness: 20 }
      ] },
      options: chartOptions({ yPrefix: "$", showLegend: false })
    });
  } else {
    charts.cashflow.data.labels = labels;
    charts.cashflow.data.datasets[0].data = income;
    charts.cashflow.data.datasets[1].data = expenses;
    charts.cashflow.update();
  }
}

function chartOptions({ yPrefix = "", showLegend = false } = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: "index" },
    plugins: {
      legend: { display: showLegend },
      tooltip: { backgroundColor: "#203652", padding: 10, titleFont: { family: "DM Sans", size: 10 }, bodyFont: { family: "DM Sans", size: 10 }, callbacks: { label: (context) => ` ${context.dataset.label ? `${context.dataset.label}: ` : ""}${formatCurrency(context.parsed.y)}` } }
    },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: "#9aa5b3", font: { family: "DM Sans", size: 9 }, maxRotation: 0, autoSkip: true } },
      y: { beginAtZero: true, grid: { color: "#f0f2f6", drawTicks: false }, border: { display: false, dash: [3, 4] }, ticks: { color: "#a1abb8", padding: 8, maxTicksLimit: 5, font: { family: "DM Sans", size: 9 }, callback: (value) => `${yPrefix}${formatAxisNumber(value)}` } }
    }
  };
}

function groupTransactions(transactions, range) {
  const groups = new Map();
  transactions.forEach((transaction) => {
    const date = new Date(`${transaction.date}T00:00:00Z`);
    let key;
    let label;
    if (range === "monthly") {
      key = transaction.date.slice(0, 7);
      label = date.toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" });
    } else if (range === "weekly") {
      const start = new Date(date);
      const day = (start.getUTCDay() + 6) % 7;
      start.setUTCDate(start.getUTCDate() - day);
      key = start.toISOString().slice(0, 10);
      label = start.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
    } else {
      key = transaction.date;
      label = date.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
    }
    if (!groups.has(key)) groups.set(key, { key, label, amount: 0, income: 0, expense: 0 });
    const group = groups.get(key);
    group[transaction.type] += transaction.amount;
    group.amount += transaction.type === "expense" ? transaction.amount : 0;
  });
  const result = [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
  return result.length ? result : [{ key: "", label: range === "monthly" ? "No data" : range === "weekly" ? "No data" : "No data", amount: 0, income: 0, expense: 0 }];
}

function renderBudget() {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentExpenses = state.transactions.filter((transaction) => transaction.type === "expense" && transaction.date.startsWith(monthKey)).reduce((total, transaction) => total + transaction.amount, 0);
  elements["budget-period"].textContent = now.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  elements["budget-spent"].textContent = formatCurrency(currentExpenses);
  elements["budget-total"].textContent = state.budget ? `of ${formatCurrency(state.budget)}` : "No limit set";
  const percent = state.budget ? Math.round((currentExpenses / state.budget) * 100) : 0;
  elements["budget-progress"].style.width = `${Math.min(percent, 100)}%`;
  elements["budget-progress"].classList.toggle("over-budget", state.budget > 0 && currentExpenses > state.budget);
  elements["budget-percent"].textContent = state.budget ? `${percent}%` : "";
  if (!state.budget) {
    elements["budget-left"].textContent = "Set a monthly budget to track progress.";
    elements["budget-insight"].textContent = currentExpenses ? `You've spent ${formatCurrency(currentExpenses)} this month. Add a budget to see how it compares.` : "Your spending insights will show here once you import transactions.";
  } else if (currentExpenses > state.budget) {
    elements["budget-left"].textContent = `${formatCurrency(currentExpenses - state.budget)} over budget`;
    elements["budget-insight"].textContent = `Your spending is ${formatCurrency(currentExpenses - state.budget)} above this month's budget.`;
  } else {
    elements["budget-left"].textContent = `${formatCurrency(state.budget - currentExpenses)} remaining`;
    elements["budget-insight"].textContent = `${formatCurrency(state.budget - currentExpenses)} left in your monthly budget.`;
  }
}

function renderRecentTransactions() {
  const recent = [...state.transactions].sort(sortByDateDescending).slice(0, 5);
  elements["recent-transactions"].innerHTML = recent.map((transaction) => transactionRow(transaction, false)).join("");
  elements["recent-empty"].hidden = recent.length > 0;
}

function renderTransactionTable() {
  const flagged = detectAnomalies(state.transactions);
  let filtered = [...state.transactions].sort(sortByDateDescending);
  if (state.search) filtered = filtered.filter((transaction) => `${transaction.description} ${transaction.category} ${transaction.type}`.toLowerCase().includes(state.search));
  if (state.dateFrom) filtered = filtered.filter((transaction) => transaction.date >= state.dateFrom);
  if (state.dateTo) filtered = filtered.filter((transaction) => transaction.date <= state.dateTo);
  if (state.category) filtered = filtered.filter((transaction) => transaction.category === state.category);
  if (state.anomalyOnly) filtered = filtered.filter((transaction) => flagged.has(transaction.id));
  elements["transactions-body"].innerHTML = filtered.map((transaction) => transactionRow(transaction, true, flagged.get(transaction.id))).join("");
  elements["transactions-empty"].hidden = filtered.length > 0;
  elements["transaction-empty-title"].textContent = state.transactions.length ? "No matching transactions" : "No transactions yet";
  elements["transaction-empty-copy"].textContent = state.transactions.length ? "Try adjusting or resetting your filters." : "Import a CSV file to see your activity here.";
  elements["table-count"].textContent = `${filtered.length} of ${state.transactions.length} transaction${state.transactions.length === 1 ? "" : "s"}`;
  const flagsCount = flagged.size;
  elements["anomaly-banner"].hidden = flagsCount === 0;
  if (flagsCount) elements["anomaly-message"].textContent = `${flagsCount} transaction${flagsCount === 1 ? "" : "s"} flagged for review.`;
}

function transactionRow(transaction, showAnomaly, anomaly = "") {
  const amountPrefix = transaction.type === "income" ? "+" : "−";
  const anomalyCell = showAnomaly
    ? anomaly ? `<span class="anomaly-chip ${anomaly === "Possible duplicate" ? "duplicate" : ""}">⚑ ${escapeHtml(anomaly)}</span>` : '<span class="normal-chip">No flags</span>'
    : "";
  return `<tr>
    <td><div class="transaction-name"><span class="transaction-icon">${transactionIcon(transaction.category)}</span><span class="transaction-copy"><strong>${escapeHtml(transaction.description)}</strong><span>${transaction.type === "income" ? "Income" : "Expense"}</span></span></div></td>
    <td><span class="category-pill">${escapeHtml(transaction.category)}</span></td>
    <td>${formatDate(transaction.date)}</td>
    ${showAnomaly ? `<td>${anomalyCell}</td>` : `<td>${escapeHtml(transaction.type === "income" ? "Income" : "Expense")}</td>`}
    <td class="amount-cell ${transaction.type === "income" ? "type-income" : "type-expense"}">${amountPrefix}${formatCurrency(transaction.amount)}</td>
  </tr>`;
}

function transactionIcon(category) {
  const icons = {
    Food: '<svg viewBox="0 0 24 24"><path d="M6 3v7m4-7v7M6 7h4M8 10v11M17 3v18m0-18c2 2 3 5 3 8h-3"/></svg>',
    Travel: '<svg viewBox="0 0 24 24"><path d="m3 11 18-5-6 16-3-7-9-4Z"/><path d="m12 15 5-5"/></svg>',
    Bills: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/></svg>',
    Education: '<svg viewBox="0 0 24 24"><path d="m3 9 9-5 9 5-9 5-9-5Z"/><path d="M7 12v5c3 2 7 2 10 0v-5m4-3v6"/></svg>',
    Entertainment: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3V9Z"/></svg>',
    Shopping: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>',
    Income: '<svg viewBox="0 0 24 24"><path d="M12 19V5m0 0L6 11m6-6 6 6"/></svg>',
    Others: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>'
  };
  return icons[category] || icons.Others;
}

function detectAnomalies(transactions) {
  const result = new Map();
  const expenses = transactions.filter((transaction) => transaction.type === "expense").map((transaction) => transaction.amount).sort((a, b) => a - b);
  const median = expenses.length ? expenses[Math.floor((expenses.length - 1) / 2)] : 0;
  const seen = new Map();
  transactions.forEach((transaction) => {
    const duplicateKey = `${transaction.date}|${transaction.description.trim().toLowerCase()}|${transaction.amount.toFixed(2)}|${transaction.type}`;
    if (seen.has(duplicateKey)) {
      result.set(seen.get(duplicateKey), "Possible duplicate");
      result.set(transaction.id, "Possible duplicate");
    } else {
      seen.set(duplicateKey, transaction.id);
      if (transaction.type === "expense" && median > 0 && transaction.amount > median * 3) result.set(transaction.id, "Unusually high");
    }
  });
  return result;
}

function renderInsights() {
  const flagged = detectAnomalies(state.transactions);
  const totals = CATEGORIES.map((category) => ({ category, amount: sumTransactions("expense", category) })).filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount);
  if (totals.length) {
    elements["top-category-insight"].textContent = totals[0].category;
    elements["top-category-copy"].textContent = `${formatCurrency(totals[0].amount)} in recorded expenses`;
  } else {
    elements["top-category-insight"].textContent = "Not enough data";
    elements["top-category-copy"].textContent = "Import transactions to see your leading expense category.";
  }
  const income = sumTransactions("income");
  const expenses = sumTransactions("expense");
  elements["savings-rate-insight"].textContent = income ? `${Math.round(((income - expenses) / income) * 100)}%` : "—";
  elements["savings-rate-copy"].textContent = income ? `${formatCurrency(income - expenses)} net savings on ${formatCurrency(income)} income.` : "Import income transactions to calculate your savings rate.";
  elements["anomaly-insight"].textContent = flagged.size ? `${flagged.size} flagged` : "No flags";
  elements["anomaly-insight-copy"].textContent = flagged.size ? "Review high-value or repeated transactions." : "High-value and duplicate transactions are checked automatically.";
  elements["insights-breakdown"].innerHTML = totals.length ? totals.map((item) => {
    const share = expenses ? (item.amount / expenses) * 100 : 0;
    return `<div class="breakdown-item"><div class="breakdown-info"><span>${escapeHtml(item.category)}</span><strong>${formatCurrency(item.amount)} <span style="color:#9aa5b3;font-weight:400">(${Math.round(share)}%)</span></strong></div><div class="breakdown-track"><div class="breakdown-fill" style="width:${share}%"></div></div></div>`;
  }).join("") : '<div class="breakdown-placeholder">No expense data to break down yet.</div>';
}

function resetFilters() {
  state.search = "";
  state.dateFrom = "";
  state.dateTo = "";
  state.category = "";
  state.anomalyOnly = false;
  elements["transaction-search"].value = "";
  elements["date-from"].value = "";
  elements["date-to"].value = "";
  elements["category-filter"].value = "";
  elements["show-anomalies"].textContent = "Review flagged";
  renderTransactionTable();
}

function openBudgetDialog() {
  elements["budget-input"].value = state.budget || "";
  elements["budget-dialog"].hidden = false;
  elements["budget-input"].focus();
}

function saveBudgetFromDialog(event) {
  event.preventDefault();
  const value = Number(elements["budget-input"].value);
  if (!Number.isFinite(value) || value < 0) {
    showToast("Enter a valid budget amount of zero or more.", true);
    return;
  }
  state.budget = roundMoney(value);
  saveBudget();
  renderBudget();
  closeBudgetDialog();
  showToast(state.budget ? "Monthly budget updated." : "Monthly budget cleared.");
}

function clearBudget() {
  state.budget = 0;
  saveBudget();
  renderBudget();
  closeBudgetDialog();
  showToast("Monthly budget cleared.");
}

function closeBudgetDialog() {
  elements["budget-dialog"].hidden = true;
  elements["edit-budget"].focus();
}

function exportTransactions() {
  if (!state.transactions.length) {
    showToast("There are no transactions to export.", true);
    return;
  }
  const headers = ["Date", "Description", "Category", "Type", "Amount"];
  const lines = [headers, ...[...state.transactions].sort(sortByDateDescending).map((transaction) => [
    transaction.date,
    transaction.description,
    transaction.category,
    transaction.type,
    transaction.amount.toFixed(2)
  ])].map((row) => row.map(csvEscape).join(","));
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ledgerly-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Your transactions were exported.");
}

function csvEscape(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function navigateTo(page, updateHash = true) {
  const allowed = ["dashboard", "transactions", "insights", "profile"];
  const current = allowed.includes(page) ? page : "dashboard";
  document.querySelectorAll(".page-section").forEach((section) => section.classList.toggle("active", section.id === `page-${current}`));
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.page === current));
  elements["page-breadcrumb"].textContent = current === "dashboard" ? "Overview" : current[0].toUpperCase() + current.slice(1);
  if (updateHash && location.hash !== `#${current}`) history.replaceState(null, "", `#${current}`);
  closeMobileMenu();
  if (current === "dashboard") {
    Object.values(charts).forEach((chart) => chart.resize());
  }
}

function toggleMobileMenu() {
  elements["sidebar"].classList.toggle("open");
  elements["mobile-scrim"].classList.toggle("visible");
}

function closeMobileMenu() {
  elements["sidebar"].classList.remove("open");
  elements["mobile-scrim"].classList.remove("visible");
}

function sumTransactions(type, category) {
  return roundMoney(state.transactions.reduce((total, transaction) => {
    if (transaction.type !== type || (category && transaction.category !== category)) return total;
    return total + transaction.amount;
  }, 0));
}

function sortByDateDescending(first, second) {
  return second.date.localeCompare(first.date) || second.id.localeCompare(first.id);
}

function formatCurrency(value) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0);
}

function formatCompactCurrency(value) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 }).format(Number(value) || 0);
}

function formatAxisNumber(value) {
  const number = Number(value) || 0;
  if (Math.abs(number) >= 1000000) return `${(number / 1000000).toFixed(1)}m`;
  if (Math.abs(number) >= 1000) return `${(number / 1000).toFixed(1)}k`;
  return Number.isInteger(number) ? String(number) : number.toFixed(1);
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function setTodayLabel() {
  elements["today-label"].textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date()).toUpperCase();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

function showToast(message, isError = false) {
  const toast = elements.toast;
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3600);
}
