"use strict";

const SUPABASE_URL = "https://ppvkhjmagdjnecvrjtjv.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_d7PYePHJjr8hEPZ9xb6ixw_jfdO_Xk_";
const ENCRYPTION_VERSION = 1;
const KDF_ITERATIONS = 310000;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SCHEMA_ENTRY_DATE = "0001-01-01";
const REDIRECT_URL = "https://wito-code.github.io/spirits/";
const DEVICE_PIN_ITERATIONS = 310000;
const PIN_LENGTH = 4;
const DEVICE_PIN_VERSION = 2;
const JOURNAL_FIELD_ID = "journal";
const JOURNAL_FIELD_TITLE = "Journal";
const JOURNAL_ENTITY_MAP = {
  amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: "\u00a0",
  mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", bull: "\u2022", middot: "\u00b7",
  lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d",
  copy: "\u00a9", reg: "\u00ae", trade: "\u2122", deg: "\u00b0",
  times: "\u00d7", divide: "\u00f7", euro: "\u20ac", pound: "\u00a3"
};

(() => {
  let supabaseClient = null;
  let supabaseClientError = "";
  try {
    supabaseClient = window.supabase?.createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      { auth: { persistSession: true, autoRefreshToken: true } }
    ) || null;
  } catch (error) {
    supabaseClientError = error?.message || String(error);
  }
  const MOOD_PALETTE = [
    { group: "Moss & olive", colors: ["#D8D8C6", "#B6B89C", "#92977B", "#70785F", "#4F5B49"] },
    { group: "Wheat & ochre", colors: ["#E5D9B9", "#D1BC8D", "#B99D68", "#9A7848", "#765B39"] },
    { group: "Clay & wine", colors: ["#D8B8A7", "#C18C78", "#A96D5F", "#874F45", "#6B342E", "#492923"] },
    { group: "Stone & ink", colors: ["#E4DED3", "#C4BBAE", "#9D9488", "#746D64", "#4D4842", "#2A2622"] },
    { group: "Quiet accents", colors: ["#D1C2B2", "#B99A91", "#A98A70", "#8C927E", "#777F8B", "#7C7181"] }
  ];
  const LEGACY_MOOD_COLORS = new Map([
    ["#642f3b", "#6b342e"],
    ["#b9514e", "#995d50"],
    ["#d57e72", "#bd8873"],
    ["#a6b6ad", "#aaa18f"],
    ["#81a47b", "#899078"],
    ["#d4ad59", "#b99a5f"]
  ]);
  const DEFAULT_SCHEMA = [
    {
      id: "mood", type: "mood", title: "Mood",
      options: [
        { value: 1, label: "Hell", color: "#6B342E" },
        { value: 2, label: "Suffering", color: "#995D50" },
        { value: 3, label: "Mood out", color: "#BD8873" },
        { value: 4, label: "Neutral", color: "#AAA18F" },
        { value: 5, label: "Peace", color: "#899078" },
        { value: 6, label: "Bliss", color: "#B99A5F" }
      ]
    },
    { id: "journal", type: "journal", title: "Journal" },
    { id: "work", type: "scale", title: "Work intensity", min: 1, max: 5, labels: ["Very light", "Light", "Medium", "Intense", "Very intense"] },
    { id: "social", type: "scale", title: "Social intensity", min: 1, max: 5, labels: ["Very light", "Light", "Medium", "Intense", "Very intense"] },
    { id: "chakra", type: "yesno", title: "Second chakra struggle" },
    { id: "master", type: "scale", title: "Master presence", min: 1, max: 5, labels: ["A little", "2", "Present", "4", "Very present"] },
    { id: "satsang", type: "scale", title: "Satsang intensity", min: 1, max: 5, labels: ["Very light", "Light", "Medium", "Intense", "Very intense"] },
    { id: "sleep", type: "scale", title: "Hours of sleep", min: 0, max: 9, labels: ["0 hours", "1 hour", "2 hours", "3 hours", "4 hours", "5 hours", "6 hours", "7 hours", "8 hours", "9 hours"] },
    { id: "comment", type: "text", title: "A note", size: "small" }
  ].map((field) => ({ ...field, deletedFromForm: false }));
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const elements = {
    views: [...document.querySelectorAll(".view")],
    entryForm: document.querySelector("#entry-form"),
    entryDate: document.querySelector("#entry-date"),
    moodOptions: document.querySelector("#mood-options"),
    moodError: document.querySelector("#mood-error"),
    journalCard: document.querySelector("#journal-card"),
    journalLabel: document.querySelector("#journal-label"),
    journalEditor: document.querySelector("#journal-editor"),
    journalBoldButton: document.querySelector("#journal-bold-button"),
    journalItalicButton: document.querySelector("#journal-italic-button"),
    journalResizeButton: document.querySelector("#journal-resize-button"),
    dailyFields: document.querySelector("#daily-fields"),
    mainFields: document.querySelector("#main-fields"),
    detailsCard: document.querySelector("#details-card"),
    modifyFieldsButton: document.querySelector("#modify-fields-button"),
    shiftEntryButton: document.querySelector("#shift-entry-button"),
    installButtons: [...document.querySelectorAll(".install-action")],
    installDialog: document.querySelector("#install-dialog"),
    installInstructions: document.querySelector("#install-instructions"),
    installDialogClose: document.querySelector("#install-dialog-close"),
    shiftEntryStatus: document.querySelector("#shift-entry-status"),
    confirmShiftDialog: document.querySelector("#confirm-shift-dialog"),
    confirmShiftMessage: document.querySelector("#confirm-shift-message"),
    confirmShiftButton: document.querySelector("#confirm-shift-button"),
    cancelShiftButton: document.querySelector("#cancel-shift-button"),
    confirmShiftStatus: document.querySelector("#confirm-shift-status"),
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
    metricOptions: document.querySelector("#metric-options"),
    analysisPeriodLabel: document.querySelector("#analysis-period-label"),
    analysisChart: document.querySelector("#analysis-chart"),
    chartWrap: document.querySelector("#chart-wrap"),
    chartHeading: document.querySelector("#chart-heading"),
    chartEntryCount: document.querySelector("#chart-entry-count"),
    chartLegend: document.querySelector("#chart-legend"),
    analysisStats: document.querySelector("#analysis-stats"),
    analysisRecords: document.querySelector("#analysis-records"),
    appStatus: document.querySelector("#app-status"),
    appRoot: document.querySelector("#app-root"),
    loadingScreen: document.querySelector("#loading-screen"),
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
    unlockSubmit: document.querySelector("#unlock-submit"),
    unlockStatus: document.querySelector("#unlock-status"),
    pinScreen: document.querySelector("#pin-screen"),
    pinForm: document.querySelector("#pin-form"),
    pinIntro: document.querySelector("#pin-intro"),
    pinLegacyField: document.querySelector("#pin-legacy-field"),
    pinLegacyInput: document.querySelector("#pin-legacy-input"),
    pinDigitField: document.querySelector("#pin-digit-field"),
    pinDigits: document.querySelector("#pin-digits"),
    pinSubmit: document.querySelector("#pin-submit"),
    pinStatus: document.querySelector("#pin-status"),
    pinUsePassword: document.querySelector("#pin-use-password"),
    pinLockedLogout: document.querySelector("#pin-locked-logout"),
    pinSetupScreen: document.querySelector("#pin-setup-screen"),
    pinSetupForm: document.querySelector("#pin-setup-form"),
    pinSetupIntro: document.querySelector("#pin-setup-intro"),
    pinCreateDigits: document.querySelector("#pin-create-digits"),
    pinConfirmDigits: document.querySelector("#pin-confirm-digits"),
    pinSetupSubmit: document.querySelector("#pin-setup-submit"),
    pinSetupStatus: document.querySelector("#pin-setup-status"),
    recoverySetupScreen: document.querySelector("#recovery-setup-screen"),
    recoverySetupForm: document.querySelector("#recovery-setup-form"),
    recoveryKeyDisplay: document.querySelector("#recovery-key-display"),
    copyRecoveryKey: document.querySelector("#copy-recovery-key"),
    recoveryAcknowledgement: document.querySelector("#recovery-acknowledgement"),
    recoverySetupStatus: document.querySelector("#recovery-setup-status"),
    recoveryScreen: document.querySelector("#recovery-screen"),
    recoveryForm: document.querySelector("#recovery-form"),
    recoveryTitle: document.querySelector("#recovery-title"),
    recoveryIntro: document.querySelector("#recovery-intro"),
    recoveryWarning: document.querySelector("#recovery-warning"),
    recoveryPassword: document.querySelector("#recovery-password"),
    recoveryKeyField: document.querySelector("#recovery-key-field"),
    recoveryKeyInput: document.querySelector("#recovery-key-input"),
    recoverySubmit: document.querySelector("#recovery-submit"),
    recoveryStatus: document.querySelector("#recovery-status"),
    recoveryLogout: document.querySelector("#recovery-logout"),
    logoutButton: document.querySelector("#logout-button"),
    lockedLogout: document.querySelector("#locked-logout"),
    fieldManagerDialog: document.querySelector("#field-manager-dialog"),
    fieldManagerList: document.querySelector("#field-manager-list"),
    fieldManagerStatus: document.querySelector("#field-manager-status"),
    fieldManagerClose: document.querySelector("#field-manager-close"),
    addFieldButton: document.querySelector("#add-field-button"),
    fieldEditor: document.querySelector("#field-editor"),
    fieldEditorTitle: document.querySelector("#field-editor-title"),
    fieldType: document.querySelector("#field-type"),
    fieldTitle: document.querySelector("#field-title"),
    fieldTypeOptions: document.querySelector("#field-type-options"),
    saveFieldButton: document.querySelector("#save-field-button"),
    cancelFieldButton: document.querySelector("#cancel-field-button"),
    confirmDeleteDialog: document.querySelector("#confirm-delete-dialog"),
    confirmDeleteCheck: document.querySelector("#confirm-delete-check"),
    confirmDeleteButton: document.querySelector("#confirm-delete-button"),
    cancelDeleteButton: document.querySelector("#cancel-delete-button"),
    confirmDeleteStatus: document.querySelector("#confirm-delete-status"),
    confirmFieldDeleteDialog: document.querySelector("#confirm-field-delete-dialog"),
    confirmFieldDeleteMessage: document.querySelector("#confirm-field-delete-message"),
    confirmFieldDeleteButton: document.querySelector("#confirm-field-delete-button"),
    cancelFieldDeleteButton: document.querySelector("#cancel-field-delete-button")
  };

  let entries = {};
  let schema = [];
  let schemaUpdatedAt = null;
  let currentUser = null;
  let masterKey = null;
  let pendingEncryptionSetup = null;
  let authMode = "login";
  let recoveryActive = false;
  let recoveryNeedsSetup = false;
  let pendingRecoveryCheck = null;
  let selectedGrade = null;
  let pendingDelete = null;
  let pendingShiftDate = null;
  let pendingFieldDeleteId = null;
  let editingFieldId = null;
  let fieldEditorDraft = null;
  let calendarMode = "month";
  let calendarAnchor = startOfMonth(dayForEntry());
  let analysisMode = "month";
  let analysisAnchor = startOfMonth(dayForEntry());
  let deferredInstallPrompt = null;
  let installCompleted = false;
  let authSubmissionInFlight = false;
  let unlockSubmissionInFlight = false;
  let pinSubmissionInFlight = false;
  let pinSetupInFlight = false;

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${String(year).padStart(4, "0")}-${month}-${day}`;
  }

  function parseDateKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    const date = new Date(2000, 0, 1, 12);
    date.setFullYear(year, month - 1, day);
    return date;
  }

  function previousDateKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    date.setUTCDate(date.getUTCDate() - 1);
    return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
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

  function moodField() {
    return schema.find((field) => field.type === "mood" && !field.deletedFromForm) ||
      schema.find((field) => field.type === "mood");
  }

  function journalField() {
    return schema.find((field) => field.type === "journal" && !field.deletedFromForm) ||
      schema.find((field) => field.type === "journal");
  }

  function isRequiredField(field) {
    return field?.type === "mood" || field?.type === "journal";
  }

  function customFieldPlacement(field) {
    return field?.placement === "main" ? "main" : "details";
  }

  function activeMainFields() {
    return schema.filter((field) =>
      !field.deletedFromForm && !isRequiredField(field) && customFieldPlacement(field) === "main"
    );
  }

  function activeDetailFields() {
    return schema.filter((field) =>
      !field.deletedFromForm && !isRequiredField(field) && customFieldPlacement(field) === "details"
    );
  }

  function organizeSchema(fields) {
    const active = fields.filter((field) => !field.deletedFromForm);
    const retired = fields.filter((field) => field.deletedFromForm);
    return [
      ...active.filter((field) => field.type === "mood"),
      ...active.filter((field) => field.type === "journal"),
      ...active.filter((field) => !isRequiredField(field) && customFieldPlacement(field) === "main"),
      ...active.filter((field) => !isRequiredField(field) && customFieldPlacement(field) === "details"),
      ...retired
    ];
  }

  function moodForValue(value) {
    return moodField()?.options.find((option) => option.value === Number(value)) || null;
  }

  function decodeJournalEntities(text) {
    return String(text).replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity) => {
      if (entity[0] === "#") {
        const hex = entity[1].toLowerCase() === "x";
        const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
        if (Number.isInteger(code) && code > 0 && code <= 0x10ffff) {
          try { return String.fromCodePoint(code); } catch { return match; }
        }
        return match;
      }
      const named = JOURNAL_ENTITY_MAP[entity.toLowerCase()];
      return named !== undefined ? named : match;
    });
  }

  function escapeJournalText(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function sanitizeJournalHtml(input) {
    if (typeof input !== "string" || !input) return "";
    const stack = [];
    const semanticTags = { b: "strong", strong: "strong", i: "em", em: "em", div: "div", p: "div" };
    const skippedTags = new Set(["script", "style", "template", "textarea", "title", "iframe", "object", "embed", "svg", "math", "noscript", "xmp", "plaintext"]);
    let output = "";
    let skipTag = null;
    const tokenPattern = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>|([^<]+)|</g;
    let match;
    while ((match = tokenPattern.exec(input))) {
      const whole = match[0];
      const rawTag = match[1];
      if (skipTag) {
        if (rawTag && whole.startsWith("</") && rawTag.toLowerCase() === skipTag) skipTag = null;
        continue;
      }
      if (match[3] !== undefined) {
        const decoded = decodeJournalEntities(match[3]).replace(/\r\n?/g, "\n");
        output += decoded.split("\n").map(escapeJournalText).join("<br>");
        continue;
      }
      if (whole.startsWith("<!--")) continue;
      if (whole === "<") {
        output += "&lt;";
        continue;
      }
      if (!rawTag) continue;
      const tag = rawTag.toLowerCase();
      const closing = whole.startsWith("</");
      const selfClosing = /\/\s*>$/.test(whole);
      if (closing) {
        for (let index = stack.length - 1; index >= 0; index -= 1) {
          if (stack[index].source === tag) {
            while (stack.length > index) {
              const entry = stack.pop();
              for (let outIndex = entry.out.length - 1; outIndex >= 0; outIndex -= 1) {
                output += `</${entry.out[outIndex]}>`;
              }
            }
            break;
          }
        }
        continue;
      }
      if (tag === "br") {
        output += "<br>";
        continue;
      }
      if (skippedTags.has(tag)) {
        if (!selfClosing) skipTag = tag;
        continue;
      }
      const mapped = semanticTags[tag];
      const outTags = [];
      if (mapped) {
        outTags.push(mapped);
      } else if (tag === "span") {
        const attributes = match[2] || "";
        const styleMatch = attributes.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const style = styleMatch ? (styleMatch[1] || styleMatch[2] || styleMatch[3] || "") : "";
        const weightMatch = style.match(/font-weight\s*:\s*([^;]+)/i);
        const styleOnlyMatch = style.match(/font-style\s*:\s*([^;]+)/i);
        if (weightMatch && /(bold|bolder|[6-9]00)/i.test(weightMatch[1])) outTags.push("strong");
        if (styleOnlyMatch && /(italic|oblique)/i.test(styleOnlyMatch[1])) outTags.push("em");
      }
      for (const outTag of outTags) output += `<${outTag}>`;
      if (mapped || tag === "span") {
        if (selfClosing) {
          for (let outIndex = outTags.length - 1; outIndex >= 0; outIndex -= 1) {
            output += `</${outTags[outIndex]}>`;
          }
        } else {
          stack.push({ source: tag, out: outTags });
        }
      }
    }
    while (stack.length) {
      const entry = stack.pop();
      for (let outIndex = entry.out.length - 1; outIndex >= 0; outIndex -= 1) {
        output += `</${entry.out[outIndex]}>`;
      }
    }
    return output;
  }

  function journalPlainText(value) {
    if (typeof value !== "string" || !value) return "";
    const html = sanitizeJournalHtml(value);
    let text = "";
    const tokenPattern = /<br>|<\/?div>|<\/?strong>|<\/?em>|([^<]+)/g;
    let match;
    while ((match = tokenPattern.exec(html))) {
      const token = match[0];
      if (token === "<br>") {
        text += "\n";
      } else if (token === "<div>" || token === "</div>") {
        if (text && !text.endsWith("\n")) text += "\n";
      } else if (match[1] !== undefined) {
        text += decodeJournalEntities(match[1]);
      }
    }
    return text.endsWith("\n") ? text.slice(0, -1) : text;
  }

  function journalHasContent(value) {
    return journalPlainText(value).trim().length > 0;
  }

  function defaultSchema() {
    return normalizeSchema(DEFAULT_SCHEMA);
  }

  function normalizeSchemaField(candidate, ids) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate) ||
        typeof candidate.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(candidate.id) ||
        ids.has(candidate.id) ||
        !["mood", "scale", "yesno", "text", "journal"].includes(candidate.type) ||
        typeof candidate.title !== "string" || !candidate.title.trim()) return null;
    if ((candidate.type === "journal" && candidate.id !== JOURNAL_FIELD_ID) ||
        (candidate.id === JOURNAL_FIELD_ID && candidate.type !== "journal")) return null;
    const field = {
      id: candidate.id,
      type: candidate.type,
      title: candidate.title.trim().slice(0, 80),
      deletedFromForm: candidate.deletedFromForm === true
    };
    if (field.type === "mood") {
      if (!Array.isArray(candidate.options)) return null;
      field.options = candidate.options.filter((option) =>
        Number.isInteger(option?.value) && option.value >= 1 && option.value <= 9 &&
        typeof option.label === "string" && option.label.trim() &&
        /^#[0-9a-f]{6}$/i.test(option.color)
      ).map((option) => {
        const color = option.color.toLowerCase();
        return {
          value: option.value,
          label: option.label.trim().slice(0, 48),
          color: LEGACY_MOOD_COLORS.get(color) || color
        };
      });
      if (field.options.length !== candidate.options.length || !field.options.length ||
          new Set(field.options.map((option) => option.value)).size !== field.options.length) return null;
    } else if (field.type === "scale") {
      if (!Number.isInteger(candidate.min) || !Number.isInteger(candidate.max) ||
          candidate.min < 0 || candidate.max > 9 || candidate.min > candidate.max ||
          !Array.isArray(candidate.labels) || candidate.labels.length !== candidate.max - candidate.min + 1) return null;
      field.min = candidate.min;
      field.max = candidate.max;
      field.labels = candidate.labels.map((label) => String(label).trim().slice(0, 48));
    } else if (field.type === "text") {
      field.size = candidate.size === "big" ? "big" : "small";
      field.textStyle = candidate.textStyle === "journal" ? "journal" : "plain";
    } else if (field.type === "journal") {
      field.title = JOURNAL_FIELD_TITLE;
      field.deletedFromForm = false;
    }
    if (!isRequiredField(field)) field.placement = customFieldPlacement(candidate);
    return field;
  }

  function ensureJournalField(fields) {
    if (!fields.some((field) => field.type === "journal")) {
      const journal = { id: JOURNAL_FIELD_ID, type: "journal", title: JOURNAL_FIELD_TITLE, deletedFromForm: false };
      const moodIndex = fields.findIndex((field) => field.type === "mood");
      if (moodIndex >= 0) fields.splice(moodIndex + 1, 0, journal);
      else fields.unshift(journal);
    }
    return fields;
  }

  function normalizeSchema(input) {
    if (!Array.isArray(input) || input.length === 0) return defaultSchema();
    const ids = new Set();
    const normalized = [];
    for (const candidate of input) {
      const field = normalizeSchemaField(candidate, ids);
      if (!field) continue;
      ids.add(field.id);
      normalized.push(field);
    }
    if (normalized.length !== input.length) throw new Error("The encrypted field schema is invalid; no schema was changed.");
    return ensureJournalField(normalized);
  }

  function legacySchemaFields(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) || !Array.isArray(input.fields)) return null;
    return input.fields.map((field) => {
      if (!field || typeof field !== "object" || Array.isArray(field) || field.type !== "scale") return field;
      const labels = field.labels && typeof field.labels === "object" && !Array.isArray(field.labels) ? field.labels : {};
      const labeledValues = Object.keys(labels).map(Number)
        .filter((value) => Number.isInteger(value) && value >= 0 && value <= 9)
        .sort((a, b) => a - b);
      const min = Number.isInteger(field.min) && field.min >= 0 && field.min <= 9
        ? field.min
        : (labeledValues.length ? labeledValues[0] : 0);
      const rawMax = Number.isInteger(field.max) && field.max >= 0 && field.max <= 9
        ? field.max
        : (labeledValues.length ? labeledValues[labeledValues.length - 1] : 9);
      const max = Math.max(min, rawMax);
      return {
        id: field.id,
        type: "scale",
        title: field.title,
        deletedFromForm: field.deletedFromForm === true,
        min,
        max,
        labels: Array.from({ length: max - min + 1 }, (_, index) => {
          const value = min + index;
          const label = labels[value];
          return typeof label === "string" && label.trim() ? label.trim().slice(0, 48) : String(value);
        })
      };
    });
  }

  function recoverSchema(input) {
    let source = input;
    let legacyFormat = false;
    const legacyFields = legacySchemaFields(input);
    if (legacyFields) {
      source = legacyFields;
      legacyFormat = true;
    }
    if (!Array.isArray(source) || source.length === 0) {
      return {
        schema: defaultSchema(),
        droppedInvalid: input !== undefined && input !== null && input !== "" && !Array.isArray(input) && !legacyFormat
      };
    }
    const ids = new Set();
    const normalized = [];
    let droppedInvalid = false;
    for (const candidate of source) {
      const field = normalizeSchemaField(candidate, ids);
      if (!field) {
        droppedInvalid = true;
        continue;
      }
      ids.add(field.id);
      normalized.push(field);
    }
    if (!normalized.length) {
      return { schema: defaultSchema(), droppedInvalid };
    }
    if (!normalized.some((field) => field.type === "mood")) {
      const mood = DEFAULT_SCHEMA.find((field) => field.type === "mood");
      normalized.unshift(structuredClone(mood));
    }
    return { schema: ensureJournalField(normalized), droppedInvalid };
  }

  function migrateRecord(source) {
    const record = {};
    if (!source || typeof source !== "object" || Array.isArray(source)) return record;
    const legacyValues = source.values && typeof source.values === "object" && !Array.isArray(source.values)
      ? source.values
      : null;
    const flat = legacyValues ? { ...legacyValues, ...source } : source;
    for (const [key, value] of Object.entries(flat)) {
      if (key === "values") continue;
      if (key === "updatedAt" && typeof value === "string") {
        record.updatedAt = value;
        continue;
      }
      const id = key === "grade" ? "mood" : key === "comment" ? "comment" : key;
      if (!schema.some((field) => field.id === id)) continue;
      if (value === null || value === undefined || value === "") continue;
      const field = schema.find((candidate) => candidate.id === id);
      if (field.type === "mood" || field.type === "scale") {
        const numeric = Number(value);
        if (Number.isFinite(numeric) && numeric >= (field.type === "mood" ? 1 : 0) && numeric <= 9 &&
            (field.type !== "mood" || Number.isInteger(numeric))) record[id] = numeric;
      } else if (field.type === "yesno" && ["yes", "no"].includes(value)) {
        record[id] = value;
      } else if (field.type === "text" && typeof value === "string") {
        if (field.textStyle === "journal") {
          const rich = sanitizeJournalHtml(value);
          if (journalHasContent(rich)) record[id] = rich;
        } else {
          record[id] = value.slice(0, 4000);
        }
      } else if (field.type === "journal" && typeof value === "string") {
        const journal = sanitizeJournalHtml(value);
        if (journalHasContent(journal)) record[id] = journal;
      }
    }
    return record;
  }

  function sanitizeDailyEntries(input) {
    const cleaned = {};
    for (const [date, source] of Object.entries(input)) {
      if (date === SCHEMA_ENTRY_DATE || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      const record = migrateRecord(source);
      if (Object.keys(record).some((key) => key !== "updatedAt")) cleaned[date] = record;
    }
    return cleaned;
  }

  function isDailyRecord(record) {
    return Boolean(record && Object.keys(record).some((key) => key !== "updatedAt"));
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

  function devicePinStorageKey(userId = currentUser?.id) {
    return userId ? `spirits-device-key:${userId}` : null;
  }

  function readStoredDevicePin(userId = currentUser?.id) {
    const key = devicePinStorageKey(userId);
    const stored = key && localStorage.getItem(key);
    if (!stored) return null;
    try {
      const record = JSON.parse(stored);
      return record && typeof record === "object" ? record : null;
    } catch {
      return null;
    }
  }

  function hasDevicePin(userId = currentUser?.id) {
    return Boolean(readStoredDevicePin(userId));
  }

  function isLegacyDevicePin(userId = currentUser?.id) {
    const record = readStoredDevicePin(userId);
    return Boolean(record) && (record.version !== DEVICE_PIN_VERSION || record.pinLength !== PIN_LENGTH);
  }

  async function saveDevicePin(pin, key = masterKey) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const wrappingKey = await deriveWrappingKey(pin, salt, DEVICE_PIN_ITERATIONS);
    const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    try {
      const ciphertext = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(`${currentUser.id}:device-pin`) },
        wrappingKey,
        rawKey
      );
      const storageKey = devicePinStorageKey();
      if (!storageKey) throw new Error("The current user is unavailable.");
      localStorage.setItem(storageKey, JSON.stringify({
        version: DEVICE_PIN_VERSION,
        pinLength: PIN_LENGTH,
        ciphertext: toBase64(new Uint8Array(ciphertext)),
        iv: toBase64(iv),
        salt: toBase64(salt),
        iterations: DEVICE_PIN_ITERATIONS
      }));
    } finally {
      rawKey.fill(0);
    }
  }

  async function unwrapDevicePin(pin) {
    const storageKey = devicePinStorageKey();
    const stored = storageKey && localStorage.getItem(storageKey);
    if (!stored) throw new Error("No trusted-device PIN is set up. Use your account password.");
    let wrapped;
    try {
      wrapped = JSON.parse(stored);
    } catch {
      throw new Error("The trusted-device PIN settings are invalid. Use your account password.");
    }
    if (!wrapped || !Number.isInteger(wrapped.iterations) || wrapped.iterations < 210000) {
      throw new Error("The trusted-device PIN settings are invalid. Use your account password.");
    }
    const wrappingKey = await deriveWrappingKey(pin, fromBase64(wrapped.salt), wrapped.iterations);
    try {
      const rawKey = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: fromBase64(wrapped.iv), additionalData: new TextEncoder().encode(`${currentUser.id}:device-pin`) },
        wrappingKey,
        fromBase64(wrapped.ciphertext)
      );
      return crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);
    } catch {
      throw new Error("That PIN could not unlock this trusted device. Use your account password or Recovery Key.");
    }
  }

  function pinDigitInputs(container) {
    return container ? [...container.querySelectorAll(".pin-digit")] : [];
  }

  function readPinDigits(container) {
    return pinDigitInputs(container).map((input) => input.value.replace(/\D/g, "")).join("");
  }

  function clearPinDigits(container) {
    pinDigitInputs(container).forEach((input) => { input.value = ""; });
  }

  function focusPinDigits(container, index = 0) {
    const inputs = pinDigitInputs(container);
    if (!inputs.length) return;
    const target = inputs[Math.max(0, Math.min(index, inputs.length - 1))];
    target.focus();
    target.select?.();
  }

  function setPinDigitsDisabled(container, disabled) {
    pinDigitInputs(container).forEach((input) => { input.disabled = disabled; });
  }

  function distributePinDigits(container, startIndex, digits) {
    const inputs = pinDigitInputs(container);
    digits.split("").slice(0, inputs.length - startIndex).forEach((digit, offset) => {
      inputs[startIndex + offset].value = digit;
    });
  }

  function clearPinInputs() {
    clearPinDigits(elements.pinDigits);
    clearPinDigits(elements.pinCreateDigits);
    clearPinDigits(elements.pinConfirmDigits);
    elements.pinLegacyInput.value = "";
  }

  function wirePinDigits(container, onComplete, onProgress) {
    const inputs = pinDigitInputs(container);
    inputs.forEach((input, index) => {
      input.addEventListener("input", () => {
        if (input.disabled) return;
        const digits = input.value.replace(/\D/g, "");
        if (digits.length > 1) {
          inputs.forEach((item, itemIndex) => {
            if (itemIndex >= index) item.value = "";
          });
          distributePinDigits(container, index, digits);
          onProgress?.();
          if (readPinDigits(container).length === inputs.length) {
            input.blur();
            onComplete();
          } else {
            focusPinDigits(container, Math.min(index + digits.length, inputs.length - 1));
          }
          return;
        }
        input.value = digits.slice(-1);
        if (input.value && index < inputs.length - 1) focusPinDigits(container, index + 1);
        onProgress?.();
        if (readPinDigits(container).length === inputs.length) {
          input.blur();
          onComplete();
        }
      });
      input.addEventListener("keydown", (event) => {
        if (event.key === "Backspace" && !input.value && index > 0) {
          event.preventDefault();
          inputs[index - 1].value = "";
          focusPinDigits(container, index - 1);
          onProgress?.();
        } else if (event.key === "ArrowLeft" && index > 0) {
          event.preventDefault();
          focusPinDigits(container, index - 1);
        } else if (event.key === "ArrowRight" && index < inputs.length - 1) {
          event.preventDefault();
          focusPinDigits(container, index + 1);
        }
      });
      input.addEventListener("paste", (event) => {
        const pasted = (event.clipboardData?.getData("text") || "").replace(/\D/g, "");
        if (!pasted) return;
        event.preventDefault();
        distributePinDigits(container, 0, pasted);
        onProgress?.();
        const filled = readPinDigits(container);
        if (filled.length === inputs.length) {
          inputs[inputs.length - 1].blur();
          onComplete();
        } else {
          focusPinDigits(container, filled.length);
        }
      });
      input.addEventListener("focus", () => input.select?.());
    });
  }

  function setAccessButtonBusy(button, busy) {
    if (!button) return;
    button.classList.toggle("is-busy", busy);
    button.setAttribute("aria-busy", String(busy));
    const label = busy ? button.dataset.busyLabel : button.dataset.idleLabel;
    if (label) button.textContent = label;
  }

  function setInputsReadOnly(inputs, readOnly) {
    for (const input of inputs) {
      if (input) input.readOnly = readOnly;
    }
  }

  function setControlsDisabled(controls, disabled) {
    for (const control of controls) {
      if (control) control.disabled = disabled;
    }
  }

  function setAuthBusy(busy) {
    elements.authForm.classList.toggle("is-busy", busy);
    elements.authForm.setAttribute("aria-busy", String(busy));
    setInputsReadOnly([elements.authEmail, elements.authPassword], busy);
    setControlsDisabled([elements.authSubmit, elements.authSwitch, elements.forgotPassword], busy);
    setAccessButtonBusy(elements.authSubmit, busy);
  }

  function setUnlockBusy(busy) {
    elements.unlockForm.classList.toggle("is-busy", busy);
    elements.unlockForm.setAttribute("aria-busy", String(busy));
    setInputsReadOnly([elements.unlockPassword], busy);
    setControlsDisabled([elements.unlockSubmit, elements.lockedLogout], busy);
    setAccessButtonBusy(elements.unlockSubmit, busy);
  }

  function pinEntryComplete() {
    if (isLegacyDevicePin()) return elements.pinLegacyInput.value.trim().length > 0;
    return readPinDigits(elements.pinDigits).length === PIN_LENGTH;
  }

  function syncPinUnlockState() {
    if (!elements.pinSubmit) return;
    elements.pinSubmit.disabled = pinSubmissionInFlight || !pinEntryComplete();
  }

  function pinSetupComplete() {
    return readPinDigits(elements.pinCreateDigits).length === PIN_LENGTH &&
      readPinDigits(elements.pinConfirmDigits).length === PIN_LENGTH;
  }

  function syncPinSetupState() {
    if (!elements.pinSetupSubmit) return;
    elements.pinSetupSubmit.disabled = pinSetupInFlight || !pinSetupComplete();
  }

  function setPinUnlockBusy(busy) {
    elements.pinForm.classList.toggle("is-busy", busy);
    elements.pinDigits.classList.toggle("is-busy", busy);
    setPinDigitsDisabled(elements.pinDigits, busy);
    elements.pinLegacyInput.disabled = busy;
    elements.pinUsePassword.disabled = busy;
    elements.pinLockedLogout.disabled = busy;
    setAccessButtonBusy(elements.pinSubmit, busy);
    syncPinUnlockState();
  }

  function setPinSetupBusy(busy) {
    elements.pinSetupForm.classList.toggle("is-busy", busy);
    setPinDigitsDisabled(elements.pinCreateDigits, busy);
    setPinDigitsDisabled(elements.pinConfirmDigits, busy);
    setAccessButtonBusy(elements.pinSetupSubmit, busy);
    syncPinSetupState();
  }

  function focusPinUnlockEntry() {
    if (isLegacyDevicePin()) {
      elements.pinLegacyInput.focus();
    } else {
      focusPinDigits(elements.pinDigits, 0);
    }
  }

  function showPinScreen() {
    const legacy = isLegacyDevicePin();
    elements.pinLegacyField.hidden = !legacy;
    elements.pinLegacyInput.required = legacy;
    elements.pinDigitField.hidden = legacy;
    elements.pinDigits.classList.remove("is-busy");
    elements.pinIntro.textContent = legacy
      ? "Your saved PIN uses the older format. Enter it once to unlock, then choose a new 4-digit PIN for this device."
      : "Enter your 4-digit device PIN to open your journal. If the PIN does not work, use your account password or Recovery Key instead.";
    elements.pinSubmit.dataset.idleLabel = legacy ? "Unlock and update PIN" : "Unlock journal";
    elements.pinSubmit.dataset.busyLabel = "Unlocking…";
    clearPinInputs();
    setAccessStatus(elements.pinStatus, "");
    showAccessScreen(elements.pinScreen);
    setPinUnlockBusy(false);
    focusPinUnlockEntry();
  }

  function showPinSetupScreen() {
    const replacingLegacy = isLegacyDevicePin();
    elements.pinSetupIntro.textContent = replacingLegacy
      ? "Choose a new 4-digit PIN to replace the older PIN on this device. It is stored only on this device and does not replace your account password or Recovery Key."
      : "Your 4-digit PIN is stored only on this device. It does not replace your account password or Recovery Key.";
    elements.pinSetupSubmit.dataset.idleLabel = "Save PIN and open journal";
    elements.pinSetupSubmit.dataset.busyLabel = "Saving PIN…";
    clearPinDigits(elements.pinCreateDigits);
    clearPinDigits(elements.pinConfirmDigits);
    setAccessStatus(
      elements.pinSetupStatus,
      replacingLegacy ? "Your old PIN was accepted. Set a new 4-digit PIN to finish updating this device." : ""
    );
    showAccessScreen(elements.pinSetupScreen);
    setPinSetupBusy(false);
    focusPinDigits(elements.pinCreateDigits, 0);
  }

  async function encryptEntry(date, record) {
    if (!masterKey || !currentUser) throw new Error("Unlock your journal before saving entries.");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const additionalData = new TextEncoder().encode(`${currentUser.id}:${date}`);
    const payload = new TextEncoder().encode(JSON.stringify({ ...record, version: ENCRYPTION_VERSION }));
    const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, masterKey, payload);
    return {
      user_id: currentUser.id,
      entry_date: date,
      ciphertext: toBase64(new Uint8Array(ciphertext)),
      iv: toBase64(iv),
      encryption_version: ENCRYPTION_VERSION,
      updated_at: record.updatedAt || new Date().toISOString()
    };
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

  function nextUpdatedAt(previousUpdatedAt) {
    const now = Date.now();
    const previousTime = previousUpdatedAt ? Date.parse(previousUpdatedAt) : NaN;
    return new Date(Number.isFinite(previousTime) && now <= previousTime ? previousTime + 1 : now).toISOString();
  }

  async function saveEntryRow(date, record, expectedUpdatedAt, conflictMessage) {
    const nextRecord = { ...record, updatedAt: nextUpdatedAt(expectedUpdatedAt) };
    const row = await encryptEntry(date, nextRecord);
    let savedRow;
    let error;
    if (expectedUpdatedAt) {
      ({ data: savedRow, error } = await supabaseClient
        .from("entries")
        .update({
          ciphertext: row.ciphertext,
          iv: row.iv,
          encryption_version: row.encryption_version,
          updated_at: row.updated_at
        })
        .eq("user_id", currentUser.id)
        .eq("entry_date", date)
        .eq("updated_at", expectedUpdatedAt)
        .select("entry_date,updated_at")
        .maybeSingle());
    } else {
      ({ data: savedRow, error } = await supabaseClient
        .from("entries")
        .insert(row)
        .select("entry_date,updated_at")
        .maybeSingle());
    }
    if (error) {
      if (error.code === "23505") throw new Error(conflictMessage);
      throw error;
    }
    if (!savedRow) {
      if (expectedUpdatedAt) throw new Error(conflictMessage);
      throw new Error("The entry could not be saved.");
    }
    return { record: nextRecord, row: savedRow };
  }

  async function loadCloudEntries() {
    const [{ data, error }, { data: schemaRow, error: schemaError }] = await Promise.all([
      supabaseClient
      .from("entries")
      .select("entry_date,ciphertext,iv,encryption_version,updated_at")
      .eq("user_id", currentUser.id)
      .neq("entry_date", SCHEMA_ENTRY_DATE),
      supabaseClient
        .from("entries")
        .select("entry_date,ciphertext,iv,encryption_version,updated_at")
        .eq("user_id", currentUser.id)
        .eq("entry_date", SCHEMA_ENTRY_DATE)
        .maybeSingle()
    ]);
    if (error) throw error;
    if (schemaError) throw schemaError;
    const storedSchemaRecord = schemaRow ? await decryptEntry(schemaRow) : null;
    const storedSchema = storedSchemaRecord?.schema;
    schemaUpdatedAt = storedSchemaRecord?.updatedAt || null;
    let schemaDroppedInvalid = false;
    if (schemaRow) {
      const recovered = recoverSchema(storedSchema);
      schema = recovered.schema;
      schemaDroppedInvalid = recovered.droppedInvalid;
    } else {
      schema = defaultSchema();
    }
    const decrypted = await Promise.all(data.map(async (row) => {
      const source = await decryptEntry(row);
      const needsMigration = !schemaDroppedInvalid && Object.keys(source).some((key) =>
        key === "grade" || key === "values" ||
        (key !== "updatedAt" && !schema.some((field) => field.id === key))
      );
      return [row.entry_date, migrateRecord(source), needsMigration];
    }));
    entries = sanitizeDailyEntries(Object.fromEntries(decrypted.map(([date, record]) => [date, record])));
    if (!schemaRow || (!schemaDroppedInvalid && JSON.stringify(schema) !== JSON.stringify(storedSchema))) await saveSchema(schema);
    const migratedRecords = Object.fromEntries(
      decrypted
        .filter(([, record, needsMigration]) => needsMigration && isDailyRecord(record))
        .map(([date, record]) => [date, record])
    );
    if (Object.keys(migratedRecords).length) await saveCloudEntries(migratedRecords);
    renderMetricOptions();
    renderMainFields();
    renderDailyFields();
    renderHome();
    renderData();
  }

  async function saveCloudEntries(records) {
    const dailyRecords = Object.fromEntries(Object.entries(records).filter(([date]) => date !== SCHEMA_ENTRY_DATE));
    const dates = Object.keys(dailyRecords);
    if (!dates.length) return;
    const conflictMessage = "This entry changed elsewhere. Reload your journal before saving changes.";
    const saved = await Promise.all(dates.map(async (date) => [
      date,
      await saveEntryRow(date, dailyRecords[date], entries[date]?.updatedAt || null, conflictMessage)
    ]));
    for (const [date, { record, row }] of saved) {
      const migrated = migrateRecord(record);
      migrated.updatedAt = row.updated_at;
      entries[date] = migrated;
    }
    renderHome();
    renderData();
    renderAnalysis();
  }

  async function saveSchema(nextSchema) {
    const normalized = organizeSchema(normalizeSchema(nextSchema));
    const { row: savedRow } = await saveEntryRow(
      SCHEMA_ENTRY_DATE,
      { schema: normalized },
      schemaUpdatedAt,
      "The field settings changed elsewhere. Reload your journal before saving changes."
    );
    schema = normalized;
    schemaUpdatedAt = savedRow.updated_at;
    const currentKey = elements.entryDate.value;
    const savedRecord = currentKey ? entries[currentKey] || {} : {};
    renderMoodOptions();
    renderMetricOptions();
    renderMainFields(savedRecord);
    renderDailyFields(savedRecord);
    renderHome();
    renderData();
    renderAnalysis();
  }

  function setStatus(message, isError = false) {
    elements.appStatus.textContent = message;
    elements.appStatus.dataset.error = String(isError);
    elements.appStatus.hidden = !message;
  }

  function isStandaloneApp() {
    return window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
      window.navigator.standalone === true;
  }

  function isIOSDevice() {
    const userAgent = window.navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(userAgent) ||
      (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  }

  function isMobileInstallDevice() {
    return isIOSDevice() || /Android/i.test(window.navigator.userAgent || "");
  }

  function updateInstallButtons() {
    const visible = !installCompleted && !isStandaloneApp() &&
      (Boolean(deferredInstallPrompt) || isMobileInstallDevice());
    elements.installButtons.forEach((button) => { button.hidden = !visible; });
  }

  function showInstallInstructions() {
    const userAgent = window.navigator.userAgent || "";
    elements.installInstructions.textContent = isIOSDevice()
      ? "Tap your browser’s Share button, then choose “Add to Home Screen.”"
      : /Android/i.test(userAgent)
        ? "Open your browser menu and choose “Install app” or “Add to Home screen.”"
        : "Open your browser menu and choose its install or add-to-home-screen option.";
    elements.installDialog.showModal();
  }

  async function handleInstallClick() {
    if (!deferredInstallPrompt) {
      showInstallInstructions();
      return;
    }
    const prompt = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      installCompleted = outcome === "accepted" || isStandaloneApp();
      updateInstallButtons();
    } catch (error) {
      elements.installInstructions.textContent = `The install prompt could not be opened: ${error.message}`;
      elements.installDialog.showModal();
      installCompleted = isStandaloneApp();
      updateInstallButtons();
    }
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
    const field = moodField();
    const card = document.querySelector(".mood-card");
    card.hidden = !field || field.deletedFromForm;
    if (!field || field.deletedFromForm) return;
    document.querySelector("#mood-label").textContent = field.title;
    const options = [...field.options].sort((a, b) => b.value - a.value);
    for (const mood of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mood-choice";
      button.dataset.value = String(mood.value);
      button.setAttribute("aria-pressed", String(selectedGrade === mood.value));
      button.setAttribute("aria-label", `${mood.value}, ${mood.label}`);
      button.style.setProperty("--mood-color", mood.color);
      const swatch = document.createElement("span");
      swatch.className = "mood-symbol";
      swatch.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "mood-name";
      label.textContent = mood.label;
      const value = document.createElement("span");
      value.className = "mood-grade";
      value.textContent = `${mood.value} / 9`;
      button.append(swatch, label, value);
      button.addEventListener("click", () => {
        selectedGrade = mood.value;
        elements.moodError.hidden = true;
        renderMoodOptions();
      });
      elements.moodOptions.append(button);
    }
  }

  function appendRichTextComposer(wrapper, field, saved, ariaLabelledBy) {
    const toolbar = document.createElement("div");
    toolbar.className = "journal-toolbar";
    toolbar.setAttribute("role", "toolbar");
    toolbar.setAttribute("aria-label", `${field.title} formatting`);
    const boldButton = document.createElement("button");
    boldButton.type = "button";
    boldButton.className = "journal-format-button";
    boldButton.setAttribute("aria-label", "Bold");
    boldButton.setAttribute("aria-pressed", "false");
    boldButton.title = "Bold (Ctrl/⌘ B)";
    boldButton.dataset.formatCommand = "bold";
    const boldMark = document.createElement("strong");
    boldMark.textContent = "B";
    boldButton.append(boldMark);
    const italicButton = document.createElement("button");
    italicButton.type = "button";
    italicButton.className = "journal-format-button";
    italicButton.setAttribute("aria-label", "Italic");
    italicButton.setAttribute("aria-pressed", "false");
    italicButton.title = "Italic (Ctrl/⌘ I)";
    italicButton.dataset.formatCommand = "italic";
    const italicMark = document.createElement("em");
    italicMark.textContent = "I";
    italicButton.append(italicMark);
    const toolbarHint = document.createElement("span");
    toolbarHint.className = "journal-toolbar-hint";
    toolbarHint.textContent = "Select text to make it bold or italic.";
    toolbar.append(boldButton, italicButton, toolbarHint);

    const page = document.createElement("div");
    page.className = "journal-page";
    const editor = document.createElement("div");
    editor.className = "journal-editor rich-text-editor";
    editor.setAttribute("contenteditable", "true");
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-multiline", "true");
    if (ariaLabelledBy) editor.setAttribute("aria-labelledby", ariaLabelledBy);
    editor.dataset.placeholder = "Write a note…";
    editor.dataset.fieldId = field.id;
    editor.dataset.size = field.size === "big" ? "big" : "small";
    editor.setAttribute("spellcheck", "true");
    editor.innerHTML = sanitizeJournalHtml(typeof saved[field.id] === "string" ? saved[field.id] : "");
    page.append(editor);

    const actions = document.createElement("div");
    actions.className = "journal-actions";
    const hint = document.createElement("p");
    hint.className = "journal-hint";
    hint.textContent = "The page grows as you write.";
    const resizeButton = document.createElement("button");
    resizeButton.type = "button";
    resizeButton.className = "text-button journal-resize-button";
    resizeButton.textContent = "Expand";
    resizeButton.setAttribute("aria-expanded", "false");
    actions.append(hint, resizeButton);

    const refresh = () => {
      setRichTextEmptyState(editor);
      updateRichToolbarState(editor, boldButton, italicButton);
    };
    for (const [command, button] of [["bold", boldButton], ["italic", italicButton]]) {
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => {
        applyRichTextFormat(editor, command, boldButton, italicButton);
        setRichTextEmptyState(editor);
      });
    }
    editor.addEventListener("input", refresh);
    editor.addEventListener("focus", refresh);
    editor.addEventListener("keyup", refresh);
    editor.addEventListener("mouseup", refresh);
    editor.addEventListener("keydown", (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const command = key === "b" ? "bold" : key === "i" ? "italic" : "";
      if (!command) return;
      event.preventDefault();
      applyRichTextFormat(editor, command, boldButton, italicButton);
      setRichTextEmptyState(editor);
    });
    editor.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text/plain");
      if (typeof text !== "string") return;
      event.preventDefault();
      insertPlainTextIntoEditor(editor, text);
      refresh();
    });
    resizeButton.addEventListener("click", () => {
      const expanded = resizeButton.getAttribute("aria-expanded") !== "true";
      resizeButton.setAttribute("aria-expanded", String(expanded));
      resizeButton.textContent = expanded ? "Reduce" : "Expand";
      editor.classList.toggle("is-expanded", expanded);
    });
    setRichTextEmptyState(editor);
    updateRichToolbarState(editor, boldButton, italicButton);
    wrapper.append(toolbar, page, actions);
  }

  function buildFieldControl(field, saved, options = {}) {
    const isRichText = field.type === "text" && field.textStyle === "journal";
    const wrapper = document.createElement(isRichText ? "div" : "label");
    wrapper.className = `field${field.type === "text" ? " field-wide" : ""}${isRichText ? " rich-text-field" : ""}`;
    wrapper.dataset.fieldId = field.id;
    const includeLabel = options.includeLabel !== false;
    let labelId = options.titleId || "";
    if (includeLabel) {
      const caption = document.createElement("span");
      caption.textContent = field.title;
      if (isRichText) {
        labelId = `field-label-${field.id}`;
        caption.id = labelId;
      }
      wrapper.append(caption);
    }
    const labelControl = (control) => {
      if (!includeLabel && options.titleId && typeof control?.setAttribute === "function") {
        control.setAttribute("aria-labelledby", options.titleId);
      }
      return control;
    };
    if (field.type === "scale") {
      const select = document.createElement("select");
      select.name = field.id;
      const blank = document.createElement("option");
      blank.value = "";
      blank.textContent = "Not noted";
      select.append(blank);
      for (let value = field.min; value <= field.max; value += 1) {
        const option = document.createElement("option");
        option.value = String(value);
        option.textContent = `${value} · ${field.labels[value - field.min] || value}`;
        select.append(option);
      }
      if (saved[field.id] !== undefined) {
        const previousValue = String(saved[field.id]);
        if (![...select.options].some((option) => option.value === previousValue)) {
          const historical = document.createElement("option");
          historical.value = previousValue;
          historical.textContent = `${previousValue} · Previously recorded`;
          select.append(historical);
        }
        select.value = previousValue;
      }
      wrapper.append(labelControl(select));
    } else if (field.type === "yesno") {
      const controls = document.createElement("div");
      controls.className = "yesno-toggle";
      controls.setAttribute("role", "group");
      controls.setAttribute("aria-label", field.title);
      const hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = field.id;
      hidden.value = saved[field.id] || "";
      for (const value of ["yes", "no"]) {
        const choice = document.createElement("button");
        choice.type = "button";
        choice.className = "yesno-choice";
        choice.textContent = value === "yes" ? "Yes" : "No";
        choice.setAttribute("aria-pressed", String(hidden.value === value));
        choice.addEventListener("click", () => {
          hidden.value = hidden.value === value ? "" : value;
          controls.querySelectorAll("button").forEach((item) => item.setAttribute("aria-pressed", String(item === choice && hidden.value === value)));
        });
        controls.append(choice);
      }
      controls.append(hidden);
      wrapper.append(controls);
    } else if (isRichText) {
      appendRichTextComposer(wrapper, field, saved, labelId);
    } else if (field.type === "text") {
      const textarea = document.createElement("textarea");
      textarea.name = field.id;
      textarea.maxLength = 4000;
      textarea.rows = field.size === "big" ? 6 : 3;
      textarea.placeholder = "Write a note…";
      textarea.value = saved[field.id] || "";
      wrapper.append(labelControl(textarea));
      if (field.size === "big") {
        const expand = document.createElement("button");
        expand.type = "button";
        expand.className = "text-button expand-text";
        expand.textContent = "Expand";
        expand.setAttribute("aria-expanded", "false");
        expand.addEventListener("click", () => {
          const expanded = expand.getAttribute("aria-expanded") !== "true";
          expand.setAttribute("aria-expanded", String(expanded));
          expand.textContent = expanded ? "Reduce" : "Expand";
          textarea.rows = expanded ? 16 : 6;
        });
        wrapper.append(expand);
      }
    }
    return wrapper;
  }

  function renderDailyFields(saved = {}) {
    elements.dailyFields.replaceChildren();
    for (const field of activeDetailFields()) {
      elements.dailyFields.append(buildFieldControl(field, saved, { includeLabel: true }));
    }
  }

  function renderMainFields(saved = {}) {
    elements.mainFields.replaceChildren();
    for (const field of activeMainFields()) {
      const card = document.createElement("section");
      card.className = "form-card main-field-card";
      card.dataset.fieldId = field.id;
      const heading = document.createElement("div");
      heading.className = "form-card-heading main-field-heading";
      const headingCopy = document.createElement("div");
      const kicker = document.createElement("p");
      kicker.className = "card-kicker";
      kicker.textContent = "ENTRY FIELD";
      const title = document.createElement("h2");
      title.id = `main-field-title-${field.id}`;
      title.textContent = field.title;
      headingCopy.append(kicker, title);
      const optional = document.createElement("span");
      optional.className = "optional-tag";
      optional.textContent = "Optional";
      heading.append(headingCopy, optional);
      card.append(heading, buildFieldControl(field, saved, { includeLabel: false, titleId: title.id }));
      elements.mainFields.append(card);
    }
  }

  function setRichTextEmptyState(editor) {
    editor.dataset.empty = String(!journalHasContent(editor.innerHTML));
  }

  function setJournalEmptyState() {
    setRichTextEmptyState(elements.journalEditor);
  }

  function selectionInEditor(editor) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount) return false;
    const node = selection.anchorNode;
    return Boolean(editor) && (node === editor || editor.contains(node));
  }

  function updateRichToolbarState(editor, boldButton, italicButton) {
    if (!editor) return;
    const inEditor = selectionInEditor(editor);
    for (const [command, button] of [["bold", boldButton], ["italic", italicButton]]) {
      let active = false;
      if (inEditor && button && typeof document.queryCommandState === "function") {
        try { active = document.queryCommandState(command) === true; } catch { active = false; }
      }
      button?.setAttribute("aria-pressed", String(active));
    }
  }

  function updateJournalToolbarState() {
    updateRichToolbarState(elements.journalEditor, elements.journalBoldButton, elements.journalItalicButton);
  }

  function updateAllRichToolbarStates() {
    updateJournalToolbarState();
    for (const fieldRoot of document.querySelectorAll(".rich-text-field")) {
      const editor = fieldRoot.querySelector(".journal-editor");
      updateRichToolbarState(
        editor,
        fieldRoot.querySelector('[data-format-command="bold"]'),
        fieldRoot.querySelector('[data-format-command="italic"]')
      );
    }
  }

  function applyRichTextFormat(editor, command, boldButton, italicButton) {
    editor.focus();
    try { document.execCommand("styleWithCSS", false, false); } catch { /* older browsers */ }
    try { document.execCommand(command, false, null); } catch { /* older browsers */ }
    setRichTextEmptyState(editor);
    updateRichToolbarState(editor, boldButton, italicButton);
  }

  function applyJournalFormat(command) {
    applyRichTextFormat(elements.journalEditor, command, elements.journalBoldButton, elements.journalItalicButton);
  }

  function insertPlainTextIntoEditor(editor, text) {
    const selection = window.getSelection?.();
    if (!selection || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;
    range.deleteContents();
    if (!text) return;
    const fragment = document.createDocumentFragment();
    text.replace(/\r\n?/g, "\n").split("\n").forEach((line, index) => {
      if (index > 0) fragment.append(document.createElement("br"));
      if (line) fragment.append(document.createTextNode(line));
    });
    const last = fragment.lastChild;
    range.insertNode(fragment);
    if (last) {
      const after = document.createRange();
      after.setStartAfter(last);
      after.collapse(true);
      selection.removeAllRanges();
      selection.addRange(after);
    }
  }

  function insertJournalPlainText(text) {
    insertPlainTextIntoEditor(elements.journalEditor, text);
  }

  function renderJournalField(saved = {}) {
    const field = journalField();
    elements.journalCard.hidden = !field || field.deletedFromForm;
    if (!field || field.deletedFromForm) {
      elements.journalEditor.innerHTML = "";
      elements.journalEditor.dataset.empty = "true";
      return;
    }
    elements.journalLabel.textContent = field.title;
    const value = typeof saved[field.id] === "string" ? saved[field.id] : "";
    elements.journalEditor.innerHTML = sanitizeJournalHtml(value);
    elements.journalEditor.classList.remove("is-expanded");
    elements.journalResizeButton.setAttribute("aria-expanded", "false");
    elements.journalResizeButton.textContent = "Expand";
    setJournalEmptyState();
    updateJournalToolbarState();
  }

  function populateForm(date) {
    const key = localDateKey(date);
    const saved = entries[key];
    elements.entryDate.value = key;
    selectedGrade = saved?.mood ?? null;
    elements.saveLabel.textContent = saved ? "Update entry" : "Save entry";
    updateShiftButton(key, saved);
    elements.moodError.hidden = true;
    elements.entryForm.reset();
    elements.entryDate.value = key;
    renderMainFields(saved || {});
    renderDailyFields(saved || {});
    renderJournalField(saved || {});
    elements.detailsCard.open = activeDetailFields().length > 0;
    renderMoodOptions();
  }

  function updateShiftButton(date, record = entries[date]) {
    const destination = previousDateKey(date);
    const hasEntry = isDailyRecord(record);
    const destinationHasEntry = isDailyRecord(entries[destination]);
    const cannotShift = destination === SCHEMA_ENTRY_DATE;
    elements.shiftEntryButton.disabled = !hasEntry || cannotShift || destinationHasEntry;
    elements.shiftEntryButton.title = !hasEntry
      ? "Save this entry before moving it."
      : cannotShift
        ? "This entry cannot be moved any further back."
        : destinationHasEntry
          ? "The previous day already has an entry."
          : `Move this entry to ${formatDate(parseDateKey(destination))}.`;
    elements.shiftEntryStatus.textContent = "";
    elements.shiftEntryStatus.hidden = true;
    elements.shiftEntryStatus.dataset.error = "false";
  }

  async function shiftEntryBack(date) {
    const destination = previousDateKey(date);
    const record = entries[date];
    if (!isDailyRecord(record) || destination === SCHEMA_ENTRY_DATE || isDailyRecord(entries[destination])) {
      throw new Error("The previous day is not available for this entry.");
    }

    const { data: sourceRow, error: sourceError } = await supabaseClient
      .from("entries")
      .select("entry_date,ciphertext,iv,encryption_version,updated_at")
      .eq("user_id", currentUser.id)
      .eq("entry_date", date)
      .maybeSingle();
    if (sourceError) throw sourceError;
    if (!sourceRow) throw new Error("This entry is no longer available to shift.");
    if (sourceRow.updated_at !== record.updatedAt) {
      throw new Error("This entry changed elsewhere. Reload your journal before shifting it.");
    }

    const { data: existingDestination, error: destinationError } = await supabaseClient
      .from("entries")
      .select("entry_date,ciphertext,iv,encryption_version,updated_at")
      .eq("user_id", currentUser.id)
      .eq("entry_date", destination)
      .maybeSingle();
    if (destinationError) throw destinationError;
    if (existingDestination) {
      const rawDestination = await decryptEntry(existingDestination);
      if (isDailyRecord(rawDestination)) {
        if (isDailyRecord(migrateRecord(rawDestination))) {
          throw new Error("The previous day already has an entry.");
        }
        throw new Error("The previous day already has stored data that cannot be overwritten.");
      }
    }

    const nextRecord = { ...record, updatedAt: new Date().toISOString() };
    const destinationRow = await encryptEntry(destination, nextRecord);
    let savedDestinationRow;
    if (existingDestination) {
      const { data: updatedRow, error: updateError } = await supabaseClient
        .from("entries")
        .update({
          ciphertext: destinationRow.ciphertext,
          iv: destinationRow.iv,
          encryption_version: destinationRow.encryption_version,
          updated_at: destinationRow.updated_at
        })
        .eq("user_id", currentUser.id)
        .eq("entry_date", destination)
        .eq("ciphertext", existingDestination.ciphertext)
        .eq("iv", existingDestination.iv)
        .select("entry_date,updated_at")
        .maybeSingle();
      if (updateError) throw updateError;
      if (!updatedRow) {
        throw new Error("The previous day changed elsewhere. Reload your journal before shifting this entry.");
      }
      savedDestinationRow = updatedRow;
    } else {
      const { data: insertedRow, error: insertError } = await supabaseClient
        .from("entries")
        .insert(destinationRow)
        .select("entry_date,updated_at")
        .maybeSingle();
      if (insertError) {
        if (insertError.code === "23505") {
          const { data: conflictRow, error: conflictError } = await supabaseClient
            .from("entries")
            .select("entry_date")
            .eq("user_id", currentUser.id)
            .eq("entry_date", destination)
            .maybeSingle();
          if (!conflictError && conflictRow) throw new Error("The previous day already has an entry.");
          const detail = [insertError.message, insertError.details].filter(Boolean).join(" — ");
          throw new Error(detail || "A database unique constraint blocked moving this entry.");
        }
        throw insertError;
      }
      if (!insertedRow) throw new Error("The entry could not be moved to the previous day.");
      savedDestinationRow = insertedRow;
    }

    const { data: deletedRows, error: deleteError } = await supabaseClient
      .from("entries")
      .delete()
      .eq("user_id", currentUser.id)
      .eq("entry_date", date)
      .eq("ciphertext", sourceRow.ciphertext)
      .eq("iv", sourceRow.iv)
      .select("entry_date");
    if (deleteError || !Array.isArray(deletedRows) || deletedRows.length !== 1) {
      if (existingDestination) {
        const { data: restoredRows, error: rollbackError } = await supabaseClient
          .from("entries")
          .update({
            ciphertext: existingDestination.ciphertext,
            iv: existingDestination.iv,
            encryption_version: existingDestination.encryption_version,
            updated_at: existingDestination.updated_at
          })
          .eq("user_id", currentUser.id)
          .eq("entry_date", destination)
          .eq("ciphertext", destinationRow.ciphertext)
          .eq("iv", destinationRow.iv)
          .select("entry_date");
        if (rollbackError || !Array.isArray(restoredRows) || restoredRows.length !== 1) {
          throw new Error(`The original entry could not be removed, and the previous empty row could not be restored: ${rollbackError?.message || "the moved copy is still present."}`);
        }
      } else {
        const { data: rolledBackRows, error: rollbackError } = await supabaseClient
          .from("entries")
          .delete()
          .eq("user_id", currentUser.id)
          .eq("entry_date", destination)
          .eq("ciphertext", destinationRow.ciphertext)
          .eq("iv", destinationRow.iv)
          .select("entry_date");
        if (rollbackError || !Array.isArray(rolledBackRows) || rolledBackRows.length !== 1) {
          throw new Error(`The original entry could not be removed, and the moved copy could not be rolled back: ${rollbackError?.message || "the moved copy is still present."}`);
        }
      }
      if (deleteError) throw deleteError;
      throw new Error("This entry changed elsewhere and was not moved.");
    }

    delete entries[date];
    const movedRecord = migrateRecord(nextRecord);
    movedRecord.updatedAt = savedDestinationRow.updated_at || nextRecord.updatedAt;
    entries[destination] = movedRecord;
    renderHome();
    renderData();
    renderAnalysis();
    populateForm(parseDateKey(destination));
    const successMessage = `Entry moved to ${formatDate(parseDateKey(destination))}.`;
    elements.shiftEntryStatus.textContent = successMessage;
    elements.shiftEntryStatus.hidden = false;
    setStatus(successMessage);
  }

  function renderHome() {
    const today = dayForEntry();
    const key = localDateKey(today);
    const saved = entries[key];
    elements.todayLabel.textContent = formatDate(today, { weekday: "long", month: "long", day: "numeric" }).toUpperCase();
    elements.logButtonLabel.textContent = saved ? "Update today’s entry" : "Write today’s entry";
    elements.logButtonDate.textContent = saved ? "Saved for today" : formatDate(today, { month: "long", day: "numeric" });
    const dailyEntries = Object.entries(entries).filter(([entryDate, record]) => entryDate !== SCHEMA_ENTRY_DATE && isDailyRecord(record));
    const dayCount = dailyEntries.length;
    elements.entryCount.innerHTML = `${dayCount}<span> ${dayCount === 1 ? "day" : "days"}</span>`;
    elements.recentMoods.replaceChildren();
    const recent = dailyEntries.sort(([a], [b]) => b.localeCompare(a)).slice(0, 14);
    for (const [date, record] of recent) {
      const mood = moodForValue(record.mood);
      const dot = document.createElement("span");
      dot.className = "recent-dot";
      dot.style.backgroundColor = mood?.color || "#9D9488";
      dot.title = `${formatDate(parseDateKey(date))} · ${mood?.label || "Entry"}`;
      elements.recentMoods.append(dot);
    }
    elements.recentLabel.textContent = recent.length ? `${recent.length === 1 ? "Latest entry" : `${recent.length} recent entries`} · ${recent[0][0] === key ? "including today" : formatDate(parseDateKey(recent[0][0]), { month: "short", day: "numeric" })}` : "No entries saved yet.";
  }

  function renderLegend() {
    elements.moodLegend.replaceChildren();
    for (const mood of [...(moodField()?.options || [])].sort((a, b) => b.value - a.value)) {
      const item = document.createElement("span");
      item.className = "legend-item";
      const swatch = document.createElement("span");
      swatch.className = "legend-swatch";
      swatch.style.setProperty("--mood-color", mood.color);
      item.append(swatch, document.createTextNode(`${mood.value} ${mood.label}`));
      elements.moodLegend.append(item);
    }
  }

  function renderData() {
    const dailyEntries = Object.entries(entries).filter(([date, record]) => date !== SCHEMA_ENTRY_DATE && isDailyRecord(record));
    elements.periodLabel.textContent = calendarMode === "month"
      ? formatDate(calendarAnchor, { month: "long", year: "numeric" })
      : String(calendarAnchor.getFullYear());
    elements.calendarHeading.textContent = calendarMode === "month"
      ? formatDate(calendarAnchor, { month: "long", year: "numeric" })
      : `Entries in ${calendarAnchor.getFullYear()}`;
    const matching = dailyEntries.filter(([date]) => calendarMode === "month"
      ? date.startsWith(`${calendarAnchor.getFullYear()}-${String(calendarAnchor.getMonth() + 1).padStart(2, "0")}`)
      : date.startsWith(`${calendarAnchor.getFullYear()}-`));
    elements.calendarEntryCount.textContent = `${matching.length} ${matching.length === 1 ? "entry" : "entries"}`;
    const periodRecords = matching.map(([, record]) => record);
    const avgMood = averageFieldValue(periodRecords, "mood");
    const avgSleep = averageFieldValue(periodRecords, "sleep");
    elements.dataSummary.innerHTML = `<span class="summary-chip"><strong>${matching.length}</strong> ${matching.length === 1 ? "day saved" : "days saved"}</span><span class="summary-chip"><strong>${avgMood === null ? "—" : avgMood.toFixed(1)}</strong> average mood</span><span class="summary-chip"><strong>${avgSleep === null ? "—" : `${avgSleep.toFixed(1)}h`}</strong> average sleep</span>`;
    renderCalendar();
    renderLegend();
  }

  function createDayButton(date, entry, compact = false) {
    const day = document.createElement(compact ? "button" : "button");
    day.type = "button";
    day.className = compact ? "heat-cell" : "day-cell";
    const key = localDateKey(date);
    if (key === SCHEMA_ENTRY_DATE) entry = null;
    if (!isDailyRecord(entry)) entry = null;
    const mood = entry ? moodForValue(entry.mood) : null;
    day.setAttribute("aria-label", entry
      ? `${formatDate(date)}, ${mood?.label || "Entry"}${compact ? "" : entry.mood === undefined ? "" : `, mood ${entry.mood}`}`
      : `${formatDate(date)}, no entry`);
    if (!compact) day.textContent = String(date.getDate());
    if (entry) {
      day.classList.add("logged");
      day.style.setProperty("--day-color", mood?.color || "#9D9488");
      day.style.setProperty("--day-text", "#fff");
      day.title = `${formatDate(date)} · ${mood?.label || "Entry"}`;
    }
    if (key === localDateKey(dayForEntry())) day.classList.add("today");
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

  function fieldChartColor(field) {
    if (field.type === "mood") return moodField()?.options[0]?.color || "#6B342E";
    let hash = 2166136261;
    for (const character of field.id) {
      hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    }
    return `hsl(${(hash >>> 0) % 360} 62% 38%)`;
  }

  function renderMetricOptions() {
    elements.metricOptions.replaceChildren();
    for (const field of schema) {
      const label = document.createElement("label");
      label.className = "metric-option";
      label.style.setProperty("--metric-color", fieldChartColor(field));
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = field.id;
      checkbox.checked = ["mood", "master", "sleep"].includes(field.id);
      checkbox.addEventListener("change", renderAnalysis);
      const text = document.createElement("span");
      text.textContent = field.title;
      label.append(checkbox, text);
      elements.metricOptions.append(label);
    }
  }

  function fieldValue(record, field) {
    if (!record || record[field.id] === undefined || record[field.id] === "") return null;
    if (field.type === "yesno") return record[field.id] === "yes" ? 1 : record[field.id] === "no" ? 0 : null;
    if (field.type === "text" || field.type === "journal") return null;
    const value = Number(record[field.id]);
    return Number.isFinite(value) ? value : null;
  }

  function averageFieldValue(records, fieldId) {
    const field = schema.find((candidate) => candidate.id === fieldId);
    if (!field) return null;
    const values = records.map((record) => fieldValue(record, field)).filter((value) => value !== null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function normalizeValue(field, value) {
    const values = field.type === "mood" ? field.options.map((option) => option.value) : [];
    const min = field.type === "mood" ? Math.min(...values) : field.type === "yesno" ? 0 : field.min;
    const max = field.type === "mood" ? Math.max(...values) : field.type === "yesno" ? 1 : field.max;
    return max === min ? 3 : ((value - min) / (max - min)) * 6;
  }

  function getAnalysisPoints() {
    const year = analysisAnchor.getFullYear();
    if (analysisMode === "year") {
      return MONTHS_SHORT.map((label, month) => {
        const records = Object.entries(entries)
          .filter(([date, record]) => date !== SCHEMA_ENTRY_DATE && date.startsWith(`${year}-${String(month + 1).padStart(2, "0")}`) && Object.keys(record).some((key) => key !== "updatedAt"))
          .map(([, record]) => record);
        return { label, records, title: `${label} ${year}` };
      });
    }
    const month = analysisAnchor.getMonth();
    const count = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(year, month, index + 1, 12);
      const key = localDateKey(date);
      return { label: String(index + 1), records: key !== SCHEMA_ENTRY_DATE && isDailyRecord(entries[key]) ? [entries[key]] : [], title: formatDate(date, { month: "short", day: "numeric" }) };
    });
  }

  function createSvgElement(tag, attributes = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    return node;
  }

  function drawChart(points, selectedFields) {
    const svg = elements.analysisChart;
    svg.replaceChildren();
    const chartFields = selectedFields.filter((field) => field.type !== "text" && field.type !== "journal");
    const populated = chartFields.some((field) => points.some((point) => averageFieldValue(point.records, field.id) !== null));
    if (!populated) {
      const empty = document.createElement("div");
      empty.className = "chart-empty";
      empty.textContent = "Nothing to compare just yet. Save a few entries with the details you want to explore.";
      elements.chartWrap.replaceChildren(empty);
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
    svg.setAttribute("aria-label", `${chartFields.map((field) => field.title).join(", ")} across ${analysisMode === "month" ? "days" : "months"}`);
    for (let tick = 0; tick <= 4; tick += 1) {
      const value = tick * 1.5;
      const lineY = y(value);
      svg.append(createSvgElement("line", { x1: margin.left, y1: lineY, x2: width - margin.right, y2: lineY, stroke: "#D8D0C0", "stroke-width": 1 }));
      const tickLabel = createSvgElement("text", { x: margin.left - 8, y: lineY + 3, fill: "#6E665C", "font-size": 8, "text-anchor": "end" });
      tickLabel.textContent = String(Math.round(value));
      svg.append(tickLabel);
    }
    const step = points.length > 30 ? 5 : points.length > 12 ? 2 : 1;
    points.forEach((point, index) => {
      const isLast = index === points.length - 1;
      if (index % step !== 0 && !isLast) return;
      const label = createSvgElement("text", { x: x(index), y: height - 8, fill: "#6E665C", "font-size": 8, "text-anchor": "middle" });
      label.textContent = point.label;
      svg.append(label);
    });

    for (const field of chartFields) {
      const lineColor = fieldChartColor(field);
      let segment = [];
      const drawSegment = () => {
        if (segment.length > 1) {
          const polyline = createSvgElement("polyline", {
            points: segment.map((point) => `${point.x},${point.y}`).join(" "),
            fill: "none", stroke: lineColor, "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round"
          });
          svg.append(polyline);
        }
        for (const point of segment) {
          const circle = createSvgElement("circle", { cx: point.x, cy: point.y, r: 3, fill: "#EFEAE0", stroke: lineColor, "stroke-width": 2 });
          const title = createSvgElement("title");
          title.textContent = `${point.title} · ${field.title}: ${point.raw}`;
          circle.append(title);
          svg.append(circle);
        }
        segment = [];
      };
      points.forEach((point, index) => {
        const average = averageFieldValue(point.records, field.id);
        if (average === null) {
          drawSegment();
          return;
        }
        const raw = field.type === "yesno" ? average === 1 ? "Yes" : "No" : `${average.toFixed(1)}${field.id === "sleep" ? "h" : ""}`;
        segment.push({ x: x(index), y: y(normalizeValue(field, average)), title: point.title, raw });
      });
      drawSegment();
    }
  }

  function formatFieldValue(field, value) {
    if (field.type === "mood") {
      const option = field.options.find((candidate) => candidate.value === Number(value));
      return option ? `${option.value} · ${option.label}` : `Mood ${value}`;
    }
    if (field.type === "scale") {
      const numeric = Number(value);
      const label = numeric >= field.min && numeric <= field.max ? field.labels[numeric - field.min] : "";
      return `${numeric}${label ? ` · ${label}` : ""}${field.id === "sleep" ? " hours" : ""}`;
    }
    if (field.type === "yesno") return value === "yes" ? "Yes" : "No";
    if (field.type === "journal" || (field.type === "text" && field.textStyle === "journal")) {
      return journalPlainText(value);
    }
    return String(value);
  }

  function renderAnalysisRecords(records, selectedFields) {
    elements.analysisRecords.replaceChildren();
    for (const field of selectedFields) {
      const section = document.createElement("section");
      section.className = "analysis-record-group";
      const heading = document.createElement("h3");
      heading.textContent = field.title;
      section.append(heading);
      let found = false;
      for (const [date, record] of records) {
        const value = record[field.id];
        if (date === SCHEMA_ENTRY_DATE || value === undefined || value === "") continue;
        found = true;
        const row = document.createElement("div");
        row.className = "analysis-record";
        const description = document.createElement("span");
        description.textContent = `${formatDate(parseDateKey(date))} · ${formatFieldValue(field, value)}`;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "delete-data-button";
        remove.setAttribute("aria-label", `Delete ${field.title} data for ${date}`);
        remove.title = "Delete this data permanently";
        remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5"/></svg>';
        remove.addEventListener("click", () => openDataDeleteDialog(date, field.id));
        row.append(description, remove);
        section.append(row);
      }
      if (!found) {
        const empty = document.createElement("p");
        empty.className = "analysis-record-empty";
        empty.textContent = "No recorded data in this period.";
        section.append(empty);
      }
      elements.analysisRecords.append(section);
    }
  }

  function renderAnalysis() {
    const label = analysisMode === "month"
      ? formatDate(analysisAnchor, { month: "long", year: "numeric" })
      : String(analysisAnchor.getFullYear());
    elements.analysisPeriodLabel.textContent = label;
    elements.chartHeading.textContent = analysisMode === "month" ? `Day by day · ${label}` : `Month by month · ${label}`;
    const points = getAnalysisPoints();
    const selectedFields = [...elements.metricOptions.querySelectorAll("input:checked")]
      .map((checkbox) => schema.find((field) => field.id === checkbox.value))
      .filter(Boolean);
    const periodRecords = points.flatMap((point) => point.records);
    elements.chartEntryCount.textContent = `${periodRecords.length} ${periodRecords.length === 1 ? "entry" : "entries"}`;
    elements.chartLegend.replaceChildren();
    for (const field of selectedFields) {
      if (field.type === "text" || field.type === "journal") continue;
      const item = document.createElement("span");
      item.className = "chart-legend-item";
      item.style.setProperty("--metric-color", fieldChartColor(field));
      const swatch = document.createElement("span");
      swatch.className = "chart-legend-swatch";
      item.append(swatch);
      item.append(document.createTextNode(field.title));
      elements.chartLegend.append(item);
    }
    elements.analysisStats.replaceChildren();
    const moodAverage = averageFieldValue(periodRecords, "mood");
    const sleepAverage = averageFieldValue(periodRecords, "sleep");
    const stats = [
      [String(periodRecords.length), periodRecords.length === 1 ? "day saved" : "days saved"],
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
    drawChart(points, selectedFields);
    const recordMap = new Map();
    for (const point of points) {
      for (const [date, record] of Object.entries(entries)) {
        if (date !== SCHEMA_ENTRY_DATE && point.records.includes(record)) recordMap.set(date, record);
      }
    }
    renderAnalysisRecords([...recordMap.entries()].sort(([a], [b]) => b.localeCompare(a)), selectedFields);
  }

  function fieldTypeLabel(type) {
    return { mood: "Moods 1–9", scale: "Scale 0–9", yesno: "Yes/No", text: "Text", journal: "Journal" }[type] || type;
  }

  function fieldTypeBadge(field) {
    let label = fieldTypeLabel(field.type);
    if (field.type === "text" && field.textStyle === "journal") label += " · Journal style";
    if (isRequiredField(field)) {
      label += field.type === "mood" ? " · Required · Always first" : " · Required · Always second";
    }
    return label;
  }

  function schemaWithGroups(mainFields = activeMainFields(), detailFields = activeDetailFields()) {
    const active = schema.filter((field) => !field.deletedFromForm);
    return organizeSchema([
      ...active.filter((field) => isRequiredField(field)),
      ...mainFields,
      ...detailFields,
      ...schema.filter((field) => field.deletedFromForm)
    ]);
  }

  function renderFieldManager() {
    elements.fieldManagerList.replaceChildren();
    const addSection = (title, fields, emptyMessage, buildItem) => {
      const section = document.createElement("section");
      section.className = "field-manager-section";
      const heading = document.createElement("h3");
      heading.className = "field-manager-section-title";
      heading.textContent = title;
      section.append(heading);
      if (!fields.length && emptyMessage) {
        const hint = document.createElement("p");
        hint.className = "field-manager-hint";
        hint.textContent = emptyMessage;
        section.append(hint);
      } else {
        for (const field of fields) section.append(buildItem(field));
      }
      elements.fieldManagerList.append(section);
    };
    const buildItem = (field, options = {}) => {
      const { group = [], canReorder = false, canEdit = false, canTogglePlacement = false, canDelete = false } = options;
      const item = document.createElement("article");
      item.className = "field-manager-item";
      item.dataset.fieldId = field.id;
      const summary = document.createElement("div");
      summary.className = "field-manager-summary";
      const titleWrap = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = field.title;
      const badge = document.createElement("span");
      badge.className = "field-type-badge";
      badge.textContent = fieldTypeBadge(field);
      titleWrap.append(title, badge);
      const actions = document.createElement("div");
      actions.className = "field-manager-actions";
      if (canReorder) {
        item.draggable = true;
        const index = group.findIndex((candidate) => candidate.id === field.id);
        const up = document.createElement("button");
        up.type = "button";
        up.className = "icon-button reorder-button";
        up.textContent = "↑";
        up.setAttribute("aria-label", `Move ${field.title} up`);
        up.disabled = index <= 0;
        up.addEventListener("click", () => void moveField(field.id, -1));
        const down = document.createElement("button");
        down.type = "button";
        down.className = "icon-button reorder-button";
        down.textContent = "↓";
        down.setAttribute("aria-label", `Move ${field.title} down`);
        down.disabled = index < 0 || index >= group.length - 1;
        down.addEventListener("click", () => void moveField(field.id, 1));
        actions.append(up, down);
        item.addEventListener("dragstart", (event) => {
          event.dataTransfer?.setData("text/plain", field.id);
          if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
        });
        item.addEventListener("dragover", (event) => event.preventDefault());
        item.addEventListener("drop", (event) => {
          event.preventDefault();
          const draggedId = event.dataTransfer?.getData("text/plain");
          if (draggedId && draggedId !== field.id) void reorderFields(draggedId, field.id);
        });
      }
      if (canEdit) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "button button-secondary manager-action-button";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => openFieldEditor(field));
        actions.append(edit);
      }
      if (canTogglePlacement) {
        const placement = document.createElement("button");
        placement.type = "button";
        placement.className = "button button-secondary manager-action-button";
        placement.textContent = customFieldPlacement(field) === "main" ? "Move inside details" : "Show outside details";
        placement.addEventListener("click", () => void setFieldPlacement(
          field.id,
          customFieldPlacement(field) === "main" ? "details" : "main"
        ));
        actions.append(placement);
      }
      if (canDelete) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "button button-outline manager-action-button";
        remove.textContent = "Delete (remove from form)";
        remove.addEventListener("click", () => openFieldDeleteDialog(field));
        actions.append(remove);
      }
      summary.append(titleWrap, actions);
      item.append(summary);
      return item;
    };

    const fixedFields = [
      ...schema.filter((field) => !field.deletedFromForm && field.type === "mood"),
      ...schema.filter((field) => !field.deletedFromForm && field.type === "journal")
    ];
    addSection("Top of entry · fixed order", fixedFields, "", (field) => buildItem(field, {
      canEdit: field.type !== "journal"
    }));
    addSection("Outside More details", activeMainFields(), "No fields are shown outside More details yet.", (field) => buildItem(field, {
      group: activeMainFields(),
      canReorder: true,
      canEdit: true,
      canTogglePlacement: true,
      canDelete: true
    }));
    addSection("Inside More details", activeDetailFields(), "No custom fields are inside More details.", (field) => buildItem(field, {
      group: activeDetailFields(),
      canReorder: true,
      canEdit: true,
      canTogglePlacement: true,
      canDelete: true
    }));
    const retired = schema.filter((field) => field.deletedFromForm);
    if (retired.length) {
      addSection("Removed fields", retired, "", (field) => {
        const item = buildItem(field);
        item.classList.add("retired-field");
        const badge = item.querySelector(".field-type-badge");
        if (badge) badge.textContent = `${badge.textContent.replace(" · Required · Always first", "").replace(" · Required · Always second", "")} · Retired`;
        const actions = item.querySelector(".field-manager-actions");
        const restore = document.createElement("button");
        restore.type = "button";
        restore.className = "button button-secondary manager-action-button";
        restore.textContent = "Restore to form";
        restore.addEventListener("click", () => void restoreField(field.id));
        actions.append(restore);
        return item;
      });
    }
  }

  async function persistManagedSchema(nextSchema) {
    try {
      await saveSchema(organizeSchema(nextSchema));
      renderFieldManager();
      elements.fieldManagerStatus.textContent = "Field settings saved.";
      elements.fieldManagerStatus.dataset.error = "false";
      return true;
    } catch (error) {
      elements.fieldManagerStatus.textContent = `Field settings could not be saved: ${error.message}`;
      elements.fieldManagerStatus.dataset.error = "true";
      return false;
    }
  }

  async function moveField(fieldId, offset) {
    const field = schema.find((candidate) => candidate.id === fieldId);
    if (!field || field.deletedFromForm || isRequiredField(field)) return;
    const isMain = customFieldPlacement(field) === "main";
    const group = isMain ? activeMainFields() : activeDetailFields();
    const from = group.findIndex((candidate) => candidate.id === fieldId);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= group.length) return;
    [group[from], group[to]] = [group[to], group[from]];
    const next = isMain ? schemaWithGroups(group) : schemaWithGroups(undefined, group);
    await persistManagedSchema(next);
  }

  async function reorderFields(draggedId, targetId) {
    const dragged = schema.find((candidate) => candidate.id === draggedId);
    const target = schema.find((candidate) => candidate.id === targetId);
    if (!dragged || !target || dragged.deletedFromForm || target.deletedFromForm ||
        isRequiredField(dragged) || isRequiredField(target)) return;
    if (customFieldPlacement(dragged) !== customFieldPlacement(target)) return;
    const isMain = customFieldPlacement(dragged) === "main";
    const group = [...(isMain ? activeMainFields() : activeDetailFields())];
    const from = group.findIndex((candidate) => candidate.id === draggedId);
    const to = group.findIndex((candidate) => candidate.id === targetId);
    if (from < 0 || to < 0) return;
    const [field] = group.splice(from, 1);
    group.splice(to, 0, field);
    const next = isMain ? schemaWithGroups(group) : schemaWithGroups(undefined, group);
    await persistManagedSchema(next);
  }

  async function setFieldPlacement(fieldId, placement) {
    const field = schema.find((candidate) => candidate.id === fieldId);
    if (!field || field.deletedFromForm || isRequiredField(field)) return;
    const nextPlacement = placement === "main" ? "main" : "details";
    if (customFieldPlacement(field) === nextPlacement) return;
    const updated = { ...field, placement: nextPlacement };
    const main = activeMainFields().filter((candidate) => candidate.id !== fieldId);
    const details = activeDetailFields().filter((candidate) => candidate.id !== fieldId);
    if (nextPlacement === "main") main.push(updated);
    else details.push(updated);
    await persistManagedSchema(schemaWithGroups(main, details));
  }

  async function restoreField(fieldId) {
    const field = schema.find((candidate) => candidate.id === fieldId);
    if (!field?.deletedFromForm) return;
    if (field.type === "journal") {
      elements.fieldManagerStatus.textContent = "The Journal field is required and cannot be removed.";
      elements.fieldManagerStatus.dataset.error = "true";
      return;
    }
    const anotherMoodIsActive = schema.some((candidate) =>
      candidate.id !== field.id && candidate.type === "mood" && !candidate.deletedFromForm
    );
    if (field.type === "mood" && anotherMoodIsActive) {
      elements.fieldManagerStatus.textContent = "Only one mood field can be active at a time.";
      elements.fieldManagerStatus.dataset.error = "true";
      return;
    }
    await persistManagedSchema(schema.map((candidate) =>
      candidate.id === fieldId ? { ...candidate, deletedFromForm: false } : candidate
    ));
  }

  function openFieldDeleteDialog(field) {
    if (isRequiredField(field)) {
      elements.fieldManagerStatus.textContent = field.type === "journal"
        ? "The Journal field is required and cannot be removed."
        : "The mood field is required and cannot be removed.";
      elements.fieldManagerStatus.dataset.error = "true";
      return;
    }
    pendingFieldDeleteId = field.id;
    elements.confirmFieldDeleteMessage.textContent = `“${field.title}” will be removed from future entries. Its saved data remains in your analysis, and you can restore the field from this list later.`;
    elements.confirmFieldDeleteDialog.showModal();
  }

  function editorLabels() {
    if (!fieldEditorDraft) return [];
    if (fieldEditorDraft.type === "mood") return fieldEditorDraft.options || [];
    if (fieldEditorDraft.type === "scale") return fieldEditorDraft.labels || [];
    return [];
  }

  function renderFieldTypeOptions() {
    const type = elements.fieldType.value;
    const field = fieldEditorDraft;
    elements.fieldTypeOptions.replaceChildren();
    if (type === "mood") {
      const options = document.createElement("div");
      options.className = "mood-editor-options";
      const activeOptions = new Map((field?.options || []).map((option) => [option.value, option]));
      for (let value = 1; value <= 9; value += 1) {
        const option = activeOptions.get(value) || { value, label: `Mood ${value}`, color: MOOD_PALETTE[0].colors[Math.min(value - 1, 4)] };
        const row = document.createElement("div");
        row.className = "mood-editor-row";
        const active = document.createElement("input");
        active.type = "checkbox";
        active.checked = activeOptions.has(value);
        active.setAttribute("aria-label", `Use mood value ${value}`);
        const number = document.createElement("span");
        number.className = "mood-editor-value";
        number.textContent = String(value);
        const label = document.createElement("input");
        label.type = "text";
        label.maxLength = 48;
        label.value = option.label;
        label.setAttribute("aria-label", `Label for mood ${value}`);
        const colorControl = document.createElement("div");
        colorControl.className = "mood-color-control";
        const colorButton = document.createElement("button");
        colorButton.type = "button";
        colorButton.className = "mood-color-button";
        colorButton.style.backgroundColor = option.color;
        colorButton.setAttribute("aria-label", `Choose color for mood ${value}`);
        const palette = document.createElement("div");
        palette.className = "color-palette";
        palette.hidden = true;
        for (const group of MOOD_PALETTE) {
          const groupSection = document.createElement("section");
          const groupTitle = document.createElement("strong");
          groupTitle.textContent = group.group;
          groupSection.append(groupTitle);
          const swatches = document.createElement("div");
          swatches.className = "color-palette-swatches";
          for (const color of group.colors) {
            const swatch = document.createElement("button");
            swatch.type = "button";
            swatch.className = "palette-swatch";
            swatch.style.backgroundColor = color;
            swatch.setAttribute("aria-label", color);
            swatch.title = color;
            swatch.addEventListener("click", () => {
              colorButton.style.backgroundColor = color;
              colorButton.dataset.color = color;
              palette.hidden = true;
            });
            swatches.append(swatch);
          }
          groupSection.append(swatches);
          palette.append(groupSection);
        }
        colorButton.addEventListener("click", () => { palette.hidden = !palette.hidden; });
        colorControl.append(colorButton, palette);
        row.append(active, number, label, colorControl);
        options.append(row);
      }
      elements.fieldTypeOptions.append(options);
      return;
    }
    if (type === "scale") {
      const range = document.createElement("div");
      range.className = "scale-range-editor";
      const minLabel = document.createElement("label");
      minLabel.className = "field";
      minLabel.textContent = "From";
      const min = document.createElement("select");
      min.id = "scale-min";
      const maxLabel = document.createElement("label");
      maxLabel.className = "field";
      maxLabel.textContent = "To";
      const max = document.createElement("select");
      max.id = "scale-max";
      for (let value = 0; value <= 9; value += 1) {
        for (const select of [min, max]) {
          const option = document.createElement("option");
          option.value = String(value);
          option.textContent = String(value);
          select.append(option);
        }
      }
      min.value = String(field?.min ?? 0);
      max.value = String(field?.max ?? 9);
      range.append(minLabel, min, maxLabel, max);
      const labels = document.createElement("div");
      labels.className = "scale-label-editor";
      const labelValues = new Map((field?.labels || []).map((label, index) => [Number(field.min) + index, label]));
      const renderLabels = () => {
        labels.querySelectorAll("[data-scale-label]").forEach((input) => labelValues.set(Number(input.dataset.scaleLabel), input.value));
        labels.replaceChildren();
        const from = Number(min.value);
        const to = Math.max(from, Number(max.value));
        if (Number(max.value) < from) max.value = min.value;
        for (let value = from; value <= to; value += 1) {
          const label = document.createElement("label");
          label.className = "field";
          label.textContent = `Label for ${value}`;
          const input = document.createElement("input");
          input.type = "text";
          input.maxLength = 48;
          input.dataset.scaleLabel = String(value);
          input.value = labelValues.get(value) || "";
          input.addEventListener("input", () => labelValues.set(value, input.value));
          label.append(input);
          labels.append(label);
        }
      };
      min.addEventListener("change", renderLabels);
      max.addEventListener("change", renderLabels);
      renderLabels();
      elements.fieldTypeOptions.append(range, labels);
    } else if (type === "text") {
      const sizeLabel = document.createElement("label");
      sizeLabel.className = "field";
      sizeLabel.textContent = "Default size";
      const size = document.createElement("select");
      size.id = "text-size";
      size.innerHTML = '<option value="small">Small</option><option value="big">Big</option>';
      size.value = field?.size || "small";
      sizeLabel.append(size);
      const styleLabel = document.createElement("label");
      styleLabel.className = "field";
      styleLabel.textContent = "Text style";
      const style = document.createElement("select");
      style.id = "text-style";
      style.innerHTML = '<option value="plain">Plain text</option><option value="journal">Same as Journal (rich text)</option>';
      style.value = field?.textStyle === "journal" ? "journal" : "plain";
      styleLabel.append(style);
      elements.fieldTypeOptions.append(sizeLabel, styleLabel);
    }
    const placementLabel = document.createElement("label");
    placementLabel.className = "field";
    placementLabel.textContent = "Show field";
    const placement = document.createElement("select");
    placement.id = "field-placement";
    placement.innerHTML = '<option value="details">Inside More details</option><option value="main">Outside More details</option>';
    placement.value = customFieldPlacement(field);
    placementLabel.append(placement);
    elements.fieldTypeOptions.append(placementLabel);
  }

  function openFieldEditor(field = null) {
    editingFieldId = field?.id || null;
    const editingType = field?.type || (schema.some((candidate) => candidate.type === "mood") ? "scale" : "mood");
    fieldEditorDraft = field ? structuredClone(field) : {
      type: editingType,
      min: 0,
      max: 9,
      labels: Array.from({ length: 10 }, (_, index) => String(index)),
      options: [],
      size: "small",
      placement: "details",
      textStyle: "plain"
    };
    elements.fieldEditor.reset();
    elements.fieldEditor.hidden = false;
    elements.fieldEditorTitle.textContent = field ? "Edit field" : "Add a field";
    elements.fieldType.value = editingType;
    elements.fieldType.disabled = Boolean(field);
    const moodTypeOption = elements.fieldType.querySelector('option[value="mood"]');
    moodTypeOption.disabled = !field && schema.some((candidate) => candidate.type === "mood");
    elements.fieldTitle.value = field?.title || "";
    renderFieldTypeOptions();
    elements.fieldTitle.focus();
  }

  function closeFieldEditor() {
    elements.fieldEditor.reset();
    elements.fieldEditor.hidden = true;
    elements.fieldType.disabled = false;
    elements.fieldTypeOptions.replaceChildren();
    editingFieldId = null;
    fieldEditorDraft = null;
  }

  function readFieldEditorValue() {
    const type = elements.fieldType.value;
    const field = { id: editingFieldId || crypto.randomUUID(), type, title: elements.fieldTitle.value.trim(), deletedFromForm: false };
    if (type === "mood") {
      const rows = [...elements.fieldTypeOptions.querySelectorAll(".mood-editor-row")];
      field.options = rows.filter((row) => row.querySelector('input[type="checkbox"]').checked).map((row) => ({
        value: Number(row.querySelector(".mood-editor-value").textContent),
        label: row.querySelector('input[type="text"]').value.trim(),
        color: row.querySelector(".mood-color-button").dataset.color || getComputedStyle(row.querySelector(".mood-color-button")).backgroundColor
      })).map((option) => ({
        ...option,
        color: /^#[0-9a-f]{6}$/i.test(option.color) ? option.color : rgbToHex(option.color)
      }));
      if (!field.options.length) throw new Error("Choose at least one active mood value.");
      if (field.options.some((option) => !option.label)) throw new Error("Give each active mood a label.");
    } else if (type === "scale") {
      field.min = Number(elements.fieldTypeOptions.querySelector("#scale-min").value);
      field.max = Number(elements.fieldTypeOptions.querySelector("#scale-max").value);
      field.labels = [...elements.fieldTypeOptions.querySelectorAll("[data-scale-label]")].map((input) => input.value.trim() || input.dataset.scaleLabel);
    } else if (type === "text") {
      field.size = elements.fieldTypeOptions.querySelector("#text-size").value;
      field.textStyle = elements.fieldTypeOptions.querySelector("#text-style")?.value === "journal" ? "journal" : "plain";
    }
    if (type !== "mood") {
      field.placement = elements.fieldTypeOptions.querySelector("#field-placement")?.value === "main" ? "main" : "details";
    }
    if (!field.title) throw new Error("Enter a title or question for this field.");
    return field;
  }

  function rgbToHex(value) {
    const match = value.match(/\d+/g);
    return match?.length >= 3 ? `#${match.slice(0, 3).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}` : "#6B342E";
  }

  async function saveFieldEditor(event) {
    event.preventDefault();
    try {
      const field = readFieldEditorValue();
      const next = [...schema];
      const index = next.findIndex((candidate) => candidate.id === field.id);
      if (index >= 0) {
        const existing = next[index];
        const placementChanged = !isRequiredField(existing) && !isRequiredField(field) &&
          customFieldPlacement(existing) !== customFieldPlacement(field);
        next[index] = { ...field, deletedFromForm: existing.deletedFromForm };
        if (placementChanged) {
          const [updated] = next.splice(index, 1);
          next.push(updated);
        }
      } else {
        next.push(field);
      }
      if (await persistManagedSchema(next)) closeFieldEditor();
    } catch (error) {
      elements.fieldManagerStatus.textContent = error.message;
      elements.fieldManagerStatus.dataset.error = "true";
    }
  }

  function openDataDeleteDialog(date, fieldId) {
    pendingDelete = { date, fieldId };
    elements.confirmDeleteCheck.checked = false;
    elements.confirmDeleteButton.disabled = true;
    elements.confirmDeleteStatus.textContent = "";
    elements.confirmDeleteStatus.dataset.error = "false";
    elements.confirmDeleteDialog.showModal();
  }

  function clearUnlockedState() {
    masterKey = null;
    entries = {};
    schema = [];
    schemaUpdatedAt = null;
    selectedGrade = null;
    pendingDelete = null;
    pendingShiftDate = null;
    pendingFieldDeleteId = null;
    editingFieldId = null;
    fieldEditorDraft = null;
    elements.entryForm.reset();
    elements.shiftEntryStatus.textContent = "";
    elements.shiftEntryStatus.hidden = true;
    elements.confirmShiftStatus.textContent = "";
    elements.mainFields.replaceChildren();
    elements.dailyFields.replaceChildren();
    elements.journalEditor.innerHTML = "";
    elements.journalEditor.classList.remove("is-expanded");
    elements.journalEditor.dataset.empty = "true";
    elements.journalResizeButton.setAttribute("aria-expanded", "false");
    elements.journalResizeButton.textContent = "Expand";
    elements.journalBoldButton.setAttribute("aria-pressed", "false");
    elements.journalItalicButton.setAttribute("aria-pressed", "false");
    elements.moodOptions.replaceChildren();
    elements.metricOptions.replaceChildren();
    elements.moodLegend.replaceChildren();
    elements.calendarContent.replaceChildren();
    elements.dataSummary.replaceChildren();
    elements.recentMoods.replaceChildren();
    elements.analysisRecords.replaceChildren();
    elements.analysisStats.replaceChildren();
    elements.chartLegend.replaceChildren();
    elements.analysisChart.replaceChildren();
    elements.chartWrap.replaceChildren(elements.analysisChart);
    document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
    elements.fieldManagerList.replaceChildren();
    elements.fieldManagerStatus.textContent = "";
    elements.fieldEditor.reset();
    elements.fieldEditor.hidden = true;
    elements.fieldType.disabled = false;
    elements.fieldTypeOptions.replaceChildren();
    document.querySelector("#mood-label").textContent = "Mood";
    elements.journalLabel.textContent = JOURNAL_FIELD_TITLE;
    elements.chartHeading.textContent = "";
    elements.entryCount.textContent = "0 days";
    elements.recentLabel.textContent = "";
    elements.calendarEntryCount.textContent = "";
    elements.chartEntryCount.textContent = "";
    clearPinInputs();
    elements.unlockPassword.value = "";
  }

  async function deleteFieldData() {
    if (!pendingDelete || pendingDelete.date === SCHEMA_ENTRY_DATE) return;
    const { date, fieldId } = pendingDelete;
    const record = { ...(entries[date] || {}) };
    delete record[fieldId];
    if (isDailyRecord(record)) {
      await saveCloudEntries({ [date]: record });
    } else {
      const expectedUpdatedAt = entries[date]?.updatedAt;
      if (!expectedUpdatedAt) throw new Error("This entry is no longer available. Reload your journal before deleting data.");
      const { data: deletedRows, error } = await supabaseClient
        .from("entries")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("entry_date", date)
        .eq("updated_at", expectedUpdatedAt)
        .select("entry_date");
      if (error) throw error;
      if (!Array.isArray(deletedRows) || deletedRows.length !== 1) {
        throw new Error("This entry changed elsewhere. Reload your journal before deleting data.");
      }
      delete entries[date];
      renderHome();
      renderData();
      renderAnalysis();
    }
    const field = schema.find((candidate) => candidate.id === fieldId);
    const remains = Object.entries(entries).some(([entryDate, entry]) =>
      entryDate !== SCHEMA_ENTRY_DATE && entryDate !== date && entry[fieldId] !== undefined
    );
    if (field?.deletedFromForm && !remains) {
      try {
        await saveSchema(schema.filter((candidate) => candidate.id !== fieldId));
      } catch (error) {
        throw new Error(`The data was removed, but the retired field setting could not be purged: ${error.message}`);
      }
    }
    elements.confirmDeleteDialog.close();
    pendingDelete = null;
    setStatus("The selected value was permanently deleted.");
  }

  function showAccessScreen(screen) {
    for (const candidate of [
      elements.loadingScreen,
      elements.authScreen,
      elements.unlockScreen,
      elements.pinScreen,
      elements.pinSetupScreen,
      elements.recoverySetupScreen,
      elements.recoveryScreen
    ]) candidate.hidden = candidate !== screen;
    elements.appRoot.hidden = Boolean(screen);
  }

  function setAccessStatus(element, message, isError = false, isBusy = false) {
    element.textContent = message;
    element.dataset.error = String(isError);
    element.dataset.busy = String(isBusy);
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
      clearUnlockedState();
      showAccessScreen(elements.unlockScreen);
      setAccessStatus(elements.unlockStatus, `Encryption is set up, but your journal could not be loaded: ${error.message}`, true);
    }
  }

  async function unlockWithPassword(password, statusElement) {
    try {
      const profile = await readProfile(currentUser.id);
      if (!hasAnyEncryptionKeys(profile)) {
        await beginFirstTimeSetup(password, profile);
        return true;
      }
      if (!hasCompleteEncryptionKeys(profile)) {
        throw new Error("Your encryption settings are incomplete or unsupported. No stored data was changed.");
      }
      masterKey = await unwrapMasterKey(passwordWrapFromProfile(profile), password);
      await unlockJournal();
      return true;
    } catch (error) {
      clearUnlockedState();
      entries = {};
      setAccessStatus(statusElement, `Your journal could not be unlocked: ${error.message}`, true);
      return false;
    }
  }

  function presentLockedGate() {
    if (hasDevicePin()) {
      showPinScreen();
      return;
    }
    setAccessStatus(elements.unlockStatus, "");
    showAccessScreen(elements.unlockScreen);
    elements.unlockPassword.focus();
  }

  async function showSessionGate(user, password) {
    clearUnlockedState();
    currentUser = user;
    elements.authEmail.value = user.email || "";
    if (password === undefined) {
      presentLockedGate();
      return true;
    }
    return unlockWithPassword(password, elements.authStatus);
  }

  async function unlockJournal() {
    await loadCloudEntries();
    elements.unlockPassword.value = "";
    if (!hasDevicePin() || isLegacyDevicePin()) {
      showPinSetupScreen();
      return;
    }
    showAccessScreen(null);
    openView("home");
  }

  async function handlePinSubmit(event) {
    event?.preventDefault();
    if (pinSubmissionInFlight) return;
    const legacy = isLegacyDevicePin();
    const pin = legacy ? elements.pinLegacyInput.value.trim() : readPinDigits(elements.pinDigits);
    if (legacy) {
      if (!/^\d{6,12}$/.test(pin)) {
        setAccessStatus(elements.pinStatus, "Enter your current 6–12 digit PIN, or use your account password.", true);
        elements.pinLegacyInput.focus();
        return;
      }
    } else if (!/^\d{4}$/.test(pin)) {
      setAccessStatus(elements.pinStatus, "Enter all 4 digits of your PIN.", true);
      focusPinDigits(elements.pinDigits, 0);
      return;
    }
    pinSubmissionInFlight = true;
    setPinUnlockBusy(true);
    setAccessStatus(elements.pinStatus, "Unlocking your journal…", false, true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      masterKey = await unwrapDevicePin(pin);
      await unlockJournal();
      clearPinInputs();
    } catch (error) {
      clearUnlockedState();
      clearPinInputs();
      setAccessStatus(elements.pinStatus, error.message, true);
      focusPinUnlockEntry();
    } finally {
      pinSubmissionInFlight = false;
      setPinUnlockBusy(false);
    }
  }

  async function handlePinSetup(event) {
    event?.preventDefault();
    if (pinSetupInFlight) return;
    const pin = readPinDigits(elements.pinCreateDigits);
    const confirmation = readPinDigits(elements.pinConfirmDigits);
    if (!/^\d{4}$/.test(pin)) {
      setAccessStatus(elements.pinSetupStatus, "Choose a 4-digit PIN.", true);
      focusPinDigits(elements.pinCreateDigits, 0);
      return;
    }
    if (pin !== confirmation) {
      setAccessStatus(elements.pinSetupStatus, "The PINs do not match. Enter the confirmation again.", true);
      clearPinDigits(elements.pinConfirmDigits);
      syncPinSetupState();
      focusPinDigits(elements.pinConfirmDigits, 0);
      return;
    }
    pinSetupInFlight = true;
    setPinSetupBusy(true);
    setAccessStatus(elements.pinSetupStatus, "Saving your PIN on this device…", false, true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      await saveDevicePin(pin);
      clearPinInputs();
      setAccessStatus(elements.pinSetupStatus, "");
      showAccessScreen(null);
      openView("home");
    } catch (error) {
      clearPinInputs();
      setAccessStatus(elements.pinSetupStatus, `The trusted-device PIN could not be saved: ${error.message}`, true);
      focusPinDigits(elements.pinCreateDigits, 0);
    } finally {
      pinSetupInFlight = false;
      setPinSetupBusy(false);
    }
  }

  function useAccountPassword() {
    masterKey = null;
    entries = {};
    clearPinInputs();
    setAccessStatus(elements.unlockStatus, "");
    showAccessScreen(elements.unlockScreen);
    setPinUnlockBusy(false);
    elements.unlockPassword.focus();
  }

  async function sendPasswordReset(email, statusElement) {
    const address = email.trim();
    if (!address) {
      setAccessStatus(statusElement, "Enter your account email first.", true);
      elements.authEmail.focus();
      return;
    }
    const { error } = await supabaseClient.auth.resetPasswordForEmail(address, { redirectTo: REDIRECT_URL });
    if (error) throw error;
    setAccessStatus(statusElement, "If an account exists for that email, a recovery link is on its way.");
  }

  function setAuthMode(mode) {
    authMode = mode;
    const signingUp = mode === "signup";
    elements.authSubmit.dataset.idleLabel = signingUp ? "Create account" : "Log in";
    elements.authSubmit.dataset.busyLabel = signingUp ? "Creating account…" : "Logging in…";
    if (!authSubmissionInFlight) elements.authSubmit.textContent = elements.authSubmit.dataset.idleLabel;
    elements.authPassword.autocomplete = signingUp ? "new-password" : "current-password";
    elements.authPassword.minLength = signingUp ? 8 : 1;
    elements.authSwitchCopy.textContent = signingUp ? "Already have an account?" : "New to Journal?";
    elements.authSwitch.textContent = signingUp ? "Log in" : "Create an account";
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    if (authSubmissionInFlight) return;
    authSubmissionInFlight = true;
    const signingUp = authMode === "signup";
    const email = elements.authEmail.value.trim();
    const password = elements.authPassword.value;
    setAuthBusy(true);
    setAccessStatus(elements.authStatus, signingUp ? "Creating your account…" : "Signing in…", false, true);
    try {
      const response = signingUp
        ? await supabaseClient.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: REDIRECT_URL }
        })
        : await supabaseClient.auth.signInWithPassword({ email, password });
      if (response.error) throw response.error;
      if (response.data.session && response.data.user) {
        setAccessStatus(elements.authStatus, "Opening your journal…", false, true);
        const opened = await showSessionGate(response.data.user, password);
        if (opened) {
          elements.authPassword.value = "";
          setAccessStatus(elements.authStatus, "");
        }
      } else {
        elements.authPassword.value = "";
        setAccessStatus(elements.authStatus, "Check your email to confirm your account, then log in to set up your encryption and Recovery Key.");
        setAuthMode("login");
      }
    } catch (error) {
      setAccessStatus(elements.authStatus, error.message, true);
    } finally {
      authSubmissionInFlight = false;
      setAuthBusy(false);
    }
  }

  async function handleUnlockSubmit(event) {
    event.preventDefault();
    if (unlockSubmissionInFlight) return;
    unlockSubmissionInFlight = true;
    const password = elements.unlockPassword.value;
    setUnlockBusy(true);
    setAccessStatus(elements.unlockStatus, "Opening your journal…", false, true);
    try {
      const opened = await unlockWithPassword(password, elements.unlockStatus);
      if (opened) {
        elements.unlockPassword.value = "";
        setAccessStatus(elements.unlockStatus, "");
      }
    } finally {
      unlockSubmissionInFlight = false;
      setUnlockBusy(false);
    }
  }

  async function handleRecoverySetup(event) {
    event.preventDefault();
    if (!elements.recoveryAcknowledgement.checked) {
      setAccessStatus(elements.recoverySetupStatus, "Tick the box to confirm you saved your Recovery Key somewhere safe.", true);
      return;
    }
    try {
      await persistFirstTimeSetup();
    } catch (error) {
      setAccessStatus(elements.recoverySetupStatus, `Your encryption settings could not be saved: ${error.message}`, true);
    }
  }

  function setRecoveryMode(needsSetup) {
    recoveryNeedsSetup = needsSetup;
    elements.recoveryTitle.innerHTML = needsSetup ? "Choose a new <em>password.</em>" : "Unlock your <em>journal.</em>";
    elements.recoveryIntro.textContent = needsSetup
      ? "Your account has not set up encrypted journal storage yet. Choose a new account password to finish recovery and create your Recovery Key."
      : "Use your Recovery Key to unlock your existing entries, then choose a new account password.";
    elements.recoveryWarning.hidden = needsSetup;
    elements.recoveryKeyField.hidden = needsSetup;
    elements.recoveryKeyInput.required = !needsSetup;
    elements.recoverySubmit.textContent = needsSetup ? "Set password and continue" : "Update password and open";
  }

  async function startRecovery(user) {
    clearUnlockedState();
    recoveryActive = true;
    currentUser = user;
    setRecoveryMode(false);
    elements.recoveryPassword.value = "";
    elements.recoveryKeyInput.value = "";
    setAccessStatus(elements.recoveryStatus, "");
    showAccessScreen(elements.recoveryScreen);
    elements.recoveryPassword.focus();
    const check = (async () => {
      try {
        const profile = await readProfile(user.id);
        if (!recoveryActive || currentUser?.id !== user.id) return;
        if (!hasAnyEncryptionKeys(profile)) setRecoveryMode(true);
      } catch (error) {
        if (!recoveryActive || currentUser?.id !== user.id) return;
        setAccessStatus(elements.recoveryStatus, `Your encryption settings could not be checked: ${error.message}`, true);
      }
    })();
    pendingRecoveryCheck = check;
    await check;
    if (pendingRecoveryCheck === check) pendingRecoveryCheck = null;
  }

  async function handleRecovery(event) {
    event.preventDefault();
    if (pendingRecoveryCheck) await pendingRecoveryCheck;
    if (!recoveryActive || !currentUser) {
      setAccessStatus(elements.recoveryStatus, "Your recovery session expired. Request a new password reset link and try again.", true);
      return;
    }
    const newPassword = elements.recoveryPassword.value;
    if (recoveryNeedsSetup) {
      elements.recoveryPassword.value = "";
      setAccessStatus(elements.recoveryStatus, "");
      let passwordUpdated = false;
      try {
        const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
        if (error) throw error;
        passwordUpdated = true;
        const { data, error: userError } = await supabaseClient.auth.getUser();
        if (userError) throw userError;
        currentUser = data.user;
        const profile = await readProfile(currentUser.id);
        if (hasAnyEncryptionKeys(profile)) {
          throw new Error("Encryption settings already exist. Reload Journal and sign in with your new password.");
        }
        await beginFirstTimeSetup(newPassword, profile);
        recoveryActive = false;
      } catch (error) {
        clearUnlockedState();
        const prefix = passwordUpdated
          ? "Your password was updated, but setup could not continue"
          : "The new password could not be set";
        setAccessStatus(elements.recoveryStatus, `${prefix}: ${error.message}`, true);
      }
      return;
    }
    const recoveryKey = normalizedRecoveryKey(elements.recoveryKeyInput.value);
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
        clearUnlockedState();
        setAccessStatus(elements.recoveryStatus, `Your key was rewrapped under the new password, but entries could not be loaded: ${error.message}`, true);
      }
    } catch (error) {
      clearUnlockedState();
      setAccessStatus(elements.recoveryStatus, `Recovery could not be completed: ${error.message}`, true);
    }
  }

  async function logout() {
    if (!supabaseClient) return;
    clearUnlockedState();
    pendingEncryptionSetup = null;
    recoveryActive = false;
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      if (elements.appRoot.hidden) setAccessStatus(elements.unlockStatus, `Log out failed: ${error.message}`, true);
      else setStatus(`Log out failed: ${error.message}`, true);
      showAccessScreen(elements.unlockScreen);
      return;
    }
    const storageKey = devicePinStorageKey();
    if (storageKey) localStorage.removeItem(storageKey);
    clearPinInputs();
    currentUser = null;
    recoveryNeedsSetup = false;
    setRecoveryMode(false);
    showAccessScreen(elements.authScreen);
  }

  function handleAuthStateChange(event, session) {
    if (event === "PASSWORD_RECOVERY" && session?.user) {
      void startRecovery(session.user);
      return;
    }
    if (event === "INITIAL_SESSION") {
      if (!session?.user) {
        if (!recoveryActive) showAccessScreen(elements.authScreen);
        return;
      }
      if (!recoveryActive) {
        void showSessionGate(session.user).catch((error) => {
          showAccessScreen(elements.unlockScreen);
          setAccessStatus(elements.unlockStatus, `The journal could not be opened: ${error.message}`, true);
        });
      }
      return;
    }
    if (event === "SIGNED_OUT") {
      const storageKey = devicePinStorageKey();
      if (storageKey) localStorage.removeItem(storageKey);
      currentUser = null;
      clearUnlockedState();
      pendingEncryptionSetup = null;
      recoveryActive = false;
      recoveryNeedsSetup = false;
      setRecoveryMode(false);
      showAccessScreen(elements.authScreen);
    }
  }

  function initialize() {
    renderMoodOptions();
    setAuthMode("login");

    document.querySelectorAll("[data-view]").forEach((button) => {
      button.addEventListener("click", () => openView(button.dataset.view));
    });
    elements.logDayButton.addEventListener("click", () => {
      populateForm(dayForEntry());
      openView("log");
    });
    elements.journalEditor.addEventListener("input", () => {
      setJournalEmptyState();
      updateJournalToolbarState();
    });
    elements.journalEditor.addEventListener("focus", updateJournalToolbarState);
    elements.journalEditor.addEventListener("keyup", updateJournalToolbarState);
    elements.journalEditor.addEventListener("mouseup", updateJournalToolbarState);
    elements.journalEditor.addEventListener("keydown", (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      const command = key === "b" ? "bold" : key === "i" ? "italic" : "";
      if (!command) return;
      event.preventDefault();
      applyJournalFormat(command);
    });
    elements.journalEditor.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text/plain");
      if (typeof text !== "string") return;
      event.preventDefault();
      insertJournalPlainText(text);
      setJournalEmptyState();
      updateJournalToolbarState();
    });
    for (const [command, button] of [["bold", elements.journalBoldButton], ["italic", elements.journalItalicButton]]) {
      button.addEventListener("mousedown", (event) => event.preventDefault());
      button.addEventListener("click", () => applyJournalFormat(command));
    }
    elements.journalResizeButton.addEventListener("click", () => {
      const expanded = elements.journalResizeButton.getAttribute("aria-expanded") !== "true";
      elements.journalResizeButton.setAttribute("aria-expanded", String(expanded));
      elements.journalResizeButton.textContent = expanded ? "Reduce" : "Expand";
      elements.journalEditor.classList.toggle("is-expanded", expanded);
    });
    document.addEventListener("selectionchange", updateAllRichToolbarStates);
    elements.entryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const activeMood = moodField();
      if (activeMood && !activeMood.deletedFromForm && !Number.isInteger(selectedGrade)) {
        elements.moodError.hidden = false;
        elements.moodOptions.querySelector("button")?.focus();
        return;
      }
      const formData = new FormData(elements.entryForm);
      const record = { updatedAt: new Date().toISOString() };
      if (activeMood && !activeMood.deletedFromForm && Number.isInteger(selectedGrade)) record[activeMood.id] = selectedGrade;
      for (const field of schema.filter((candidate) => !candidate.deletedFromForm && candidate.type !== "mood")) {
        if (field.type === "journal") {
          const journal = sanitizeJournalHtml(elements.journalEditor.innerHTML);
          if (journalHasContent(journal)) record[field.id] = journal;
          continue;
        }
        if (field.type === "text" && field.textStyle === "journal") {
          const fieldRoot = [...elements.entryForm.querySelectorAll(".rich-text-field")]
            .find((node) => node.dataset.fieldId === field.id);
          const editor = fieldRoot?.querySelector(".journal-editor");
          const rich = sanitizeJournalHtml(editor?.innerHTML || "");
          if (journalHasContent(rich)) record[field.id] = rich;
          continue;
        }
        const value = formData.get(field.id);
        if (field.type === "scale" && value !== null && value !== "") record[field.id] = Number(value);
        else if (field.type === "yesno" && ["yes", "no"].includes(value)) record[field.id] = String(value);
        else if (field.type === "text" && String(value || "").trim()) record[field.id] = String(value).trim().slice(0, 4000);
      }
      const key = elements.entryDate.value;
      try {
        await saveCloudEntries({ [key]: record });
        openView("home");
      } catch (error) {
        setStatus(`Your entry could not be saved: ${error.message}`, true);
      }
    });
    elements.shiftEntryButton.addEventListener("click", () => {
      if (elements.shiftEntryButton.disabled) return;
      const date = elements.entryDate.value;
      const destination = previousDateKey(date);
      pendingShiftDate = date;
      elements.confirmShiftMessage.textContent =
        `Move this entry from ${formatDate(parseDateKey(date))} to ${formatDate(parseDateKey(destination))}? The entry will be removed from its current date.`;
      elements.confirmShiftStatus.textContent = "";
      elements.confirmShiftStatus.dataset.error = "false";
      elements.confirmShiftButton.disabled = false;
      elements.cancelShiftButton.disabled = false;
      elements.confirmShiftDialog.showModal();
      elements.cancelShiftButton.focus();
    });
    elements.cancelShiftButton.addEventListener("click", () => {
      elements.confirmShiftDialog.close();
    });
    elements.confirmShiftDialog.addEventListener("close", () => {
      pendingShiftDate = null;
      elements.confirmShiftButton.disabled = false;
      elements.cancelShiftButton.disabled = false;
    });
    elements.confirmShiftButton.addEventListener("click", async () => {
      if (!pendingShiftDate) return;
      const date = pendingShiftDate;
      const destination = previousDateKey(date);
      elements.shiftEntryButton.disabled = true;
      elements.confirmShiftButton.disabled = true;
      elements.cancelShiftButton.disabled = true;
      elements.confirmShiftStatus.textContent = `Moving entry to ${formatDate(parseDateKey(destination))}…`;
      elements.confirmShiftStatus.dataset.error = "false";
      setStatus(`Moving entry to ${formatDate(parseDateKey(destination))}…`);
      try {
        await shiftEntryBack(date);
        elements.confirmShiftDialog.close();
      } catch (error) {
        const message = `The entry could not be shifted: ${error.message}`;
        elements.confirmShiftStatus.textContent = message;
        elements.confirmShiftStatus.dataset.error = "true";
        setStatus(message, true);
        updateShiftButton(elements.entryDate.value);
      } finally {
        elements.confirmShiftButton.disabled = false;
        elements.cancelShiftButton.disabled = false;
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
    elements.unlockSubmit.dataset.idleLabel = "Unlock journal";
    elements.unlockSubmit.dataset.busyLabel = "Unlocking…";
    elements.unlockForm.addEventListener("submit", handleUnlockSubmit);
    elements.pinForm.addEventListener("submit", handlePinSubmit);
    elements.pinLegacyInput.addEventListener("input", () => {
      setAccessStatus(elements.pinStatus, "");
      syncPinUnlockState();
    });
    wirePinDigits(elements.pinDigits, () => {
      void handlePinSubmit();
    }, () => {
      setAccessStatus(elements.pinStatus, "");
      syncPinUnlockState();
    });
    elements.pinSetupForm.addEventListener("submit", handlePinSetup);
    wirePinDigits(elements.pinCreateDigits, () => {
      if (readPinDigits(elements.pinConfirmDigits).length === PIN_LENGTH) void handlePinSetup();
      else focusPinDigits(elements.pinConfirmDigits, 0);
    }, () => {
      setAccessStatus(elements.pinSetupStatus, "");
      syncPinSetupState();
    });
    wirePinDigits(elements.pinConfirmDigits, () => {
      void handlePinSetup();
    }, () => {
      setAccessStatus(elements.pinSetupStatus, "");
      syncPinSetupState();
    });
    elements.pinUsePassword.addEventListener("click", useAccountPassword);
    elements.pinLockedLogout.addEventListener("click", logout);
    elements.recoverySetupForm.addEventListener("submit", handleRecoverySetup);
    elements.recoveryForm.addEventListener("submit", handleRecovery);
    elements.recoveryLogout.addEventListener("click", logout);
    elements.logoutButton.addEventListener("click", logout);
    elements.lockedLogout.addEventListener("click", logout);
    elements.modifyFieldsButton.addEventListener("click", () => {
      elements.fieldManagerStatus.textContent = "";
      elements.fieldManagerStatus.dataset.error = "false";
      renderFieldManager();
      elements.fieldManagerDialog.showModal();
    });
    elements.fieldManagerClose.addEventListener("click", () => elements.fieldManagerDialog.close());
    elements.fieldManagerDialog.addEventListener("close", closeFieldEditor);
    elements.addFieldButton.addEventListener("click", () => openFieldEditor());
    elements.fieldType.addEventListener("change", () => {
      fieldEditorDraft = { type: elements.fieldType.value, min: 0, max: 9, labels: Array.from({ length: 10 }, (_, index) => String(index)), options: [], size: "small", placement: "details", textStyle: "plain" };
      renderFieldTypeOptions();
    });
    elements.fieldEditor.addEventListener("submit", saveFieldEditor);
    elements.cancelFieldButton.addEventListener("click", closeFieldEditor);
    elements.confirmFieldDeleteButton.addEventListener("click", async () => {
      const field = schema.find((candidate) => candidate.id === pendingFieldDeleteId);
      if (!field) return;
      if (isRequiredField(field)) {
        elements.confirmFieldDeleteDialog.close();
        pendingFieldDeleteId = null;
        elements.fieldManagerStatus.textContent = field.type === "journal"
          ? "The Journal field is required and cannot be removed."
          : "The mood field is required and cannot be removed.";
        elements.fieldManagerStatus.dataset.error = "true";
        return;
      }
      if (await persistManagedSchema(schema.map((candidate) => candidate.id === field.id ? { ...candidate, deletedFromForm: true } : candidate))) {
        elements.confirmFieldDeleteDialog.close();
        pendingFieldDeleteId = null;
      }
    });
    elements.cancelFieldDeleteButton.addEventListener("click", () => {
      pendingFieldDeleteId = null;
      elements.confirmFieldDeleteDialog.close();
    });
    elements.confirmDeleteCheck.addEventListener("change", () => {
      elements.confirmDeleteButton.disabled = !elements.confirmDeleteCheck.checked;
    });
    elements.confirmDeleteButton.addEventListener("click", async () => {
      if (!elements.confirmDeleteCheck.checked) return;
      try {
        await deleteFieldData();
      } catch (error) {
        elements.confirmDeleteStatus.textContent = `The operation could not be completed: ${error.message}`;
        elements.confirmDeleteStatus.dataset.error = "true";
      }
    });
    elements.cancelDeleteButton.addEventListener("click", () => {
      pendingDelete = null;
      elements.confirmDeleteDialog.close();
    });
    elements.copyRecoveryKey.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(elements.recoveryKeyDisplay.textContent);
        setAccessStatus(elements.recoverySetupStatus, "Recovery Key copied.");
      } catch (error) {
        setAccessStatus(elements.recoverySetupStatus, `Recovery Key could not be copied: ${error.message}`, true);
      }
    });

    const supabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) &&
      !SUPABASE_URL.includes("YOUR_PROJECT_ID") && !SUPABASE_ANON_KEY.includes("YOUR_");
    showAccessScreen(elements.loadingScreen);
    if (!supabaseConfigured) {
      showAccessScreen(elements.authScreen);
      setAccessStatus(elements.authStatus, "Add your Supabase project URL and publishable/anon key at the top of app.js to enable sign-in.", true);
    } else if (supabaseClientError) {
      showAccessScreen(elements.authScreen);
      setAccessStatus(elements.authStatus, `The Supabase client could not start: ${supabaseClientError}`, true);
    } else if (!supabaseClient) {
      showAccessScreen(elements.authScreen);
      setAccessStatus(elements.authStatus, "The Supabase library could not be loaded. Check your connection and reload Journal.", true);
    } else {
      try {
        supabaseClient.auth.onAuthStateChange(handleAuthStateChange);
      } catch (error) {
        showAccessScreen(elements.authScreen);
        setAccessStatus(elements.authStatus, `Your session could not be checked: ${error?.message || String(error)}`, true);
      }
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && currentUser && masterKey) {
        clearUnlockedState();
        setAccessStatus(elements.unlockStatus, "");
        setAccessStatus(elements.pinStatus, "");
        presentLockedGate();
      }
    });

    updateInstallButtons();
    elements.installButtons.forEach((button) => button.addEventListener("click", handleInstallClick));
    elements.installDialogClose.addEventListener("click", () => elements.installDialog.close());
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      updateInstallButtons();
    });
    window.addEventListener("appinstalled", () => {
      deferredInstallPrompt = null;
      installCompleted = true;
      updateInstallButtons();
    });
    window.addEventListener("resize", () => {
      if (!document.querySelector("#analysis-view").hidden) renderAnalysis();
    });

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch((error) => {
        setStatus(`Offline support could not be enabled: ${error.message}`, true);
      });
    }
  }

  initialize();
})();
