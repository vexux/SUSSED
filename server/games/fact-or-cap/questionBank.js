const fs = require("node:fs");
const path = require("node:path");
const { randomInt } = require("node:crypto");
const { selectDiverse } = require("../questionSelection");
const { loadQuestionPacks } = require("./questionLibrary");
const familiar = new Set(require("./familiarFranchises.json"));

// Only the packs supply questions. Read optional classifications once, dropping
// the research notes and ignoring ledger entries for unpublished questions.
function loadGroups(anime) {
    const file = anime ? "anime-franchise-ledger.json" : "general-topic-ledger.json";
    const groups = new Map();
    try {
        const ledger = JSON.parse(fs.readFileSync(path.join(__dirname, "research", file), "utf8"));
        if (anime) {
            for (const { franchiseId, packMemberships } of ledger.franchises) {
                for (const { questionIds } of packMemberships) {
                    for (const id of questionIds) groups.set(id, { group: franchiseId });
                }
            }
        } else {
            for (const { legacyIdentity, editorialClassification } of ledger.questionRecords) {
                const { topicId, subtopicId } = editorialClassification;
                groups.set(legacyIdentity.questionId, { group: topicId, style: subtopicId });
            }
        }
    } catch (error) {
        console.warn(`Falling back to pack categories for ${file}: ${error.message}`);
        groups.clear();
    }
    return groups;
}

function describe(question, groups, anime) {
    const metadata = groups?.get(question.id);
    const group = metadata?.group ?? question.category ?? question.contentPackId;
    return {
        question,
        group,
        style: metadata?.style ?? question.tags?.[0],
        familiar: anime && familiar.has(group),
        difficulty: question.difficulty === "extremely-hard" ? "hard" : question.difficulty
    };
}

function shuffle(items, randomIndex, start = 0, end = items.length) {
    for (let i = end - 1; i > start; i--) {
        const j = start + randomIndex(i - start + 1);
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

function select(candidates, count, history, randomIndex, anime) {
    if (!Number.isInteger(count) || count < 1 || candidates.length < count) {
        const error = new Error(
            `The question library needs at least ${count} valid, unique playable prompts; found ${candidates.length}.`
        );
        error.code = "QUESTION_POOL_EXHAUSTED";
        throw error;
    }
    // 5/7/10 rounds target 2/2/1, 2/4/1 and 3/5/2 easy/medium/hard.
    const easy = Math.max(1, Math.round(count * 0.3));
    const hard = Math.round(count * 0.2);
    // Reserve scarce hard questions before the other slots consume their topics.
    const levels = ["easy", ...Array(hard).fill("hard"),
        ...Array(easy - 1).fill("easy"), ...Array(count - easy - hard).fill("medium")];
    const familiarSlots = anime && shuffle(
        Array.from({ length: count }, (_, i) => i < Math.round(count * 0.6)), randomIndex
    );
    const selected = selectDiverse(candidates, count, {
        history,
        randomIndex,
        preference(item, round) {
            // Within equally varied groups, difficulty outranks familiarity.
            const level = item.difficulty === levels[round] ? 2 : 0;
            return level + (anime && item.familiar === familiarSlots[round] ? 1 : 0);
        }
    });
    // Shuffle after reservation. Leave the easy opener and any oldest-first
    // fallback at the end of a depleted bank in their original positions.
    const firstRepeat = selected.findIndex(({ id }) => history.has(id));
    const end = firstRepeat < 0 ? selected.length : firstRepeat;
    return shuffle(selected, randomIndex, 1, end);
}

function selectQuestionOrder(pool, count, history = new Set(), randomIndex = randomInt) {
    const seenIds = new Set();
    const candidates = [];
    for (const question of pool) {
        if (question && [question.id, question.text, question.correctCompletion]
            .every((value) => typeof value === "string" && value.trim()) && !seenIds.has(question.id)) {
            seenIds.add(question.id);
            candidates.push(describe(question));
        }
    }
    return select(candidates, count, history, randomIndex, false);
}

function createQuestionBank(contentDirectory, { anime = false } = {}) {
    const { questions, warnings } = loadQuestionPacks(contentDirectory);
    for (const warning of warnings) {
        console.warn(`Question library warning: ${warning}`);
    }
    const groups = loadGroups(anime);
    const candidates = questions.map((question) => describe(question, groups, anime));
    for (const question of questions) {
        if (question.tags) Object.freeze(question.tags);
        Object.freeze(question);
    }
    return Object.freeze({
        questions: Object.freeze(questions),
        selectQuestions(count, history = new Set(), randomIndex = randomInt) {
            return select(candidates, count, history, randomIndex, anime);
        }
    });
}

const defaultQuestionBank = createQuestionBank(path.join(__dirname, "content", "general"));

module.exports = {
    ...defaultQuestionBank,
    createQuestionBank,
    selectQuestionOrder
};
