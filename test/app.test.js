"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

const appPath = path.join(__dirname, "..", "app.js");

function loadApp(mockSupabaseClient = null) {
  const source = fs.readFileSync(appPath, "utf8");
  const initPattern = /\n  initialize\(\);\n\}\)\(\);\s*$/;
  if (!initPattern.test(source)) {
    throw new Error("Could not find the app.js initialization boundary to expose test hooks.");
  }
  const instrumented = source.replace(initPattern, `
  globalThis.__spiritsTest = {
    localDateKey,
    parseDateKey,
    previousDateKey,
    dayForEntry,
    normalizeSchema,
    recoverSchema,
    organizeSchema,
    isProtectedField,
    protectedFieldMessage,
    customFieldPlacement,
    activeMainFields,
    activeDetailFields,
    migrateRecord,
    sanitizeJournalHtml,
    journalPlainText,
    journalHasContent,
    sanitizeDailyEntries,
    isDailyRecord,
    nextUpdatedAt,
    saveEntryRow,
    saveShiftedEntryRow,
    shiftEntryBack,
    decryptEntry,
    handleAuthStateChange,
    isLegacyDevicePin,
    readStoredDevicePin,
    saveDevicePin,
    unwrapDevicePin,
    applyPinKey,
    getElements() { return elements; },
    setLocalStorage(key, value) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    },
    getLocalStorage(key) {
      return localStorage.getItem(key);
    },
    setState(state) {
      if ("schema" in state) schema = state.schema;
      if ("entries" in state) entries = state.entries;
      if ("schemaUpdatedAt" in state) schemaUpdatedAt = state.schemaUpdatedAt;
      if ("currentUser" in state) currentUser = state.currentUser;
      if ("masterKey" in state) masterKey = state.masterKey;
    },
    getState() {
      return { schema, entries, schemaUpdatedAt };
    }
  };
})();
`);
  const elementNodes = new Map();
  const storageValues = new Map();
  function getElement(selector) {
    if (!elementNodes.has(selector)) {
      elementNodes.set(selector, {
        selector,
        hidden: false,
        textContent: "",
        value: "",
        checked: false,
        disabled: false,
        dataset: {},
        classList: { toggle() {}, add() {}, remove() {} },
        addEventListener() {},
        replaceChildren() {},
        reset() {},
        focus() {},
        close() {},
        showModal() {},
        querySelector() { return null; },
        querySelectorAll() { return []; },
        setAttribute() {}
      });
    }
    return elementNodes.get(selector);
  }
  const context = vm.createContext({
    console,
    crypto: webcrypto,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    structuredClone,
    Intl,
    document: {
      querySelector: getElement,
      querySelectorAll: () => []
    },
    window: {
      supabase: mockSupabaseClient ? { createClient: () => mockSupabaseClient } : undefined,
      navigator: {},
      matchMedia: () => ({ matches: false }),
      addEventListener: () => {}
    },
    location: { protocol: "https:", href: "https://example.test/" },
    navigator: {},
    localStorage: {
      getItem: (key) => storageValues.has(key) ? storageValues.get(key) : null,
      setItem: (key, value) => storageValues.set(key, String(value)),
      removeItem: (key) => storageValues.delete(key)
    },
    setTimeout,
    clearTimeout
  });
  vm.runInContext(instrumented, context, { filename: "app.js" });
  return context.__spiritsTest;
}

function createEntryClient(terminalResult) {
  const calls = [];
  const client = {
    from(table) {
      const call = { table, filters: [] };
      calls.push(call);
      const builder = {
        update(patch) {
          call.op = "update";
          call.patch = patch;
          return builder;
        },
        insert(row) {
          call.op = "insert";
          call.row = row;
          return builder;
        },
        select(columns) {
          call.select = columns;
          return builder;
        },
        eq(column, value) {
          call.filters.push([column, value]);
          return builder;
        },
        maybeSingle() {
          const result = typeof terminalResult === "function" ? terminalResult(call) : terminalResult;
          return Promise.resolve(result);
        }
      };
      return builder;
    }
  };
  return { client, calls };
}

async function generateMasterKey() {
  return webcrypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

test("date helpers keep local journal days and handle boundaries", () => {
  const app = loadApp();
  assert.equal(app.localDateKey(new Date(2024, 1, 29, 12)), "2024-02-29");
  assert.equal(app.localDateKey(app.parseDateKey("2025-12-31")), "2025-12-31");
  assert.equal(app.previousDateKey("2024-03-01"), "2024-02-29");
  assert.equal(app.previousDateKey("2024-01-01"), "2023-12-31");
  assert.equal(app.localDateKey(app.dayForEntry(new Date(2025, 4, 10, 1, 59))), "2025-05-09");
  assert.equal(app.localDateKey(app.dayForEntry(new Date(2025, 4, 10, 2, 0))), "2025-05-10");
});

test("nextUpdatedAt always advances past the loaded version", () => {
  const app = loadApp();
  const future = new Date(Date.now() + 60_000).toISOString();
  assert.equal(Date.parse(app.nextUpdatedAt(future)), Date.parse(future) + 1);
  const normal = app.nextUpdatedAt("2000-01-01T00:00:00.000Z");
  assert.ok(Date.parse(normal) > Date.parse("2020-01-01T00:00:00.000Z"));
});

test("normalizeSchema preserves valid fields, clones defaults, and remaps legacy colors", () => {
  const app = loadApp();
  const defaults = app.normalizeSchema(undefined);
  assert.equal(defaults.length, 9);
  assert.deepEqual(toPlain(defaults.slice(0, 2).map((field) => field.id)), ["mood", "journal"]);
  assert.equal(defaults[1].type, "journal");
  assert.equal(defaults[1].title, "Journal");
  assert.ok(defaults.every((field) => field.deletedFromForm === false));
  assert.notEqual(defaults, app.normalizeSchema(undefined));
  assert.equal(app.normalizeSchema([]).length, 9);

  const normalized = app.normalizeSchema([
    {
      id: "mood",
      type: "mood",
      title: "  Feelings  ",
      deletedFromForm: true,
      options: [{ value: 1, label: " Low ", color: "#642F3B" }]
    },
    { id: "rest", type: "scale", title: "Rest", min: 0, max: 2, labels: ["None", "Some", "Lots"] },
    { id: "note", type: "text", title: "Note", size: "big" },
    { id: "ok", type: "yesno", title: "Okay?" }
  ]);
  assert.equal(normalized.length, 6);
  assert.equal(normalized[0].title, "Feelings");
  assert.equal(normalized[0].deletedFromForm, true);
  assert.equal(normalized[0].options[0].label, "Low");
  assert.equal(normalized[0].options[0].color, "#6b342e");
  assert.deepEqual(toPlain(normalized[1]), {
    id: "journal", type: "journal", title: "Journal", deletedFromForm: false
  });
  assert.deepEqual(toPlain(normalized[2]), {
    id: "rest", type: "scale", title: "Rest", deletedFromForm: false,
    min: 0, max: 2, labels: ["None", "Some", "Lots"], placement: "details"
  });
  assert.equal(normalized[3].size, 6);
  assert.equal(normalized[3].textStyle, "plain");
  assert.equal(normalized[3].placement, "details");
  assert.equal(normalized[4].deletedFromForm, false);
  assert.equal(normalized[4].placement, "details");
  assert.equal(normalized[5].id, "sleep");
  assert.equal(normalized[5].type, "scale");
  assert.equal(normalized[5].deletedFromForm, false);
  assert.equal(normalized[5].placement, "details");

  const retiredJournal = app.normalizeSchema([
    {
      id: "mood",
      type: "mood",
      title: "Mood",
      options: [{ value: 1, label: "Calm", color: "#6B342E" }]
    },
    { id: "journal", type: "journal", title: "  Changed  ", deletedFromForm: true }
  ]);
  assert.deepEqual(toPlain(retiredJournal[1]), {
    id: "journal", type: "journal", title: "Journal", deletedFromForm: false
  });

  assert.throws(() => app.normalizeSchema([{ id: "bad", type: "unknown", title: "Bad" }]), /field schema is invalid/i);
  assert.throws(() => app.normalizeSchema([
    { id: "dup", type: "text", title: "One" },
    { id: "dup", type: "text", title: "Two" }
  ]), /field schema is invalid/i);
});

test("recoverSchema salvages malformed and legacy schemas without blocking unlock", () => {
  const app = loadApp();
  const malformed = app.recoverSchema([
    {
      id: "mood",
      type: "mood",
      title: "Mood",
      options: [{ value: 1, label: "Low", color: "#6B342E" }]
    },
    { id: "bad", type: "text", title: "   " },
    { id: "future", type: "slider", title: "Future" },
    { id: "dup", type: "text", title: "One" },
    { id: "dup", type: "text", title: "Two" },
    { id: "journal", type: "text", title: "Wrong type" },
    { id: "note", type: "text", title: "Note" }
  ]);
  assert.equal(malformed.droppedInvalid, true);
  assert.deepEqual(toPlain(malformed.schema.map((field) => field.id)), ["mood", "journal", "dup", "note", "sleep"]);
  assert.equal(malformed.schema[1].type, "journal");

  const legacy = app.recoverSchema({
    fields: [
      { id: "work-intensity", title: "Work", type: "scale", min: 1, max: 5, labels: { 1: "Light", 5: "Heavy" } },
      { id: "daily-comment", title: "Note", type: "text", size: "big" },
      { id: "second-chakra-struggle", title: "Chakra", type: "yesno" }
    ],
    moodHiddenInAnalysis: false
  });
  assert.equal(legacy.droppedInvalid, false);
  assert.deepEqual(toPlain(legacy.schema.map((field) => field.id)), [
    "mood", "journal", "work-intensity", "daily-comment", "second-chakra-struggle", "sleep"
  ]);
  assert.deepEqual(toPlain(legacy.schema[2].labels), ["Light", "2", "3", "4", "Heavy"]);
  assert.equal(legacy.schema[3].size, 6);

  const unknownShape = app.recoverSchema({ unexpected: true });
  assert.equal(unknownShape.droppedInvalid, true);
  assert.equal(unknownShape.schema.length, 9);
  assert.equal(unknownShape.schema[1].type, "journal");
  const empty = app.recoverSchema([]);
  assert.equal(empty.droppedInvalid, false);
  assert.equal(empty.schema.length, 9);
});

test("migrateRecord flattens legacy values payloads into current field ids", () => {
  const app = loadApp();
  const recovered = app.recoverSchema({
    fields: [
      { id: "work-intensity", title: "Work", type: "scale", min: 1, max: 5, labels: { 1: "Light", 5: "Heavy" } },
      { id: "daily-comment", title: "Note", type: "text", size: "small" }
    ]
  }).schema;
  app.setState({ schema: recovered });
  const migrated = app.migrateRecord({
    grade: 5,
    values: { "work-intensity": 3, "daily-comment": " keep spaces " },
    updatedAt: "2025-02-03T04:05:06.000Z"
  });
  assert.equal(migrated.mood, 5);
  assert.equal(migrated["work-intensity"], 3);
  assert.equal(migrated["daily-comment"], " keep spaces ");
  assert.equal(migrated.updatedAt, "2025-02-03T04:05:06.000Z");
  assert.equal("values" in migrated, false);
});

test("schema placement and text style keep outside fields before details after Journal", () => {
  const app = loadApp();
  const schema = app.normalizeSchema([
    {
      id: "mood",
      type: "mood",
      title: "Mood",
      options: [{ value: 1, label: "Calm", color: "#6B342E" }]
    },
    { id: "detail-a", type: "text", title: "Detail A" },
    { id: "main-a", type: "text", title: "Main A", placement: "main", textStyle: "journal" },
    { id: "main-b", type: "scale", title: "Main B", placement: "main", min: 0, max: 2, labels: ["Low", "Mid", "High"] },
    { id: "detail-b", type: "yesno", title: "Detail B" },
    { id: "journal", type: "journal", title: "Journal" }
  ]);

  const byId = Object.fromEntries(schema.map((field) => [field.id, field]));
  assert.equal(byId["main-a"].placement, "main");
  assert.equal(byId["main-a"].textStyle, "journal");
  assert.equal(byId["main-b"].placement, "main");
  assert.equal(byId["main-b"].textStyle, undefined);
  assert.equal(byId["detail-a"].placement, "details");
  assert.equal(byId["detail-a"].textStyle, "plain");
  assert.equal(byId["detail-b"].textStyle, undefined);
  assert.equal(byId.mood.placement, undefined);
  assert.equal(byId.journal.placement, undefined);

  const organized = app.organizeSchema(schema);
  assert.deepEqual(toPlain(organized.map((field) => field.id)), [
    "mood", "journal", "main-a", "main-b", "detail-a", "detail-b", "sleep"
  ]);
  app.setState({ schema });
  assert.deepEqual(toPlain(app.activeMainFields().map((field) => field.id)), ["main-a", "main-b"]);
  assert.deepEqual(toPlain(app.activeDetailFields().map((field) => field.id)), ["detail-a", "detail-b", "sleep"]);
});

test("sleep field is protected and restored when missing or retired", () => {
  const app = loadApp();
  const withRetiredSleep = app.normalizeSchema([
    {
      id: "mood",
      type: "mood",
      title: "Mood",
      options: [{ value: 1, label: "Calm", color: "#6B342E" }]
    },
    { id: "sleep", type: "scale", title: "Rest", min: 0, max: 9, labels: Array.from({ length: 10 }, (_, index) => `${index}h`), deletedFromForm: true }
  ]);
  assert.equal(withRetiredSleep.find((field) => field.id === "sleep").deletedFromForm, false);
  assert.equal(withRetiredSleep.find((field) => field.id === "sleep").title, "Rest");

  const missing = app.recoverSchema([
    {
      id: "mood",
      type: "mood",
      title: "Mood",
      options: [{ value: 1, label: "Calm", color: "#6B342E" }]
    },
    { id: "journal", type: "journal", title: "Journal" }
  ]);
  const restored = missing.schema.find((field) => field.id === "sleep");
  assert.equal(restored.type, "scale");
  assert.equal(restored.title, "Hours of sleep");
  assert.equal(restored.deletedFromForm, false);
  assert.equal(app.isProtectedField(restored), true);
  assert.equal(app.isProtectedField({ id: "custom", type: "scale" }), false);
  assert.match(app.protectedFieldMessage(restored), /average-sleep/);
});

test("text field lines normalize from numeric and legacy sizes while styles persist", () => {
  const app = loadApp();
  const schema = app.normalizeSchema([
    {
      id: "mood",
      type: "mood",
      title: "Mood",
      options: [{ value: 1, label: "Calm", color: "#6B342E" }]
    },
    { id: "journal", type: "journal", title: "Journal" },
    { id: "legacy-small", type: "text", title: "Small", size: "small" },
    { id: "legacy-big", type: "text", title: "Big", size: "big" },
    { id: "plain-lines", type: "text", title: "Lines", size: 9 },
    { id: "new-default", type: "text", title: "Default" },
    { id: "clamped-low", type: "text", title: "Low", size: 1 },
    { id: "clamped-high", type: "text", title: "High", size: 99 },
    { id: "rich", type: "text", title: "Rich", size: 6, textStyle: "journal" }
  ]);
  const byId = Object.fromEntries(schema.map((field) => [field.id, field]));
  assert.equal(byId["legacy-small"].size, 3);
  assert.equal(byId["legacy-small"].textStyle, "plain");
  assert.equal(byId["legacy-big"].size, 6);
  assert.equal(byId["plain-lines"].size, 9);
  assert.equal(byId["plain-lines"].textStyle, "plain");
  assert.equal(byId["new-default"].size, 4);
  assert.equal(byId["clamped-low"].size, 2);
  assert.equal(byId["clamped-high"].size, 12);
  assert.equal(byId.rich.size, 6);
  assert.equal(byId.rich.textStyle, "journal");
});

test("journal-style text fields sanitize and strip empty rich text on migration", () => {
  const app = loadApp();
  app.setState({
    schema: app.normalizeSchema([
      {
        id: "mood",
        type: "mood",
        title: "Mood",
        options: [{ value: 1, label: "Calm", color: "#6B342E" }]
      },
      { id: "journal", type: "journal", title: "Journal" },
      { id: "note", type: "text", title: "Note", textStyle: "journal" },
      { id: "plain", type: "text", title: "Plain" }
    ])
  });
  const migrated = app.migrateRecord({
    note: '<div>  Keep   spaces  </div><div><br></div><div><b>Bold</b> and <i>italic</i></div><script>ignored()</script>',
    plain: '<b>keep literal</b>'
  });
  assert.equal(
    migrated.note,
    '<div>  Keep   spaces  </div><div><br></div><div><strong>Bold</strong> and <em>italic</em></div>'
  );
  assert.equal(migrated.plain, '<b>keep literal</b>');
  assert.equal(app.migrateRecord({ note: "<div><br></div>" }).note, undefined);
});

test("field manager entry point stays outside the collapsible details card", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const details = html.match(/<details[^>]*id="details-card"[\s\S]*?<\/details>/)?.[0] || "";
  assert.ok(details);
  assert.doesNotMatch(details, /id="modify-fields-button"/);
  assert.match(html, /<\/details>\s*<button[^>]*id="modify-fields-button"/);
});

test("journal rich text sanitizes formatting and preserves spaces and blank lines", () => {
  const app = loadApp();
  assert.equal(app.sanitizeJournalHtml(""), "");
  assert.equal(
    app.sanitizeJournalHtml('<div>  First line  </div><div><br></div><div><span style="font-weight: 700">Bold</span> and <span style="font-style: italic">italic</span></div>'),
    '<div>  First line  </div><div><br></div><div><strong>Bold</strong> and <em>italic</em></div>'
  );
  assert.equal(
    app.sanitizeJournalHtml('a & b <script>alert(1)</script><img src=x onerror=alert(1)><b>ok</b>\n\n  end'),
    'a &amp; b <strong>ok</strong><br><br>  end'
  );
  assert.equal(
    app.sanitizeJournalHtml('<p>one</p><p>two</p><a href="https://example.test">link</a>'),
    '<div>one</div><div>two</div>link'
  );
  assert.equal(app.journalPlainText('<div>  First line  </div><div><br></div><div><strong>Bold</strong> and <em>italic</em></div>'), "  First line  \n\nBold and italic");
  assert.equal(app.journalHasContent('<div><br></div>'), false);
  assert.equal(app.journalHasContent('<div>&nbsp;</div>'), false);
  assert.equal(app.journalHasContent('<div> keep spaces </div>'), true);
});

test("migrateRecord maps legacy keys, validates values, and preserves updatedAt", () => {
  const app = loadApp();
  app.setState({ schema: app.normalizeSchema(undefined) });
  const migrated = app.migrateRecord({
    grade: 4,
    work: "3",
    social: 99,
    chakra: "yes",
    master: "2.5",
    comment: " old note ",
    unknown: "ignored",
    updatedAt: "2024-01-02T03:04:05.000Z"
  });
  assert.equal(migrated.mood, 4);
  assert.equal(migrated.work, 3);
  assert.equal(migrated.master, 2.5);
  assert.equal(migrated.chakra, "yes");
  assert.equal(migrated.comment, " old note ");
  assert.equal(migrated.updatedAt, "2024-01-02T03:04:05.000Z");
  assert.equal("grade" in migrated, false);
  assert.equal("social" in migrated, false);
  assert.equal("unknown" in migrated, false);

  assert.deepEqual(toPlain(app.migrateRecord({ mood: 1.5, chakra: "maybe", comment: 5 })), {});
  assert.equal(app.migrateRecord({ comment: "x".repeat(4100) }).comment.length, 4000);

  const migratedJournal = app.migrateRecord({
    journal: '<div>  Keep   spaces  </div><div><br></div><div><b>Bold</b> and <i>italic</i></div><script>ignored()</script>'
  });
  assert.equal(migratedJournal.journal, '<div>  Keep   spaces  </div><div><br></div><div><strong>Bold</strong> and <em>italic</em></div>');
  assert.deepEqual(toPlain(app.migrateRecord({ journal: "<div><br></div>" })), {});
});

test("sanitizeDailyEntries filters the schema sentinel and empty records", () => {
  const app = loadApp();
  app.setState({ schema: app.normalizeSchema(undefined) });
  const cleaned = app.sanitizeDailyEntries({
    "2025-01-01": { mood: 3, updatedAt: "2025-01-01T12:00:00.000Z" },
    "2025-01-02": { updatedAt: "2025-01-02T12:00:00.000Z" },
    "0001-01-01": { mood: 2 },
    "not-a-date": { mood: 2 },
    "2025-01-03": { unknown: 1 }
  });
  assert.deepEqual(Object.keys(cleaned), ["2025-01-01"]);
  assert.equal(cleaned["2025-01-01"].mood, 3);
  assert.equal(cleaned["2025-01-01"].updatedAt, "2025-01-01T12:00:00.000Z");
  assert.equal(app.isDailyRecord(cleaned["2025-01-01"]), true);
  assert.equal(app.isDailyRecord({ updatedAt: "2025-01-02T12:00:00.000Z" }), false);
});

test("saveEntryRow conditionally updates the loaded version and returns server state", async () => {
  const serverUpdatedAt = "2025-06-01T12:00:00.000Z";
  const { client, calls } = createEntryClient(() => ({
    data: { entry_date: "2025-05-01", updated_at: serverUpdatedAt },
    error: null
  }));
  const app = loadApp(client);
  app.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  const expected = "2025-05-01T10:00:00.000Z";
  const result = await app.saveEntryRow("2025-05-01", { mood: 4 }, expected, "This entry changed elsewhere.");

  assert.equal(calls.length, 1);
  assert.equal(calls[0].op, "update");
  assert.deepEqual(calls[0].filters, [
    ["user_id", "user-1"],
    ["entry_date", "2025-05-01"],
    ["updated_at", expected]
  ]);
  assert.ok(Date.parse(calls[0].patch.updated_at) > Date.parse(expected));
  assert.equal(result.row.updated_at, serverUpdatedAt);
  assert.equal(result.record.mood, 4);
  assert.equal(result.record.updatedAt, calls[0].patch.updated_at);
});

test("saveEntryRow rejects stale updates instead of overwriting", async () => {
  const { client } = createEntryClient({ data: null, error: null });
  const app = loadApp(client);
  app.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  await assert.rejects(
    () => app.saveEntryRow(
      "2025-05-01",
      { mood: 3 },
      "2025-05-01T10:00:00.000Z",
      "This entry changed elsewhere. Reload your journal before saving changes."
    ),
    /changed elsewhere/
  );
});

test("saveEntryRow inserts new entries and treats duplicate keys as conflicts", async () => {
  const serverUpdatedAt = "2025-05-02T12:00:00.000Z";
  const first = createEntryClient(() => ({
    data: { entry_date: "2025-05-02", updated_at: serverUpdatedAt },
    error: null
  }));
  const app = loadApp(first.client);
  app.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  const result = await app.saveEntryRow("2025-05-02", { mood: 5 }, null, "This entry changed elsewhere.");

  assert.equal(first.calls.length, 1);
  assert.equal(first.calls[0].op, "insert");
  assert.equal(first.calls[0].filters.length, 0);
  assert.equal(result.record.mood, 5);
  assert.equal(result.record.updatedAt, first.calls[0].row.updated_at);

  const duplicate = createEntryClient(() => ({
    data: null,
    error: { code: "23505", message: "duplicate key value violates unique constraint" }
  }));
  const secondApp = loadApp(duplicate.client);
  secondApp.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  await assert.rejects(
    () => secondApp.saveEntryRow(
      "2025-05-02",
      { mood: 5 },
      null,
      "This entry changed elsewhere. Reload your journal before saving changes."
    ),
    /changed elsewhere/
  );
});

test("saveShiftedEntryRow atomically re-dates, re-encrypts, and conditionally updates the source row", async () => {
  const serverUpdatedAt = "2025-05-02T12:00:00.000Z";
  const { client, calls } = createEntryClient(() => ({
    data: { entry_date: "2025-05-01", updated_at: serverUpdatedAt },
    error: null
  }));
  const app = loadApp(client);
  app.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  const loaded = { mood: 4, updatedAt: "2025-05-02T10:00:00.000Z" };

  const result = await app.saveShiftedEntryRow("2025-05-02", "2025-05-01", loaded);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].op, "update");
  assert.equal(calls[0].patch.entry_date, "2025-05-01");
  assert.deepEqual(calls[0].filters, [
    ["user_id", "user-1"],
    ["entry_date", "2025-05-02"],
    ["updated_at", "2025-05-02T10:00:00.000Z"]
  ]);
  assert.ok(Date.parse(calls[0].patch.updated_at) > Date.parse("2025-05-02T10:00:00.000Z"));
  assert.equal(result.row.updated_at, serverUpdatedAt);
  assert.equal(result.record.mood, 4);
  assert.equal(result.record.updatedAt, calls[0].patch.updated_at);

  const decrypted = await app.decryptEntry({
    entry_date: "2025-05-01",
    ciphertext: calls[0].patch.ciphertext,
    iv: calls[0].patch.iv,
    encryption_version: calls[0].patch.encryption_version,
    updated_at: calls[0].patch.updated_at
  });
  assert.equal(decrypted.mood, 4);
});

test("saveShiftedEntryRow reports an occupied previous day and stale source without follow-up calls", async () => {
  const duplicate = createEntryClient(() => ({
    data: null,
    error: { code: "23505", message: "duplicate key value violates unique constraint" }
  }));
  const destinationApp = loadApp(duplicate.client);
  destinationApp.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  const loaded = { mood: 4, updatedAt: "2025-05-02T10:00:00.000Z" };
  await assert.rejects(
    () => destinationApp.saveShiftedEntryRow("2025-05-02", "2025-05-01", loaded),
    /previous day already has an entry/
  );
  assert.equal(duplicate.calls.length, 1);

  const stale = createEntryClient({ data: null, error: null });
  const staleApp = loadApp(stale.client);
  staleApp.setState({ currentUser: { id: "user-1" }, masterKey: await generateMasterKey() });
  await assert.rejects(
    () => staleApp.saveShiftedEntryRow("2025-05-02", "2025-05-01", loaded),
    /changed elsewhere/
  );
  assert.equal(stale.calls.length, 1);
});

test("startup waits for INITIAL_SESSION before choosing the access screen", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /id="loading-screen"/);
  assert.match(html, /id="auth-screen"[^>]*\bhidden\b/);
  assert.match(html, /id="unlock-submit"/);
  assert.match(html, /class="pin-slots"/);
  assert.match(html, /class="pin-keypad"/);
  assert.doesNotMatch(html, /class="pin-digit"/);
  assert.doesNotMatch(html, /id="pin-input"/);

  const app = loadApp();
  const elements = app.getElements();
  assert.equal(elements.authScreen.hidden, false);

  app.handleAuthStateChange("INITIAL_SESSION", null);
  assert.equal(elements.loadingScreen.hidden, true);
  assert.equal(elements.authScreen.hidden, false);
  assert.equal(elements.pinScreen.hidden, true);

  const user = { id: "user-1", email: "journal@example.test" };
  app.handleAuthStateChange("INITIAL_SESSION", { user });
  assert.equal(elements.loadingScreen.hidden, true);
  assert.equal(elements.authScreen.hidden, true);
  assert.equal(elements.pinScreen.hidden, true);
  assert.equal(elements.unlockScreen.hidden, false);

  // Legacy records (no version/pinLength) open the fallback unlock field instead of the 4-digit boxes.
  app.setLocalStorage(`spirits-device-key:${user.id}`, "{}");
  app.handleAuthStateChange("INITIAL_SESSION", { user });
  assert.equal(elements.loadingScreen.hidden, true);
  assert.equal(elements.authScreen.hidden, true);
  assert.equal(elements.unlockScreen.hidden, true);
  assert.equal(elements.pinScreen.hidden, false);
  assert.equal(elements.pinLegacyField.hidden, false);
  assert.equal(elements.pinDigitField.hidden, true);
  assert.match(elements.pinIntro.textContent, /older format/i);
  assert.equal(elements.pinSubmit.textContent, "Unlock and update PIN");

  // Modern 4-digit records open the four-box PIN screen.
  app.setLocalStorage(`spirits-device-key:${user.id}`, JSON.stringify({
    version: 2,
    pinLength: 4,
    ciphertext: "x",
    iv: "x",
    salt: "x",
    iterations: 310000
  }));
  app.handleAuthStateChange("INITIAL_SESSION", { user });
  assert.equal(elements.pinScreen.hidden, false);
  assert.equal(elements.pinLegacyField.hidden, true);
  assert.equal(elements.pinDigitField.hidden, false);
  assert.match(elements.pinIntro.textContent, /4-digit/);
  assert.equal(elements.pinSubmit.textContent, "Unlock journal");

  app.handleAuthStateChange("SIGNED_OUT", null);
  assert.equal(elements.authScreen.hidden, false);
  assert.equal(elements.pinScreen.hidden, true);
});

test("PIN entry uses four dots and an in-app keypad without password fields", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const css = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");
  const pinForm = html.match(/<form id="pin-form"[\s\S]*?<\/form>/)?.[0] || "";
  const pinSetupForm = html.match(/<form id="pin-setup-form"[\s\S]*?<\/form>/)?.[0] || "";
  assert.ok(pinForm);
  assert.ok(pinSetupForm);
  for (const form of [pinForm, pinSetupForm]) {
    assert.doesNotMatch(form, /type="password"/);
    assert.match(form, /autocomplete="off"/);
    assert.match(form, /data-lpignore="true"/);
    assert.match(form, /data-1p-ignore="true"/);
    assert.match(form, /data-bwignore="true"/);
    const keys = [...form.matchAll(/data-pin-key="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(keys, ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "backspace"]);
    assert.doesNotMatch(form, /class="pin-digit"/);
  }
  assert.equal([...pinForm.matchAll(/class="pin-slot"/g)].length, 4);
  assert.equal([...pinSetupForm.matchAll(/class="pin-slot"/g)].length, 8);
  assert.match(pinForm, /class="pin-legacy-input" type="text"[^>]*autocomplete="off"/);
  assert.match(pinForm, /id="pin-legacy-input"[^>]*data-lpignore="true"/);
  assert.match(css, /\.pin-slot\.is-filled::after\s*\{[^}]*border-radius:\s*50%/s);
  assert.match(css, /\.pin-key\s*\{[^}]*min-height:/s);
  assert.match(css, /\.pin-legacy-input\s*\{[^}]*-webkit-text-security:\s*disc/s);
});

test("PIN key input stays four digits and supports clear and backspace", () => {
  const app = loadApp();
  assert.equal(app.applyPinKey("", "1"), "1");
  assert.equal(app.applyPinKey("123", "4"), "1234");
  assert.equal(app.applyPinKey("1234", "5"), "1234");
  assert.equal(app.applyPinKey("1234", "backspace"), "123");
  assert.equal(app.applyPinKey("123", "clear"), "");
  assert.equal(app.applyPinKey("12", "x"), "12");
});

test("device PIN wraps use v2 metadata while legacy 6-digit wrappers still unlock", async () => {
  const app = loadApp();
  const user = { id: "user-1", email: "journal@example.test" };
  app.setState({ currentUser: user, masterKey: await generateMasterKey() });
  const storageKey = `spirits-device-key:${user.id}`;

  await app.saveDevicePin("123456");
  const modern = JSON.parse(app.getLocalStorage(storageKey));
  assert.equal(modern.version, 2);
  assert.equal(modern.pinLength, 4);

  // Simulate an existing 6-digit record saved before version/pinLength metadata existed.
  delete modern.version;
  delete modern.pinLength;
  app.setLocalStorage(storageKey, JSON.stringify(modern));
  assert.equal(app.isLegacyDevicePin(), true);

  const legacyUnlockedKey = await app.unwrapDevicePin("123456");
  assert.equal(legacyUnlockedKey.type, "secret");
  assert.equal(legacyUnlockedKey.extractable, true);

  await app.saveDevicePin("4321", legacyUnlockedKey);
  const migrated = JSON.parse(app.getLocalStorage(storageKey));
  assert.equal(migrated.version, 2);
  assert.equal(migrated.pinLength, 4);
  assert.equal(app.isLegacyDevicePin(), false);

  const unlockedKey = await app.unwrapDevicePin("4321");
  assert.equal(unlockedKey.type, "secret");
});
