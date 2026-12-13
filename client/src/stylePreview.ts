import "./application.css";
import "./stylePreview.css";
import { createIcon } from "./ui/icon";
import { createAnswerResultCard, createVotingForm } from "./ui/gamePresentation";

const root = document.documentElement;
const themeButton = document.querySelector<HTMLButtonElement>("#theme")!;
const palette = document.querySelector<HTMLElement>(".palette")!;
const swatches = [
  ["Page", "background"], ["Surface", "surface"], ["Ink", "text"],
  ["Primary", "accent"], ["Secondary", "secondary"], ["Support", "support"],
];

function setTheme(theme: string) {
  root.dataset.theme = theme;
  themeButton.textContent = theme === "dark" ? "Light theme" : "Dark theme";
  const colors = getComputedStyle(root);
  palette.replaceChildren(...swatches.map(([label, role]) => {
    const key = "--color-" + role;
    const figure = document.createElement("figure");
    const chip = document.createElement("i");
    chip.style.backgroundColor = "var(" + key + ")";
    const caption = document.createElement("figcaption");
    caption.textContent = label;
    const value = document.createElement("code");
    value.textContent = colors.getPropertyValue(key).trim().toUpperCase();
    caption.append(value);
    figure.append(chip, caption);
    return figure;
  }));
}
const requestedTheme = new URLSearchParams(location.search).get("theme");
setTheme(requestedTheme === "light" || requestedTheme === "dark" ? requestedTheme :
  matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
themeButton.onclick = () => setTheme(root.dataset.theme === "dark" ? "light" : "dark");

const feedback = document.querySelector<HTMLElement>("#feedback")!;
let dismissTimer: number | undefined;
function notify(message: string) {
  window.clearTimeout(dismissTimer);
  feedback.className = "floating-notification floating-notification-success player-action-toast";
  feedback.textContent = message;
  dismissTimer = window.setTimeout(() => { feedback.className = ""; feedback.textContent = ""; }, 3000);
}
const dialog = document.querySelector<HTMLDialogElement>("#sample-dialog")!;
function showDialog(title: string, detail: string) {
  dialog.querySelector("h2")!.textContent = title;
  dialog.querySelector("p")!.textContent = detail;
  dialog.showModal();
}
document.querySelector<HTMLButtonElement>("#invite")!.onclick = () => showDialog("Invite friends", "Share the room code with your group.");
document.querySelector<HTMLButtonElement>("#remove")!.onclick = () => showDialog("Remove player?", "This is a preview of a destructive action.");
document.querySelector<HTMLButtonElement>("#view-card")!.onclick = () => showDialog("Morgan Reed", "Host of this room.");
document.querySelector<HTMLButtonElement>("#notify")!.onclick = () => notify("Invitation link copied");
const refresh = document.querySelector<HTMLButtonElement>("#refresh")!;
refresh.append(createIcon("refresh"));
refresh.onclick = () => notify("Room list refreshed");
document.querySelector<HTMLButtonElement>("#ready")!.onclick = () => notify("You’re ready");
document.querySelector<HTMLButtonElement>("#reset")!.onclick = () => {
  const url = new URL(location.href);
  url.searchParams.set("theme", root.dataset.theme!);
  location.assign(url);
};
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
function selectTab(selected: HTMLButtonElement) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")!)!.hidden = !active;
  }
}
tabs.forEach((tab, index) => {
  tab.onclick = () => selectTab(tab);
  tab.onkeydown = event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs[tabs.length - 1] : tabs[1 - index];
    selectTab(next);
    next.focus();
  };
});
const rounds = document.querySelectorAll<HTMLButtonElement>(".round-option");
rounds.forEach(option => { option.onclick = () => {
  rounds.forEach(button => {
    button.classList.toggle("selected", button === option);
    button.setAttribute("aria-pressed", String(button === option));
  });
}; });
document.querySelector("#sample-vote")!.append(createVotingForm({
  answers: [{ id: "a", completion: "A midnight radio station" }, { id: "b", completion: "An underground cinema" }],
  selectedOptionId: "a", isSubmitting: false, radioName: "preview-answer",
  onSelect() {}, onSubmit: () => notify("Vote submitted"),
}));
document.querySelector("#sample-result")!.append(createAnswerResultCard({
  completion: "A midnight radio station", authorName: null, voteCount: 2,
  voterNames: ["Robin", "Wren"], isCorrect: true,
}));
