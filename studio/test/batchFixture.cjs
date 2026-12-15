const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { directories, ledgers } = require("../server/inventory");

function pack(name, count) {
  return { contentPackId: name, questions: Array.from({ length: count }, (_, i) => ({
    id: name + "-" + i, text: "Question about " + name + " " + i + " ____.", correctCompletion: "answer",
    sourceName: "Fixture", sourceUrl: "https://example.test/fixture",
  })) };
}
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "studio-batch-"));
  const write = (relative, data) => {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
  };
  fs.mkdirSync(path.join(root, "studio"));
  for (const game of ["general", "anime"]) write(directories[game] + "/fixture.json", pack(game, 1));
  write(directories.bruh + "/fixture.json", { formatVersion: 1, packType: "development-fixture", contentPackId: "party",
    questions: [{ id: "general-0", prompt: "Where is {{player1}}?", requiredPlayers: 1, category: "friend-roasts", contentPackId: "party" }] });
  write(ledgers.general, { taxonomy: [{ topicId: "space", definition: "Space", subtopics: ["moon"] }],
    classificationConventions: { questionTypes: ["identification"] } });
  write(ledgers.anime, { franchises: [] });
  return { root, write, close: () => fs.rmSync(root, { recursive: true, force: true }) };
}
const removeProofreading = "DROP TABLE proofSuggestions; DROP TABLE proofItems; DROP TABLE proofRuns; ";
module.exports = { fixture, pack, removeProofreading };
