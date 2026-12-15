const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { checkWindowsPermissions, restrictPosix } = require("./batchPermissions");
const { decodeUtf8 } = require("../../server/content/textIntegrity");

const MAX_BYTES = 4 * 1024 * 1024;
const MAX_ROWS = 5000;
const targets = ["unassigned", "general", "anime", "bruh"];
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function databasePath(repository, write) {
  let dir = fs.realpathSync.native(repository);
  for (const name of ["studio", ".local"]) {
    dir = path.join(dir, name);
    if (name !== "studio" && write) {
      try { fs.mkdirSync(dir, { mode: 0o700 }); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
    }
    const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (!stat && !write) return null;
    if (!stat?.isDirectory() || fs.realpathSync.native(dir) !== dir)
      fail("Unsafe batch workspace directory.", 409);
  }
  if (process.platform !== "win32" && (fs.statSync(dir).mode & 0o022))
    fail("Restrict write access to the parent studio/.local directory.", 409);
  dir = path.join(dir, "import-batches");
  const prior = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (!prior && !write) return null;
  if (prior && (!prior.isDirectory() || fs.realpathSync.native(dir) !== dir))
    fail("Unsafe batch workspace directory.", 409);
  if (process.platform === "win32") checkWindowsPermissions(dir, write);
  else {
    if (write) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    restrictPosix(dir, true);
  }
  const file = path.join(dir, "workspace.sqlite");
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const name = file + suffix;
    const stat = fs.lstatSync(name, { throwIfNoEntry: false });
    if (stat && (!stat.isFile() || stat.nlink !== 1 || fs.realpathSync.native(name) !== name))
      fail("Unsafe batch workspace file.", 409);
    if (stat && process.platform !== "win32") restrictPosix(name, false);
  }
  // SQLite's own create mode is platform dependent. Never truncate an existing database.
  if (!write) return fs.existsSync(file) ? file : null;
  try { fs.closeSync(fs.openSync(file, "wx", 0o600)); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  return file;
}

const schema = [
  "CREATE TABLE IF NOT EXISTS batches (id TEXT PRIMARY KEY, filename TEXT NOT NULL, sha256 TEXT NOT NULL, size INTEGER NOT NULL, importedAt TEXT NOT NULL, method TEXT NOT NULL, packId TEXT, header TEXT NOT NULL, target TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', revision INTEGER NOT NULL DEFAULT 1, contextRevision INTEGER NOT NULL DEFAULT 1, issue TEXT, UNIQUE(filename,sha256))",
  "CREATE TABLE IF NOT EXISTS originals (batchId TEXT PRIMARY KEY REFERENCES batches(id), bytes BLOB NOT NULL)",
  "CREATE TRIGGER IF NOT EXISTS preserve_original BEFORE UPDATE ON originals BEGIN SELECT RAISE(ABORT,'Immutable original'); END",
  "CREATE TRIGGER IF NOT EXISTS retain_original BEFORE DELETE ON originals BEGIN SELECT RAISE(ABORT,'Immutable original'); END",
  "CREATE TABLE IF NOT EXISTS rows (id TEXT PRIMARY KEY, batchId TEXT NOT NULL REFERENCES batches(id), sourceIndex INTEGER NOT NULL, draft TEXT NOT NULL, metadata TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 1, UNIQUE(batchId,sourceIndex))",
  "CREATE TABLE IF NOT EXISTS reviews (sequence INTEGER PRIMARY KEY, rowId TEXT NOT NULL REFERENCES rows(id), revision INTEGER NOT NULL, binding TEXT NOT NULL, decision TEXT NOT NULL, reviewer TEXT NOT NULL, reason TEXT NOT NULL, at TEXT NOT NULL, snapshot TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS row_reviews ON reviews(rowId,sequence)",
  "PRAGMA user_version=1",
];

function transaction(repository, write, operation, onMissing) {
  const file = databasePath(repository, write);
  if (!file) {
    if (onMissing) return onMissing();
    fail("Batch workspace does not exist.", 404);
  }
  const db = new DatabaseSync(file, { readOnly: !write });
  try {
    db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000");
    db.exec(write ? "BEGIN IMMEDIATE" : "BEGIN");
    const version = db.prepare("PRAGMA user_version").get().user_version;
    if (version === 0) {
      if (db.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get())
        fail("Unversioned nonempty batch workspace. Inspect before migrating.", 409);
      if (!write) {
        if (onMissing) return onMissing();
        fail("Batch workspace does not exist.", 404);
      }
      schema.forEach(statement => db.exec(statement));
    } else if (![1, 2, 3, 4, 5, 6].includes(version)) fail("Unsupported Studio batch workspace version.", 409);
    if (version < 6 && db.prepare("PRAGMA foreign_key_check").get())
      fail("Workspace contains orphan records. Inspect before migrating.", 409);
    if (write && version < 2) {
      db.exec("ALTER TABLE reviews ADD COLUMN duplicateAcknowledgement TEXT; PRAGMA user_version=2");
    }
    if (write && version < 3) {
      db.exec(`
        ALTER TABLE rows ADD COLUMN modifiedAt TEXT;
        CREATE TABLE approvedSelection (
          rowId TEXT PRIMARY KEY NOT NULL REFERENCES rows(id),
          reviewSequence INTEGER REFERENCES reviews(sequence),
          version INTEGER NOT NULL
        );
        PRAGMA user_version=3;
      `);
    }
    if (write && version < 4) {
      // Ordered membership lives inside the sealed manifest, so it cannot be appended to later.
      db.exec(`
        CREATE TABLE generations (
          id TEXT PRIMARY KEY, requestId TEXT NOT NULL UNIQUE, requestHash TEXT NOT NULL,
          packId TEXT NOT NULL UNIQUE, createdAt TEXT NOT NULL, manifest TEXT NOT NULL,
          candidate BLOB NOT NULL, sidecar BLOB NOT NULL
        ) WITHOUT ROWID;
        CREATE TRIGGER preserve_generation BEFORE UPDATE ON generations BEGIN SELECT RAISE(ABORT,'Immutable generation'); END;
        CREATE TRIGGER retain_generation BEFORE DELETE ON generations BEGIN SELECT RAISE(ABORT,'Immutable generation'); END;
        CREATE TRIGGER prevent_generation_replacement BEFORE INSERT ON generations
          WHEN EXISTS (SELECT 1 FROM generations WHERE id=NEW.id OR requestId=NEW.requestId OR packId=NEW.packId)
          BEGIN SELECT RAISE(ABORT,'Immutable generation'); END;
        PRAGMA user_version=4;
      `);
    }
    if (write && version < 5) {
      // Only a checked, complete pair gets a receipt. Its names and bytes are
      // derived from the sealed generation, never from a second manifest.
      db.exec(`
        CREATE TABLE handoffs (
          generationId TEXT PRIMARY KEY REFERENCES generations(id), installedAt TEXT NOT NULL
        ) WITHOUT ROWID;
        CREATE TRIGGER preserve_handoff BEFORE UPDATE ON handoffs BEGIN SELECT RAISE(ABORT,'Immutable handoff'); END;
        CREATE TRIGGER retain_handoff BEFORE DELETE ON handoffs BEGIN SELECT RAISE(ABORT,'Immutable handoff'); END;
        CREATE TRIGGER prevent_handoff_replacement BEFORE INSERT ON handoffs
          WHEN EXISTS (SELECT 1 FROM handoffs WHERE generationId=NEW.generationId)
          BEGIN SELECT RAISE(ABORT,'Immutable handoff'); END;
        PRAGMA user_version=5;
      `);
    }
    if (write && version < 6) {
      db.exec(`
        CREATE TABLE proofRuns (
          id TEXT PRIMARY KEY NOT NULL, batchId TEXT NOT NULL REFERENCES batches(id),
          game TEXT NOT NULL, provider TEXT NOT NULL, requestedModel TEXT, model TEXT,
          createdAt TEXT NOT NULL
        );
        CREATE INDEX batch_proof_runs ON proofRuns(batchId,createdAt);
        CREATE TABLE proofItems (
          runId TEXT NOT NULL REFERENCES proofRuns(id), rowId TEXT NOT NULL REFERENCES rows(id),
          revision INTEGER NOT NULL, token TEXT NOT NULL, questionId TEXT,
          state TEXT NOT NULL CHECK(state IN ('pending','checked','failed','skipped','stale')),
          attempts INTEGER NOT NULL DEFAULT 0, message TEXT, updatedAt TEXT NOT NULL,
          PRIMARY KEY(runId,rowId)
        ) WITHOUT ROWID;
        CREATE TABLE proofSuggestions (
          id TEXT PRIMARY KEY NOT NULL, runId TEXT NOT NULL, rowId TEXT NOT NULL,
          revision INTEGER NOT NULL, token TEXT NOT NULL, issue TEXT NOT NULL,
          beforeText TEXT NOT NULL, afterText TEXT NOT NULL, createdAt TEXT NOT NULL,
          parentId TEXT UNIQUE REFERENCES proofSuggestions(id),
          decision TEXT CHECK(decision IN ('accepted','rejected','superseded')),
          decidedAt TEXT, resultRevision INTEGER, priorSnapshot TEXT,
          FOREIGN KEY(runId,rowId) REFERENCES proofItems(runId,rowId),
          UNIQUE(runId,rowId,revision,issue)
        );
        PRAGMA user_version=6;
      `);
    }
    const value = operation(db);
    db.exec("COMMIT");
    return value;
  } finally {
    // Closing an unfinished transaction rolls it back, including partially inserted rows.
    db.close();
  }
}

function importFile(db, bytes, filename, method, requestedTarget) {
  if (!filename || filename.length > 180 || /[\\/:<>"|?*\x00-\x1f]/u.test(filename) ||
      !/\.json$/iu.test(filename) || !["upload", "drop", "paste"].includes(method) ||
      !targets.includes(requestedTarget)) fail("Invalid import name, method or target.");
  if (!bytes.length || bytes.length > MAX_BYTES) fail("Expected 1 byte to 4 MiB of JSON.", 413);
  const sha256 = hash(bytes);
  const prior = db.prepare("SELECT id,issue FROM batches WHERE filename=? AND sha256=?").get(filename, sha256);
  if (prior) return { ...prior, repeated: true };
  let header = {}, questions = [], issue = null;
  try {
    const parsed = JSON.parse(decodeUtf8(bytes, filename));
    if (!parsed || !Array.isArray(parsed.questions))
      throw Error("Expected a batch object with a questions array. Metadata sidecars are separate inputs.");
    ({ questions, ...header } = parsed);
    if (!questions.length) issue = "Empty questions array.";
    if (typeof header.contentPackId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/u.test(header.contentPackId))
      issue = "Missing or invalid contentPackId.";
  } catch (error) { issue = error.message; }
  if (questions.length > MAX_ROWS) fail("A batch exceeds 5,000 rows.", 413);
  const total = db.prepare("SELECT count(*) AS batches, coalesce(sum(size),0) AS bytes FROM batches").get();
  if (total.batches >= 2000 || total.bytes + bytes.length > 128 * 1024 * 1024 ||
      db.prepare("SELECT count(*) AS n FROM rows").get().n + questions.length > 50000)
    fail("Local import workspace capacity reached.", 413);
  const bruh = Object.hasOwn(header, "packType");
  if ((bruh && !["bruh", "unassigned"].includes(requestedTarget)) || (!bruh && requestedTarget === "bruh" && questions.length))
    fail("Selected target and native pack header disagree.");
  const target = bruh ? "bruh" : requestedTarget;
  const id = randomUUID();
  db.prepare("INSERT INTO batches(id,filename,sha256,size,importedAt,method,packId,header,target,issue) VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run(id, filename, sha256, bytes.length, new Date().toISOString(), method,
      typeof header.contentPackId === "string" ? header.contentPackId : null, JSON.stringify(header), target, issue);
  db.prepare("INSERT INTO originals VALUES(?,?)").run(id, bytes);
  const insert = db.prepare("INSERT INTO rows(id,batchId,sourceIndex,draft) VALUES(?,?,?,?)");
  questions.forEach((q, i) => insert.run(randomUUID(), id, i, JSON.stringify(q)));
  return { id, issue, repeated: false };
}

function original(db, id) {
  const batch = db.prepare("SELECT b.sha256,o.bytes FROM batches b JOIN originals o ON b.id=o.batchId WHERE b.id=?").get(id);
  if (!batch) fail("Unknown import.", 404);
  const bytes = Buffer.from(batch.bytes);
  if (hash(bytes) !== batch.sha256) fail("Original failed its SHA-256 check.", 409);
  return bytes;
}

module.exports = { transaction, importFile, original, hash, fail, targets, MAX_BYTES };
