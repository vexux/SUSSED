import { createIcon } from "./icon.ts";

export interface PresentationPlayer {
  playerId: string;
  name: string;
}

export interface PresentationAnswerOption {
  id: string;
  completion: string;
  isOwnAnswer?: boolean;
}

export interface PresentationStanding extends PresentationPlayer {
  rank: number;
  totalScore: number;
}

export function appendGameHeader(
  screen: HTMLElement,
  gameName: string,
  titleText: string,
  currentRound: number,
  totalRounds: number,
): void {
  const game = document.createElement("p");
  game.className = "screen-description";
  game.textContent = gameName;
  const title = document.createElement("h1");
  title.textContent = titleText;
  const round = document.createElement("p");
  round.className = "round-counter";
  round.textContent = `Round ${currentRound} of ${totalRounds}`;
  const header = document.createElement("header");
  header.className = "round-heading";
  header.append(game, title, round);
  screen.append(header);
}

export function createQuestionText(text: string): HTMLParagraphElement {
  const prompt = document.createElement("p");
  prompt.className = "question-text";
  prompt.textContent = text;
  return prompt;
}

export function createStatusMessage(
  text: string,
  className = "status-message",
): HTMLParagraphElement {
  const status = document.createElement("p");
  status.className = className;
  status.textContent = text;
  if (className === "status-message") status.setAttribute("role", "status");
  return status;
}

function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) ?? "?").toUpperCase();
}

function createProgressStatusIcon(isComplete: boolean): SVGSVGElement {
  const namespace = "http://www.w3.org/2000/svg";
  const icon = document.createElementNS(namespace, "svg");
  icon.setAttribute("viewBox", "0 0 16 16");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("focusable", "false");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute(
    "d",
    isComplete
      ? "m3 8 3.25 3.25L13 4.5"
      : "M4 2h8M4 14h8M5 2c0 3 1 4 3 6-2 2-3 3-3 6m6-12c0 3-1 4-3 6 2 2 3 3 3 6",
  );
  icon.append(path);
  return icon;
}

export function createAvatarStatusList<T extends PresentationPlayer>(
  players: T[],
  isComplete: (player: T) => boolean,
  completedLabel: string,
  className: string,
): HTMLUListElement {
  const list = document.createElement("ul");
  list.className = className;
  replaceAvatarStatusList(list, players, isComplete, completedLabel);
  return list;
}

export function replaceAvatarStatusList<T extends PresentationPlayer>(
  list: HTMLUListElement,
  players: T[],
  isComplete: (player: T) => boolean,
  completedLabel: string,
): void {
  list.replaceChildren();
  for (const player of players) {
    const complete = isComplete(player);
    const item = document.createElement("li");
    item.className = "avatar-status-player";
    item.dataset.playerId = player.playerId;

    const avatarWrapper = document.createElement("span");
    avatarWrapper.className = "avatar-status-wrapper";
    const avatar = document.createElement("span");
    avatar.className = "player-avatar avatar-status-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getPlayerInitials(player.name);

    const badge = document.createElement("span");
    badge.className = complete
      ? "avatar-status-badge avatar-status-badge-complete"
      : "avatar-status-badge avatar-status-badge-waiting";
    badge.setAttribute("role", "img");
    badge.setAttribute("aria-label", complete ? completedLabel : "Waiting");
    badge.append(createProgressStatusIcon(complete));

    avatarWrapper.append(avatar, badge);
    const name = document.createElement("span");
    name.className = "avatar-status-name";
    name.textContent = player.name;
    item.append(avatarWrapper, name);
    list.append(item);
  }
}

export function createSubmissionProgress(
  count: number,
  playerCount: number,
  players: Array<PresentationPlayer & { submitted: boolean }>,
): HTMLElement[] {
  const progress = document.createElement("p");
  progress.className = "submission-progress";
  progress.setAttribute("aria-live", "polite");
  progress.textContent = `${count} of ${playerCount} answers submitted`;
  const list = createAvatarStatusList(
    players,
    (player) => player.submitted,
    "Submitted",
    "submission-player-list avatar-status-list",
  );
  return [progress, list];
}

export function createVoteProgress(
  count: number,
  playerCount: number,
  players: Array<PresentationPlayer & { voted: boolean }>,
): HTMLElement[] {
  const progress = document.createElement("p");
  progress.className = "vote-progress";
  progress.textContent = `${count} of ${playerCount} players voted`;
  const list = createAvatarStatusList(
    players,
    (player) => player.voted,
    "Voted",
    "vote-player-list avatar-status-list",
  );
  return [progress, list];
}

export function createSubmissionForm(options: {
  inputId: string;
  inputName: string;
  label: string;
  draft: string;
  isSubmitting: boolean;
  onSubmit: (answer: string) => void;
  onDraftChange?: (answer: string) => void;
}): HTMLFormElement {
  const form = document.createElement("form");
  form.className = "submission-form";
  const label = document.createElement("label");
  label.className = "field-label";
  label.htmlFor = options.inputId;
  label.textContent = options.label;
  const input = document.createElement("input");
  input.className = "text-input";
  input.id = options.inputId;
  input.name = options.inputName;
  input.type = "text";
  input.maxLength = 160;
  input.required = true;
  input.pattern = ".*\\S.*";
  input.title = "Enter an answer of up to 160 characters.";
  input.autocomplete = "off";
  input.disabled = options.isSubmitting;
  input.value = options.draft;
  if (options.onDraftChange) {
    input.addEventListener("input", () => options.onDraftChange?.(input.value));
  }
  const submit = document.createElement("button");
  submit.className = "primary-button";
  submit.type = "submit";
  submit.disabled = options.isSubmitting;
  submit.textContent = options.isSubmitting ? "Submitting…" : "Submit";
  form.append(label, input, submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!input.disabled && input.value.trim()) options.onSubmit(input.value);
  });
  return form;
}

export function createVotingForm(options: {
  answers: PresentationAnswerOption[];
  selectedOptionId: string | null;
  isSubmitting: boolean;
  hasVoted?: boolean;
  radioName: string;
  formatAnswer?: (answer: string) => string;
  onSelect: (optionId: string | null) => void;
  onSubmit: (optionId: string) => void;
}): HTMLFormElement {
  const form = document.createElement("form");
  form.className = "vote-form";
  const selectableCount = options.answers.filter(({ isOwnAnswer }) => !isOwnAnswer).length;
  if (selectableCount < 1) {
    throw new Error("A voting form requires at least one answer from another player.");
  }
  let selectedOptionId = options.answers.some(option => !option.isOwnAnswer && option.id === options.selectedOptionId)
    ? options.selectedOptionId : null;
  let submit: HTMLButtonElement | null = null;
  for (const option of options.answers) {
    const label = document.createElement("label");
    label.className = "vote-option";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = options.radioName;
    input.value = option.id;
    input.checked = selectedOptionId === option.id;
    input.disabled = option.isOwnAnswer || options.isSubmitting || options.hasVoted === true;
    if (!option.isOwnAnswer) {
      input.addEventListener("click", () => {
        if (selectedOptionId !== option.id) return;
        input.checked = false;
        selectedOptionId = null;
        options.onSelect(null);
        if (submit) submit.disabled = true;
      });
      input.addEventListener("change", () => {
        if (!input.checked) return;
        selectedOptionId = option.id;
        options.onSelect(option.id);
        if (submit) {
          submit.disabled = options.isSubmitting || options.hasVoted === true;
        }
      });
    }
    const answer = document.createElement("span");
    answer.textContent = options.formatAnswer?.(option.completion) ?? option.completion;
    label.append(input, answer);
    form.append(label);
  }
  submit = document.createElement("button");
  submit.className = "primary-button";
  submit.type = "submit";
  submit.disabled = options.isSubmitting || options.hasVoted === true || selectedOptionId === null;
  submit.textContent = options.isSubmitting ? "Submitting…" : "Submit";
  form.append(submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (selectedOptionId && !options.isSubmitting && !options.hasVoted) {
      options.onSubmit(selectedOptionId);
    }
  });
  return form;
}

export function createAnswerResultCard(options: {
  completion: string;
  authorName: string | null;
  voteCount: number;
  voterNames: string[];
  formatAnswer?: (answer: string) => string;
  isCorrect?: boolean;
  voterPrefix?: string;
  noVotesText?: string;
}): HTMLLIElement {
  const isCorrect = options.isCorrect === true;
  const item = document.createElement("li");
  item.className = isCorrect
    ? "result-card result-card-correct real-answer-card"
    : "result-card";
  const answerHeading = document.createElement("div");
  answerHeading.className = "result-card-heading answer-card-main-row";
  const answerContent = document.createElement("div");
  answerContent.className = "answer-card-content";
  if (options.authorName) {
    const author = document.createElement("span");
    author.className = "bluff-author";
    author.textContent = options.authorName;
    const separator = document.createElement("span");
    separator.className = "bluff-author-separator";
    separator.setAttribute("aria-hidden", "true");
    separator.textContent = "|";
    answerContent.append(author, separator);
  }
  const answer = document.createElement("span");
  answer.className = "result-answer-text answer-card-answer";
  answer.textContent = options.formatAnswer?.(options.completion) ?? options.completion;
  answerContent.append(answer);
  const voteCount = document.createElement("span");
  voteCount.className = "answer-vote-count";
  voteCount.textContent = `${options.voteCount} vote${options.voteCount === 1 ? "" : "s"}`;
  answerHeading.append(answerContent, voteCount);
  const voterNames = document.createElement("p");
  voterNames.className = "result-detail";
  voterNames.textContent = options.voterNames.length > 0
    ? `${options.voterPrefix ?? "Chosen by"}: ${options.voterNames.join(", ")}`
    : options.noVotesText ?? "No one chose this answer.";
  item.append(answerHeading, voterNames);
  return item;
}

export function createFooledPlayers(voterNames: readonly string[], headingLevel: "h2" | "h3" = "h2"): HTMLElement {
  const section = document.createElement("section");
  section.className = "fooled-players";
  const heading = document.createElement(headingLevel);
  heading.className = "results-section-heading";
  heading.textContent = "You Siked!";
  section.append(heading);
  if (voterNames.length === 0) {
    const empty = document.createElement("div");
    empty.className = "result-card";
    const title = document.createElement("strong");
    title.textContent = "Nobody LOL";
    empty.append(title);
    section.append(empty);
    return section;
  }
  const list = document.createElement("ul");
  for (const name of voterNames) {
    const item = document.createElement("li");
    item.className = "result-card";
    const avatar = document.createElement("span");
    avatar.className = "player-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getPlayerInitials(name);
    const label = document.createElement("span");
    label.textContent = name;
    item.append(avatar, label);
    list.append(item);
  }
  section.append(list);
  return section;
}

export function createStandingsList(
  standings: PresentationStanding[],
  options: {
    className?: string;
    final?: boolean;
    roundPointsByPlayer?: Map<string, number>;
  } = {},
): HTMLOListElement {
  const list = document.createElement("ol");
  list.className = `result-card-list standings-list${options.className ? ` ${options.className}` : ""}`;
  for (const standing of standings) {
    const item = document.createElement("li");
    item.className = "result-card standing-card";
    item.dataset.playerId = standing.playerId;
    const rank = document.createElement("span");
    rank.className = "standing-rank";
    rank.textContent = `#${standing.rank}`;
    const name = document.createElement("span");
    name.className = "standing-name";
    name.textContent = standing.name;
    const roundPoints = options.roundPointsByPlayer?.get(standing.playerId);
    if (typeof roundPoints === "number") {
      const roundScore = document.createElement("span");
      roundScore.className = roundPoints > 0
        ? "standing-round-score standing-round-score-positive"
        : roundPoints < 0
          ? "standing-round-score standing-round-score-negative"
          : "standing-round-score";
      roundScore.textContent = `${roundPoints >= 0 ? "+" : ""}${roundPoints}`;
      roundScore.setAttribute("aria-label", `Round points: ${roundScore.textContent} points`);
      item.append(rank, name, roundScore);
    } else {
      item.append(rank, name);
    }
    const score = document.createElement("strong");
    score.className = "standing-score";
    score.textContent = `${standing.totalScore} point${standing.totalScore === 1 ? "" : "s"}`;
    item.append(score);
    list.append(item);
  }
  return list;
}

export interface HistoricalRoundView {
  fooledVoterNames?: string[];
  gameName: string;
  round: number;
  prompt: string;
  sections: Array<{
    heading: string;
    voterPrefix?: string;
    noVotesText?: string;
    formatAnswer?: (answer: string) => string;
    answers: Array<{
      completion: string;
      authorName: string | null;
      voterNames: string[];
      voteCount: number;
      isCorrect?: boolean;
    }>;
  }>;
  standings: PresentationStanding[];
  roundPointsByPlayer: Map<string, number>;
}

function isHistoricalRoundView(value: unknown): value is HistoricalRoundView {
  if (typeof value !== "object" || value === null) return false;
  const round = value as Partial<HistoricalRoundView>;
  return typeof round.gameName === "string" &&
    Number.isInteger(round.round) &&
    typeof round.prompt === "string" &&
    Array.isArray(round.sections) &&
    round.sections.every((section) =>
      typeof section.heading === "string" &&
      Array.isArray(section.answers) &&
      section.answers.every((answer) =>
        typeof answer.completion === "string" &&
        (answer.authorName === null || typeof answer.authorName === "string") &&
        Array.isArray(answer.voterNames) &&
        answer.voterNames.every((name) => typeof name === "string") &&
        Number.isInteger(answer.voteCount),
      ),
    ) &&
    Array.isArray(round.standings) &&
    round.standings.every((standing) =>
      typeof standing.playerId === "string" &&
      typeof standing.name === "string" &&
      Number.isInteger(standing.rank) &&
      Number.isFinite(standing.totalScore),
    ) &&
    round.roundPointsByPlayer instanceof Map &&
    [...round.roundPointsByPlayer.values()].every((points) => Number.isFinite(points));
}

export function createRoundHistorySection(
  history: HistoricalRoundView[],
  currentPage: number,
  isOpen: boolean,
  onToggle: () => void,
  onPageChange: (page: number) => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "all-round-history";
  const toggle = document.createElement("button");
  toggle.className = "secondary-button";
  toggle.type = "button";
  toggle.textContent = isOpen ? "Hide All Round Results" : "All Round Results";
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.addEventListener("click", onToggle);
  section.append(toggle);
  const safeHistory = Array.isArray(history) ? history.filter(isHistoricalRoundView) : [];
  if (!isOpen || safeHistory.length === 0) return section;

  const requestedPage = Number.isInteger(currentPage) ? currentPage : -1;
  const page = Math.max(0, Math.min(safeHistory.length - 1, requestedPage < 0 ? safeHistory.length - 1 : requestedPage));
  const round = safeHistory[page];
  const game = document.createElement("p");
  game.className = "screen-description";
  game.textContent = round.gameName;
  const heading = document.createElement("h2");
  heading.className = "results-section-heading";
  heading.textContent = `Round ${round.round} results`;
  const prompt = document.createElement("p");
  prompt.className = "question-text history-prompt";
  prompt.textContent = round.prompt;
  const content: HTMLElement[] = [heading, prompt];
  if (round.fooledVoterNames) content.push(createFooledPlayers(round.fooledVoterNames, "h3"));
  for (const answerSection of round.sections) {
    const answerHeading = document.createElement("h3");
    answerHeading.className = "results-section-heading";
    answerHeading.textContent = answerSection.heading;
    const answers = document.createElement("ul");
    answers.className = "result-card-list history-answer-list";
    for (const answer of answerSection.answers) {
      answers.append(createAnswerResultCard({
        completion: answer.completion,
        authorName: answer.authorName,
        voterNames: answer.voterNames,
        voteCount: answer.voteCount,
        isCorrect: answer.isCorrect,
        formatAnswer: answerSection.formatAnswer,
        voterPrefix: answerSection.voterPrefix,
        noVotesText: answerSection.noVotesText,
      }));
    }
    content.push(answerHeading, answers);
  }
  const leaderboardHeading = document.createElement("h3");
  leaderboardHeading.className = "results-section-heading";
  leaderboardHeading.textContent = "Current leaderboard";
  const leaderboard = createStandingsList(round.standings, {
    roundPointsByPlayer: round.roundPointsByPlayer,
  });
  const pagination = document.createElement("nav");
  pagination.className = "history-pagination";
  pagination.setAttribute("aria-label", "Round results pages");
  const previous = document.createElement("button");
  previous.className = "secondary-button";
  previous.type = "button";
  const previousIcon = createIcon("chevron");
  previousIcon.classList.add("history-previous-icon");
  previous.append(previousIcon);
  previous.setAttribute("aria-label", "Previous round");
  previous.disabled = page === 0;
  previous.addEventListener("click", () => onPageChange(page - 1));
  const label = document.createElement("span");
  label.className = "history-round-label";
  label.tabIndex = -1;
  const totalRounds = Math.max(...safeHistory.map(entry => entry.round));
  label.textContent = `Round ${round.round} of ${totalRounds}`;
  const next = document.createElement("button");
  next.className = "secondary-button";
  next.type = "button";
  next.append(createIcon("chevron"));
  next.setAttribute("aria-label", "Next round");
  next.disabled = page === safeHistory.length - 1;
  next.addEventListener("click", () => onPageChange(page + 1));
  const caption = document.createElement("div");
  caption.className = "history-caption";
  caption.append(label, game);
  pagination.append(previous, caption, next);
  section.append(...content, leaderboardHeading, leaderboard, pagination);
  return section;
}

export function appendContinueReadiness(options: {
  screen: HTMLElement;
  readyCount: number;
  playerCount: number;
  players: Array<PresentationPlayer & { ready: boolean }>;
  viewerReady: boolean;
  isContinuing: boolean;
  onContinue: () => void;
  error?: string | null;
}): void {
  const progress = document.createElement("p");
  progress.className = "continue-progress";
  progress.textContent = `${options.readyCount} / ${options.playerCount} players ready to continue`;
  options.screen.append(progress);
  const list = createAvatarStatusList(
    options.players,
    ({ ready }) => ready,
    "Ready",
    "continue-player-list avatar-status-list",
  );
  options.screen.append(list);
  if (options.viewerReady) {
    options.screen.append(createStatusMessage("You’re ready. Waiting for the other players…"));
  } else {
    const button = document.createElement("button");
    button.className = "primary-button";
    button.type = "button";
    button.disabled = options.isContinuing;
    button.textContent = options.isContinuing ? "Continuing…" : "Continue";
    button.addEventListener("click", options.onContinue);
    options.screen.append(button);
  }
  if (options.error) {
    const error = createStatusMessage(options.error, "error-message");
    error.setAttribute("role", "alert");
    options.screen.append(error);
  }
}

export function appendWinnerPresentation(
  screen: HTMLElement,
  winnerNames: string[],
  scoreText: string,
): void {
  const card = document.createElement("section");
  card.className = "final-winner-card";
  card.setAttribute("aria-labelledby", "final-winner-heading");
  const medal = document.createElement("span");
  medal.className = "final-winner-medal";
  medal.setAttribute("aria-hidden", "true");
  const crown = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  crown.setAttribute("viewBox", "0 0 24 24");
  crown.setAttribute("focusable", "false");
  crown.classList.add("final-winner-medal-icon");
  const crownPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  crownPath.setAttribute("d", "m2 8 5 4 5-8 5 8 5-4-2 12H4L2 8Zm2 15h16");
  crownPath.setAttribute("fill", "none");
  crownPath.setAttribute("stroke", "currentColor");
  crownPath.setAttribute("stroke-width", "1.8");
  crownPath.setAttribute("stroke-linecap", "round");
  crownPath.setAttribute("stroke-linejoin", "round");
  crown.append(crownPath);
  medal.append(crown);
  const heading = document.createElement("h1");
  heading.className = "final-winner-heading";
  heading.id = "final-winner-heading";
  heading.textContent = winnerNames.length > 1 ? "It's a tie!" : "Winner";
  const names = document.createElement("p");
  names.className = "final-winner-names";
  names.textContent = winnerNames.join(", ");
  const score = document.createElement("p");
  score.className = "final-winner-scores";
  score.textContent = scoreText;
  card.append(medal, heading, names, score);
  screen.append(card);
}
