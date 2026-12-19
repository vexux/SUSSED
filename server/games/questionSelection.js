const { randomInt } = require("node:crypto");

// Set iteration order is the order in which prompts were last shown.
// Touch only on opening a round, never when reserving the rest of a match.
function rememberQuestion(history, id) {
    history.delete(id);
    history.add(id);
}

// Callers supply eligible, unique candidates and any prompts already kept in
// the match. Prefer unused groups, then the game's mix, then a different style.
function selectDiverse(candidates, count, {
    history,
    kept = [],
    preference = () => 0,
    randomIndex = randomInt
}) {
    const groupUses = new Map();
    const styles = new Set();
    function include({ group, style }) {
        groupUses.set(group, (groupUses.get(group) ?? 0) + 1);
        if (style) styles.add(style);
    }

    const reserved = new Set(kept.map(({ question }) => question.id));
    kept.forEach(include);
    const fresh = [];
    const previous = new Map();
    for (const item of candidates) {
        const id = item.question.id;
        if (reserved.has(id)) continue;
        if (history.has(id)) previous.set(id, item);
        else fresh.push(item);
    }

    const selected = [];
    const ties = [];
    while (selected.length < count && fresh.length) {
        let fewestUses = Infinity;
        let best = -Infinity;
        ties.length = 0;
        for (let i = 0; i < fresh.length; i++) {
            const item = fresh[i];
            const uses = groupUses.get(item.group) ?? 0;
            if (uses > fewestUses) continue;
            const score = 2 * preference(item, selected.length) + (styles.has(item.style) ? 0 : 1);
            if (uses < fewestUses || score > best) {
                fewestUses = uses;
                best = score;
                ties.length = 0;
            }
            if (score === best) ties.push(i);
        }
        const index = ties[randomIndex(ties.length)];
        const item = fresh[index];
        fresh[index] = fresh[fresh.length - 1];
        fresh.pop();
        include(item);
        selected.push(item.question);
    }

    if (selected.length < count) {
        for (const id of history) {
            const item = previous.get(id);
            if (item) selected.push(item.question);
            if (selected.length === count) break;
        }
    }
    return selected;
}

module.exports = { rememberQuestion, selectDiverse };
