const assert = require("node:assert/strict");
const test = require("node:test");
const rooms = require("../roomManager");
const games = require("../gameManager");
const { rememberQuestion, selectDiverse } = require("../games/questionSelection");
const general = require("../games/fact-or-cap/questionBank");
const anime = require("../games/fact-or-cap/animeQuestionBank");
const familiar = new Set(require("../games/fact-or-cap/familiarFranchises.json"));
const animeLedger = require("../games/fact-or-cap/research/anime-franchise-ledger.json");
const generalLedger = require("../games/fact-or-cap/research/general-topic-ledger.json");
const bruh = require("../games/bruh-wtf/game");
const bruhLibrary = require("../games/bruh-wtf/questionLibrary");

const topics = new Map(generalLedger.questionRecords.map(({ legacyIdentity, editorialClassification }) =>
    [legacyIdentity.questionId, editorialClassification]));
const franchises = new Map(animeLedger.franchises.flatMap(({ franchiseId, packMemberships }) =>
    packMemberships.flatMap(({ questionIds }) => questionIds.map((id) => [id, franchiseId]))));

test("each room owns separate game histories through reconnects, switches and early exits", (t) => {
    function create(host) {
        const room = rooms.createRoom(host, host);
        t.after(() => {
            games.removeGame(room.code);
            rooms.removeRoom(room.code);
        });
        rooms.joinRoom(room.code, host + "-2", "Second");
        rooms.joinRoom(room.code, host + "-3", "Third");
        return room;
    }
    function play(room, id) {
        rooms.selectGame(room.hostId, id);
        for (const { id: playerId } of room.players.slice(1)) rooms.setPlayerReady(playerId, true);
        const projection = rooms.createGameStartRoom(rooms.startRoom(room.hostId));
        const snapshot = games.startGame(projection, id);
        assert.equal(Object.hasOwn(snapshot.state, "questionHistory"), false);
        assert.equal(Object.hasOwn(rooms.createLobbyState(room), "questionHistoryByGame"), false);
        games.setPlayerConnectionStatus(room.code, room.players[1].id, false);
        games.setPlayerConnectionStatus(room.code, room.players[1].id, true);
        games.abortActiveGame(room.code);
        rooms.recoverRoomToLobby(room);
    }

    const a = create("Alpha");
    const b = create("Beta");
    for (const id of ["fact-or-cap", "fact-or-cap-anime", "bruh-wtf"]) {
        play(a, id);
        assert.equal(a.questionHistoryByGame.get(id).size, 1);
        assert.equal(b.questionHistoryByGame.has(id), false);
        play(b, id);
        assert.notEqual(a.questionHistoryByGame.get(id), b.questionHistoryByGame.get(id));
    }
    for (const id of a.questionHistoryByGame.keys()) {
        play(a, id);
        assert.equal(a.questionHistoryByGame.get(id).size, 2);
        assert.equal(b.questionHistoryByGame.get(id).size, 1);
    }
    rooms.removeRoom(a.code);
    assert.equal(create("Alpha").questionHistoryByGame.size, 0);
});

test("both Fact or Cap banks mix difficulty and groups while reserving fresh questions for rematches", () => {
    for (const [count, easy, medium, hard, familiarCount] of [[5, 2, 2, 1, 3], [7, 2, 4, 1, 4], [10, 3, 5, 2, 6]]) {
        for (const bank of [general, anime]) {
            const history = new Set();
            for (let match = 0; match < 3; match++) {
                const before = new Set(history);
                const order = bank.selectQuestions(count, history, () => 0);
                assert.deepEqual(history, before);
                assert.equal(order.length, count);
                assert.equal(order[0].difficulty, "easy");
                assert.equal(order.filter((q) => q.difficulty === "easy").length, easy);
                assert.equal(order.filter((q) => q.difficulty === "medium").length, medium);
                assert.equal(order.filter((q) => q.difficulty.endsWith("hard")).length, hard);
                for (const { id } of order) {
                    assert.equal(history.has(id), false);
                    rememberQuestion(history, id);
                }
                if (bank === anime) {
                    const series = order.map(({ id }) => franchises.get(id));
                    assert.equal(new Set(series).size, count);
                    assert.equal(series.filter((id) => familiar.has(id)).length, familiarCount);
                } else {
                    const labels = order.map(({ id }) => topics.get(id));
                    assert.equal(new Set(labels.map((m) => m.topicId)).size, Math.min(count, 8));
                    assert.equal(new Set(labels.map((m) => m.subtopicId)).size, count);
                }
            }
        }
    }
});

test("on exhaustion, freshness wins over variety and recycled IDs move to the back", () => {
    const pool = ["a", "b", "c", "d", "e", "f"].map((id) => ({
        id, text: id, correctCompletion: id, category: "single", difficulty: "hard"
    }));
    const history = new Set(["unavailable", "a", "b", "c", "d", "e"]);
    const order = general.selectQuestionOrder([...pool, pool[0], null], 5, history, () => 0);
    assert.deepEqual(order.map((q) => q.id), ["f", "a", "b", "c", "d"]);
    for (const q of order) rememberQuestion(history, q.id);
    assert.deepEqual(general.selectQuestionOrder(pool, 5, history).map((q) => q.id), ["e", "f", "a", "b", "c"]);
    assert.throws(() => general.selectQuestionOrder([pool[0], pool[0], null], 2), { code: "QUESTION_POOL_EXHAUSTED" });
});

test("style breaks ties without overriding distinct categories", () => {
    const candidates = [
        ["a", "food", "absurd"], ["b", "music", "absurd"],
        ["c", "food", "surreal"], ["d", "music", "roast"]
    ].map(([id, group, style]) => ({ question: { id }, group, style }));
    const order = selectDiverse(candidates, 3, { history: new Set(), randomIndex: () => 0 });
    assert.deepEqual(order.map((q) => q.id), ["a", "d", "c"]);
});

test("Bruh replaces ineligible future prompts without consuming unseen IDs or duplicating a kept prompt", (t) => {
    const players = ["A", "B", "C", "D"].map((id) => ({ id, name: id }));
    const pool = Array.from({ length: 7 }, (_, i) => ({
        id: String(i), category: String(i), requiredPlayers: i === 1 ? 4 : 1, prompt: "{{player1}}"
    }));
    t.mock.method(bruhLibrary, "loadQuestionPacks", () => pool);
    const questionHistory = new Set(["5"]);
    const state = bruh.createInitialState(players, { questionHistory });
    state.questionOrder = pool.slice(0, 5);
    bruh.start(state);
    bruh.removeParticipant(state, "D");
    assert.deepEqual(state.questionOrder.map((q) => q.id), ["0", "2", "3", "4", "6"]);
    assert.deepEqual([...questionHistory], ["5", "0"]);
});
