"use strict";

const SUPABASE_URL = "https://ppvkhjmagdjnecvrjtjv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_d7PYePHJjr8hEPZ9xb6ixw_jfdO_Xk_";

(() => {
  const supabaseClient = window.supabase?.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    { auth: { persistSession: true, autoRefreshToken: true } }
  );
  const MOODS = [
    { grade: 6, name: "Bliss", color: "#d4ad59", symbol: "✦", symbolColor: "#fffaf0" },
    { grade: 5, name: "Peace", color: "#81a47b", symbol: "◡", symbolColor: "#fff" },
    { grade: 4, name: "Neutral", color: "#a6b6ad", symbol: "—", symbolColor: "#fff" },
    { grade: 3, name: "Mood out", color: "#d57e72", symbol: "⌁", symbolColor: "#fff" },
    { grade: 2, name: "Suffering", color: "#b9514e", symbol: "·", symbolColor: "#fff" },
    { grade: 1, name: "Hell", color: "#642f3b", symbol: "✳", symbolColor: "#fff" }
  ];
  const METRICS = [
    { key: "grade", label: "Mood", color: "#657b62", min: 1, max: 6 },
    { key: "work", label: "Work intensity", color: "#d3a94d", min: 1, max: 5 },
    { key: "social", label: "Social intensity", color: "#668da0", min: 1, max: 5 },
    { key: "chakra", label: "Chakra struggle", color: "#ae6b79", min: 0, max: 1 },
    { key: "master", label: "Master presence", color: "#8e79a7", min: 1, max: 5 },
    { key: "satsang", label: "Satsang intensity", color: "#c78056", min: 1, max: 5 },
    { key: "sleep", label: "Hours of sleep", color: "#60989b", min: 3, max: 9 }
  ];
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const elements = {
    views: [...document.querySelectorAll(".view")],
    entryForm: document.querySelector("#entry-form"),
    entryDate: document.querySelector("#entry-date"),
    moodOptions: document.querySelector("#mood-options"),
    moodError: document.querySelector("#mood-error"),
    saveLabel: document.querySelector("#save-button-label"),
    logDayButton: document.querySelector("#log-day-button"),
    logButtonLabel: document.querySelector("#log-button-label"),
    logButtonDate: document.querySelector("#log-button-date"),
    todayLabel: document.querySelector("#today-label"),
    entryCount: document.querySelector("#entry-count"),
    recentMoods: document.querySelector("#recent-moods"),
    recentLabel: document.querySelector("#recent-label"),
    periodLabel: document.querySelector("#period-label"),
    calendarHeading: document.querySelector("#calendar-heading"),
    calendarEntryCount: document.querySelector("#calendar-entry-count"),
    calendarContent: document.querySelector("#calendar-content"),
    moodLegend: document.querySelector("#mood-legend"),
    dataSummary: document.querySelector("#data-summary"),
    backupStatus: document.querySelector("#backup-status"),
    importFile: document.querySelector("#import-file"),
    metricOptions: document.querySelector("#metric-options"),
    analysisPeriodLabel: document.querySelector("#analysis-period-label"),
    analysisChart: document.querySelector("#analysis-chart"),
    chartWrap: document.querySelector("#chart-wrap"),
    chartHeading: document.querySelector("#chart-heading"),
    chartEntryCount: document.querySelector("#chart-entry-count"),
    chartLegend: document.querySelector("#chart-legend"),
    analysisStats: document.querySelector("#analysis-stats"),
    appStatus: document.querySelector("#app-status"),
    appRoot: document.querySelector("#app-root"),
    authScreen: document.querySelector("#auth-screen"),
    authForm: document.querySelector("#auth-form"),
    authEmail: document.querySelector("#auth-email"),
    authPassword: document.querySelector("#auth-password"),
    authSubmit: document.querySelector("#auth-submit"),
    authSwitch: document.querySelector("#auth-switch"),
    authSwitchCopy: document.querySelector("#auth-switch-copy"),
    authStatus: document.querySelector("#auth-status"),
    forgotPassword: document.querySelector("#forgot-password"),
    pinScreen: document.querySelector("#pin-screen"),
    pinForm: document.querySelector("#pin-form"),
    pinEntry: document.querySelector("#pin-entry"),
    pinPad: document.querySelector("#pin-pad"),
    pinStatus: document.querySelector("#pin-status"),
    forgotPin: document.querySelector("#forgot-pin"),
    pinSetupScreen: document.querySelector("#pin-setup-screen"),
    pinSetupForm: document.querySelector("#pin-setup-form"),
    pinNew: document.querySelector("#pin-new"),
    pinConfirm: document.querySelector("#pin-confirm"),
    pinSetupStatus: document.querySelector("#pin-setup-status"),
    recoveryScreen: document.querySelector("#recovery-screen"),
    recoveryForm: document.querySelector("#recovery-form"),
    recoveryPassword: document.querySelector("#recovery-password"),
    recoveryPin: document.querySelector("#recovery-pin"),
    recoveryPinConfirm: document.querySelector("#recovery-pin-confirm"),
    recoveryStatus: document.querySelector("#recovery-status"),
    logoutButton: document.querySelector("#logout-button"),
    lockedLogout: document.querySelector("#locked-logout")
  };

  let entries = {};
  let currentUser = null;
  let authMode = "login";
  let recoveryActive = false;
  let selectedGrade = null;
  let calendarMode = "month";
  let calendarAnchor = startOfMonth(dayForEntry());
  let analysisMode = "month";
  let analysisAnchor = startOfMonth(dayForEntry());
  let deferredInstallPrompt = null;

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDateKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function dayForEntry(now = new Date()) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    if (now.getHours() < 2) date.setDate(date.getDate() - 1);
    return date;
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1, 12);
  }

  function formatDate(date, options = { month: "long", day: "numeric", year: "numeric" }) {
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }

  function moodForGrade(grade) {
    return MOODS.find((mood) => mood.grade === Number(grade));
  }

  function sanitizeEntries(input) {
    const cleaned = {};
    for (const [date, source] of Object.entries(input)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !source || typeof source !== "object") continue;
      const grade = Number(source.grade);
      if (!moodForGrade(grade)) continue;
      const record = { grade };
      for (const key of ["work", "social", "master", "satsang"]) {
        if (source[key] !== "" && source[key] !== null && source[key] !== undefined) {
          const value = Number(source[key]);
          if (Number.isInteger(value) && value >= 1 && value <= 5) record[key] = value;
        }
      }
      if (source.sleep !== "" && source.sleep !== null && source.sleep !== undefined) {
        const sleep = Number(source.sleep);
        if (Number.isFinite(sleep) && sleep >= 0 && sleep <= 24) record.sleep = sleep;
      }
      if (source.chakra === "yes" || source.chakra === "no") record.chakra = source.chakra;
      if (typeof source.comment === "string") record.comment = source.comment.slice(0, 1000);
      if (typeof source.updatedAt === "string") record.updatedAt = source.updatedAt;
      cleaned[date] = record;
    }
    return cleaned;
  }

  function entryFromRow(row) {
    const record = {
      grade: Number(row.mood),
      updatedAt: row.updated_at
    };
    for (const [source, target] of [
      ["work_intensity", "work"],
      ["social_intensity", "social"],
      ["master_presence", "master"],
      ["satsang_intensity", "satsang"],
      ["sleep_hours", "sleep"],
      ["chakra_struggle", "chakra"],
      ["journal_details", "comment"]
    ]) {
      if (row[source] !== null && row[source] !== undefined) record[target] = row[source];
    }
    return record;
  }

  function entryToRow(date, record) {
    return {
      user_id: currentUser.id,
      entry_date: date,
      mood: record.grade,
      work_intensity: record.work ?? null,
      social_intensity: record.social ?? null,
      chakra_struggle: record.chakra ?? null,
      master_presence: record.master ?? null,
      satsang_intensity: record.satsang ?? null,
      sleep_hours: record.sleep ?? null,
      journal_details: record.comment ?? null,
      updated_at: record.updatedAt || new Date().toISOString()
    };
  }

  async function loadCloudEntries() {
    const { data, error } = await supabaseClient
      .from("entries")
      .select("entry_date,mood,work_intensity,social_intensity,chakra_struggle,master_presence,satsang_intensity,sleep_hours,journal_details,updated_at")
      .eq("user_id", currentUser.id);
    if (error) throw error;
    entries = Object.fromEntries(data.map((row) => [row.entry_date, entryFromRow(row)]));
    renderHome();
    renderData();
  }

  async function saveCloudEntries(records) {
    const rows = Object.entries(records).map(([date, record]) => entryToRow(date, record));
    if (!rows.length) return;
    const { error } = await supabaseClient.from("entries").upsert(rows, { onConflict: "user_id,entry_date" });
    if (error) throw error;
    for (const [date, record] of Object.entries(records)) entries[date] = record;
    renderHome();
    renderData();
    renderAnalysis();
  }

  function setStatus(message, isError = false) {
    elements.backupStatus.textContent = message;
    elements.backupStatus.style.color = isError ? "#a74742" : "";
    elements.appStatus.textContent = message;
    elements.appStatus.dataset.error = String(isError);
    elements.appStatus.hidden = !message;
  }

  function openView(name) {
    for (const view of elements.views) {
      const active = view.id === `${name}-view`;
      view.hidden = !active;
      view.classList.toggle("active", active);
    }
    if (name === "home") renderHome();
    if (name === "data") renderData();
    if (name === "analysis") renderAnalysis();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderMoodOptions() {
    elements.moodOptions.replaceChildren();
    for (const mood of MOODS) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mood-choice";
      button.dataset.grade = String(mood.grade);
      button.setAttribute("aria-pressed", String(selectedGrade === mood.grade));
      button.setAttribute("aria-label", `${mood.grade}, ${mood.name}`);
      button.style.setProperty("--mood-color", mood.color);
      button.style.setProperty("--symbol-color", mood.symbolColor);
      button.innerHTML = `<span class="mood-symbol" aria-hidden="true">${mood.symbol}</span><span class="mood-name">${mood.name}</span><span class="mood-grade">${mood.grade} / 6</span>`;
      button.addEventListener("click", () => {
        selectedGrade = mood.grade;
        elements.moodError.hidden = true;
        renderMoodOptions();
      });
      elements.moodOptions.append(button);
    }
  }

  function populateForm(date) {
    const key = localDateKey(date);
    const saved = entries[key];
    elements.entryDate.value = key;
    selectedGrade = saved?.grade ?? null;
    elements.saveLabel.textContent = saved ? "Update entry" : "Save entry";
    elements.moodError.hidden = true;
    elements.entryForm.reset();
    elements.entryDate.value = key;
    if (saved) {
      for (const name of ["work", "social", "chakra", "master", "satsang", "sleep", "comment"]) {
        const field = elements.entryForm.elements.namedItem(name);
        if (field && saved[name] !== undefined) field.value = String(saved[name]);
      }
      const hasDetails = ["work", "social", "chakra", "master", "satsang", "sleep", "comment"].some((keyName) => saved[keyName] !== undefined);
      document.querySelector("#details-card").open = hasDetails;
    } else {
      document.querySelector("#details-card").open = false;
    }
    renderMoodOptions();
  }

  function renderHome() {
    const today = dayForEntry();
    const key = localDateKey(today);
    const saved = entries[key];
    elements.todayLabel.textContent = formatDate(today, { weekday: "long", month: "long", day: "numeric" }).toUpperCase();
    elements.logButtonLabel.textContent = saved ? "Update today’s entry" : "Log the day";
    elements.logButtonDate.textContent = saved ? "You’ve checked in today" : formatDate(today, { month: "long", day: "numeric" });
    elements.entryCount.innerHTML = `${Object.keys(entries).length}<span> ${Object.keys(entries).length === 1 ? "day" : "days"}</span>`;
    elements.recentMoods.replaceChildren();
    const recent = Object.entries(entries).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14);
    for (const [date, record] of recent) {
      const mood = moodForGrade(record.grade);
      const dot = document.createElement("span");
      dot.className = "recent-dot";
      dot.style.backgroundColor = mood.color;
      dot.title = `${formatDate(parseDateKey(date))} · ${mood.name}`;
      elements.recentMoods.append(dot);
    }
    elements.recentLabel.textContent = recent.length ? `${recent.length === 1 ? "Your latest check-in" : `${recent.length} recent check-ins`} · ${recent[0][0] === key ? "including today" : formatDate(parseDateKey(recent[0][0]), { month: "short", day: "numeric" })}` : "Your first check-in is waiting.";
  }

  function renderLegend() {
    elements.moodLegend.replaceChildren();
    for (const mood of [...MOODS].reverse()) {
      const item = document.createElement("span");
      item.className = "legend-item";
      item.innerHTML = `<span class="legend-swatch" style="--mood-color:${mood.color}"></span>${mood.grade} ${mood.name}`;
      elements.moodLegend.append(item);
    }
  }

  function renderData() {
    elements.periodLabel.textContent = calendarMode === "month"
      ? formatDate(calendarAnchor, { month: "long", year: "numeric" })
      : String(calendarAnchor.getFullYear());
    elements.calendarHeading.textContent = calendarMode === "month"
      ? formatDate(calendarAnchor, { month: "long", year: "numeric" })
      : `Your ${calendarAnchor.getFullYear()} at a glance`;
    const matching = Object.entries(entries).filter(([date]) => calendarMode === "month"
      ? date.startsWith(`${calendarAnchor.getFullYear()}-${String(calendarAnchor.getMonth() + 1).padStart(2, "0")}`)
      : date.startsWith(`${calendarAnchor.getFullYear()}-`));
    elements.calendarEntryCount.textContent = `${matching.length} ${matching.length === 1 ? "entry" : "entries"}`;
    const periodRecords = matching.map(([, record]) => record);
    const avgMood = periodRecords.length ? periodRecords.reduce((sum, item) => sum + item.grade, 0) / periodRecords.length : null;
    const sleepRecords = periodRecords.filter((item) => Number.isFinite(item.sleep));
    const avgSleep = sleepRecords.length ? sleepRecords.reduce((sum, item) => sum + item.sleep, 0) / sleepRecords.length : null;
    elements.dataSummary.innerHTML = `<span class="summary-chip"><strong>${matching.length}</strong> ${matching.length === 1 ? "day logged" : "days logged"}</span><span class="summary-chip"><strong>${avgMood === null ? "—" : avgMood.toFixed(1)}</strong> average mood</span><span class="summary-chip"><strong>${avgSleep === null ? "—" : `${avgSleep.toFixed(1)}h`}</strong> average sleep</span>`;
    renderCalendar();
    renderLegend();
  }

  function createDayButton(date, entry, compact = false) {
    const day = document.createElement(compact ? "button" : "button");
    day.type = "button";
    day.className = compact ? "heat-cell" : "day-cell";
    const key = localDateKey(date);
    day.setAttribute("aria-label", entry
      ? `${formatDate(date)}, ${moodForGrade(entry.grade).name}${compact ? "" : `, grade ${entry.grade}`}`
      : `${formatDate(date)}, no entry`);
    if (!compact) day.textContent = String(date.getDate());
    if (entry) {
      const mood = moodForGrade(entry.grade);
      day.classList.add("logged");
      day.style.setProperty("--day-color", mood.color);
      day.style.setProperty("--day-text", entry.grade === 1 || entry.grade === 2 ? "#fff" : "#26342b");
      day.title = `${formatDate(date)} · ${mood.name}`;
    }
    if (key === localDateKey(new Date())) day.classList.add("today");
    day.addEventListener("click", () => {
      populateForm(date);
      openView("log");
    });
    return day;
  }

  function renderCalendar() {
    elements.calendarContent.replaceChildren();
    if (calendarMode === "month") {
      const grid = document.createElement("div");
      grid.className = "month-calendar";
      for (const day of WEEKDAYS) {
        const label = document.createElement("span");
        label.className = "weekday";
        label.textContent = day;
        grid.append(label);
      }
      const year = calendarAnchor.getFullYear();
      const month = calendarAnchor.getMonth();
      const firstOffset = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let index = 0; index < firstOffset; index += 1) {
        const blank = document.createElement("span");
        blank.className = "day-cell empty";
        blank.setAttribute("aria-hidden", "true");
        grid.append(blank);
      }
      for (let day = 1; day <= daysInMonth; day += 1) {
        const date = new Date(year, month, day, 12);
        grid.append(createDayButton(date, entries[localDateKey(date)]));
      }
      elements.calendarContent.append(grid);
      return;
    }

    const grid = document.createElement("div");
    grid.className = "year-calendar";
    const year = calendarAnchor.getFullYear();
    for (let month = 0; month < 12; month += 1) {
      const monthWrap = document.createElement("div");
      monthWrap.className = "mini-month";
      const title = document.createElement("p");
      title.className = "mini-month-title";
      title.textContent = MONTHS_SHORT[month];
      const monthGrid = document.createElement("div");
      monthGrid.className = "mini-month-grid";
      const offset = new Date(year, month, 1).getDay();
      for (let i = 0; i < offset; i += 1) {
        const blank = document.createElement("span");
        blank.className = "heat-cell";
        blank.style.visibility = "hidden";
        monthGrid.append(blank);
      }
      const days = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= days; day += 1) {
        const date = new Date(year, month, day, 12);
        monthGrid.append(createDayButton(date, entries[localDateKey(date)], true));
      }
      monthWrap.append(title, monthGrid);
      grid.append(monthWrap);
    }
    elements.calendarContent.append(grid);
  }

  function setCalendarMode(mode) {
    calendarMode = mode;
    document.querySelectorAll("[data-calendar-mode]").forEach((button) => {
      const active = button.dataset.calendarMode === mode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderData();
  }

  function stepPeriod(anchor, mode, amount) {
    if (mode === "month") anchor.setMonth(anchor.getMonth() + amount);
    else anchor.setFullYear(anchor.getFullYear() + amount);
    return anchor;
  }

  function renderMetricOptions() {
    elements.metricOptions.replaceChildren();
    for (const metric of METRICS) {
      const label = document.createElement("label");
      label.className = "metric-option";
      label.style.setProperty("--metric-color", metric.color);
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = metric.key;
      checkbox.checked = ["grade", "master", "sleep"].includes(metric.key);
      checkbox.addEventListener("change", renderAnalysis);
      const text = document.createElement("span");
      text.textContent = metric.label;
      label.append(checkbox, text);
      elements.metricOptions.append(label);
    }
  }

  function metricValue(record, key) {
    if (!record) return null;
    if (key === "chakra") return record.chakra === "yes" ? 1 : record.chakra === "no" ? 0 : null;
    const value = record[key];
    return Number.isFinite(value) ? value : null;
  }

  function normalizeValue(metric, value) {
    return ((value - metric.min) / (metric.max - metric.min)) * 6;
  }

  function getAnalysisPoints() {
    const year = analysisAnchor.getFullYear();
    if (analysisMode === "year") {
      return MONTHS_SHORT.map((label, month) => {
        const records = Object.entries(entries)
          .filter(([date]) => date.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`))
          .map(([, record]) => record);
        return { label, records, title: `${label} ${year}` };
      });
    }
    const month = analysisAnchor.getMonth();
    const count = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(year, month, index + 1, 12);
      const key = localDateKey(date);
      return { label: String(index + 1), records: entries[key] ? [entries[key]] : [], title: formatDate(date, { month: "short", day: "numeric" }) };
    });
  }

  function averageFor(records, metric) {
    const values = records.map((record) => metricValue(record, metric.key)).filter((value) => value !== null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function createSvgElement(tag, attributes = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    return node;
  }

  function drawChart(points, selectedMetrics) {
    const svg = elements.analysisChart;
    svg.replaceChildren();
    const populated = selectedMetrics.some((metric) => points.some((point) => averageFor(point.records, metric) !== null));
    if (!populated) {
      elements.chartWrap.innerHTML = '<div class="chart-empty">Nothing to compare just yet.<br>Save a few entries with the details you want to explore.</div>';
      return;
    }
    if (!svg.isConnected) {
      elements.chartWrap.replaceChildren(svg);
      svg.replaceChildren();
    }
    const width = Math.max(360, Math.floor(elements.chartWrap.clientWidth));
    const height = 220;
    const margin = { top: 17, right: 12, bottom: 30, left: 34 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;
    const x = (index) => margin.left + (points.length <= 1 ? chartWidth / 2 : (index / (points.length - 1)) * chartWidth);
    const y = (value) => margin.top + (1 - value / 6) * chartHeight;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("aria-label", `${selectedMetrics.map((metric) => metric.label).join(", ")} across ${analysisMode === "month" ? "days" : "months"}`);
    for (let tick = 0; tick <= 4; tick += 1) {
      const value = tick * 1.5;
      const lineY = y(value);
      svg.append(createSvgElement("line", { x1: margin.left, y1: lineY, x2: width - margin.right, y2: lineY, stroke: "#eceee6", "stroke-width": 1 }));
      const tickLabel = createSvgElement("text", { x: margin.left - 8, y: lineY + 3, fill: "#a0a59b", "font-size": 8, "text-anchor": "end" });
      tickLabel.textContent = String(Math.round(value));
      svg.append(tickLabel);
    }
    const step = points.length > 30 ? 5 : points.length > 12 ? 2 : 1;
    points.forEach((point, index) => {
      const isLast = index === points.length - 1;
      if (index % step !== 0 && !isLast) return;
      const label = createSvgElement("text", { x: x(index), y: height - 8, fill: "#92988e", "font-size": 8, "text-anchor": "middle" });
      label.textContent = point.label;
      svg.append(label);
    });

    for (const metric of selectedMetrics) {
      let segment = [];
      const drawSegment = () => {
        if (segment.length > 1) {
          const polyline = createSvgElement("polyline", {
            points: segment.map((point) => `${point.x},${point.y}`).join(" "),
            fill: "none", stroke: metric.color, "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round"
          });
          svg.append(polyline);
        }
        for (const point of segment) {
          const circle = createSvgElement("circle", { cx: point.x, cy: point.y, r: 3, fill: "#fffefa", stroke: metric.color, "stroke-width": 2 });
          const title = createSvgElement("title");
          title.textContent = `${point.title} · ${metric.label}: ${point.raw}`;
          circle.append(title);
          svg.append(circle);
        }
        segment = [];
      };
      points.forEach((point, index) => {
        const average = averageFor(point.records, metric);
        if (average === null) {
          drawSegment();
          return;
        }
        const raw = metric.key === "chakra"
          ? (average === 1 ? "Yes" : average === 0 ? "No" : `${Math.round(average * 100)}%`)
          : metric.key === "sleep" ? `${average.toFixed(1)}h` : average.toFixed(1);
        segment.push({ x: x(index), y: y(normalizeValue(metric, average)), title: point.title, raw });
      });
      drawSegment();
    }
  }

  function renderAnalysis() {
    const label = analysisMode === "month"
      ? formatDate(analysisAnchor, { month: "long", year: "numeric" })
      : String(analysisAnchor.getFullYear());
    elements.analysisPeriodLabel.textContent = label;
    elements.chartHeading.textContent = analysisMode === "month" ? `Day by day · ${label}` : `Month by month · ${label}`;
    const points = getAnalysisPoints();
    const selectedMetrics = [...elements.metricOptions.querySelectorAll("input:checked")]
      .map((checkbox) => METRICS.find((metric) => metric.key === checkbox.value))
      .filter(Boolean);
    const periodRecords = points.flatMap((point) => point.records);
    elements.chartEntryCount.textContent = `${periodRecords.length} ${periodRecords.length === 1 ? "entry" : "entries"}`;
    elements.chartLegend.replaceChildren();
    for (const metric of selectedMetrics) {
      const item = document.createElement("span");
      item.className = "chart-legend-item";
      item.style.setProperty("--metric-color", metric.color);
      item.innerHTML = `<span class="chart-legend-swatch"></span>${metric.label}`;
      elements.chartLegend.append(item);
    }
    elements.analysisStats.replaceChildren();
    const moodAverage = averageFor(periodRecords, METRICS[0]);
    const sleepAverage = averageFor(periodRecords, METRICS[6]);
    const stats = [
      [String(periodRecords.length), periodRecords.length === 1 ? "day logged" : "days logged"],
      [moodAverage === null ? "—" : moodAverage.toFixed(1), "average mood"],
      [sleepAverage === null ? "—" : `${sleepAverage.toFixed(1)}h`, "average sleep"]
    ];
    for (const [value, labelText] of stats) {
      const chip = document.createElement("span");
      chip.className = "summary-chip";
      chip.innerHTML = `<strong>${value}</strong> ${labelText}`;
      elements.analysisStats.append(chip);
    }
    if (elements.chartWrap.querySelector(".chart-empty")) {
      elements.chartWrap.replaceChildren(elements.analysisChart);
    }
    drawChart(points, selectedMetrics);
  }

  function showAccessScreen(screen) {
    for (const candidate of [
      elements.authScreen,
      elements.pinScreen,
      elements.pinSetupScreen,
      elements.recoveryScreen
    ]) candidate.hidden = candidate !== screen;
    elements.appRoot.hidden = Boolean(screen);
  }

  function setAccessStatus(element, message, isError = false) {
    element.textContent = message;
    element.dataset.error = String(isError);
  }

  function validPin(pin) {
    return /^\d{4,6}$/.test(pin);
  }

  async function hashPin(pin, userId) {
    const bytes = new TextEncoder().encode(`${userId}:${pin}`);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function readProfile(userId) {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id,pin_hash")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function savePin(pin) {
    const pinHash = await hashPin(pin, currentUser.id);
    const { error } = await supabaseClient.from("profiles").upsert({
      id: currentUser.id,
      pin_hash: pinHash,
      updated_at: new Date().toISOString()
    });
    if (error) throw error;
  }

  async function showSessionGate(user) {
    currentUser = user;
    elements.authEmail.value = user.email || "";
    elements.pinEntry.value = "";
    setAccessStatus(elements.pinStatus, "");
    try {
      const profile = await readProfile(user.id);
      if (!profile?.pin_hash) {
        showAccessScreen(elements.pinSetupScreen);
        elements.pinNew.focus();
        return;
      }
      showAccessScreen(elements.pinScreen);
      elements.pinEntry.focus();
    } catch (error) {
      showAccessScreen(elements.pinScreen);
      setAccessStatus(elements.pinStatus, `Your security settings could not be loaded: ${error.message}`, true);
    }
  }

  async function unlockJournal() {
    await loadCloudEntries();
    showAccessScreen(null);
    elements.pinEntry.value = "";
    openView("home");
  }

  async function sendPasswordReset(email, statusElement) {
    const address = email.trim();
    if (!address) {
      setAccessStatus(statusElement, "Enter your account email first.", true);
      elements.authEmail.focus();
      return;
    }
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabaseClient.auth.resetPasswordForEmail(address, { redirectTo });
    if (error) throw error;
    setAccessStatus(statusElement, "If an account exists for that email, a recovery link is on its way.");
  }

  function setAuthMode(mode) {
    authMode = mode;
    const signingUp = mode === "signup";
    elements.authSubmit.textContent = signingUp ? "Create account" : "Log in";
    elements.authPassword.autocomplete = signingUp ? "new-password" : "current-password";
    elements.authPassword.minLength = signingUp ? 8 : 1;
    elements.authSwitchCopy.textContent = signingUp ? "Already have an account?" : "New to Spirits?";
    elements.authSwitch.textContent = signingUp ? "Log in" : "Create an account";
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAccessStatus(elements.authStatus, "");
    const email = elements.authEmail.value.trim();
    const password = elements.authPassword.value;
    try {
      const response = authMode === "signup"
        ? await supabaseClient.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` }
        })
        : await supabaseClient.auth.signInWithPassword({ email, password });
      if (response.error) throw response.error;
      if (response.data.session && response.data.user) {
        await showSessionGate(response.data.user);
      } else {
        setAccessStatus(elements.authStatus, "Check your email to confirm your account, then log in to create your PIN.");
        setAuthMode("login");
      }
    } catch (error) {
      setAccessStatus(elements.authStatus, error.message, true);
    }
  }

  async function handlePinSubmit(event) {
    event.preventDefault();
    const pin = elements.pinEntry.value;
    if (!validPin(pin)) {
      setAccessStatus(elements.pinStatus, "Enter a PIN with 4–6 digits.", true);
      return;
    }
    setAccessStatus(elements.pinStatus, "");
    try {
      const profile = await readProfile(currentUser.id);
      if (!profile?.pin_hash || await hashPin(pin, currentUser.id) !== profile.pin_hash) {
        elements.pinEntry.value = "";
        setAccessStatus(elements.pinStatus, "That PIN does not match. Try again.", true);
        elements.pinEntry.focus();
        return;
      }
      await unlockJournal();
    } catch (error) {
      setAccessStatus(elements.pinStatus, `Your journal could not be unlocked: ${error.message}`, true);
    }
  }

  async function handlePinSetup(event) {
    event.preventDefault();
    const pin = elements.pinNew.value;
    if (!validPin(pin)) {
      setAccessStatus(elements.pinSetupStatus, "Choose a PIN with 4–6 digits.", true);
      return;
    }
    if (pin !== elements.pinConfirm.value) {
      setAccessStatus(elements.pinSetupStatus, "Those PINs do not match. Please try again.", true);
      elements.pinConfirm.focus();
      return;
    }
    setAccessStatus(elements.pinSetupStatus, "");
    try {
      await savePin(pin);
    } catch (error) {
      setAccessStatus(elements.pinSetupStatus, `Your PIN could not be saved: ${error.message}`, true);
      return;
    }
    try {
      await unlockJournal();
    } catch (error) {
      showAccessScreen(elements.pinScreen);
      setAccessStatus(elements.pinStatus, `Your PIN is saved, but your journal could not be loaded: ${error.message}`, true);
    }
  }

  async function handleRecovery(event) {
    event.preventDefault();
    const pin = elements.recoveryPin.value;
    if (!validPin(pin)) {
      setAccessStatus(elements.recoveryStatus, "Choose a PIN with 4–6 digits.", true);
      return;
    }
    if (pin !== elements.recoveryPinConfirm.value) {
      setAccessStatus(elements.recoveryStatus, "Those PINs do not match. Please try again.", true);
      elements.recoveryPinConfirm.focus();
      return;
    }
    setAccessStatus(elements.recoveryStatus, "");
    try {
      const { error } = await supabaseClient.auth.updateUser({ password: elements.recoveryPassword.value });
      if (error) throw error;
      const { data, error: userError } = await supabaseClient.auth.getUser();
      if (userError) throw userError;
      currentUser = data.user;
      await savePin(pin);
      recoveryActive = false;
    } catch (error) {
      setAccessStatus(elements.recoveryStatus, `Your account could not be updated: ${error.message}`, true);
      return;
    }
    try {
      await unlockJournal();
    } catch (error) {
      showAccessScreen(elements.pinScreen);
      setAccessStatus(elements.pinStatus, `Your password and PIN are updated, but your journal could not be loaded: ${error.message}`, true);
    }
  }

  async function logout() {
    if (!supabaseClient) return;
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      if (elements.appRoot.hidden) setAccessStatus(elements.pinStatus, `Log out failed: ${error.message}`, true);
      else setStatus(`Log out failed: ${error.message}`, true);
      return;
    }
    currentUser = null;
    entries = {};
    showAccessScreen(elements.authScreen);
  }

  function renderPinPad() {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "backspace"];
    elements.pinPad.replaceChildren();
    for (const key of keys) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pin-key";
      button.textContent = key === "clear" ? "Clear" : key === "backspace" ? "⌫" : key;
      button.setAttribute("aria-label", key === "clear" ? "Clear PIN" : key === "backspace" ? "Delete last digit" : key);
      button.addEventListener("click", () => {
        if (key === "clear") elements.pinEntry.value = "";
        else if (key === "backspace") elements.pinEntry.value = elements.pinEntry.value.slice(0, -1);
        else if (elements.pinEntry.value.length < 6) elements.pinEntry.value += key;
        elements.pinEntry.focus();
      });
      elements.pinPad.append(button);
    }
  }

  function exportBackup() {
    const backup = {
      format: "spirits-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      entries
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spirits-backup-${localDateKey(new Date())}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatus("Backup downloaded. Keep it somewhere safe.");
  }

  async function importBackup(file) {
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (error) {
      setStatus(`That file is not valid JSON: ${error.message}`, true);
      return;
    }
    if (!parsed || parsed.format !== "spirits-backup" || parsed.version !== 1 || !parsed.entries || typeof parsed.entries !== "object" || Array.isArray(parsed.entries)) {
      setStatus("This file is not a supported Spirits backup.", true);
      return;
    }
    const imported = sanitizeEntries(parsed.entries);
    const importedCount = Object.keys(imported).length;
    if (!importedCount) {
      setStatus("No valid daily entries were found in that backup.", true);
      return;
    }
    const shouldImport = window.confirm(`Import ${importedCount} ${importedCount === 1 ? "entry" : "entries"}? Dates in the backup will replace matching dates here. Other entries will be kept.`);
    if (!shouldImport) return;
    try {
      await saveCloudEntries(imported);
      setStatus(`${importedCount} ${importedCount === 1 ? "entry" : "entries"} imported. Your journal is up to date.`);
    } catch (error) {
      setStatus(`Your backup could not be synced: ${error.message}`, true);
    }
  }

  function initialize() {
    renderMoodOptions();
    renderMetricOptions();
    renderPinPad();
    setAuthMode("login");

    document.querySelectorAll("[data-view]").forEach((button) => {
      button.addEventListener("click", () => openView(button.dataset.view));
    });
    elements.logDayButton.addEventListener("click", () => {
      populateForm(dayForEntry());
      openView("log");
    });
    elements.entryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!selectedGrade) {
        elements.moodError.hidden = false;
        elements.moodOptions.querySelector("button")?.focus();
        return;
      }
      const formData = new FormData(elements.entryForm);
      const record = { grade: selectedGrade, updatedAt: new Date().toISOString() };
      for (const field of ["work", "social", "master", "satsang"]) {
        const value = formData.get(field);
        if (value) record[field] = Number(value);
      }
      const sleep = formData.get("sleep");
      if (sleep) record.sleep = Number(sleep);
      const chakra = formData.get("chakra");
      if (chakra) record.chakra = String(chakra);
      const comment = String(formData.get("comment") || "").trim();
      if (comment) record.comment = comment;
      const key = elements.entryDate.value;
      try {
        await saveCloudEntries({ [key]: record });
        openView("home");
      } catch (error) {
        setStatus(`Your entry could not be saved: ${error.message}`, true);
      }
    });

    document.querySelectorAll("[data-calendar-mode]").forEach((button) => {
      button.addEventListener("click", () => setCalendarMode(button.dataset.calendarMode));
    });
    document.querySelector("#period-prev").addEventListener("click", () => {
      calendarAnchor = stepPeriod(calendarAnchor, calendarMode, -1);
      renderData();
    });
    document.querySelector("#period-next").addEventListener("click", () => {
      calendarAnchor = stepPeriod(calendarAnchor, calendarMode, 1);
      renderData();
    });
    document.querySelectorAll("[data-analysis-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        analysisMode = button.dataset.analysisMode;
        document.querySelectorAll("[data-analysis-mode]").forEach((option) => {
          const active = option.dataset.analysisMode === analysisMode;
          option.classList.toggle("active", active);
          option.setAttribute("aria-pressed", String(active));
        });
        renderAnalysis();
      });
    });
    document.querySelector("#analysis-prev").addEventListener("click", () => {
      analysisAnchor = stepPeriod(analysisAnchor, analysisMode, -1);
      renderAnalysis();
    });
    document.querySelector("#analysis-next").addEventListener("click", () => {
      analysisAnchor = stepPeriod(analysisAnchor, analysisMode, 1);
      renderAnalysis();
    });
    document.querySelector("#export-button").addEventListener("click", exportBackup);
    document.querySelector("#import-button").addEventListener("click", () => elements.importFile.click());
    elements.importFile.addEventListener("change", () => {
      importBackup(elements.importFile.files[0]);
      elements.importFile.value = "";
    });
    elements.authForm.addEventListener("submit", handleAuthSubmit);
    elements.authSwitch.addEventListener("click", () => {
      setAuthMode(authMode === "login" ? "signup" : "login");
      setAccessStatus(elements.authStatus, "");
    });
    elements.forgotPassword.addEventListener("click", async () => {
      try {
        await sendPasswordReset(elements.authEmail.value, elements.authStatus);
      } catch (error) {
        setAccessStatus(elements.authStatus, error.message, true);
      }
    });
    elements.forgotPin.addEventListener("click", async () => {
      try {
        await sendPasswordReset(elements.authEmail.value, elements.pinStatus);
      } catch (error) {
        setAccessStatus(elements.pinStatus, error.message, true);
      }
    });
    elements.pinForm.addEventListener("submit", handlePinSubmit);
    elements.pinSetupForm.addEventListener("submit", handlePinSetup);
    elements.recoveryForm.addEventListener("submit", handleRecovery);
    elements.logoutButton.addEventListener("click", logout);
    elements.lockedLogout.addEventListener("click", logout);
    elements.pinEntry.addEventListener("input", () => {
      elements.pinEntry.value = elements.pinEntry.value.replace(/\D/g, "").slice(0, 6);
    });
    for (const input of [elements.pinNew, elements.pinConfirm, elements.recoveryPin, elements.recoveryPinConfirm]) {
      input.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "").slice(0, 6);
      });
    }

    if (!supabaseClient || SUPABASE_URL.includes("YOUR_PROJECT_ID") || SUPABASE_ANON_KEY.includes("YOUR_")) {
      showAccessScreen(elements.authScreen);
      setAccessStatus(elements.authStatus, "Add your Supabase project URL and publishable/anon key at the top of app.js to enable sign-in.", true);
    } else {
      supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY" && session?.user) {
          currentUser = session.user;
          recoveryActive = true;
          showAccessScreen(elements.recoveryScreen);
          elements.recoveryPassword.focus();
        } else if (event === "INITIAL_SESSION" && session?.user && !recoveryActive) {
          void showSessionGate(session.user);
        } else if (event === "SIGNED_OUT") {
          currentUser = null;
          entries = {};
          showAccessScreen(elements.authScreen);
        }
      });
      showAccessScreen(elements.authScreen);
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && currentUser && !elements.appRoot.hidden) {
        entries = {};
        elements.pinEntry.value = "";
        setAccessStatus(elements.pinStatus, "");
        showAccessScreen(elements.pinScreen);
      }
    });

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      document.querySelector("#install-button").hidden = false;
    });
    document.querySelector("#install-button").addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      document.querySelector("#install-button").hidden = true;
    });
    window.addEventListener("resize", () => {
      if (!document.querySelector("#analysis-view").hidden) renderAnalysis();
    });

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        setStatus(`Offline support could not be enabled: ${error.message}`, true);
      });
    }
  }

  initialize();
})();
