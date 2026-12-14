const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { studioGenerationId } = require("../../server/games/fact-or-cap/questionBatchInspection");
const { incoming, read, safePath, checkIncomingDestination } = require("./inventory");
const { transaction, hash, fail } = require("./batchStore");
const { verifyGeneration } = require("./candidateGeneration");

const prefix = "studio-generated-";
const reserved = filename => Boolean(studioGenerationId(filename));
const stat = file => fs.lstatSync(file, { throwIfNoEntry: false });

function names({ id, manifest: { game, packId } }) {
  const filename = prefix + id + ".json";
  const sideName = packId + (game === "anime" ? "-franchises.json" : "-classifications.json");
  return { filename, sideName, draftId: hash(filename) };
}

function checkInbox(root, generation, installed) {
  const { filename, sideName } = names(generation);
  const { packId } = generation.manifest;
  const dir = safePath(root, incoming);
  const pair = new Map([[filename, generation.candidate], [sideName, generation.sidecar]]);
  for (const [name, bytes] of pair) {
    const file = stat(path.join(dir, name));
    if (!installed && file) fail("Partial or foreign handoff. Inspect incoming files before retrying.", 409);
    if (installed && (!file?.isFile() || file.nlink !== 1 || !read(root, incoming + "/" + name).equals(bytes)))
      fail("Missing, linked or changed generated file: " + name, 409);
  }
  checkIncomingDestination(root, packId, pair);
}

// Write and flush privately, then expose each complete file without replacing
// an existing path. A crash before the SQLite commit leaves an untrusted pair.
function install(root, name, bytes) {
  const dir = safePath(root, incoming);
  const temp = path.join(dir, ".handoff-" + randomUUID() + ".tmp");
  const fd = fs.openSync(temp, "wx", 0o600);
  try {
    try {
      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    safePath(root, incoming);
    fs.linkSync(temp, path.join(dir, name));
  } finally {
    safePath(root, incoming);
    fs.unlinkSync(temp);
  }
}

function handoff(repository, id) {
  const root = fs.realpathSync.native(repository);
  return transaction(root, true, db => {
    const record = db.prepare("SELECT * FROM generations WHERE id=?").get(id);
    if (!record) fail("Unknown generation.", 404);
    const generation = verifyGeneration(db, root, record);
    const { filename, sideName, draftId } = names(generation);
    const installed = db.prepare("SELECT 1 FROM handoffs WHERE generationId=?").get(id);
    if (!installed) {
      const dir = path.join(root, incoming);
      if (!stat(dir)) {
        const parent = path.dirname(dir);
        if (fs.realpathSync.native(parent) !== parent) fail("Unsafe incoming directory.", 409);
        fs.mkdirSync(dir, { mode: 0o700 });
      }
      checkInbox(root, generation, false);
      if (stat(path.join(root, "studio", ".local", draftId + ".json")))
        fail("Unexpected editorial state for a new handoff.", 409);
      install(root, sideName, generation.sidecar);
      install(root, filename, generation.candidate);
    }
    checkInbox(root, generation, true);
    if (!installed) db.prepare("INSERT INTO handoffs VALUES(?,?)").run(id, new Date().toISOString());
    return { id, draftId, filename, sideName };
  });
}

// Look up the destination as well as guarding the reserved filename. Renaming
// an incoming candidate must never turn it into an independent manual draft.
function verifyDraft(repository, view, lockedDb) {
  function check(db) {
    const version = db?.prepare("PRAGMA user_version").get().user_version ?? 0;
    const record = version >= 4 && db.prepare("SELECT * FROM generations WHERE packId=?").get(view.packId);
    if (!record && !reserved(view.filename)) return null;
    if (!record || version < 5 || !db.prepare("SELECT 1 FROM handoffs WHERE generationId=?").get(record.id))
      fail("Generated candidate has no verified handoff. Inspect the local workspace and inbox.", 409);
    const generation = verifyGeneration(db, repository, record);
    const { filename, sideName } = names(generation);
    const { game, candidateSha256, sidecarSha256 } = generation.manifest;
    if (view.filename !== filename || view.sideName !== sideName || view.target !== game ||
        view.candidateHash !== candidateSha256 || view.metadataHash !== sidecarSha256)
      fail("Generated candidate or sidecar differs from its sealed handoff.", 409);
    checkInbox(fs.realpathSync.native(repository), generation, true);
    return generation.id;
  }
  return lockedDb ? check(lockedDb) : transaction(repository, false, check, check);
}

module.exports = { handoff, verifyDraft, reserved };
