const test = require("node:test");
const assert = require("node:assert/strict");
const { queue } = require("../server/batchQueue");

// Projection test with predictable ties. HTTP tests exercise real validation and action tokens.
for (const size of [26, 200, 5000]) {
  test("filtered pages and all matching targets agree at " + size + " questions", () => {
    const batches = [{ id: "b", packId: "space", filename: "orbit.json", header: {}, progress: {} }];
    const rows = Array.from({ length: size }, (_, i) => ({
      id: "row-" + i, batchId: "b", sourceIndex: i, actionToken: "version-" + i, revision: 1,
      game: "general", modifiedAt: String(i % 4), warnings: [], errors: i % 7 ? [] : ["invalid"],
      duplicates: i % 5 ? [] : ["match"], eligible: i % 2 === 1, selection: i % 2 ? "selected" : "none",
      status: i % 2 ? "approved" : "unreviewed", publicationReadiness: { ready: i % 3 === 0 },
      draft: { id: "id-" + (size - i), text: i % 2 ? "Mercury" : "Venus", category: i % 3 ? "planet" : null },
    }));
    const snapshot = { batches, rows };
    const orders = {
      source: () => 0,
      id: (a, b) => b - a,
      modified: (a, b) => b % 4 - a % 4,
      validation: (a, b) => Number(b % 7 === 0) - Number(a % 7 === 0),
      review: (a, b) => b % 2 - a % 2,
    };
    const scenarios = [
      ["search=ORBIT.json&game=general&pack=space&batch=b", () => true],
      ["category=planet&search=mercury&approval=selected&readiness=blocked", i => i % 3 && i % 2],
      ["status=approved&validation=valid&duplicates=no&approval=eligible", i => i % 2 && i % 7 && i % 5],
      ["missingCategory=yes&readiness=ready&duplicates=yes", i => !(i % 15)],
      ["search=id-2", i => String(size - i).startsWith("2")],
      ["search=VENUS&status=approved", () => false],
    ];
    for (const [sort, compare] of Object.entries(orders)) {
      for (const [filter, keep] of scenarios) {
        const query = new URLSearchParams(filter);
        query.set("sort", sort);
        const expected = rows.map(r => r.sourceIndex).filter(keep).sort(compare).map(i => rows[i]);
        const all = queue(snapshot, query, true);
        assert.deepEqual(all.targets, expected.map(r => ({ id: r.id, token: r.actionToken })));
        const pages = [];
        for (let offset = 0; offset < Math.max(1, expected.length); offset += 25) {
          query.set("page", String(1 + offset / 25));
          const page = queue(snapshot, query);
          assert.equal(page.total, expected.length);
          assert.equal(page.matchHash, all.matchHash);
          assert.ok(page.rows.length <= 25);
          pages.push(...page.rows.map(({ id, token }) => ({ id, token })));
        }
        assert.deepEqual(pages, all.targets);
      }
    }
  });
}
