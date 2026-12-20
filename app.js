"use strict";

const SUPABASE_URL = "https://ppvkhjmagdjnecvrjtjv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_d7PYePHJjr8hEPZ9xb6ixw_jfdO_Xk_";
const ENCRYPTION_VERSION = 1;
const KDF_ITERATIONS = 310000;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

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
  const SCHEMA_ENTRY_DATE = "0001-01-01";
  const SCALE_COLORS = ["#4f8b62", "#62996b", "#78a56e", "#97ad68", "#b6b05e", "#d0ad50", "#d2944d", "#cf7650", "#bd5650", "#8d3f49"];
  const COLOR_PALETTE = [
    { name: "Green to red", colors: ["#2f6f43", "#4f8b62", "#78a56e", "#a9b45f", "#d0ad50", "#d2944d", "#cf7650", "#bd5650", "#8d3f49"] },
    { name: "Golds", colors: ["#f1d98a", "#d9bd68", "#c5a14f", "#a9833f", "#806638"] },
    { name: "Dark reds to black", colors: ["#8d3f49", "#713640", "#552f3b", "#3c2935", "#171a1a"] },
    { name: "Blacks and greys", colors: ["#111111", "#373a3a", "#666a68", "#929792", "#c3c6c0", "#e4e6df"] },
    { name: "Rainbow accents", colors: ["#e777a9", "#bd72bd", "#806fc1", "#5e83c1", "#54a4c0", "#55a98c"] }
  ];
  const DEFAULT_FIELDS = [
    { id: "work-intensity", title: "Work intensity", type: "scale", min: 1, max: 5, labels: { 1: "Very light", 2: "Light", 3: "Medium", 4: "Intense", 5: "Very intense" }, colors: {}, hiddenInAnalysis: false, deletedFromForm: false },
    { id: "social-intensity", title: "Social intensity", type: "scale", min: 1, max: 5, labels: { 1: "Very light", 2: "Light", 3: "Medium", 4: "Intense", 5: "Very intense" }, colors: {}, hiddenInAnalysis: false, deletedFromForm: false },
    { id: "second-chakra-struggle", title: "Second chakra struggle", type: "yesno", hiddenInAnalysis: false, deletedFromForm: false },
    { id: "master-presence", title: "Master presence", type: "scale", min: 1, max: 5, labels: { 1: "A little", 2: "2", 3: "Present", 4: "4", 5: "Very present" }, colors: {}, hiddenInAnalysis: false, deletedFromForm: false },
    { id: "satsang-intensity", title: "Satsang intensity", type: "scale", min: 1, max: 5, labels: { 1: "Very light", 2: "Light", 3: "Medium", 4: "Intense", 5: "Very intense" }, colors: {}, hiddenInAnalysis: false, deletedFromForm: false },
    { id: "hours-of-sleep", title: "Hours of sleep", type: "scale", min: 3, max: 9, labels: { 3: "3 hours", 4: "4 hours", 5: "5 hours", 6: "6 hours", 7: "7 hours", 8: "8 hours", 9: "9 hours" }, colors: {}, hiddenInAnalysis: false, deletedFromForm: false },
    { id: "daily-comment", title: "A note to your future self", type: "text", size: "small", hiddenInAnalysis: false, deletedFromForm: false }
  ].map((field) => ({
    ...field,
    colors: field.type === "scale"
      ? Object.fromEntries(Array.from({ length: 10 }, (_, value) => [value, SCALE_COLORS[value]]))
      : undefined
  }));
  const LEGACY_FIELD_IDS = {
    work: "work-intensity", social: "social-intensity", chakra: "second-chakra-struggle",
    master: "master-presence", satsang: "satsang-intensity", sleep: "hours-of-sleep", comment: "daily-comment"
  };
  const MOOD_METRIC = { key: "grade", fieldId: null, label: "Mood", color: "#657b62", min: 1, max: 6, type: "scale" };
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
    dailyFields: document.querySelector("#daily-fields"),
    fieldsDialog: document.querySelector("#fields-dialog"),
    configuredFields: document.querySelector("#configured-fields"),
    fieldListView: document.querySelector("#field-list-view"),
    fieldEditor: document.querySelector("#field-editor"),
    fieldType: document.querySelector("#field-type"),
    fieldTypeBadge: document.querySelector("#field-type-badge"),
    fieldTitle: document.querySelector("#field-title"),
    fieldOptions: document.querySelector("#field-options"),
    fieldEditorError: document.querySelector("#field-editor-error"),
    fieldStatus: document.querySelector("#field-status"),
    deleteFieldDialog: document.querySelector("#delete-field-dialog"),
    confirmDeleteDataDialog: document.querySelector("#delete-data-dialog"),
    confirmDeleteDataCheckbox: document.querySelector("#confirm-delete-data-checkbox"),
    confirmDeleteDataButton: document.querySelector("#confirm-delete-data"),
    deleteDataError: document.querySelector("#delete-data-error"),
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
    unlockScreen: document.querySelector("#unlock-screen"),
    unlockForm: document.querySelector("#unlock-form"),
    unlockPassword: document.querySelector("#unlock-password"),
    unlockStatus: document.querySelector("#unlock-status"),
    recoverySetupScreen: document.querySelector("#recovery-setup-screen"),
    recoverySetupForm: document.querySelector("#recovery-setup-form"),
    recoveryKeyDisplay: document.querySelector("#recovery-key-display"),
    copyRecoveryKey: document.querySelector("#copy-recovery-key"),
    recoveryAcknowledgement: document.querySelector("#recovery-acknowledgement"),
    recoverySetupStatus: document.querySelector("#recovery-setup-status"),
    recoveryScreen: document.querySelector("#recovery-screen"),
    recoveryForm: document.querySelector("#recovery-form"),
    recoveryPassword: document.querySelector("#recovery-password"),
    recoveryKeyInput: document.querySelector("#recovery-key-input"),
    recoveryStatus: document.querySelector("#recovery-status"),
    logoutButton: document.querySelector("#logout-button"),
    lockedLogout: document.querySelector("#locked-logout")
  };

  let entries = {};
  let fieldSchema = { fields: JSON.parse(JSON.stringify(DEFAULT_FIELDS)) };
  let editorDraft = null;
  let editingFieldId = null;
  let pendingFieldRemovalId = null;
  let pendingDataDeletionId = null;
  let draggedFieldId = null;
  let draggedScaleRow = null;
  let selectedMetricIds = ["grade", "master-presence", "hours-of-sleep"];
  let currentUser = null;
  let masterKey = null;
  let pendingEncryptionSetup = null;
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
      if (date === SCHEMA_ENTRY_DATE || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !source || typeof source !== "object") continue;
      const grade = Number(source.grade);
      if (!moodForGrade(grade)) continue;
      const record = { ...source, grade, values: source.values && typeof source.values === "object" ? { ...source.values } : {} };
      delete record.version;
      if (typeof record.updatedAt !== "string") delete record.updatedAt;
      cleaned[date] = record;
    }
    return cleaned;
  }

  function migrateRecord(record) {
    const values = record.values && typeof record.values === "object" && !Array.isArray(record.values)
      ? { ...record.values }
      : {};
    for (const [legacyKey, fieldId] of Object.entries(LEGACY_FIELD_IDS)) {
      if (values[fieldId] === undefined && record[legacyKey] !== undefined) values[fieldId] = record[legacyKey];
    }
    const migrated = { grade: Number(record.grade), values };
    if (typeof record.updatedAt === "string") migrated.updatedAt = record.updatedAt;
    return migrated;
  }

  function sanitizeSchema(input) {
    if (!input || !Array.isArray(input.fields)) throw new Error("The encrypted field configuration is invalid.");
    const ids = new Set();
    const fields = input.fields.map((field) => {
      if (!field || typeof field.id !== "string" || !field.id || ids.has(field.id) ||
          typeof field.title !== "string" || !field.title.trim() ||
          !["scale", "yesno", "text"].includes(field.type)) {
        throw new Error("The encrypted field configuration contains an invalid field.");
      }
      ids.add(field.id);
      const normalized = {
        id: field.id,
        title: field.title,
        type: field.type,
        hiddenInAnalysis: field.hiddenInAnalysis === true,
        deletedFromForm: field.deletedFromForm === true
      };
      if (field.type === "scale") {
        normalized.labels = {};
        normalized.colors = {};
        for (let value = 0; value <= 9; value += 1) {
          const label = field.labels?.[value];
          const color = field.colors?.[value];
          if (typeof label === "string" && label.trim()) normalized.labels[value] = label.trim();
          normalized.colors[value] = typeof color === "string" && /^#[\da-f]{6}$/i.test(color)
            ? color
            : SCALE_COLORS[value];
        }
        const labeled = Object.keys(normalized.labels).map(Number);
        if (!labeled.length) throw new Error(`Scale field "${field.title}" needs at least one labeled number.`);
        normalized.min = labeled.length ? Math.min(...labeled) : 0;
        normalized.max = labeled.length ? Math.max(...labeled) : 9;
      } else if (field.type === "text") {
        normalized.size = field.size === "big" ? "big" : "small";
      }
      return normalized;
    });
    return { fields, moodHiddenInAnalysis: input.moodHiddenInAnalysis === true };
  }

  function schemaCopy(schema = fieldSchema) {
    return JSON.parse(JSON.stringify(schema));
  }

  function resetJournalMemory() {
    entries = {};
    fieldSchema = { fields: JSON.parse(JSON.stringify(DEFAULT_FIELDS)) };
    selectedMetricIds = ["grade", "master-presence", "hours-of-sleep"];
    selectedGrade = null;
    editorDraft = null;
    editingFieldId = null;
    pendingFieldRemovalId = null;
    pendingDataDeletionId = null;
    if (elements.fieldsDialog.open) elements.fieldsDialog.close();
    if (elements.deleteFieldDialog.open) elements.deleteFieldDialog.close();
    if (elements.confirmDeleteDataDialog.open) elements.confirmDeleteDataDialog.close();
    elements.fieldTitle.value = "";
    elements.fieldOptions.replaceChildren();
    elements.fieldEditor.hidden = true;
    elements.fieldListView.hidden = false;
    elements.fieldTypeBadge.textContent = "";
    elements.fieldEditorError.textContent = "";
    elements.fieldStatus.textContent = "";
    renderDailyFields({});
    renderMetricOptions();
    renderConfiguredFields();
  }

  function toBase64(bytes) {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  function fromBase64(value) {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  }

  function normalizedRecoveryKey(value) {
    return value.trim().toUpperCase().replace(/[-\s]/g, "");
  }

  function generateRecoveryKey() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return [...bytes].map((byte) => RECOVERY_ALPHABET[byte & 31]).join("").match(/.{4}/g).join("-");
  }

  async function deriveWrappingKey(secret, salt, iterations) {
    const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations },
      material,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function wrapMasterKey(key, secret) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrappingKey = await deriveWrappingKey(secret, salt, KDF_ITERATIONS);
    const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    let ciphertext;
    try {
      ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrappingKey, rawKey);
    } finally {
      rawKey.fill(0);
    }
    return {
      ciphertext: toBase64(new Uint8Array(ciphertext)),
      iv: toBase64(iv),
      salt: toBase64(salt),
      iterations: KDF_ITERATIONS
    };
  }

  async function unwrapMasterKey(wrapped, secret) {
    if (!wrapped?.ciphertext || !wrapped.iv || !wrapped.salt ||
        !Number.isInteger(wrapped.iterations) || wrapped.iterations < 210000) {
      throw new Error("Your encryption settings are incomplete or unsupported.");
    }
    const wrappingKey = await deriveWrappingKey(secret, fromBase64(wrapped.salt), wrapped.iterations);
    try {
      const rawKey = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(wrapped.iv) },
        wrappingKey,
        fromBase64(wrapped.ciphertext)
      );
      return crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
    } catch {
      throw new Error("That Recovery Key or password did not unlock your encryption key. Check it and try again.");
    }
  }

  function passwordWrapFromProfile(profile) {
    return {
      ciphertext: profile.encrypted_master_key,
      iv: profile.master_key_iv,
      salt: profile.master_key_salt,
      iterations: profile.master_key_iterations
    };
  }

  function recoveryWrapFromProfile(profile) {
    return {
      ciphertext: profile.recovery_encrypted_master_key,
      iv: profile.recovery_key_iv,
      salt: profile.recovery_key_salt,
      iterations: profile.recovery_key_iterations
    };
  }

  function hasAnyEncryptionKeys(profile) {
    return Boolean(profile && [
      profile.encrypted_master_key, profile.master_key_iv, profile.master_key_salt,
      profile.master_key_iterations, profile.recovery_encrypted_master_key, profile.recovery_key_iv,
      profile.recovery_key_salt, profile.recovery_key_iterations, profile.encryption_version
    ].some((value) => value !== null && value !== undefined));
  }

  function hasCompleteEncryptionKeys(profile) {
    return Boolean(profile &&
      profile.encryption_version === ENCRYPTION_VERSION &&
      profile.encrypted_master_key && profile.master_key_iv && profile.master_key_salt &&
      Number.isInteger(profile.master_key_iterations) && profile.master_key_iterations >= 210000 &&
      profile.recovery_encrypted_master_key && profile.recovery_key_iv && profile.recovery_key_salt &&
      Number.isInteger(profile.recovery_key_iterations) && profile.recovery_key_iterations >= 210000);
  }

  async function encryptPayload(date, payload) {
    if (!masterKey || !currentUser) throw new Error("Unlock your journal before saving entries.");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const additionalData = new TextEncoder().encode(`${currentUser.id}:${date}`);
    const plaintext = new TextEncoder().encode(JSON.stringify({ ...payload, version: ENCRYPTION_VERSION }));
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, masterKey, plaintext);
    return {
      user_id: currentUser.id,
      entry_date: date,
      ciphertext: toBase64(new Uint8Array(ciphertext)),
      iv: toBase64(iv),
      encryption_version: ENCRYPTION_VERSION,
      updated_at: payload.updatedAt || new Date().toISOString()
    };
  }

  async function encryptEntry(date, record) {
    return encryptPayload(date, record);
  }

  async function decryptEntry(row) {
    if (row.encryption_version !== ENCRYPTION_VERSION) {
      throw new Error(`Entry ${row.entry_date} uses an unsupported encryption version.`);
    }
    const additionalData = new TextEncoder().encode(`${currentUser.id}:${row.entry_date}`);
    let plaintext;
    try {
      plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(row.iv), additionalData },
        masterKey,
        fromBase64(row.ciphertext)
      );
    } catch {
      throw new Error(`Entry ${row.entry_date} could not be authenticated or decrypted.`);
    }
    const payload = JSON.parse(new TextDecoder().decode(plaintext));
    if (!payload || payload.version !== ENCRYPTION_VERSION || typeof payload !== "object" || Array.isArray(payload)) {
      throw new Error(`Entry ${row.entry_date} has an invalid encrypted payload.`);
    }
    const { version, ...record } = payload;
    record.updatedAt = row.updated_at;
    return record;
  }

  async function loadCloudEntries() {
    const { data, error } = await supabaseClient
      .from("entries")
      .select("entry_date,ciphertext,iv,encryption_version,updated_at")
      .eq("user_id", currentUser.id);
    if (error) throw error;
    const decrypted = await Promise.all(data.map(async (row) => [row.entry_date, await decryptEntry(row)]));
    const loaded = Object.fromEntries(decrypted);
    const schemaPayload = loaded[SCHEMA_ENTRY_DATE];
    const schemaMissing = !schemaPayload;
    fieldSchema = schemaPayload?.kind === "field-schema"
      ? sanitizeSchema(schemaPayload.schema)
      : { fields: schemaCopy({ fields: DEFAULT_FIELDS }).fields };
    if (schemaPayload && schemaPayload.kind !== "field-schema") {
      throw new Error("The encrypted field configuration row is not a supported payload.");
    }
    delete loaded[SCHEMA_ENTRY_DATE];
    const migrated = {};
    for (const [date, record] of Object.entries(loaded)) {
      const modern = migrateRecord(record);
      if (!record.values || Object.keys(record).some((key) => Object.hasOwn(LEGACY_FIELD_IDS, key))) migrated[date] = modern;
      loaded[date] = modern;
    }
    entries = sanitizeEntries(loaded);
    if (schemaMissing || Object.keys(migrated).length) {
      const rows = await Promise.all(Object.entries(migrated).map(([date, record]) => encryptEntry(date, record)));
      rows.push(await encryptPayload(SCHEMA_ENTRY_DATE, { kind: "field-schema", schema: fieldSchema }));
      const { error: saveError } = await supabaseClient.from("entries").upsert(rows, { onConflict: "user_id,entry_date" });
      if (saveError) throw saveError;
    }
    renderDailyFields();
    renderMetricOptions();
    renderHome();
    renderData();
  }

  async function saveCloudEntries(records) {
    const rows = await Promise.all(Object.entries(records).map(([date, record]) => encryptEntry(date, record)));
    if (!rows.length) return;
    const { error } = await supabaseClient.from("entries").upsert(rows, { onConflict: "user_id,entry_date" });
    if (error) throw error;
    for (const [date, record] of Object.entries(records)) entries[date] = record;
    renderHome();
    renderData();
    renderAnalysis();
  }

  async function saveSchema(nextSchema) {
    const normalized = sanitizeSchema(nextSchema);
    const row = await encryptPayload(SCHEMA_ENTRY_DATE, { kind: "field-schema", schema: normalized });
    const { error } = await supabaseClient.from("entries").upsert([row], { onConflict: "user_id,entry_date" });
    if (error) throw error;
    fieldSchema = normalized;
    renderDailyFields();
    renderMetricOptions();
    renderAnalysis();
  }

  function setStatus(message, isError = false) {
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

  function captureDailyValues() {
    const values = {};
    for (const control of elements.dailyFields.querySelectorAll("[name^='field:']")) {
      if (control.type === "hidden" || control.tagName === "SELECT" || control.tagName === "TEXTAREA") {
        values[control.name.slice(6)] = control.value;
      }
    }
    return values;
  }

  function renderDailyFields(values = null) {
    const preserved = values || captureDailyValues();
    elements.dailyFields.replaceChildren();
    for (const field of fieldSchema.fields.filter((item) => !item.deletedFromForm)) {
      const wrapper = document.createElement("label");
      wrapper.className = `field daily-field${field.type === "text" ? " field-wide" : ""}`;
      const title = document.createElement("span");
      title.textContent = field.title;
      wrapper.append(title);
      const savedValue = preserved[field.id] ?? "";
      if (field.type === "scale") {
        const select = document.createElement("select");
        select.name = `field:${field.id}`;
        select.setAttribute("aria-label", field.title);
        const blank = document.createElement("option");
        blank.value = "";
        blank.textContent = "Not noted";
        select.append(blank);
        const labeled = Object.entries(field.labels || {}).sort(([a], [b]) => Number(a) - Number(b));
        for (const [value, text] of labeled) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = `${value} · ${text}`;
          select.append(option);
        }
        if (savedValue !== "" && !Object.hasOwn(field.labels || {}, String(savedValue))) {
          const historical = document.createElement("option");
          historical.value = String(savedValue);
          historical.textContent = `${savedValue} · Previously recorded`;
          select.append(historical);
        }
        select.value = String(savedValue);
        wrapper.append(select);
      } else if (field.type === "yesno") {
        const value = document.createElement("input");
        value.type = "hidden";
        value.name = `field:${field.id}`;
        value.value = savedValue === "yes" || savedValue === "no" ? savedValue : "";
        const toggle = document.createElement("div");
        toggle.className = "yes-no-toggle";
        toggle.setAttribute("role", "group");
        toggle.setAttribute("aria-label", field.title);
        for (const answer of ["yes", "no"]) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = answer === "yes" ? "Yes" : "No";
          button.setAttribute("aria-pressed", String(value.value === answer));
          button.addEventListener("click", () => {
            value.value = answer;
            toggle.querySelectorAll("button").forEach((choice) => choice.setAttribute("aria-pressed", String(choice === button)));
          });
          toggle.append(button);
        }
        wrapper.append(value, toggle);
      } else {
        const textarea = document.createElement("textarea");
        textarea.name = `field:${field.id}`;
        textarea.maxLength = 4000;
        textarea.rows = field.size === "big" ? 7 : 3;
        textarea.placeholder = "Anything you’d like to remember…";
        textarea.value = String(savedValue);
        textarea.classList.toggle("text-big", field.size === "big");
        wrapper.append(textarea);
        if (field.size === "big") {
          const actions = document.createElement("div");
          actions.className = "text-field-actions";
          const expand = document.createElement("button");
          expand.type = "button";
          expand.textContent = "Expand";
          expand.setAttribute("aria-expanded", "false");
          expand.addEventListener("click", () => {
            const expanded = textarea.classList.toggle("text-expanded");
            expand.textContent = expanded ? "Reduce" : "Expand";
            expand.setAttribute("aria-expanded", String(expanded));
          });
          actions.append(expand);
          wrapper.append(actions);
        }
      }
      elements.dailyFields.append(wrapper);
    }
  }

  function fieldTypeName(type) {
    return type === "scale" ? "Scale" : type === "yesno" ? "Yes/No" : "Text";
  }

  function updateScaleEditorRows() {
    const labeled = Object.entries(editorDraft.labels).filter(([, label]) => String(label).trim()).map(([value]) => Number(value));
    const min = labeled.length ? Math.min(...labeled) : 0;
    const max = labeled.length ? Math.max(...labeled) : 9;
    for (const row of elements.fieldOptions.querySelectorAll(".scale-label-row")) {
      const value = Number(row.dataset.value);
      const active = !labeled.length || (value >= min - 1 && value <= max + 1);
      row.classList.toggle("scale-editor-row-disabled", !active);
      const input = row.querySelector("input");
      input.disabled = !active;
      row.draggable = active && Boolean(String(editorDraft.labels[value] || "").trim());
      input.classList.toggle("warning-input", labeled.length > 1 && value > min && value < max && !String(editorDraft.labels[value] || "").trim());
      input.placeholder = !active
        ? "Outside the active range"
        : labeled.length > 1 && value > min && value < max && !String(editorDraft.labels[value] || "").trim()
          ? "Label this middle number to keep a continuous range"
          : "Start here — label any number (0–9)";
      const swatch = row.querySelector(".color-swatch");
      swatch.disabled = !active;
    }
  }

  function renderScaleEditor() {
    const hint = document.createElement("p");
    hint.className = "scale-editor-hint";
    hint.textContent = "Label a number to start. After that, add only neighboring numbers to keep the range continuous.";
    const list = document.createElement("div");
    list.className = "scale-editor-list";
    for (let value = 0; value <= 9; value += 1) {
      const row = document.createElement("div");
      row.className = "scale-label-row";
      row.dataset.value = String(value);
      const number = document.createElement("span");
      number.className = "scale-number";
      number.textContent = String(value);
      const colorWrap = document.createElement("div");
      colorWrap.className = "color-picker-wrap";
      const swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = "color-swatch";
      swatch.style.backgroundColor = editorDraft.colors[value] || SCALE_COLORS[value];
      swatch.setAttribute("aria-label", `Choose color for ${value}`);
      swatch.addEventListener("click", () => {
        const existing = colorWrap.querySelector(".color-palette");
        if (existing) {
          existing.remove();
          return;
        }
        const palette = document.createElement("div");
        palette.className = "color-palette";
        for (const group of COLOR_PALETTE) {
          const groupNode = document.createElement("div");
          groupNode.className = "color-palette-group";
          const groupLabel = document.createElement("span");
          groupLabel.textContent = group.name;
          groupNode.append(groupLabel);
          const colors = document.createElement("div");
          colors.className = "color-palette-colors";
          for (const color of group.colors) {
            const choice = document.createElement("button");
            choice.type = "button";
            choice.className = "color-palette-choice";
            choice.style.backgroundColor = color;
            choice.setAttribute("aria-label", color);
            choice.setAttribute("aria-pressed", String(editorDraft.colors[value] === color));
            choice.addEventListener("click", () => {
              editorDraft.colors[value] = color;
              swatch.style.backgroundColor = color;
              palette.remove();
            });
            colors.append(choice);
          }
          groupNode.append(colors);
          palette.append(groupNode);
        }
        colorWrap.append(palette);
      });
      colorWrap.append(swatch);
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 50;
      input.value = editorDraft.labels[value] || "";
      input.setAttribute("aria-label", `Label for scale number ${value}`);
      input.addEventListener("input", () => {
        editorDraft.labels[value] = input.value;
        updateScaleEditorRows();
      });
      row.append(number, colorWrap, input);
      row.draggable = Boolean(String(editorDraft.labels[value] || "").trim());
      row.addEventListener("dragstart", (event) => {
        if (!row.draggable) {
          event.preventDefault();
          return;
        }
        draggedScaleRow = value;
        event.dataTransfer?.setData("text/plain", String(value));
      });
      row.addEventListener("dragover", (event) => {
        if (draggedScaleRow !== null && String(editorDraft.labels[value] || "").trim()) event.preventDefault();
      });
      row.addEventListener("drop", (event) => {
        event.preventDefault();
        if (draggedScaleRow === null || !String(editorDraft.labels[value] || "").trim()) return;
        const source = draggedScaleRow;
        const sourceLabel = editorDraft.labels[source];
        editorDraft.labels[source] = editorDraft.labels[value];
        editorDraft.labels[value] = sourceLabel;
        draggedScaleRow = null;
        renderScaleEditor();
      });
      row.addEventListener("dragend", () => { draggedScaleRow = null; });
      list.append(row);
    }
    elements.fieldOptions.replaceChildren(hint, list);
    updateScaleEditorRows();
  }

  function renderFieldEditorOptions() {
    const type = editorDraft.type;
    elements.fieldType.value = type;
    elements.fieldType.disabled = Boolean(editingFieldId);
    elements.fieldTypeBadge.textContent = fieldTypeName(type);
    if (type === "scale") {
      if (!editorDraft.labels) editorDraft.labels = {};
      if (!editorDraft.colors) editorDraft.colors = Object.fromEntries(SCALE_COLORS.map((color, value) => [value, color]));
      renderScaleEditor();
    } else if (type === "text") {
      const sizeLabel = document.createElement("label");
      sizeLabel.className = "field";
      sizeLabel.innerHTML = "<span>Default size</span>";
      const size = document.createElement("select");
      size.innerHTML = '<option value="small">Small</option><option value="big">Big</option>';
      size.value = editorDraft.size || "small";
      size.addEventListener("change", () => { editorDraft.size = size.value; });
      sizeLabel.append(size);
      elements.fieldOptions.replaceChildren(sizeLabel);
    } else {
      elements.fieldOptions.replaceChildren();
    }
  }

  function openFieldEditor(field = null) {
    editingFieldId = field?.id || null;
    editorDraft = field
      ? JSON.parse(JSON.stringify(field))
      : { type: "scale", title: "", labels: {}, colors: Object.fromEntries(SCALE_COLORS.map((color, value) => [value, color])), hiddenInAnalysis: false, deletedFromForm: false };
    elements.fieldTitle.value = editorDraft.title || "";
    elements.fieldEditorError.hidden = true;
    elements.fieldListView.hidden = true;
    elements.fieldEditor.hidden = false;
    renderFieldEditorOptions();
    elements.fieldTitle.focus();
  }

  function renderConfiguredFields() {
    elements.configuredFields.replaceChildren();
    const activeFields = fieldSchema.fields.filter((field) => !field.deletedFromForm);
    if (!activeFields.length) {
      const empty = document.createElement("p");
      empty.className = "analysis-field-empty";
      empty.textContent = "No active fields. Add a field to include it in future daily logs.";
      elements.configuredFields.append(empty);
    }
    for (const field of activeFields) {
      const row = document.createElement("div");
      row.className = "configured-field";
      row.draggable = true;
      row.dataset.fieldId = field.id;
      const main = document.createElement("div");
      main.className = "configured-field-main";
      const title = document.createElement("span");
      title.className = "configured-field-title";
      title.textContent = field.title;
      const type = document.createElement("span");
      type.className = "optional-tag field-type-badge";
      type.textContent = fieldTypeName(field.type);
      const reorder = document.createElement("span");
      reorder.className = "field-reorder";
      const index = activeFields.indexOf(field);
      for (const [direction, label] of [["up", "Move up"], ["down", "Move down"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = direction === "up" ? "↑" : "↓";
        button.setAttribute("aria-label", label);
        button.disabled = direction === "up" ? index === 0 : index === activeFields.length - 1;
        button.addEventListener("click", () => { void moveField(field.id, direction); });
        reorder.append(button);
      }
      main.append(reorder, title, type);
      const actions = document.createElement("div");
      actions.className = "configured-field-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "button button-outline";
      edit.textContent = "Edit";
      edit.addEventListener("click", () => openFieldEditor(field));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "button button-outline remove-field-button";
      remove.textContent = "Delete (remove from form)";
      remove.addEventListener("click", () => {
        pendingFieldRemovalId = field.id;
        elements.deleteFieldDialog.showModal();
      });
      actions.append(edit, remove);
      row.append(main, actions);
      row.addEventListener("dragstart", (event) => {
        draggedFieldId = field.id;
        row.classList.add("dragging");
        event.dataTransfer?.setData("text/plain", field.id);
      });
      row.addEventListener("dragend", () => {
        draggedFieldId = null;
        row.classList.remove("dragging");
      });
      row.addEventListener("dragover", (event) => {
        if (draggedFieldId && draggedFieldId !== field.id) event.preventDefault();
      });
      row.addEventListener("drop", (event) => {
        event.preventDefault();
        if (draggedFieldId && draggedFieldId !== field.id) void moveField(draggedFieldId, "before", field.id);
      });
      elements.configuredFields.append(row);
    }
  }

  async function moveField(fieldId, direction, targetId = null) {
    const next = schemaCopy();
    const activeBefore = next.fields.filter((item) => !item.deletedFromForm);
    const activeIndex = activeBefore.findIndex((item) => item.id === fieldId);
    const sourceIndex = next.fields.findIndex((field) => field.id === fieldId);
    if (sourceIndex < 0) return;
    const reference = targetId
      ? next.fields.find((item) => item.id === targetId)
      : activeBefore[activeIndex + (direction === "up" ? -1 : 1)];
    if (!reference || reference.id === fieldId) return;
    const [field] = next.fields.splice(sourceIndex, 1);
    let targetIndex = next.fields.findIndex((item) => item.id === reference.id);
    if (direction === "down" && !targetId) targetIndex += 1;
    next.fields.splice(targetIndex, 0, field);
    try {
      await saveSchema(next);
      renderConfiguredFields();
    } catch (error) {
      elements.fieldStatus.textContent = `Field order could not be saved: ${error.message}`;
    }
  }

  function showFieldList() {
    editorDraft = null;
    editingFieldId = null;
    elements.fieldEditor.hidden = true;
    elements.fieldListView.hidden = false;
    elements.fieldStatus.textContent = "";
    renderConfiguredFields();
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
    renderDailyFields(saved?.values || {});
    document.querySelector("#details-card").open = Boolean(saved && Object.keys(saved.values || {}).length);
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
    const sleepField = fieldSchema.fields.find((field) => field.id === "hours-of-sleep");
    const sleepValues = sleepField ? periodRecords.map((record) => Number(record.values?.[sleepField.id])).filter(Number.isFinite) : [];
    const avgSleep = sleepValues.length ? sleepValues.reduce((sum, value) => sum + value, 0) / sleepValues.length : null;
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
    const metaEye = document.querySelector("#analysis-meta-eye");
    const hiddenExists = fieldSchema.moodHiddenInAnalysis || fieldSchema.fields.some((field) => field.hiddenInAnalysis);
    metaEye.textContent = hiddenExists ? "◉" : "◎";
    metaEye.setAttribute("aria-label", hiddenExists ? "Show hidden fields" : "Hide all fields");
    metaEye.title = hiddenExists ? "Show hidden fields" : "Hide all fields";
    const metrics = [MOOD_METRIC, ...fieldSchema.fields.filter((field) => field.type !== "text").map((field) => ({
      key: field.id,
      fieldId: field.id,
      label: field.title,
      color: field.type === "yesno" ? "#ae6b79" : field.colors?.[Math.round((field.min + field.max) / 2)] || "#668da0",
      min: 0,
      max: field.type === "yesno" ? 1 : 9,
      type: field.type
    }))];
    const controls = [{ ...MOOD_METRIC, hiddenInAnalysis: fieldSchema.moodHiddenInAnalysis, canDelete: false },
      ...fieldSchema.fields.map((field) => ({ ...metrics.find((metric) => metric.fieldId === field.id) || {
        key: field.id, fieldId: field.id, label: field.title, color: "#879084", type: field.type
      }, hiddenInAnalysis: field.hiddenInAnalysis, canDelete: true }))];
    for (const metric of controls) {
      const row = document.createElement("div");
      row.className = "analysis-field-row";
      const label = document.createElement("label");
      label.className = "metric-option";
      label.style.setProperty("--metric-color", metric.color);
      if (metric.type !== "text") {
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = metric.key;
        checkbox.checked = selectedMetricIds.includes(metric.key) && !metric.hiddenInAnalysis;
        checkbox.disabled = Boolean(metric.hiddenInAnalysis);
        checkbox.addEventListener("change", () => {
          selectedMetricIds = [...elements.metricOptions.querySelectorAll("input:checked")].map((input) => input.value);
          renderAnalysis();
        });
        label.append(checkbox);
      }
      const text = document.createElement("span");
      text.textContent = metric.label;
      label.append(text);
      const eye = document.createElement("button");
      eye.type = "button";
      eye.className = "analysis-field-action";
      eye.dataset.hidden = String(Boolean(metric.hiddenInAnalysis));
      eye.textContent = metric.hiddenInAnalysis ? "◌" : "◉";
      eye.setAttribute("aria-label", `${metric.hiddenInAnalysis ? "Show" : "Hide"} ${metric.label} in analysis`);
      eye.title = eye.getAttribute("aria-label");
      eye.addEventListener("click", async () => {
        const next = schemaCopy();
        if (metric.fieldId) {
          const field = next.fields.find((item) => item.id === metric.fieldId);
          field.hiddenInAnalysis = !field.hiddenInAnalysis;
        } else {
          next.moodHiddenInAnalysis = !next.moodHiddenInAnalysis;
        }
        try {
          await saveSchema(next);
        } catch (error) {
          setStatus(`Analysis visibility could not be saved: ${error.message}`, true);
        }
      });
      row.append(label, eye);
      if (metric.canDelete) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "analysis-field-action delete-analysis-field";
        remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>';
        remove.setAttribute("aria-label", `Permanently delete ${metric.label} data`);
        remove.title = remove.getAttribute("aria-label");
        remove.addEventListener("click", () => {
          pendingDataDeletionId = metric.fieldId;
          elements.confirmDeleteDataCheckbox.checked = false;
          elements.confirmDeleteDataButton.disabled = true;
          elements.deleteDataError.hidden = true;
          elements.confirmDeleteDataDialog.showModal();
        });
        row.append(remove);
      }
      elements.metricOptions.append(row);
    }
  }

  function metricValue(record, metric) {
    if (!record) return null;
    const value = metric.fieldId ? record.values?.[metric.fieldId] : record.grade;
    if (metric.type === "yesno") return value === "yes" ? 1 : value === "no" ? 0 : null;
    const numeric = Number(value);
    return value !== undefined && value !== "" && Number.isFinite(numeric) ? numeric : null;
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
    const values = records.map((record) => metricValue(record, metric)).filter((value) => value !== null);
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
        const raw = metric.type === "yesno"
          ? (average === 1 ? "Yes" : average === 0 ? "No" : `${Math.round(average * 100)}%`)
          : average.toFixed(1);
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
    const availableMetrics = [MOOD_METRIC, ...fieldSchema.fields.filter((field) => field.type !== "text").map((field) => ({
      key: field.id,
      fieldId: field.id,
      label: field.title,
      color: field.type === "yesno" ? "#ae6b79" : field.colors?.[Math.round((field.min + field.max) / 2)] || "#668da0",
      min: 0,
      max: field.type === "yesno" ? 1 : 9,
      type: field.type
    }))];
    const selectedMetrics = [...elements.metricOptions.querySelectorAll("input:checked")]
      .map((checkbox) => availableMetrics.find((metric) => metric.key === checkbox.value))
      .filter(Boolean);
    const periodRecords = points.flatMap((point) => point.records);
    elements.chartEntryCount.textContent = `${periodRecords.length} ${periodRecords.length === 1 ? "entry" : "entries"}`;
    elements.chartLegend.replaceChildren();
    for (const metric of selectedMetrics) {
      const item = document.createElement("span");
      item.className = "chart-legend-item";
      item.style.setProperty("--metric-color", metric.color);
      const swatch = document.createElement("span");
      swatch.className = "chart-legend-swatch";
      const text = document.createElement("span");
      text.textContent = metric.label;
      item.append(swatch, text);
      elements.chartLegend.append(item);
    }
    elements.analysisStats.replaceChildren();
    const moodAverage = averageFor(periodRecords, MOOD_METRIC);
    const sleepMetric = availableMetrics.find((metric) => metric.fieldId === "hours-of-sleep");
    const sleepAverage = sleepMetric ? averageFor(periodRecords, sleepMetric) : null;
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
      elements.unlockScreen,
      elements.recoverySetupScreen,
      elements.recoveryScreen
    ]) candidate.hidden = candidate !== screen;
    elements.appRoot.hidden = Boolean(screen);
  }

  function setAccessStatus(element, message, isError = false) {
    element.textContent = message;
    element.dataset.error = String(isError);
  }

  async function readProfile(userId) {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("user_id,encrypted_master_key,master_key_iv,master_key_salt,master_key_iterations,recovery_encrypted_master_key,recovery_key_iv,recovery_key_salt,recovery_key_iterations,encryption_version")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function beginFirstTimeSetup(password, profile) {
    if (hasAnyEncryptionKeys(profile)) {
      throw new Error("Existing encryption settings were found but are incomplete; they were left unchanged.");
    }
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    const recoveryKey = generateRecoveryKey();
    const passwordWrap = await wrapMasterKey(key, password);
    const recoveryWrap = await wrapMasterKey(key, normalizedRecoveryKey(recoveryKey));
    pendingEncryptionSetup = { key, recoveryKey, passwordWrap, recoveryWrap, profileExists: Boolean(profile) };
    elements.recoveryKeyDisplay.textContent = recoveryKey;
    elements.recoveryAcknowledgement.checked = false;
    setAccessStatus(elements.recoverySetupStatus, "");
    showAccessScreen(elements.recoverySetupScreen);
  }

  async function persistFirstTimeSetup() {
    const pending = pendingEncryptionSetup;
    if (!pending || !currentUser) throw new Error("The recovery-key setup has expired. Sign in again to restart it.");
    const fields = {
      encrypted_master_key: pending.passwordWrap.ciphertext,
      master_key_iv: pending.passwordWrap.iv,
      master_key_salt: pending.passwordWrap.salt,
      master_key_iterations: pending.passwordWrap.iterations,
      recovery_encrypted_master_key: pending.recoveryWrap.ciphertext,
      recovery_key_iv: pending.recoveryWrap.iv,
      recovery_key_salt: pending.recoveryWrap.salt,
      recovery_key_iterations: pending.recoveryWrap.iterations,
      encryption_version: ENCRYPTION_VERSION,
      updated_at: new Date().toISOString()
    };
    if (pending.profileExists) {
      const { data, error } = await supabaseClient.from("profiles")
        .update(fields)
        .eq("user_id", currentUser.id)
        .is("encrypted_master_key", null)
        .is("recovery_encrypted_master_key", null)
        .select("user_id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Encryption settings changed in another session. Reload and sign in again.");
    } else {
      const { error } = await supabaseClient.from("profiles").insert({ user_id: currentUser.id, ...fields });
      if (error) throw error;
    }
    masterKey = pending.key;
    pendingEncryptionSetup = null;
    elements.recoveryKeyDisplay.textContent = "";
    try {
      await unlockJournal();
    } catch (error) {
      masterKey = null;
      resetJournalMemory();
      showAccessScreen(elements.unlockScreen);
      setAccessStatus(elements.unlockStatus, `Encryption is set up, but your journal could not be loaded: ${error.message}`, true);
    }
  }

  async function unlockWithPassword(password, statusElement) {
    try {
      const profile = await readProfile(currentUser.id);
      if (!hasAnyEncryptionKeys(profile)) {
        await beginFirstTimeSetup(password, profile);
        return;
      }
      if (!hasCompleteEncryptionKeys(profile)) {
        throw new Error("Your encryption settings are incomplete or unsupported. No stored data was changed.");
      }
      masterKey = await unwrapMasterKey(passwordWrapFromProfile(profile), password);
      await unlockJournal();
    } catch (error) {
      masterKey = null;
      resetJournalMemory();
      setAccessStatus(statusElement, `Your journal could not be unlocked: ${error.message}`, true);
    }
  }

  async function showSessionGate(user, password) {
    currentUser = user;
    elements.authEmail.value = user.email || "";
    masterKey = null;
    resetJournalMemory();
    if (password === undefined) {
      setAccessStatus(elements.unlockStatus, "");
      showAccessScreen(elements.unlockScreen);
      elements.unlockPassword.focus();
    } else {
      await unlockWithPassword(password, elements.authStatus);
    }
  }

  async function unlockJournal() {
    await loadCloudEntries();
    showAccessScreen(null);
    elements.unlockPassword.value = "";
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
      elements.authPassword.value = "";
      if (response.error) throw response.error;
      if (response.data.session && response.data.user) {
        await showSessionGate(response.data.user, password);
      } else {
        setAccessStatus(elements.authStatus, "Check your email to confirm your account, then log in to set up your encryption and Recovery Key.");
        setAuthMode("login");
      }
    } catch (error) {
      setAccessStatus(elements.authStatus, error.message, true);
    }
  }

  async function handleUnlockSubmit(event) {
    event.preventDefault();
    setAccessStatus(elements.unlockStatus, "");
    await unlockWithPassword(elements.unlockPassword.value, elements.unlockStatus);
    elements.unlockPassword.value = "";
  }

  async function handleRecoverySetup(event) {
    event.preventDefault();
    if (!elements.recoveryAcknowledgement.checked) {
      setAccessStatus(elements.recoverySetupStatus, "Confirm that you saved your Recovery Key somewhere safe.", true);
      return;
    }
    try {
      await persistFirstTimeSetup();
    } catch (error) {
      setAccessStatus(elements.recoverySetupStatus, `Your encryption settings could not be saved: ${error.message}`, true);
    }
  }

  async function handleRecovery(event) {
    event.preventDefault();
    const recoveryKey = normalizedRecoveryKey(elements.recoveryKeyInput.value);
    const newPassword = elements.recoveryPassword.value;
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{16}$/.test(recoveryKey)) {
      setAccessStatus(elements.recoveryStatus, "Enter the 16-character Recovery Key. Hyphens and spaces are optional.", true);
      return;
    }
    elements.recoveryPassword.value = "";
    elements.recoveryKeyInput.value = "";
    setAccessStatus(elements.recoveryStatus, "");
    try {
      const profile = await readProfile(currentUser.id);
      if (!hasCompleteEncryptionKeys(profile)) {
        throw new Error("Your stored encryption settings are missing or unsupported. No stored data was changed.");
      }
      const recoveredMasterKey = await unwrapMasterKey(recoveryWrapFromProfile(profile), recoveryKey);
      const newPasswordWrap = await wrapMasterKey(recoveredMasterKey, newPassword);
      const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
      if (error) throw error;
      const { data, error: userError } = await supabaseClient.auth.getUser();
      if (userError) throw userError;
      currentUser = data.user;
      const { data: updatedProfile, error: profileError } = await supabaseClient.from("profiles").update({
        encrypted_master_key: newPasswordWrap.ciphertext,
        master_key_iv: newPasswordWrap.iv,
        master_key_salt: newPasswordWrap.salt,
        master_key_iterations: newPasswordWrap.iterations,
        updated_at: new Date().toISOString()
      }).eq("user_id", currentUser.id).select("user_id").maybeSingle();
      if (profileError) throw profileError;
      if (!updatedProfile) throw new Error("The password-wrapped key could not be saved.");
      masterKey = recoveredMasterKey;
      recoveryActive = false;
      try {
        await unlockJournal();
      } catch (error) {
        masterKey = null;
        resetJournalMemory();
        setAccessStatus(elements.recoveryStatus, `Your key was rewrapped under the new password, but entries could not be loaded: ${error.message}`, true);
      }
    } catch (error) {
      masterKey = null;
      setAccessStatus(elements.recoveryStatus, `Recovery could not be completed: ${error.message}`, true);
    }
  }

  async function logout() {
    if (!supabaseClient) return;
    masterKey = null;
    pendingEncryptionSetup = null;
    resetJournalMemory();
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      if (elements.appRoot.hidden) setAccessStatus(elements.unlockStatus, `Log out failed: ${error.message}`, true);
      else setStatus(`Log out failed: ${error.message}`, true);
      showAccessScreen(elements.unlockScreen);
      return;
    }
    currentUser = null;
    showAccessScreen(elements.authScreen);
  }

  async function saveFieldFromEditor(event) {
    event.preventDefault();
    const title = elements.fieldTitle.value.trim();
    if (!title) {
      elements.fieldEditorError.textContent = "Enter a title or question for this field.";
      elements.fieldEditorError.hidden = false;
      elements.fieldTitle.focus();
      return;
    }
    const field = { ...editorDraft, id: editingFieldId || crypto.randomUUID(), title, hiddenInAnalysis: editorDraft.hiddenInAnalysis === true, deletedFromForm: false };
    if (field.type === "scale") {
      field.labels = Object.fromEntries(Object.entries(field.labels || {}).filter(([, label]) => String(label).trim()).map(([value, label]) => [value, String(label).trim()]));
      if (!Object.keys(field.labels).length) {
        elements.fieldEditorError.textContent = "A Scale field needs at least one labeled number.";
        elements.fieldEditorError.hidden = false;
        return;
      }
    }
    const next = schemaCopy();
    if (editingFieldId) {
      const index = next.fields.findIndex((item) => item.id === editingFieldId);
      if (index < 0) throw new Error("This field no longer exists.");
      next.fields[index] = field;
    } else {
      next.fields.push(field);
    }
    const saveButton = document.querySelector("#save-field-button");
    saveButton.disabled = true;
    elements.fieldEditorError.hidden = true;
    try {
      await saveSchema(next);
      showFieldList();
      elements.fieldStatus.textContent = "Your encrypted field configuration was saved.";
    } catch (error) {
      elements.fieldEditorError.textContent = `Field could not be saved: ${error.message}`;
      elements.fieldEditorError.hidden = false;
    } finally {
      saveButton.disabled = false;
    }
  }

  async function removeFieldFromForm() {
    const next = schemaCopy();
    const field = next.fields.find((item) => item.id === pendingFieldRemovalId);
    if (!field) return;
    field.deletedFromForm = true;
    try {
      await saveSchema(next);
      elements.deleteFieldDialog.close();
      pendingFieldRemovalId = null;
      renderConfiguredFields();
      setStatus("Field removed from future daily logs. Its recorded data remains available in Detailed Analysis.");
    } catch (error) {
      elements.fieldStatus.textContent = `Field could not be removed: ${error.message}`;
    }
  }

  async function permanentlyDeleteFieldData() {
    const fieldId = pendingDataDeletionId;
    if (!fieldId || !elements.confirmDeleteDataCheckbox.checked) return;
    const field = fieldSchema.fields.find((item) => item.id === fieldId);
    if (!field) return;
    const modified = {};
    for (const [date, record] of Object.entries(entries)) {
      if (!Object.hasOwn(record.values || {}, fieldId)) continue;
      const values = { ...record.values };
      delete values[fieldId];
      modified[date] = { ...record, values, updatedAt: new Date().toISOString() };
    }
    const rows = await Promise.all(Object.entries(modified).map(([date, record]) => encryptEntry(date, record)));
    if (rows.length) {
      const { error } = await supabaseClient.from("entries").upsert(rows, { onConflict: "user_id,entry_date" });
      if (error) throw error;
    }
    for (const [date, record] of Object.entries(modified)) entries[date] = record;
    if (Object.keys(modified).length) {
      renderHome();
      renderData();
      renderAnalysis();
    }
    if (field.deletedFromForm) {
      const next = schemaCopy();
      next.fields = next.fields.filter((item) => item.id !== fieldId);
      await saveSchema(next);
    }
    selectedMetricIds = selectedMetricIds.filter((id) => id !== fieldId);
    elements.confirmDeleteDataDialog.close();
    pendingDataDeletionId = null;
    renderHome();
    renderData();
    renderMetricOptions();
    renderAnalysis();
    setStatus("The selected field data was permanently removed from your encrypted entries.");
  }

  function initialize() {
    renderMoodOptions();
    renderDailyFields({});
    renderMetricOptions();
    renderConfiguredFields();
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
      const key = elements.entryDate.value;
      const oldValues = entries[key]?.values || {};
      const values = {};
      for (const field of fieldSchema.fields.filter((item) => item.deletedFromForm)) {
        if (Object.hasOwn(oldValues, field.id)) values[field.id] = oldValues[field.id];
      }
      for (const field of fieldSchema.fields.filter((item) => !item.deletedFromForm)) {
        const value = formData.get(`field:${field.id}`);
        if (value === null || value === "") continue;
        if (field.type === "scale") values[field.id] = Number(value);
        else if (field.type === "yesno") values[field.id] = String(value);
        else if (String(value).trim()) values[field.id] = String(value).trim();
      }
      const record = { grade: selectedGrade, values, updatedAt: new Date().toISOString() };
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
    document.querySelector("#modify-fields-button").addEventListener("click", () => {
      showFieldList();
      elements.fieldsDialog.showModal();
    });
    document.querySelector("#close-fields-dialog").addEventListener("click", () => elements.fieldsDialog.close());
    document.querySelector("#add-field-button").addEventListener("click", () => openFieldEditor());
    document.querySelector("#back-to-fields").addEventListener("click", showFieldList);
    document.querySelector("#cancel-field-button").addEventListener("click", showFieldList);
    elements.fieldEditor.addEventListener("submit", (event) => { void saveFieldFromEditor(event); });
    elements.fieldType.addEventListener("change", () => {
      if (!editingFieldId) {
        editorDraft.type = elements.fieldType.value;
        if (editorDraft.type === "text") editorDraft.size = "small";
        renderFieldEditorOptions();
      }
    });
    document.querySelector("#confirm-remove-field").addEventListener("click", () => { void removeFieldFromForm(); });
    document.querySelector("#cancel-remove-field").addEventListener("click", () => {
      elements.deleteFieldDialog.close();
      pendingFieldRemovalId = null;
    });
    elements.confirmDeleteDataCheckbox.addEventListener("change", () => {
      elements.confirmDeleteDataButton.disabled = !elements.confirmDeleteDataCheckbox.checked;
    });
    elements.confirmDeleteDataButton.addEventListener("click", async () => {
      if (!elements.confirmDeleteDataCheckbox.checked) return;
      elements.confirmDeleteDataButton.disabled = true;
      try {
        await permanentlyDeleteFieldData();
      } catch (error) {
        elements.deleteDataError.textContent = `Data could not be deleted: ${error.message}`;
        elements.deleteDataError.hidden = false;
        elements.confirmDeleteDataButton.disabled = false;
      }
    });
    document.querySelector("#cancel-delete-data").addEventListener("click", () => {
      elements.confirmDeleteDataDialog.close();
      pendingDataDeletionId = null;
    });
    document.querySelector("#analysis-meta-eye").addEventListener("click", async () => {
      const next = schemaCopy();
      const hideAll = !(next.moodHiddenInAnalysis || next.fields.some((field) => field.hiddenInAnalysis));
      next.moodHiddenInAnalysis = hideAll;
      next.fields.forEach((field) => { field.hiddenInAnalysis = hideAll; });
      try {
        await saveSchema(next);
      } catch (error) {
        setStatus(`Analysis visibility could not be saved: ${error.message}`, true);
      }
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
    elements.unlockForm.addEventListener("submit", handleUnlockSubmit);
    elements.recoverySetupForm.addEventListener("submit", handleRecoverySetup);
    elements.recoveryForm.addEventListener("submit", handleRecovery);
    elements.logoutButton.addEventListener("click", logout);
    elements.lockedLogout.addEventListener("click", logout);
    elements.copyRecoveryKey.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(elements.recoveryKeyDisplay.textContent);
        setAccessStatus(elements.recoverySetupStatus, "Recovery Key copied.");
      } catch (error) {
        setAccessStatus(elements.recoverySetupStatus, `Recovery Key could not be copied: ${error.message}`, true);
      }
    });

    if (!supabaseClient || SUPABASE_URL.includes("YOUR_PROJECT_ID") || SUPABASE_ANON_KEY.includes("YOUR_")) {
      showAccessScreen(elements.authScreen);
      setAccessStatus(elements.authStatus, "Add your Supabase project URL and publishable/anon key at the top of app.js to enable sign-in.", true);
    } else {
      showAccessScreen(elements.authScreen);
      supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY" && session?.user) {
          currentUser = session.user;
          masterKey = null;
          resetJournalMemory();
          recoveryActive = true;
          showAccessScreen(elements.recoveryScreen);
          elements.recoveryPassword.focus();
        } else if (event === "INITIAL_SESSION" && session?.user && !recoveryActive) {
          void showSessionGate(session.user);
        } else if (event === "SIGNED_OUT") {
          currentUser = null;
          masterKey = null;
          pendingEncryptionSetup = null;
          recoveryActive = false;
          resetJournalMemory();
          showAccessScreen(elements.authScreen);
        }
      });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && currentUser && !elements.appRoot.hidden) {
        masterKey = null;
        resetJournalMemory();
        elements.unlockPassword.value = "";
        setAccessStatus(elements.unlockStatus, "");
        showAccessScreen(elements.unlockScreen);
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
