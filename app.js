const API_BASE = "https://api.nbrb.by/exrates";
const FEATURED_CODES = ["USD", "EUR", "RUB", "CNY", "PLN", "GBP"];
const CHART_CONFIG = {
  desktop: {
    width: 820,
    height: 340,
    padding: { top: 24, right: 24, bottom: 42, left: 64 },
    yTicks: 4,
    yLabelFontSize: 12,
    xLabelFontSize: 12,
    titleFontSize: 14,
    lineWidth: 4,
    pointRadius: 3.6,
    activePointRadius: 6,
    activePointStrokeWidth: 3,
    guideWidth: 1.5,
    labelOffset: 12,
    titleY: 18,
    xLabelY: 12,
    xLabelCount: 3,
  },
  tablet: {
    width: 820,
    height: 390,
    padding: { top: 28, right: 20, bottom: 50, left: 72 },
    yTicks: 4,
    yLabelFontSize: 14,
    xLabelFontSize: 13,
    titleFontSize: 16,
    lineWidth: 4.5,
    pointRadius: 4.4,
    activePointRadius: 7,
    activePointStrokeWidth: 3,
    guideWidth: 1.75,
    labelOffset: 14,
    titleY: 21,
    xLabelY: 16,
    xLabelCount: 3,
  },
  mobile: {
    width: 1120,
    height: 520,
    padding: { top: 28, right: 24, bottom: 54, left: 82 },
    yTicks: 4,
    yLabelFontSize: 14,
    xLabelFontSize: 14,
    titleFontSize: 16,
    lineWidth: 4,
    pointRadius: 3.2,
    activePointRadius: 5.6,
    activePointStrokeWidth: 2.8,
    guideWidth: 1.5,
    labelOffset: 14,
    titleY: 20,
    xLabelY: 14,
    xLabelCount: 4,
  },
};

const state = {
  currencies: [],
  rates: [],
  selectedDate: todayISO(),
  theme: localStorage.getItem("currency-theme") || "dark",
  chartPoints: [],
  chartScale: 1,
  chartCode: "",
  chartConfig: CHART_CONFIG.desktop,
};

const elements = {
  rateDate: document.querySelector("#rateDate"),
  reloadButton: document.querySelector("#reloadButton"),
  updateTime: document.querySelector("#updateTime"),
  dailyStatus: document.querySelector("#dailyStatus"),
  featuredRates: document.querySelector("#featuredRates"),
  ratesTable: document.querySelector("#ratesTable"),
  searchInput: document.querySelector("#searchInput"),
  amountInput: document.querySelector("#amountInput"),
  fromCurrency: document.querySelector("#fromCurrency"),
  toCurrency: document.querySelector("#toCurrency"),
  chartCurrency: document.querySelector("#chartCurrency"),
  conversionResult: document.querySelector("#conversionResult"),
  conversionHint: document.querySelector("#conversionHint"),
  swapButton: document.querySelector("#swapButton"),
  chartForm: document.querySelector("#chartForm"),
  chartStartDate: document.querySelector("#chartStartDate"),
  chartEndDate: document.querySelector("#chartEndDate"),
  chartSvg: document.querySelector("#chartSvg"),
  chartTooltip: document.querySelector("#chartTooltip"),
  chartStatus: document.querySelector("#chartStatus"),
  minRate: document.querySelector("#minRate"),
  avgRate: document.querySelector("#avgRate"),
  maxRate: document.querySelector("#maxRate"),
  featuredRateTemplate: document.querySelector("#featuredRateTemplate"),
  themeToggle: document.querySelector("#themeToggle"),
};

init();

function init() {
  applyTheme(state.theme);
  elements.rateDate.value = state.selectedDate;
  elements.chartEndDate.value = state.selectedDate;
  elements.chartStartDate.value = shiftDate(state.selectedDate, -30);

  elements.reloadButton.addEventListener("click", loadDailyData);
  elements.searchInput.addEventListener("input", renderRatesTable);
  elements.amountInput.addEventListener("input", updateConversion);
  elements.fromCurrency.addEventListener("change", updateConversion);
  elements.toCurrency.addEventListener("change", updateConversion);
  elements.swapButton.addEventListener("click", swapCurrencies);
  elements.chartForm.addEventListener("submit", handleChartSubmit);
  elements.chartCurrency.addEventListener("change", drawChartForSelection);
  elements.chartStartDate.addEventListener("change", drawChartForSelection);
  elements.chartEndDate.addEventListener("change", drawChartForSelection);
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.chartSvg.addEventListener("pointermove", handleChartPointerMove);
  elements.chartSvg.addEventListener("pointerdown", handleChartPointerMove);
  elements.chartSvg.addEventListener("pointerleave", hideChartTooltip);
  window.addEventListener("resize", handleViewportChange);

  loadDailyData();
}

async function loadDailyData() {
  state.selectedDate = elements.rateDate.value || todayISO();
  elements.dailyStatus.textContent = "\u041e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u0435...";
  elements.updateTime.textContent = "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430...";

  try {
    const [currencies, rates] = await Promise.all([
      fetchJson(`${API_BASE}/currencies`),
      fetchJson(`${API_BASE}/rates?ondate=${state.selectedDate}&periodicity=0`),
    ]);

    state.currencies = currencies
      .filter((item) => item.Cur_DateEnd === "2999-12-31T00:00:00")
      .sort((a, b) => a.Cur_Abbreviation.localeCompare(b.Cur_Abbreviation, "ru"));
    state.rates = rates.sort((a, b) => a.Cur_Abbreviation.localeCompare(b.Cur_Abbreviation, "ru"));

    populateCurrencySelectors();
    renderFeaturedRates();
    renderRatesTable();
    updateConversion();

    elements.dailyStatus.textContent = `${state.rates.length} \u0432\u0430\u043b\u044e\u0442`;
    elements.updateTime.textContent = formatHumanDate(state.selectedDate);

    if (!elements.chartCurrency.value) {
      elements.chartCurrency.value = "USD";
    }

    await drawChartForSelection();
  } catch (error) {
    console.error(error);
    elements.dailyStatus.textContent = "\u041e\u0448\u0438\u0431\u043a\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043a\u0438";
    elements.updateTime.textContent = "\u041d\u0435\u0442 \u0434\u0430\u043d\u043d\u044b\u0445";
    elements.conversionHint.textContent = "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u043f\u043e\u043b\u0443\u0447\u0438\u0442\u044c \u043a\u0443\u0440\u0441\u044b.";
    elements.chartStatus.textContent = "\u041e\u0448\u0438\u0431\u043a\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043a\u0438 \u0434\u0430\u043d\u043d\u044b\u0445 \u041d\u0411\u0420\u0411.";
    elements.featuredRates.innerHTML = '<p class="helper-text">\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u0434\u0430\u043d\u043d\u044b\u0435 \u041d\u0411\u0420\u0411. \u041f\u0440\u043e\u0432\u0435\u0440\u044c\u0442\u0435 \u0438\u043d\u0442\u0435\u0440\u043d\u0435\u0442-\u0441\u043e\u0435\u0434\u0438\u043d\u0435\u043d\u0438\u0435 \u0438 \u043f\u043e\u0432\u0442\u043e\u0440\u0438\u0442\u0435 \u043f\u043e\u043f\u044b\u0442\u043a\u0443.</p>';
    elements.ratesTable.innerHTML = "";
    clearChart();
    resetChartSummary();
  }
}

function populateCurrencySelectors() {
  const options = [
    '<option value="BYN">BYN \u00b7 \u0411\u0435\u043b\u043e\u0440\u0443\u0441\u0441\u043a\u0438\u0439 \u0440\u0443\u0431\u043b\u044c</option>',
    ...state.rates.map((rate) => {
      const label = `${rate.Cur_Abbreviation} \u00b7 ${rate.Cur_Name}`;
      return `<option value="${rate.Cur_Abbreviation}">${label}</option>`;
    }),
  ].join("");

  const currentFrom = elements.fromCurrency.value || "USD";
  const currentTo = elements.toCurrency.value || "BYN";
  const currentChart = elements.chartCurrency.value || "USD";

  elements.fromCurrency.innerHTML = options;
  elements.toCurrency.innerHTML = options;
  elements.chartCurrency.innerHTML = options.replace(
    'BYN \u00b7 \u0411\u0435\u043b\u043e\u0440\u0443\u0441\u0441\u043a\u0438\u0439 \u0440\u0443\u0431\u043b\u044c',
    'BYN \u00b7 \u0411\u0435\u043b\u043e\u0440\u0443\u0441\u0441\u043a\u0438\u0439 \u0440\u0443\u0431\u043b\u044c (\u0431\u0435\u0437 \u0433\u0440\u0430\u0444\u0438\u043a\u0430 API)'
  );

  elements.fromCurrency.value = hasCurrency(currentFrom) ? currentFrom : "USD";
  elements.toCurrency.value = hasCurrency(currentTo) ? currentTo : "BYN";
  elements.chartCurrency.value = hasCurrency(currentChart) ? currentChart : "USD";
}

function hasCurrency(code) {
  return code === "BYN" || state.rates.some((rate) => rate.Cur_Abbreviation === code);
}

function renderFeaturedRates() {
  elements.featuredRates.innerHTML = "";

  FEATURED_CODES
    .map((code) => state.rates.find((rate) => rate.Cur_Abbreviation === code))
    .filter(Boolean)
    .forEach((rate) => {
      const node = elements.featuredRateTemplate.content.firstElementChild.cloneNode(true);
      node.querySelector(".rate-card__code").textContent = rate.Cur_Abbreviation;
      node.querySelector(".rate-card__name").textContent = rate.Cur_Name;
      node.querySelector(".rate-card__value").textContent = `${formatNumber(rate.Cur_OfficialRate)} BYN`;
      node.querySelector(".rate-card__scale").textContent = `\u0417\u0430 ${rate.Cur_Scale} ${rate.Cur_Abbreviation}`;
      elements.featuredRates.appendChild(node);
    });
}

function renderRatesTable() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const rows = state.rates.filter((rate) => {
    if (!query) {
      return true;
    }

    return (
      rate.Cur_Abbreviation.toLowerCase().includes(query) ||
      rate.Cur_Name.toLowerCase().includes(query)
    );
  });

  elements.ratesTable.innerHTML = rows
    .map((rate) => {
      return `
        <tr>
          <td><strong>${rate.Cur_Abbreviation}</strong></td>
          <td>${rate.Cur_Name}</td>
          <td>${rate.Cur_Scale}</td>
          <td>${formatNumber(rate.Cur_OfficialRate)}</td>
        </tr>
      `;
    })
    .join("");
}

function updateConversion() {
  if (!state.rates.length) {
    return;
  }

  const amount = Number(elements.amountInput.value || 0);
  const fromCode = elements.fromCurrency.value;
  const toCode = elements.toCurrency.value;

  const result = convert(amount, fromCode, toCode);
  elements.conversionResult.textContent = `${formatNumber(result, 4)} ${toCode}`;

  const fromRate = getRateLabel(fromCode);
  const toRate = getRateLabel(toCode);
  elements.conversionHint.textContent = `${fromRate}. ${toRate}. \u041f\u0435\u0440\u0435\u0441\u0447\u0435\u0442 \u0438\u0434\u0435\u0442 \u0447\u0435\u0440\u0435\u0437 BYN \u043f\u043e \u043e\u0444\u0438\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u043c\u0443 \u043a\u0443\u0440\u0441\u0443 \u041d\u0411\u0420\u0411.`;
}

function convert(amount, fromCode, toCode) {
  if (!Number.isFinite(amount)) {
    return 0;
  }

  const amountInByn = fromCode === "BYN"
    ? amount
    : (amount / getRateByCode(fromCode).Cur_Scale) * getRateByCode(fromCode).Cur_OfficialRate;

  if (toCode === "BYN") {
    return amountInByn;
  }

  const targetRate = getRateByCode(toCode);
  return (amountInByn / targetRate.Cur_OfficialRate) * targetRate.Cur_Scale;
}

function getRateByCode(code) {
  return state.rates.find((rate) => rate.Cur_Abbreviation === code);
}

function getRateLabel(code) {
  if (code === "BYN") {
    return "1 BYN = 1 BYN";
  }

  const rate = getRateByCode(code);
  return `${rate.Cur_Scale} ${rate.Cur_Abbreviation} = ${formatNumber(rate.Cur_OfficialRate)} BYN`;
}

function swapCurrencies() {
  const currentFrom = elements.fromCurrency.value;
  elements.fromCurrency.value = elements.toCurrency.value;
  elements.toCurrency.value = currentFrom;
  updateConversion();
}

async function handleChartSubmit(event) {
  event.preventDefault();
  await drawChartForSelection();
}

async function drawChartForSelection() {
  const currencyCode = elements.chartCurrency.value;
  const startDate = elements.chartStartDate.value;
  const endDate = elements.chartEndDate.value;

  if (!currencyCode || currencyCode === "BYN") {
    elements.chartStatus.textContent = "\u0414\u043b\u044f \u0433\u0440\u0430\u0444\u0438\u043a\u0430 \u0432\u044b\u0431\u0435\u0440\u0438\u0442\u0435 \u0438\u043d\u043e\u0441\u0442\u0440\u0430\u043d\u043d\u0443\u044e \u0432\u0430\u043b\u044e\u0442\u0443.";
    clearChart();
    resetChartSummary();
    return;
  }

  if (!startDate || !endDate || startDate > endDate) {
    elements.chartStatus.textContent = "\u041f\u0440\u043e\u0432\u0435\u0440\u044c\u0442\u0435 \u0434\u0438\u0430\u043f\u0430\u0437\u043e\u043d \u0434\u0430\u0442.";
    clearChart();
    resetChartSummary();
    return;
  }

  const rangeDays = dayDiff(startDate, endDate);
  if (rangeDays > 365) {
    elements.chartStatus.textContent = "API \u041d\u0411\u0420\u0411 \u043e\u0442\u0434\u0430\u0435\u0442 \u0434\u0438\u043d\u0430\u043c\u0438\u043a\u0443 \u043d\u0435 \u0431\u043e\u043b\u0435\u0435 \u0447\u0435\u043c \u0437\u0430 365 \u0434\u043d\u0435\u0439.";
    clearChart();
    resetChartSummary();
    return;
  }

  const rate = getRateByCode(currencyCode);
  if (!rate) {
    return;
  }

  elements.chartStatus.textContent = "\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u0434\u0438\u043d\u0430\u043c\u0438\u043a\u0438...";

  try {
    const points = await fetchJson(
      `${API_BASE}/rates/dynamics/${rate.Cur_ID}?startdate=${startDate}&enddate=${endDate}`
    );

    if (!points.length) {
      elements.chartStatus.textContent = "\u041d\u0430 \u0432\u044b\u0431\u0440\u0430\u043d\u043d\u044b\u0439 \u043f\u0435\u0440\u0438\u043e\u0434 \u041d\u0411\u0420\u0411 \u043d\u0435 \u0432\u0435\u0440\u043d\u0443\u043b \u0434\u0430\u043d\u043d\u044b\u0435.";
      clearChart();
      resetChartSummary();
      return;
    }

    renderChart(points, currencyCode, rate.Cur_Scale);
    updateChartSummary(points);
    elements.chartStatus.textContent = `\u041f\u0435\u0440\u0438\u043e\u0434: ${formatHumanDate(startDate)} - ${formatHumanDate(endDate)}.`;
  } catch (error) {
    console.error(error);
    elements.chartStatus.textContent = "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u0434\u0438\u043d\u0430\u043c\u0438\u043a\u0443.";
    clearChart();
    resetChartSummary();
  }
}

function renderChart(points, currencyCode, scale) {
  state.chartPoints = points;
  state.chartScale = scale;
  state.chartCode = currencyCode;
  state.chartConfig = getChartConfig();

  const {
    width,
    height,
    padding,
    yTicks,
    yLabelFontSize,
    xLabelFontSize,
    titleFontSize,
    lineWidth,
    pointRadius,
    activePointRadius,
    activePointStrokeWidth,
    guideWidth,
    labelOffset,
    titleY,
    xLabelY,
    xLabelCount,
  } = state.chartConfig;
  const values = points.map((point) => point.Cur_OfficialRate);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const safeRange = maxValue - minValue || 1;

  const x = (index) => padding.left + (index / Math.max(points.length - 1, 1)) * (width - padding.left - padding.right);
  const y = (value) => height - padding.bottom - ((value - minValue) / safeRange) * (height - padding.top - padding.bottom);

  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${x(index).toFixed(2)} ${y(point.Cur_OfficialRate).toFixed(2)}`)
    .join(" ");

  const areaPath = `${path} L ${x(points.length - 1).toFixed(2)} ${height - padding.bottom} L ${x(0).toFixed(2)} ${height - padding.bottom} Z`;

  const grid = Array.from({ length: yTicks + 1 }, (_, tick) => {
    const value = minValue + (safeRange / yTicks) * tick;
    const position = y(value);
    return `
      <line x1="${padding.left}" y1="${position}" x2="${width - padding.right}" y2="${position}" stroke="var(--grid-line)" stroke-dasharray="4 6" />
      <text x="${padding.left - labelOffset}" y="${position + 5}" text-anchor="end" font-size="${yLabelFontSize}" font-weight="700" fill="var(--muted)">${formatNumber(value)}</text>
    `;
  }).join("");

  const labelIndexes = Array.from({ length: xLabelCount }, (_, index) => {
    if (xLabelCount === 1) {
      return points.length - 1;
    }

    return Math.round((index / (xLabelCount - 1)) * (points.length - 1));
  }).filter((value, index, arr) => arr.indexOf(value) === index);

  const xLabels = labelIndexes.map((index) => {
    return `
      <text x="${x(index)}" y="${height - xLabelY}" text-anchor="middle" font-size="${xLabelFontSize}" font-weight="700" fill="var(--muted)">
        ${formatShortDate(points[index].Date)}
      </text>
    `;
  }).join("");

  const pointsMarkup = points.map((point, index) => {
    const cx = x(index).toFixed(2);
    const cy = y(point.Cur_OfficialRate).toFixed(2);
    const title = `${formatShortDate(point.Date)}: ${formatNumber(point.Cur_OfficialRate)} BYN`;
    return `<circle cx="${cx}" cy="${cy}" r="${pointRadius}" fill="var(--primary)" data-point-index="${index}"><title>${title}</title></circle>`;
  }).join("");

  elements.chartSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  elements.chartSvg.innerHTML = `
    <defs>
      <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="var(--chart-fill-start)" />
        <stop offset="100%" stop-color="var(--chart-fill-end)" />
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="${width}" height="${height}" rx="22" fill="var(--surface-soft)"></rect>
    ${grid}
    <path d="${areaPath}" fill="url(#chartFill)"></path>
    <path d="${path}" fill="none" stroke="var(--primary)" stroke-width="${lineWidth}" stroke-linecap="round" stroke-linejoin="round"></path>
    <line id="chartGuide" x1="${padding.left}" y1="${padding.top}" x2="${padding.left}" y2="${height - padding.bottom}" stroke="var(--primary)" stroke-width="${guideWidth}" stroke-dasharray="4 5" opacity="0"></line>
    <circle id="chartActivePoint" cx="${padding.left}" cy="${height - padding.bottom}" r="${activePointRadius}" fill="var(--surface-strong)" stroke="var(--primary)" stroke-width="${activePointStrokeWidth}" opacity="0"></circle>
    ${pointsMarkup}
    ${xLabels}
    <text x="${padding.left}" y="${titleY}" font-size="${titleFontSize}" font-weight="700" fill="var(--text)">${currencyCode} \u00b7 \u0437\u0430 ${scale} \u0435\u0434.</text>
  `;
}

function clearChart() {
  elements.chartSvg.innerHTML = "";
  state.chartPoints = [];
  hideChartTooltip();
}

function updateChartSummary(points) {
  const values = points.map((point) => point.Cur_OfficialRate);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const avgValue = values.reduce((sum, value) => sum + value, 0) / values.length;

  elements.minRate.textContent = formatNumber(minValue);
  elements.avgRate.textContent = formatNumber(avgValue);
  elements.maxRate.textContent = formatNumber(maxValue);
}

function resetChartSummary() {
  elements.minRate.textContent = "-";
  elements.avgRate.textContent = "-";
  elements.maxRate.textContent = "-";
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

function todayISO() {
  return toIsoDate(new Date());
}

function shiftDate(dateString, days) {
  const date = new Date(dateString);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

function dayDiff(startDate, endDate) {
  const ms = new Date(endDate) - new Date(startDate);
  return Math.floor(ms / 86400000);
}

function formatNumber(value, digits = 4) {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatHumanDate(dateString) {
  return new Intl.DateTimeFormat("ru-RU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(dateString));
}

function formatShortDate(dateString) {
  return new Intl.DateTimeFormat("ru-RU", {
    month: "short",
    day: "numeric",
  }).format(new Date(dateString));
}

function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toggleTheme() {
  const theme = document.body.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(theme);
}

function applyTheme(theme) {
  state.theme = theme;
  document.body.dataset.theme = theme;
  elements.themeToggle.setAttribute("aria-checked", String(theme === "dark"));
  localStorage.setItem("currency-theme", theme);
}

function handleChartPointerMove(event) {
  if (!state.chartPoints.length) {
    return;
  }

  const svgRect = elements.chartSvg.getBoundingClientRect();
  const { width, height, padding } = state.chartConfig;
  const plotLeft = (padding.left / width) * svgRect.width;
  const plotRight = (padding.right / width) * svgRect.width;
  const plotWidth = svgRect.width - plotLeft - plotRight;
  const relativeX = clamp(event.clientX - svgRect.left - plotLeft, 0, plotWidth);
  const xRatio = plotWidth === 0 ? 0 : relativeX / plotWidth;
  const index = clamp(
    Math.round(xRatio * (state.chartPoints.length - 1)),
    0,
    state.chartPoints.length - 1
  );

  const point = state.chartPoints[index];
  const values = state.chartPoints.map((item) => item.Cur_OfficialRate);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const safeRange = maxValue - minValue || 1;
  const x = padding.left + (index / Math.max(state.chartPoints.length - 1, 1)) * (width - padding.left - padding.right);
  const y = height - padding.bottom - ((point.Cur_OfficialRate - minValue) / safeRange) * (height - padding.top - padding.bottom);

  const guide = document.querySelector("#chartGuide");
  const activePoint = document.querySelector("#chartActivePoint");
  if (guide && activePoint) {
    guide.setAttribute("x1", x.toFixed(2));
    guide.setAttribute("x2", x.toFixed(2));
    guide.setAttribute("opacity", "0.95");
    activePoint.setAttribute("cx", x.toFixed(2));
    activePoint.setAttribute("cy", y.toFixed(2));
    activePoint.setAttribute("opacity", "1");
  }

  elements.chartTooltip.hidden = false;
  elements.chartTooltip.innerHTML = `
    <strong>${formatNumber(point.Cur_OfficialRate)} BYN</strong>
    <span>${formatHumanDate(point.Date)}</span>
  `;

  const tooltipX = (x / width) * svgRect.width;
  const tooltipY = (y / height) * svgRect.height;
  elements.chartTooltip.style.left = `${tooltipX}px`;
  elements.chartTooltip.style.top = `${tooltipY}px`;
}

function getChartConfig() {
  const viewportWidth = window.innerWidth;

  if (viewportWidth <= 560) {
    return CHART_CONFIG.mobile;
  }

  if (viewportWidth <= 820) {
    return CHART_CONFIG.tablet;
  }

  return CHART_CONFIG.desktop;
}

function handleViewportChange() {
  const nextConfig = getChartConfig();
  const currentConfig = state.chartConfig;
  const changed =
    nextConfig.width !== currentConfig.width ||
    nextConfig.height !== currentConfig.height ||
    nextConfig.padding.left !== currentConfig.padding.left ||
    nextConfig.padding.right !== currentConfig.padding.right ||
    nextConfig.padding.top !== currentConfig.padding.top ||
    nextConfig.padding.bottom !== currentConfig.padding.bottom;

  if (!changed) {
    return;
  }

  state.chartConfig = nextConfig;
  if (state.chartPoints.length) {
    renderChart(state.chartPoints, state.chartCode, state.chartScale);
  }
}

function hideChartTooltip() {
  elements.chartTooltip.hidden = true;
  const guide = document.querySelector("#chartGuide");
  const activePoint = document.querySelector("#chartActivePoint");
  if (guide && activePoint) {
    guide.setAttribute("opacity", "0");
    activePoint.setAttribute("opacity", "0");
  }
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
