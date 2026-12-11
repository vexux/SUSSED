import { createIcon, type IconName } from "./ui/icon.ts";
import {
  HOME_TAGLINE,
  DISCOVERY_GAMES,
  type AppState,
  type AppView,
  type LobbyPlayer,
  type LobbyConfirmation,
  type LobbyState,
  type ThemePreference,
} from "./appState.ts";
import type { AuthFormMode } from "./auth.ts";
import {
  renderFakeAnswerGame,
  type FakeAnswerViewState,
} from "./games/fakeAnswer.ts";
import {
  renderBruhWtfGame,
  type BruhWtfViewState,
} from "./games/bruhWtf.ts";
import { renderRoomChat, type RoomChatActions, type RoomChatState } from "./roomChat.ts";

export interface AppActions {
  onPlayerNameChange(name: string): void;
  onRoomCodeChange(code: string): void;
  onCreateRoom(): void;
  onChooseGame(gameId: string): void;
  onRetryLibrary(): void;
  onChooseRoomVisibility(visibility: "public" | "private"): void;
  onConfirmCreateRoom(gameId: string): void;
  onBackToHome(): void;
  onRetrySessionRestore(): void;
  onChooseAnotherGame(): void;
  onSetThemePreference(theme: ThemePreference): void;
  onToggleNotifications(): void;
  onReloadNotifications(): void;
  onLoadMoreNotifications(): void;
  onMarkNotificationRead(notificationId: string): void;
  onNotificationAction(notification: AppNotification): void;
  onDeclineGameInvitation(invitationId: string): void;
  onFriendsTabChange(tab: "friends" | "requests" | "find"): void;
  onRequestsTabChange(tab: "incoming" | "outgoing"): void;
  onOpenEmailAuth(): void;
  onPlayAsGuest(): void;
  onBackToWelcome(): void;
  onBrowsePublicRooms(): void;
  onRefreshPublicRooms(): void;
  onJoinPublicRoom(roomId: string): void;
  onContinuePublicRoomJoin(): void;
  onCancelPublicRoomJoin(): void;
  onBackFromPublicRooms(): void;
  onJoinRoom(roomCode: string): void;
  onRequestLobbyConfirmation(action: LobbyConfirmation): void;
  onConfirmLobbyAction(): void;
  onCancelLobbyAction(): void;
  onSetRoomVisibility(visibility: "public" | "private"): void;
  onApplyDiscoveryGames(gameIds: string[]): void;
  onReviewReports(): void;
  onModerate(event: "set-room-lock" | "ban-player", payload: object): void;
  onOpenPlayerCard(playerId: string, anchorId?: string): void;
  onClosePlayerCard(): void;
  onCopyRoomCode(): void;
  onOpenInvitationDialog(): void;
  onCloseInvitationDialog(): void;
  onCopyInvitationLink(): void;
  onShareInvitationLink(): void;
  onInviteFriend(handle: string): void;
  onToggleInvitationQr(): void;
  onSetReady(isReady: boolean): void;
  onSelectGame(gameId: string): void;
  onSelectRoundCount(roundCount: 5 | 7 | 10, revision: number): void;
  onStartGame(): void;
  onSubmitFakeAnswer(completion: string): void;
  onSubmitBruhAnswer(answer: string): void;
  onBruhAnswerDraftChange(answer: string): void;
  onSelectBruhVote(optionId: string | null): void;
  onVoteBruhWtf(optionId: string): void;
  onContinueBruhWtf(): void;
  onSelectVote(optionId: string | null): void;
  onVoteFakeAnswer(optionId: string): void;
  onContinueFakeAnswer(): void;
  onReturnToLobby(): void;
  onReturnFromResults(): void;
  onAskResultsViewersToReturn(): void;
  onDismissResultsReminder(): void;
  onAcceptResultsReminder(): void;
  onDismissRoundFeedback(): void;
  onToggleResultsHistory(): void;
  onResultsHistoryPage(page: number): void;
  onAuthModeChange(mode: AuthFormMode): void;
  onAuthFieldChange(field: "email" | "password" | "passwordConfirmation", value: string): void;
  onAuthSubmit(): void;
  onAuthGoogle(): void;
  onAuthResendVerification(): void;
  onAuthSignOut(): void;
  onNavigateAccount(view: "profile" | "friends" | "achievements"): void;
  onBackFromAccount(): void;
  onBackFromPublicProfile(): void;
  onProfileDisplayNameChange(displayName: string): void;
  onProfileHandleChange(handle: string): void;
  onCopyProfileHandle(): void;
  onSearchModeChange(mode: "handle" | "displayName"): void;
  onSearchProfiles(mode: "handle" | "displayName", query: string): void;
  onOpenPublicProfile(handle: string): void;
  onFindPlayerFromResults(displayName: string): void;
  onSendFriendRequest(handle: string): void;
  onRespondToFriendRequest(requestId: string, action: "accept" | "decline"): void;
  onCancelFriendRequest(requestId: string): void;
  onRemoveFriend(handle: string): void;
}

export interface PublicProfile {
  displayName: string;
  handle: string;
}

export interface AppNotification {
  id: string;
  type: "friend_request" | "accepted_friend_request" | "game_invitation";
  createdAt: string;
  readAt: string | null;
  actor: PublicProfile;
  requestId: string | null;
  invitation: {
    id: string;
    roomCode: string;
    expiresAt: string;
    status: "pending" | "accepted" | "declined" | "expired";
  } | null;
}

export interface SocialViewState {
  profile: (PublicProfile & { handleChangeAvailableAt: string | null }) | null;
  selectedProfile: PublicProfile | null;
  friends: PublicProfile[];
  incomingRequests: Array<PublicProfile & { requestId: string }>;
  outgoingRequests: Array<PublicProfile & { requestId: string }>;
  searchMode: "handle" | "displayName";
  searchQuery: string;
  searchResults: PublicProfile[];
  isLoading: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  statusMessage: string | null;
  friendsTab: "friends" | "requests" | "find";
  requestsTab: "incoming" | "outgoing";
  notificationPopoverOpen: boolean;
  notifications: AppNotification[];
  notificationsUnreadCount: number;
  notificationsOffset: number;
  notificationsHasMore: boolean;
  notificationsLoading: boolean;
  notificationsError: string | null;
  notificationActionBusyId: string | null;
}

export interface AuthViewState {
  authEnabled?: boolean;
  mode: AuthFormMode;
  email: string;
  password: string;
  passwordConfirmation: string;
  userEmail: string | null;
  isAuthenticated: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  statusMessage: string | null;
  verificationRequired: boolean;
  resendAvailableAt: number | null;
  hasRecoverySession: boolean;
  configurationError: string | null;
  recoveryError: string | null;
}

const lobbyPopoverRoots = new WeakSet<HTMLElement>();

function createElement<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createGoogleIcon(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 48 48");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("google-mark");
  const paths = [
    ["#EA4335", "M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"],
    ["#4285F4", "M46.98 24.55c0-1.57-.14-3.08-.4-4.55H24v9.02h12.89c-.58 2.96-2.26 5.48-4.75 7.18l7.73 6C44.38 38.02 46.98 31.8 46.98 24.55Z"],
    ["#34A853", "M24 48c6.48 0 11.93-2.15 15.9-5.8l-7.73-6c-2.15 1.45-4.9 2.3-8.17 2.3-6.27 0-11.58-4.22-13.48-9.91l-7.98 6.19C6.5 42.62 14.62 48 24 48Z"],
    ["#FBBC05", "M10.52 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.77-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.96-6.19Z"],
  ] as const;
  for (const [color, pathData] of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", pathData);
    path.setAttribute("fill", color);
    svg.append(path);
  }
  return svg;
}

function createNameEntry(state: AppState, inputId: string, actions: AppActions): HTMLElement {
  const field = createElement("div", "field name-entry-field");
  const label = createElement("label", "field-label", "Player name");
  label.htmlFor = inputId;
  const input = createElement("input", "text-input");
  input.id = inputId;
  input.name = "playerName";
  input.type = "text";
  input.autocomplete = "name";
  input.placeholder = "Your name";
  input.required = true;
  input.value = state.playerName;
  if (state.nameEntryError) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", `${inputId}-error`);
  }
  input.addEventListener("input", () => actions.onPlayerNameChange(input.value));
  field.append(label, input);
  if (state.nameEntryError) {
    const error = createElement("p", "error-message inline-name-error", state.nameEntryError);
    error.id = `${inputId}-error`;
    error.setAttribute("role", "alert");
    field.append(error);
  }
  return field;
}

function appendWordmark(target: HTMLElement): void {
  target.setAttribute("aria-label", "SUSSED!");
  const lettering = createElement("span", "brand-lettering");
  lettering.append(createElement("span", "brand-name", "SUSSED!"));
  target.append(lettering);
}

function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/u).filter(Boolean);
  if (parts.length > 1) {
    return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) ?? "?").toUpperCase();
}

function createStatus(state: AppState): HTMLElement {
  const status = createElement(
    "span",
    "connection-status",
    state.connectionStatus === "connected" ? "" : state.connectionStatus,
  );
  status.setAttribute("role", "status");
  status.dataset.status = state.connectionStatus;
  status.setAttribute("aria-label", `Connection ${state.connectionStatus}`);
  return status;
}

function createHeader(
  state: AppState,
  actions: AppActions,
  authState: AuthViewState,
  socialState: SocialViewState,
): HTMLElement {
  const authEnabled = authState.authEnabled !== false;
  const header = createElement("header", "app-header");
  const controls = createElement("div", "header-controls");
  const isEntryView =
    state.currentView === "welcome" ||
    state.currentView === "email-auth" ||
    state.currentView === "auth-loading";
  if (isEntryView) {
    header.classList.add("entry-header");
    if (state.currentView !== "email-auth") {
      header.classList.add("entry-header-controls-only");
    }
  }
  if (state.currentView === "email-auth") {
    const backButton = createElement("button", "text-button auth-back-button", "Back");
    backButton.type = "button";
    backButton.addEventListener("click", actions.onBackToWelcome);
    header.append(backButton);
  }
  if (!isEntryView) {
    const brand = createElement("span", "after-dark-brand");
    appendWordmark(brand);
    header.append(brand);
  }
  if (!isEntryView) {
    controls.append(createStatus(state), createThemeControl(state, actions));
    if (authEnabled && authState.isAuthenticated) {
      const notificationCenter = createElement("details", "notification-center");
      notificationCenter.open = socialState.notificationPopoverOpen;
      const notificationTrigger = createElement("summary", "notification-trigger");
      notificationTrigger.setAttribute("aria-label", "Notifications");
      notificationTrigger.setAttribute("aria-expanded", String(socialState.notificationPopoverOpen));
      notificationTrigger.append(createIcon("bell"));
      if (socialState.notificationsUnreadCount > 0) {
        notificationTrigger.append(createElement(
          "span",
          "notification-unread-badge",
          String(socialState.notificationsUnreadCount),
        ));
      }
      notificationTrigger.addEventListener("click", (event) => {
        event.preventDefault();
        actions.onToggleNotifications();
      });
      notificationCenter.append(notificationTrigger);
      if (socialState.notificationPopoverOpen) {
        notificationCenter.append(renderNotificationsPopover(actions, socialState));
      }
      controls.append(notificationCenter);
    }
    if (authEnabled) {
      const accountMenu = createElement("details", "account-menu");
      const accountSummary = createElement(
        "summary",
        "account-menu-trigger",
        authState.isAuthenticated ? "" : "Guest",
      );
      accountSummary.setAttribute(
        "aria-label",
        authState.isAuthenticated ? "Open account menu" : "Guest account menu",
      );
      accountSummary.append(createIcon("user"));
      accountMenu.append(accountSummary);
      const menu = createElement("div", "account-menu-items");
      menu.setAttribute("role", "group");
      menu.setAttribute(
        "aria-label",
        authState.isAuthenticated ? "Account navigation" : "Guest account navigation",
      );
      if (authState.isAuthenticated) {
        for (const [view, label] of [
          ["profile", "Profile"],
          ["friends", "Friends"],
          ["achievements", "Achievements"],
        ] as const) {
          const item = createElement("button", "account-menu-item", label);
          item.type = "button";
          item.disabled = socialState.isBusy;
          item.addEventListener("click", () => actions.onNavigateAccount(view));
          menu.append(item);
        }
        appendAppearanceOptions(menu, state, actions);
        const signOut = createElement("button", "account-menu-item", "Sign out");
        signOut.type = "button";
        signOut.disabled = authState.isBusy || socialState.isBusy;
        signOut.addEventListener("click", actions.onAuthSignOut);
        menu.append(signOut);
      } else {
        const signIn = createElement("button", "account-menu-item", "Sign in");
        signIn.type = "button";
        signIn.addEventListener("click", actions.onOpenEmailAuth);
        menu.append(signIn);
        appendAppearanceOptions(menu, state, actions);
      }
      accountMenu.append(menu);
      controls.append(accountMenu);
    }
  }
  header.append(controls);
  return header;
}

function createChoice(
  group: string, value: string, name: string, checked: boolean, onChoose: () => void, icon?: IconName,
): HTMLLabelElement {
  const label = createElement("label", "choice-option");
  const input = createElement("input", "choice-input");
  input.type = "radio";
  input.name = group;
  input.id = `${group}-${value || "all"}`;
  input.value = value;
  input.checked = checked;
  input.setAttribute("aria-label", name);
  input.addEventListener("click", onChoose);
  label.append(input, icon ? createIcon(icon) : createElement("span", undefined, name));
  if (icon) label.title = name;
  return label;
}

function createThemeControl(state: AppState, actions: AppActions): HTMLElement {
  const activeTheme = state.theme === "system"
    ? document.documentElement?.dataset.theme === "light" ? "light" : "dark"
    : state.theme;
  const group = createElement("div", "theme-control");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Color theme");
  for (const theme of ["light", "dark"] as const) {
    group.append(createChoice("header-theme", theme, theme === "light" ? "Light theme" : "Dark theme",
      theme === activeTheme, () => actions.onSetThemePreference(theme), theme === "light" ? "sun" : "moon"));
  }
  return group;
}

function appendAppearanceOptions(
  menu: HTMLElement,
  state: AppState,
  actions: AppActions,
): void {
  const appearance = createElement("div", "appearance-options");
  appearance.setAttribute("role", "group");
  appearance.setAttribute("aria-label", "Theme preference");
  for (const [theme, label] of [
    ["light", "Light"],
    ["dark", "Dark"],
    ["system", "System"],
  ] as const) {
    const option = createElement("button", "account-menu-item appearance-option", label);
    option.type = "button";
    option.setAttribute("aria-pressed", String(state.theme === theme));
    option.addEventListener("click", () => actions.onSetThemePreference(theme));
    appearance.append(option);
  }
  menu.append(appearance);
}

function renderNotificationsPopover(
  actions: AppActions,
  socialState: SocialViewState,
): HTMLElement {
  const popover = createElement("section", "notification-popover");
  popover.setAttribute("aria-label", "Notifications");
  popover.setAttribute("role", "region");
  const heading = createElement("div", "notification-popover-heading");
  heading.append(createElement("h2", undefined, "Notifications"));
  const refresh = createElement("button", "text-button notification-refresh", "Refresh");
  refresh.type = "button";
  refresh.disabled = socialState.notificationsLoading;
  refresh.addEventListener("click", actions.onReloadNotifications);
  heading.append(refresh);
  popover.append(heading);

  if (socialState.notificationsLoading && socialState.notifications.length === 0) {
    const loading = createElement("p", "status-message loading-indicator", "Loading notifications…");
    loading.setAttribute("role", "status");
    popover.append(loading);
  }
  if (socialState.notificationsError) {
    const error = createErrorMessage(socialState.notificationsError);
    if (error) popover.append(error);
    const retry = createElement("button", "secondary-button notification-retry", "Try again");
    retry.type = "button";
    retry.disabled = socialState.notificationsLoading;
    retry.addEventListener("click", actions.onReloadNotifications);
    popover.append(retry);
  } else if (!socialState.notificationsLoading && socialState.notifications.length === 0) {
    popover.append(createElement("p", "empty-state", "You’re all caught up."));
  }

  const list = createElement("ul", "notification-list");
  for (const notification of socialState.notifications) {
    const item = createElement("li", `notification-item${notification.readAt ? " is-read" : " is-unread"}`);
    const copy = createElement("div", "notification-copy");
    let message: string;
    if (notification.type === "friend_request") {
      message = `@${notification.actor.handle} sent you a friend request.`;
    } else if (notification.type === "accepted_friend_request") {
      message = `@${notification.actor.handle} accepted your friend request.`;
    } else {
      message = `@${notification.actor.handle} invited you to room ${notification.invitation?.roomCode ?? "----"}.`;
    }
    copy.append(createElement("p", "notification-message", message));
    const date = new Date(notification.createdAt);
    const time = createElement(
      "time",
      "notification-time",
      Number.isNaN(date.getTime())
        ? "Date unavailable"
        : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date),
    );
    if (!Number.isNaN(date.getTime())) time.setAttribute("datetime", date.toISOString());
    copy.append(time);
    item.append(copy);

    const actionsRow = createElement("div", "notification-actions");
    const busy = socialState.notificationActionBusyId !== null;
    const invitationPending = notification.type === "game_invitation" &&
      notification.invitation?.status === "pending" &&
      Date.parse(notification.invitation.expiresAt) > Date.now();
    if (notification.type !== "game_invitation" || invitationPending) {
      const action = createElement(
        "button",
        "text-button notification-action",
        notification.type === "friend_request"
          ? "Review request"
          : notification.type === "accepted_friend_request"
            ? "View profile"
            : "Join",
      );
      action.type = "button";
      action.disabled = busy;
      action.addEventListener("click", () => actions.onNotificationAction(notification));
      actionsRow.append(action);
    } else if (notification.invitation?.status === "expired") {
      actionsRow.append(createElement("span", "notification-status", "Expired"));
    } else if (notification.invitation?.status === "declined") {
      actionsRow.append(createElement("span", "notification-status", "Declined"));
    } else if (notification.invitation?.status === "accepted") {
      actionsRow.append(createElement("span", "notification-status", "Accepted"));
    }
    if (notification.type === "game_invitation" && invitationPending) {
      const decline = createElement("button", "text-button notification-decline", "Decline");
      decline.type = "button";
      decline.disabled = busy;
      decline.addEventListener("click", () => actions.onDeclineGameInvitation(notification.invitation!.id));
      actionsRow.append(decline);
    }
    if (!notification.readAt) {
      const markRead = createElement("button", "text-button notification-mark-read", "Mark read");
      markRead.type = "button";
      markRead.disabled = busy;
      markRead.addEventListener("click", () => actions.onMarkNotificationRead(notification.id));
      actionsRow.append(markRead);
    }
    item.append(actionsRow);
    list.append(item);
  }
  if (list.children.length > 0) popover.append(list);
  if (socialState.notificationsHasMore && !socialState.notificationsError) {
    const more = createElement("button", "text-button notification-load-more", "Show older");
    more.type = "button";
    more.disabled = socialState.notificationsLoading;
    more.addEventListener("click", actions.onLoadMoreNotifications);
    popover.append(more);
  }
  return popover;
}

function createErrorMessage(message: string | null): HTMLElement | null {
  if (!message) {
    return null;
  }
  const error = createElement("p", "error-message", message);
  error.setAttribute("role", "alert");
  return error;
}

function createFloatingNotification(message: string, className: string): HTMLElement {
  const notification = createElement(
    "p",
    `floating-notification floating-notification-success ${className}`,
  );
  notification.setAttribute("role", "status");
  notification.setAttribute("aria-live", "polite");
  const icon = createIcon("check");
  icon.classList.add("floating-notification-icon");
  notification.append(icon, createElement("span", undefined, message));
  return notification;
}

function createConnectionNotification(message: string): HTMLElement {
  const notification = createElement(
    "p",
    "floating-notification connection-toast",
    message,
  );
  notification.setAttribute("role", "status");
  notification.setAttribute("aria-live", "polite");
  return notification;
}

function renderWelcome(
  state: AppState,
  actions: AppActions,
  authState: AuthViewState,
): HTMLElement {
  const screen = createElement("section", "app-screen welcome-screen");
  const content = createElement("div", "welcome-content");
  const title = createElement("h1", "welcome-wordmark");
  appendWordmark(title);
  const tagline = createElement(
    "p",
    "welcome-tagline",
    state.landingTagline,
  );
  const buttons = createElement("div", "welcome-actions");
  buttons.setAttribute("aria-label", "Get started");

  if (authState.authEnabled !== false) {
    const google = createElement("button", "welcome-button welcome-google-button");
    google.type = "button";
    google.disabled = authState.isBusy;
    google.append(createGoogleIcon(), createElement("span", undefined, "Continue with Google"));
    google.addEventListener("click", actions.onAuthGoogle);

    const email = createElement(
      "button",
      "secondary-button welcome-button welcome-email-button",
      "Continue with email",
    );
    email.type = "button";
    email.disabled = authState.isBusy;
    email.addEventListener("click", actions.onOpenEmailAuth);
    buttons.append(google, email);
  }

  const guest = createElement(
    "button",
    "primary-button welcome-button guest-entry-button",
    "Play as a guest",
  );
  guest.type = "button";
  guest.disabled = authState.isBusy;
  guest.addEventListener("click", actions.onPlayAsGuest);

  buttons.append(guest);
  const intro = createElement("div", "welcome-intro");
  intro.append(title, tagline);
  const entry = createElement("div", "welcome-entry");
  entry.append(createElement("p", "screen-description", "Play party games with friends in your browser. Guests can create or join a room without an account."), buttons);
  content.append(intro, entry);
  screen.append(content);
  const message = authState.errorMessage ?? state.errorMessage;
  if (message) {
    const error = createErrorMessage(message);
    if (error) screen.append(error);
  }
  return screen;
}

function renderEmailAuthentication(
  actions: AppActions,
  authState: AuthViewState,
): HTMLElement {
  const screen = createElement("section", "app-screen email-auth-screen");
  screen.append(renderAuthenticationPanel(authState, actions));
  return screen;
}

function renderAuthLoading(): HTMLElement {
  const screen = createElement("section", "app-screen auth-loading-screen");
  const message = createElement("p", "auth-loading-message", "Checking your sign-in…");
  message.setAttribute("role", "status");
  message.setAttribute("aria-live", "polite");
  const mark = createElement("span", "brand-loading-mark");
  mark.setAttribute("aria-hidden", "true");
  screen.append(mark, message);
  return screen;
}

function renderAccountBackButton(
  actions: AppActions,
  label = "Back to game",
  onBack: () => void = actions.onBackFromAccount,
): HTMLButtonElement {
  const backButton = createElement("button", "text-button account-screen-back", label);
  backButton.type = "button";
  backButton.addEventListener("click", onBack);
  return backButton;
}

function appendSocialFeedback(screen: HTMLElement, socialState: SocialViewState): void {
  if (socialState.isLoading) {
    const loading = createElement("p", "status-message loading-indicator", "Loading…");
    loading.setAttribute("role", "status");
    screen.append(loading);
  }
  if (socialState.errorMessage) {
    const error = createErrorMessage(socialState.errorMessage);
    if (error) screen.append(error);
  }
  if (socialState.statusMessage) {
    const status = createElement("p", "status-message", socialState.statusMessage);
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    screen.append(status);
  }
}

function renderProfileScreen(
  actions: AppActions,
  socialState: SocialViewState,
): HTMLElement {
  const screen = createElement("section", "app-screen account-screen profile-screen");
  screen.append(renderAccountBackButton(actions));
  screen.append(createElement("h1", "account-screen-title", "Profile"));
  if (socialState.profile) {
    const profile = socialState.profile;
    const displayNameLabel = createElement("label", "field-label", "Display name");
    displayNameLabel.htmlFor = "profile-display-name";
    const displayNameInput = createElement("input", "text-input");
    displayNameInput.id = "profile-display-name";
    displayNameInput.name = "displayName";
    displayNameInput.type = "text";
    displayNameInput.autocomplete = "name";
    displayNameInput.minLength = 2;
    displayNameInput.maxLength = 20;
    displayNameInput.required = true;
    displayNameInput.value = profile.displayName;
    const displayNameSave = createElement("button", "primary-button", "Save display name");
    displayNameSave.type = "button";
    displayNameSave.disabled = socialState.isBusy;
    displayNameSave.addEventListener("click", () =>
      actions.onProfileDisplayNameChange(displayNameInput.value),
    );
    const displayNameForm = createElement("div", "account-edit-row");
    const displayNameField = createElement("div", "field");
    displayNameField.append(displayNameLabel, displayNameInput);
    displayNameForm.append(displayNameField, displayNameSave);
    screen.append(displayNameForm);

    const handleLabel = createElement("label", "field-label", "Unique handle");
    handleLabel.htmlFor = "profile-handle";
    const handleInput = createElement("input", "text-input");
    handleInput.id = "profile-handle";
    handleInput.name = "handle";
    handleInput.type = "text";
    handleInput.autocomplete = "off";
    handleInput.minLength = 3;
    handleInput.maxLength = 20;
    handleInput.pattern = "[A-Za-z0-9]{3,20}";
    handleInput.value = profile.handle;
    const handleChange = createElement("button", "secondary-button", "Change handle");
    handleChange.type = "button";
    handleChange.disabled = socialState.isBusy;
    handleChange.addEventListener("click", () => actions.onProfileHandleChange(handleInput.value));
    const handleField = createElement("div", "field");
    handleField.append(handleLabel, handleInput);
    const handleRow = createElement("div", "account-edit-row");
    handleRow.append(handleField, handleChange);
    screen.append(handleRow);
    if (profile.handleChangeAvailableAt) {
      const availableAt = new Date(profile.handleChangeAvailableAt);
      const cooldown = createElement(
        "p",
        "helper-text handle-cooldown",
        availableAt.getTime() > Date.now()
          ? `You can change your handle again ${new Intl.DateTimeFormat(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(availableAt)}.`
          : "Your handle can be changed now.",
      );
      screen.append(cooldown);
    } else {
      screen.append(createElement("p", "helper-text handle-cooldown", "You can change your handle now."));
    }
    const publicId = createElement("div", "profile-public-id");
    const publicIdText = createElement("span", undefined, `@${profile.handle}`);
    const copy = createElement("button", "text-button copy-profile-handle", "Copy");
    copy.type = "button";
    copy.setAttribute("aria-label", `Copy handle @${profile.handle}`);
    copy.addEventListener("click", actions.onCopyProfileHandle);
    publicId.append(publicIdText, copy);
    screen.append(publicId);
  }
  appendSocialFeedback(screen, socialState);
  return screen;
}

function appendPublicProfileCard(
  target: HTMLElement,
  profile: PublicProfile,
  actions: AppActions,
  buttonText = "View profile",
): HTMLElement {
  const card = createElement("article", "social-profile-card");
  const avatar = createElement("span", "social-profile-avatar", Array.from(profile.displayName)[0]?.toUpperCase() ?? "?");
  avatar.setAttribute("aria-hidden", "true");
  const name = createElement("span", "social-profile-name", profile.displayName);
  const handle = createElement("span", "social-profile-handle", `@${profile.handle}`);
  const open = createElement("button", "text-button social-profile-open", buttonText);
  open.type = "button";
  open.addEventListener("click", () => actions.onOpenPublicProfile(profile.handle));
  card.append(avatar, name, handle, open);
  target.append(card);
  return card;
}

function getFriendshipState(
  handle: string,
  socialState: SocialViewState,
): "friend" | "incoming" | "outgoing" | "none" {
  if (socialState.friends.some((friend) => friend.handle === handle)) return "friend";
  if (socialState.incomingRequests.some((request) => request.handle === handle)) return "incoming";
  if (socialState.outgoingRequests.some((request) => request.handle === handle)) return "outgoing";
  return "none";
}

function appendFriendshipAction(
  target: HTMLElement,
  profile: PublicProfile,
  actions: AppActions,
  socialState: SocialViewState,
): void {
  const state = getFriendshipState(profile.handle, socialState);
  if (state === "friend") {
    target.append(createElement("p", "social-friendship-status", "Already friends"));
  } else if (state === "outgoing") {
    target.append(createElement("p", "social-friendship-status", "Request pending"));
  } else if (state === "incoming") {
    const buttons = createElement("div", "social-request-actions");
    for (const [action, label] of [["accept", "Accept"], ["decline", "Decline"]] as const) {
      const request = socialState.incomingRequests.find((item) => item.handle === profile.handle);
      if (!request) continue;
      const button = createElement("button", action === "accept" ? "primary-button" : "text-button", label);
      button.type = "button";
      button.disabled = socialState.isBusy;
      button.addEventListener("click", () => actions.onRespondToFriendRequest(request.requestId, action));
      buttons.append(button);
    }
    target.append(buttons);
  } else {
    const request = createElement("button", "secondary-button social-request-button", "Add friend");
    request.type = "button";
    request.disabled = socialState.isBusy;
    request.addEventListener("click", () => actions.onSendFriendRequest(profile.handle));
    target.append(request);
  }
}

function renderFriendsScreen(
  actions: AppActions,
  socialState: SocialViewState,
): HTMLElement {
  const activeTab = socialState.friendsTab ?? "friends";
  const requestsTab = socialState.requestsTab ?? "incoming";
  const screen = createElement("section", "app-screen account-screen friends-screen");
  screen.append(renderAccountBackButton(actions));
  screen.append(createElement("h1", "account-screen-title", "Friends"));

  const tabs = createElement("div", "friends-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Friends sections");
  for (const [tab, label] of [
    ["friends", `Friends (${socialState.friends.length})`],
    ["requests", `Requests${socialState.incomingRequests.length ? ` (${socialState.incomingRequests.length})` : ""}`],
    ["find", "Find Players"],
  ] as const) {
    const button = createElement("button", "friends-tab", label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(activeTab === tab));
    button.tabIndex = activeTab === tab ? 0 : -1;
    button.addEventListener("click", () => actions.onFriendsTabChange(tab));
    tabs.append(button);
  }
  screen.append(tabs);
  const panel = createElement("section", "friends-tab-panel");
  panel.setAttribute("role", "tabpanel");

  if (activeTab === "friends") {
    if (socialState.friends.length === 0) {
      const empty = createElement("div", "friends-empty-state");
      empty.append(createIcon("users"));
      empty.append(createElement("h2", undefined, "No friends yet."));
      empty.append(createElement("p", undefined, "Find players you know and start building your SUSSED! crew."));
      const find = createElement("button", "secondary-button", "Find Players");
      find.type = "button";
      find.addEventListener("click", () => actions.onFriendsTabChange("find"));
      empty.append(find);
      panel.append(empty);
    } else {
      for (const friend of socialState.friends) {
        appendPublicProfileCard(panel, friend, actions);
        const menu = createElement("details", "friend-card-actions");
        const summary = createElement("summary", "text-button", "Actions");
        menu.append(summary);
        const view = createElement("button", "text-button", "View profile");
        view.type = "button";
        view.addEventListener("click", () => actions.onOpenPublicProfile(friend.handle));
        const remove = createElement("button", "text-button social-remove-friend", "Remove friend");
        remove.type = "button";
        remove.disabled = socialState.isBusy;
        remove.addEventListener("click", () => actions.onRemoveFriend(friend.handle));
        menu.append(view, remove);
        panel.append(menu);
      }
    }
  } else if (activeTab === "requests") {
    const requestTabs = createElement("div", "request-tabs");
    requestTabs.setAttribute("role", "tablist");
    requestTabs.setAttribute("aria-label", "Friend requests");
    for (const [tab, label] of [
      ["incoming", `Incoming (${socialState.incomingRequests.length})`],
      ["outgoing", `Sent (${socialState.outgoingRequests.length})`],
    ] as const) {
      const button = createElement("button", "request-tab", label);
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(requestsTab === tab));
      button.tabIndex = requestsTab === tab ? 0 : -1;
      button.addEventListener("click", () => actions.onRequestsTabChange(tab));
      requestTabs.append(button);
    }
    panel.append(requestTabs);
    const requests = requestsTab === "incoming"
      ? socialState.incomingRequests
      : socialState.outgoingRequests;
    if (requests.length === 0) {
      panel.append(createElement(
        "p",
        "empty-state",
        requestsTab === "incoming" ? "No incoming requests." : "No sent requests.",
      ));
    }
    for (const request of requests) {
      const requestCard = appendPublicProfileCard(panel, request, actions);
      requestCard.dataset.requestId = request.requestId;
      const buttons = createElement("div", "social-request-actions");
      if (requestsTab === "incoming") {
        for (const [action, label] of [["accept", "Accept"], ["decline", "Decline"]] as const) {
          const button = createElement("button", action === "accept" ? "primary-button" : "text-button", label);
          button.type = "button";
          button.disabled = socialState.isBusy;
          button.addEventListener("click", () => actions.onRespondToFriendRequest(request.requestId, action));
          buttons.append(button);
        }
      } else {
        const cancel = createElement("button", "text-button social-cancel-request", "Cancel request");
        cancel.type = "button";
        cancel.disabled = socialState.isBusy;
        cancel.addEventListener("click", () => actions.onCancelFriendRequest(request.requestId));
        buttons.append(cancel);
      }
      panel.append(buttons);
    }
  } else {
    const searchForm = createElement("form", "player-search-form");
    const searchLabel = createElement("label", "field-label", "Find players");
    searchLabel.htmlFor = "player-search";
    const searchInput = createElement("input", "text-input");
    searchInput.id = "player-search";
    searchInput.name = "query";
    searchInput.type = "search";
    searchInput.autocomplete = "off";
    searchInput.maxLength = 20;
    searchInput.placeholder = socialState.searchMode === "handle" ? "@handle" : "Display name";
    searchInput.value = socialState.searchQuery;
    const searchMode = createElement("div", "search-mode-toggle");
    searchMode.setAttribute("role", "group");
    searchMode.setAttribute("aria-label", "Search mode");
    for (const [mode, label] of [
      ["handle", "Exact handle"],
      ["displayName", "Display name"],
    ] as const) {
      const button = createElement("button", "text-button search-mode-button", label);
      button.type = "button";
      button.setAttribute("aria-pressed", String(socialState.searchMode === mode));
      button.addEventListener("click", () => actions.onSearchModeChange(mode));
      searchMode.append(button);
    }
    const submit = createElement("button", "primary-button", "Search");
    submit.type = "submit";
    submit.disabled = socialState.isBusy;
    const searchField = createElement("div", "field");
    searchField.append(searchLabel, searchInput);
    searchForm.append(searchField, searchMode, submit);
    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      actions.onSearchProfiles(socialState.searchMode, searchInput.value);
    });
    panel.append(searchForm);

    if (socialState.searchResults.length > 0) {
      panel.append(createElement("h2", "social-section-title", "Search results"));
      for (const result of socialState.searchResults) {
        appendPublicProfileCard(panel, result, actions);
        if (result.handle !== socialState.profile?.handle) appendFriendshipAction(panel, result, actions, socialState);
      }
    } else if (
      socialState.searchQuery &&
      !socialState.isLoading &&
      !socialState.isBusy &&
      !socialState.errorMessage
    ) {
      panel.append(createElement("p", "empty-state", "No players found."));
    }
  }
  screen.append(panel);
  appendSocialFeedback(screen, socialState);
  return screen;
}

function renderPublicProfileScreen(
  actions: AppActions,
  socialState: SocialViewState,
): HTMLElement {
  const screen = createElement("section", "app-screen account-screen public-profile-screen");
  screen.append(renderAccountBackButton(actions, "Back to friends", actions.onBackFromPublicProfile));
  screen.append(createElement("h1", "account-screen-title", "Player"));
  if (socialState.selectedProfile) {
    appendPublicProfileCard(screen, socialState.selectedProfile, actions);
    if (socialState.selectedProfile.handle !== socialState.profile?.handle) {
      appendFriendshipAction(screen, socialState.selectedProfile, actions, socialState);
    }
  }
  appendSocialFeedback(screen, socialState);
  return screen;
}

function renderAchievementsScreen(actions: AppActions): HTMLElement {
  const screen = createElement("section", "app-screen account-screen achievements-screen");
  screen.append(renderAccountBackButton(actions));
  screen.append(
    createElement("h1", "account-screen-title", "Achievements"),
    createElement("p", "empty-state", "No achievements yet."),
  );
  return screen;
}

function renderHome(
  state: AppState,
  actions: AppActions,
): HTMLElement {
  const screen = createElement("section", "app-screen home-screen");
  const title = createElement("h1", "landing-wordmark");
  appendWordmark(title);
  const tagline = createElement(
    "p",
    "screen-description landing-tagline",
    HOME_TAGLINE,
  );
  const hero = createElement("div", "brand-hero");
  const lettering = createElement("div", "brand-hero-copy");
  lettering.append(title, tagline);
  const mascot = createElement("img", "brand-mascot-full");
  mascot.src = "/assets/brand/mascot-full.png";
  mascot.alt = "";
  hero.append(lettering, mascot);
  screen.append(hero);
  if (state.canReviewReports) {
    const review = createElement("button", "secondary-button", "Review player reports");
    review.addEventListener("click", actions.onReviewReports);
    screen.append(review);
  }

  const playerNameLabel = createElement("label", "field-label", "Player name");
  playerNameLabel.htmlFor = "player-name";
  const playerNameInput = createElement("input", "text-input");
  playerNameInput.id = "player-name";
  playerNameInput.name = "playerName";
  playerNameInput.type = "text";
  playerNameInput.autocomplete = "name";
  playerNameInput.required = true;
  playerNameInput.value = state.playerName;
  playerNameInput.addEventListener("input", () => {
    actions.onPlayerNameChange(playerNameInput.value);
  });

  const identityField = createElement("div", "field landing-name-field");
  identityField.append(playerNameLabel, playerNameInput);
  hero.append(identityField);
  if (state.errorCode === "DUPLICATE_PLAYER_NAME") {
    const duplicateNameError = createErrorMessage(state.errorMessage);
    if (duplicateNameError) {
      duplicateNameError.classList.add("duplicate-name-error");
      playerNameInput.setAttribute("aria-invalid", "true");
      duplicateNameError.id = "home-name-error";
      playerNameInput.setAttribute("aria-describedby", duplicateNameError.id);
      identityField.append(duplicateNameError);
    }
  }

  const createPanel = createElement("section", "landing-action-card create-room-ticket");
  const createHeading = createElement("h2", "landing-action-heading");
  createHeading.append(createIcon("game"), createElement("span", undefined, "Create a room"));
  const createButton = createElement("button", "primary-button", "Choose a game");
  createButton.type = "button";
  createButton.disabled = state.connectionStatus !== "connected" || state.isBusy;
  createButton.addEventListener("click", actions.onCreateRoom);
  createPanel.append(createHeading, createButton);

  const joinPanel = createElement("section", "landing-action-card join-room-ticket");
  const joinHeading = createElement("h2", "landing-action-heading");
  joinHeading.append(createIcon("key"), createElement("span", undefined, "Join with code"));
  joinPanel.append(joinHeading);
  const joinLabel = createElement("label", "field-label", "Room code");
  joinLabel.htmlFor = "room-code";
  const roomCodeInput = createElement("input", "text-input room-code-input");
  roomCodeInput.id = "room-code";
  roomCodeInput.name = "roomCode";
  roomCodeInput.type = "text";
  roomCodeInput.autocomplete = "off";
  roomCodeInput.maxLength = 4;
  roomCodeInput.placeholder = "CODE";
  roomCodeInput.value = state.joinRoomCode;
  roomCodeInput.required = true;
  roomCodeInput.inputMode = "text";
  roomCodeInput.setAttribute("autocapitalize", "characters");
  roomCodeInput.spellcheck = false;
  if (state.errorCode === "INVALID_ROOM_CODE") roomCodeInput.setAttribute("aria-invalid", "true");
  roomCodeInput.setAttribute("aria-label", "Room code");
  roomCodeInput.addEventListener("input", () => {
    actions.onRoomCodeChange(roomCodeInput.value);
  });

  const joinButton = createElement("button", "secondary-button", "Join room");
  joinButton.type = "button";
  joinButton.disabled =
    state.connectionStatus !== "connected" || state.isBusy;
  joinButton.addEventListener("click", () => {
    actions.onJoinRoom(roomCodeInput.value);
  });

  const roomCodeField = createElement("div", "field");
  roomCodeInput.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.isComposing && state.connectionStatus === "connected" && !state.isBusy) {
      event.preventDefault();
      actions.onJoinRoom(roomCodeInput.value);
    }
  });
  roomCodeField.append(joinLabel, roomCodeInput);
  joinPanel.append(roomCodeField, joinButton);

  const browsePanel = createElement("section", "landing-action-card browse-room-ticket");
  const browseHeading = createElement("h2", "landing-action-heading");
  const browseButton = createElement("button", "browse-public-rooms");
  browseButton.type = "button";
  browseButton.disabled = state.connectionStatus !== "connected" || state.isBusy;
  browseButton.addEventListener("click", actions.onBrowsePublicRooms);
  const browseTitle = createElement("span", undefined, "Browse public rooms");
  browseTitle.id = "browse-public-title";
  const browseDescription = createElement("span", "browse-public-description", "Find an open game and join the chaos.");
  browseDescription.id = "browse-public-description";
  browseButton.setAttribute("aria-labelledby", browseTitle.id);
  browseButton.setAttribute("aria-describedby", browseDescription.id);
  browseButton.append(createIcon("globe"), browseTitle, browseDescription, createIcon("chevron"));
  browseHeading.append(browseButton);
  browsePanel.append(browseHeading);
  const actionsPanel = createElement("div", "landing-actions");
  actionsPanel.setAttribute("aria-label", "Room actions");
  actionsPanel.append(createPanel, joinPanel, browsePanel);
  screen.append(actionsPanel);
  if (state.invitationMessage) {
    const invitationMessage = createElement("p", "invitation-message", state.invitationMessage);
    invitationMessage.setAttribute("role", state.joinRoomCode ? "status" : "alert");
    screen.append(invitationMessage);
  }
  if (state.isBusy) {
    screen.append(createElement("p", "status-message", "Connecting to room…"));
  }
  const error = state.errorCode === "DUPLICATE_PLAYER_NAME"
    ? null
    : createErrorMessage(state.errorMessage);
  if (error) {
    screen.append(error);
  }
  return screen;
}

function renderAuthenticationPanel(
  state: AuthViewState,
  actions: AppActions,
): HTMLElement {
  const panel = createElement("section", "auth-panel");
  panel.setAttribute("aria-labelledby", "auth-panel-title");
  const brand = createElement("span", "auth-wordmark");
  appendWordmark(brand);
  const title = createElement("h1", "email-auth-title",
    state.mode === "forgot-password" ? "Reset your password" :
    state.mode === "recovery" ? "Choose a new password" : "Continue with email");
  title.id = "auth-panel-title";
  title.tabIndex = -1;
  panel.append(brand, title);

  if (state.configurationError) {
    const error = createErrorMessage(state.configurationError);
    if (error) panel.append(error);
  } else {
    if (state.mode !== "recovery" && state.mode !== "forgot-password") {
      const modeChoices = createElement("div", "auth-mode-choices");
      for (const [mode, label] of [
        ["sign-in", "Sign in"],
        ["sign-up", "Create account"],
      ] as const) {
        const button = createElement(
          "button",
          mode === state.mode ? "secondary-button is-selected" : "secondary-button",
          label,
        );
        button.type = "button";
        button.disabled = state.isBusy;
        button.setAttribute("aria-pressed", String(mode === state.mode));
        button.addEventListener("click", () => actions.onAuthModeChange(mode));
        modeChoices.append(button);
      }
      panel.append(modeChoices);
    }

    const form = createElement("form", "auth-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      actions.onAuthSubmit();
    });

    const addField = (
      field: "email" | "password" | "passwordConfirmation",
      labelText: string,
      type: "email" | "password",
      value: string,
      autocomplete: "email" | "new-password" | "current-password",
    ) => {
      const fieldContainer = createElement("div", "field");
      const label = createElement("label", "field-label", labelText);
      const input = createElement("input", "text-input");
      input.id = `auth-${field}`;
      input.name = field;
      input.type = type;
      input.autocomplete = autocomplete;
      input.required = true;
      input.value = value;
      if (type === "password") input.minLength = 8;
      label.htmlFor = input.id;
      input.addEventListener("input", () =>
        actions.onAuthFieldChange(field, input.value),
      );
      fieldContainer.append(label, input);
      form.append(fieldContainer);
    };

    if (state.mode === "recovery") {
      const heading = createElement(
        "p",
        "auth-help-text",
        state.recoveryError ??
          (state.isBusy
            ? "Checking your recovery link…"
            : state.hasRecoverySession
              ? "Choose a new password for your account."
              : "The recovery link is invalid or expired. Request a new recovery email."),
      );
      panel.append(heading);
      if (state.hasRecoverySession) {
        addField("password", "New password", "password", state.password, "new-password");
        addField(
          "passwordConfirmation",
          "Confirm new password",
          "password",
          state.passwordConfirmation,
          "new-password",
        );
        form.append(createAuthSubmitButton(
          state.isBusy ? "Updating password…" : "Update password",
          state.isBusy,
        ));
        panel.append(form);
      } else {
        const requestLink = createElement(
          "button",
          "secondary-button",
          "Request a new recovery email",
        );
        requestLink.type = "button";
        requestLink.disabled = state.isBusy;
        requestLink.addEventListener("click", () => {
          actions.onAuthModeChange("forgot-password");
        });
        panel.append(requestLink);
      }
    } else {
      if (state.mode === "forgot-password") {
        panel.append(createElement(
          "p",
          "auth-help-text",
          "We’ll email you a link to reset your password.",
        ));
      }
      addField("email", "Email", "email", state.email, "email");
      if (state.mode !== "forgot-password") {
        addField(
          "password",
          "Password",
          "password",
          state.password,
          state.mode === "sign-up" ? "new-password" : "current-password",
        );
      }
      form.append(createAuthSubmitButton(
        state.isBusy
          ? "Please wait…"
          : state.mode === "forgot-password"
            ? "Send recovery email"
            : state.mode === "sign-up"
              ? "Create account"
              : "Sign in",
        state.isBusy,
      ));
      panel.append(form);

      if (state.mode === "sign-in") {
        const forgot = createElement("button", "auth-text-button", "Forgot password?");
        forgot.type = "button";
        forgot.disabled = state.isBusy;
        forgot.addEventListener("click", () =>
          actions.onAuthModeChange("forgot-password"),
        );
        panel.append(forgot);
      }
      if (state.mode === "forgot-password") {
        const back = createElement("button", "auth-text-button", "Back to sign in");
        back.type = "button";
        back.disabled = state.isBusy;
        back.addEventListener("click", () => actions.onAuthModeChange("sign-in"));
        panel.append(back);
      }
      if (state.mode !== "forgot-password") {
        const divider = createElement("p", "auth-divider", "or");
        const google = createElement("button", "welcome-button auth-google-button");
        google.append(
          createGoogleIcon(),
          createElement("span", undefined, state.isBusy ? "Please wait…" : "Continue with Google"),
        );
        google.type = "button";
        google.disabled = state.isBusy;
        google.addEventListener("click", actions.onAuthGoogle);
        panel.append(divider, google);
      }
    }

    if (state.verificationRequired) {
      const resend = createElement(
        "button",
        "auth-text-button",
        state.resendAvailableAt && state.resendAvailableAt > Date.now()
          ? `Resend verification email (${Math.ceil((state.resendAvailableAt - Date.now()) / 1000)}s)`
          : "Resend verification email",
      );
      resend.type = "button";
      resend.disabled = state.isBusy ||
        (state.resendAvailableAt !== null && state.resendAvailableAt > Date.now());
      resend.addEventListener("click", actions.onAuthResendVerification);
      panel.append(resend);
    }
  }

  if (state.errorMessage) {
    const error = createErrorMessage(state.errorMessage);
    if (error) panel.append(error);
  }
  if (state.statusMessage) {
    const status = createElement("p", "auth-status-message", state.statusMessage);
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    panel.append(status);
  }
  return panel;
}

function createAuthSubmitButton(label: string, disabled: boolean): HTMLButtonElement {
  const button = createElement("button", "primary-button", label);
  button.type = "submit";
  button.disabled = disabled;
  return button;
}

function createGameCardArt(gameId: string, artwork?: string): HTMLElement {
  if (artwork) {
    const image = createElement("img", "game-card-art");
    image.alt = "";
    image.src = artwork;
    return image;
  }
  const illustration = {
    "fact-or-cap": "game-art-fact-or-cap",
    "fact-or-cap-anime": "game-art-fact-or-cap-anime",
    "bruh-wtf": "game-art-bruh-wtf",
  }[gameId] ?? "game-art-generic";
  const art = createElement("div", `game-card-art ${illustration}`);
  art.dataset.gameId = gameId;
  art.setAttribute("aria-hidden", "true");
  art.append(
    createElement("span", "game-art-backdrop"),
    createElement("span", "game-art-object game-art-object-one"),
    createElement("span", "game-art-object game-art-object-two"),
    createElement("span", "game-art-accent"),
  );
  return art;
}

function createVisibilitySelector(options: {
  idPrefix: string;
  visibility: "public" | "private";
  disabled: boolean;
  onChange: (visibility: "public" | "private") => void;
}): HTMLFieldSetElement {
  const field = createElement("fieldset", "visibility-field");
  field.append(createElement("legend", "field-label", "Room visibility"));
  const choices = createElement("div", "visibility-options");
  for (const visibility of ["public", "private"] as const) {
    const label = createElement(
      "label",
      `visibility-option${options.visibility === visibility ? " selected" : ""}`,
    );
    const input = createElement("input");
    input.type = "radio";
    input.id = `${options.idPrefix}-${visibility}`;
    input.name = options.idPrefix;
    input.value = visibility;
    input.checked = options.visibility === visibility;
    input.disabled = options.disabled;
    input.addEventListener("change", () => {
      if (input.checked) options.onChange(visibility);
    });
    const content = createElement("span", "visibility-option-content");
    const title = createElement("span", "visibility-option-title", visibility === "public" ? "Public" : "Private");
    const icon = createIcon(visibility === "public" ? "globe" : "lock");
    icon.classList.add(`room-visibility-icon-${visibility}`);
    title.append(icon);
    content.append(title);
    label.append(input, content);
    choices.append(label);
  }
  field.append(choices);
  return field;
}

function createLobbyVisibilityControl(
  visibility: "public" | "private",
  canChange: boolean,
  isBusy: boolean,
  onChange: (visibility: "public" | "private") => void,
): HTMLElement {
  const label = visibility === "public" ? "Public" : "Private";
  const icon = visibility === "public" ? "globe" : "lock";
  if (!canChange) {
    const value = createElement("span", "room-visibility-pill room-visibility-readonly");
    value.setAttribute("aria-label", `Room visibility: ${label}`);
    const visibilityIcon = createIcon(icon);
    visibilityIcon.classList.add(`room-visibility-icon-${visibility}`);
    value.append(visibilityIcon, createElement("span", undefined, label));
    return value;
  }

  const details = createElement("details", "room-visibility-menu");
  const summary = createElement("summary", "room-visibility-pill");
  summary.setAttribute("aria-label", `Room visibility: ${label}`);
  summary.setAttribute("aria-haspopup", "menu");
  summary.setAttribute("aria-expanded", "false");
  const visibilityIcon = createIcon(icon);
  visibilityIcon.classList.add(`room-visibility-icon-${visibility}`);
  summary.append(visibilityIcon, createElement("span", undefined, label), createIcon("chevron"));
  details.append(summary);

  const menu = createElement("div", "room-visibility-options");
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Change room visibility");
  const nextVisibility = visibility === "public" ? "private" : "public";
  const nextLabel = nextVisibility === "public" ? "Make public" : "Make private";
  const option = createElement("button", "room-visibility-menu-action", nextLabel);
  option.type = "button";
  option.setAttribute("role", "menuitem");
  option.disabled = isBusy;
  option.addEventListener("click", () => {
    if (isBusy) return;
    details.open = false;
    onChange(nextVisibility);
  });
  menu.append(option);
  details.append(menu);
  details.addEventListener("toggle", () => {
    summary.setAttribute("aria-expanded", String(details.open));
  });
  details.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      details.open = false;
      summary.focus();
    } else if (event.key === "ArrowDown" && event.target === summary) {
      event.preventDefault();
      option.focus();
    } else if (event.key === "ArrowUp" && event.target === option) {
      event.preventDefault();
      summary.focus();
    }
  });
  details.addEventListener("focusout", (event) => {
    const nextTarget = (event as FocusEvent).relatedTarget;
    if (!(nextTarget instanceof Node) || !details.contains(nextTarget)) {
      details.open = false;
    }
  });
  return details;
}

function createGameCard(
  game: AppState["availableGames"][number],
  options: {
    selected: boolean;
    className?: string;
    action?: {
      label: string;
      icon?: IconName;
      disabled?: boolean;
      ariaPressed?: boolean;
      onClick: () => void;
    };
  },
): HTMLElement {
  const card = createElement(
    "article",
    `game-card${options.selected ? " selected" : ""}${options.className ? ` ${options.className}` : ""}`,
  );
  card.dataset.gameId = game.id;
  card.append(createGameCardArt(game.id, game.artwork));
  const details = createElement("div", "game-card-details");
  details.append(
    createElement("h2", "game-card-title", game.displayName),
    createElement("p", "game-card-description", game.description),
  );
  const metadata = createElement("div", "game-card-metadata");
  metadata.append(createElement(
      "p",
      "game-card-player-count",
      game.maxPlayers === undefined
        ? `${game.minPlayers}+ players`
        : `${game.minPlayers}–${game.maxPlayers} players`,
    ),
  );
  if (game.available === false) metadata.append(createElement("span", "catalogue-category", "Currently unavailable"));
  details.append(metadata);
  if (options.action) {
    const action = createElement(
      "button",
      options.action.ariaPressed !== undefined ? "primary-button game-card-action"
        : options.selected ? "secondary-button game-card-action" : "primary-button game-card-action",
      options.action.label,
    );
    action.type = "button";
    action.disabled = options.action.disabled === true;
    if (options.action.icon) action.append(createIcon(options.action.icon));
    if (options.action.ariaPressed !== undefined) {
      action.setAttribute("aria-pressed", String(options.action.ariaPressed));
    }
    action.addEventListener("click", () => options.action?.onClick());
    details.append(action);
  }
  card.append(details);
  return card;
}

function renderGameSelection(state: AppState, actions: AppActions): HTMLElement {
  const localPlayer = state.lobby?.players.find(({ id }) => id === state.localPlayerId);
  const isLobbySelection = state.lobby !== null;
  const canChangeLobbyGame =
    isLobbySelection && localPlayer?.isHost === true && state.lobby?.status === "lobby";
  const selectedGameId = state.lobby?.selectedGameId ?? state.pendingGameId;
  const screen = createElement("section", "app-screen game-selection-screen");
  const heading = createElement("div", "library-heading");
  heading.append(
    createElement("h1", "selection-heading", isLobbySelection ? "Choose another game" : "Choose your game"),
    createElement(
      "p",
      "screen-description",
      isLobbySelection
        ? "Choose what your room will play next."
        : "Browse the library, then select a game to create a room.",
    ),
  );
  const header = createElement("div", "library-header");
  header.append(heading);
  if (!isLobbySelection) header.append(createNameEntry(state, "selection-player-name", actions));
  screen.append(header);

  const cards = createElement("div", "game-card-grid");
  if (state.libraryError || !state.availableGames.length) screen.append(createElement("p", state.libraryError ? "error-message" : "status-message loading-indicator",
    state.libraryError || "Loading game library..."));
  state.availableGames.forEach((game) => {
    const selected = selectedGameId === game.id;
    cards.append(createGameCard(game, {
      selected,
      action: {
        label: selected ? "Selected" : "Select game",
        disabled:
          state.isBusy ||
          state.connectionStatus !== "connected" ||
          selected ||
          game.canSelect === false ||
          (isLobbySelection && !canChangeLobbyGame),
        ariaPressed: selected,
        onClick: () => actions.onChooseGame(game.id),
      },
    }));
  });
  if (state.libraryError) {
    const retry = createElement("button", "secondary-button", "Retry game library");
    retry.disabled = state.connectionStatus !== "connected";
    retry.addEventListener("click", actions.onRetryLibrary);
    screen.append(retry);
  }
  screen.append(cards);

  const footer = createElement("div", "library-footer");
  if (!isLobbySelection) {
    const visibilityField = createVisibilitySelector({
      idPrefix: "create-room-visibility",
      visibility: state.pendingRoomVisibility,
      disabled: state.isBusy,
      onChange: actions.onChooseRoomVisibility,
    });
    visibilityField.classList.add("create-visibility-field");
    footer.append(visibilityField);
  }

  const actionsPanel = createElement("div", "selection-actions");
  const backButton = createElement("button", "text-button", isLobbySelection ? "Back to lobby" : "Back");
  backButton.type = "button";
  backButton.disabled = state.isBusy;
  backButton.addEventListener("click", actions.onBackToHome);
  actionsPanel.append(backButton);
  if (!isLobbySelection) {
    const createButton = createElement("button", "primary-button create-selected-game", "Create room");
    createButton.type = "button";
    createButton.disabled = !state.pendingGameId || state.isBusy || state.connectionStatus !== "connected" ||
      state.availableGames.some(game => game.id === state.pendingGameId && game.canSelect === false);
    createButton.addEventListener("click", () => {
      if (state.pendingGameId) actions.onConfirmCreateRoom(state.pendingGameId);
    });
    actionsPanel.append(createButton);
  }
  footer.append(actionsPanel);
  screen.append(footer);

  if (state.isBusy) {
    screen.append(createElement("p", "status-message", isLobbySelection ? "Updating room…" : "Creating your room…"));
  }
  const error = createErrorMessage(state.errorMessage);
  if (error) screen.append(error);
  return screen;
}

function createDiscoveryFilter(state: AppState, actions: AppActions, draft: string[] | null): HTMLElement {
  const details = createElement("details", "discovery-filter");
  details.open = draft !== null;
  const trigger = createElement("summary", "secondary-button icon-button discovery-filter-trigger");
  trigger.id = "discovery-filter-trigger";
  trigger.setAttribute("role", "button");
  trigger.setAttribute("aria-controls", "discovery-filter-panel");
  trigger.setAttribute("aria-expanded", String(details.open));
  details.addEventListener("toggle", () => trigger.setAttribute("aria-expanded", String(details.open)));
  const active = state.discoveryGames.length < DISCOVERY_GAMES.length;
  const triggerLabel = active ? `Filter by game (${state.discoveryGames.length} selected)` : "Filter by game";
  trigger.setAttribute("aria-label", triggerLabel);
  trigger.title = triggerLabel;
  trigger.dataset.filtered = String(active);
  trigger.append(createIcon("filter"));
  const panel = createElement("section", "discovery-filter-panel");
  panel.id = "discovery-filter-panel";
  const title = createElement("h2", "field-label", "Filter by game");
  title.id = "discovery-filter-title";
  panel.setAttribute("aria-labelledby", title.id);
  panel.append(title);
  const choices = DISCOVERY_GAMES.map(([id, name]) => {
    const label = createElement("label", "discovery-filter-option");
    const input = createElement("input", "discovery-filter-control");
    input.id = `discovery-filter-${id}`;
    input.type = "checkbox";
    input.value = id;
    input.checked = (draft ?? state.discoveryGames).includes(id);
    label.append(input, createElement("span", undefined, name));
    panel.append(label);
    return input;
  });
  trigger.addEventListener("click", () => {
    if (!details.open) choices.forEach(input => { input.checked = state.discoveryGames.includes(input.value); });
  });
  const buttons = createElement("div", "discovery-filter-actions");
  const clear = createElement("button", "secondary-button discovery-filter-control", "Clear");
  clear.id = "discovery-filter-clear";
  clear.type = "button";
  clear.addEventListener("click", () => choices.forEach(input => { input.checked = true; }));
  const apply = createElement("button", "primary-button discovery-filter-control", "Apply");
  apply.id = "discovery-filter-apply";
  apply.type = "button";
  apply.addEventListener("click", () => {
    details.open = false;
    trigger.focus();
    actions.onApplyDiscoveryGames(choices.filter(input => input.checked).map(input => input.value));
  });
  details.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !details.open) return;
    event.preventDefault();
    details.open = false;
    trigger.focus();
  });
  details.addEventListener("focusout", event => {
    if (event.relatedTarget instanceof Node && !details.contains(event.relatedTarget)) details.open = false;
  });
  buttons.append(clear, apply);
  panel.append(buttons);
  details.append(trigger, panel);
  return details;
}

function renderPublicRooms(state: AppState, actions: AppActions, draft: string[] | null): HTMLElement {
  const screen = createElement("section", "app-screen public-rooms-screen");
  const heading = createElement("div", "discovery-heading");
  heading.append(
    createElement("p", "eyebrow", "Public rooms"),
    createElement("h1", "selection-heading", "Find a table"),
  );

  const controls = createElement("div", "public-room-controls");
  const back = createElement("button", "text-button", "Back");
  back.type = "button";
  back.disabled = state.isBusy;
  back.addEventListener("click", actions.onBackFromPublicRooms);
  const refresh = createElement("button", "secondary-button icon-button public-room-refresh");
  refresh.type = "button";
  refresh.disabled = state.connectionStatus !== "connected" || state.isLoadingPublicRooms;
  refresh.setAttribute("aria-busy", String(state.isLoadingPublicRooms));
  refresh.setAttribute("aria-label", state.isLoadingPublicRooms ? "Refreshing public rooms" : "Refresh public rooms");
  refresh.title = state.isLoadingPublicRooms ? "Refreshing public rooms" : "Refresh public rooms";
  const refreshIcon = createIcon("refresh");
  refreshIcon.classList.add("public-room-refresh-icon");
  refresh.append(refreshIcon);
  refresh.addEventListener("click", actions.onRefreshPublicRooms);
  const toolbar = createElement("div", "discovery-toolbar");
  toolbar.append(createDiscoveryFilter(state, actions, draft), refresh);
  controls.append(heading, toolbar);
  screen.append(back, controls);
  const filtered = state.discoveryGames.length < DISCOVERY_GAMES.length;
  if (state.publicRoomsError) {
    const error = createErrorMessage(state.publicRoomsError);
    if (error) screen.append(error);
  }
  if (state.isBusy) {
    const status = createElement("p", "status-message", "Joining your selected room…");
    status.setAttribute("role", "status");
    screen.append(status);
  }

  if (state.isLoadingPublicRooms && state.publicRooms.length === 0) {
    const loading = createElement("p", "status-message loading-indicator", "Finding open rooms…");
    loading.setAttribute("role", "status");
    screen.append(loading);
  } else if (state.publicRooms.length === 0 && !state.publicRoomsError && !filtered) {
    const empty = createElement("div", "public-room-empty");
    empty.append(
      createIcon("users"),
      createElement("p", undefined, "No open rooms yet"),
      createElement("span", "screen-description", "Refresh to check again, or go back to create a public room."),
    );
    empty.setAttribute("role", "status");
    screen.append(empty);
  } else {
    const cards = createElement("div", "public-room-grid");
    const visible = state.publicRooms.filter(room => !filtered || state.discoveryGames.includes(room.gameId));
    if (!visible.length && filtered && !state.publicRoomsError) {
      const empty = createElement("p", "public-room-empty", state.discoveryGames.length
        ? "No open rooms match your game filter. Try another selection or refresh."
        : "No games selected. Choose a game or clear the filter to see rooms.");
      empty.setAttribute("role", "status");
      screen.append(empty);
    }
    visible.forEach((room) => {
      const card = createElement("article", "public-room-card");
      card.dataset.roomId = room.roomId;
      card.dataset.gameId = room.gameId;
      card.append(createGameCardArt(room.gameId));
      const details = createElement("div", "public-room-details");
      const roomTitle = /s$/iu.test(room.hostName) ? `${room.hostName}' room` : `${room.hostName}'s room`;
      const roomName = createElement("h2", "public-room-room-name", roomTitle);
      const gameName = createElement("p", "public-room-game-title", room.gameName);
      const occupancy = createElement("div", "public-room-occupancy");
      const occupancyText = createElement("p", "game-card-player-count", `${room.playerCount}/${room.maxPlayers} players`);
      const progress = createElement("div", "public-room-occupancy-track");
      progress.setAttribute("role", "progressbar");
      progress.setAttribute("aria-label", "Room occupancy");
      progress.setAttribute("aria-valuemin", "0");
      progress.setAttribute("aria-valuemax", String(room.maxPlayers));
      progress.setAttribute("aria-valuenow", String(room.playerCount));
      progress.setAttribute("aria-valuetext", `${room.playerCount} of ${room.maxPlayers} players`);
      const progressFill = createElement("div", "public-room-occupancy-fill");
      const occupancyPercent = Math.min(100, Math.max(0, (room.playerCount / room.maxPlayers) * 100));
      progressFill.style.width = `${occupancyPercent}%`;
      progress.append(progressFill);
      occupancy.append(occupancyText, progress);
      const roomIsFull = room.playerCount >= room.maxPlayers;
      const joinIsExpanded = state.pendingPublicRoomId === room.roomId && !state.isBusy && !roomIsFull;
      const join = createElement(
        "button",
        "primary-button public-room-join",
        roomIsFull ? "Full" : "Join",
      );
      join.type = "button";
      join.disabled = state.connectionStatus !== "connected" || state.isBusy || roomIsFull;
      join.setAttribute("aria-expanded", String(joinIsExpanded));
      if (joinIsExpanded) join.setAttribute("aria-controls", `public-room-name-entry-${room.roomId}`);
      join.addEventListener("click", () => actions.onJoinPublicRoom(room.roomId));
      details.append(roomName, gameName, occupancy, join);
      card.append(details);

      if (joinIsExpanded) {
        const nameEntry = createElement("section", "public-room-name-entry");
        nameEntry.id = `public-room-name-entry-${room.roomId}`;
        nameEntry.setAttribute("aria-label", `Join ${roomTitle}`);
        nameEntry.append(createNameEntry(state, "public-room-player-name", actions));
        const continueJoin = createElement("button", "primary-button public-room-continue-join", "Join room");
        continueJoin.type = "button";
        continueJoin.disabled = state.connectionStatus !== "connected" || state.isBusy;
        continueJoin.addEventListener("click", actions.onContinuePublicRoomJoin);
        const cancelJoin = createElement("button", "text-button public-room-cancel-join", "Cancel");
        cancelJoin.type = "button";
        cancelJoin.disabled = state.isBusy;
        cancelJoin.addEventListener("click", actions.onCancelPublicRoomJoin);
        const joinActions = createElement("div", "public-room-join-actions");
        joinActions.append(continueJoin, cancelJoin);
        nameEntry.append(joinActions);
        card.append(nameEntry);
      }
      cards.append(card);
    });
    if (visible.length) screen.append(cards);
  }
  return screen;
}

function renderLobby(
  state: AppState,
  actions: AppActions,
  authState: AuthViewState,
  socialState: SocialViewState,
  chatState: RoomChatState,
  chatActions: RoomChatActions,
): HTMLElement {
  const lobby = state.lobby;
  const screen = createElement("section", "app-screen lobby-screen");
  if (!lobby) {
    return screen;
  }

  const heading = createElement("h1", undefined, "Lobby");
  const roomCodeButton = createElement("button", "room-code-chip");
  roomCodeButton.type = "button";
  roomCodeButton.disabled = state.isBusy || state.isInvitationBusy;
  roomCodeButton.setAttribute("aria-label", state.roomCodeCopied ? `Room code ${lobby.roomCode} copied` : `Copy room code ${lobby.roomCode}`);
  roomCodeButton.title = state.roomCodeCopied ? "Room code copied" : "Copy room code";
  roomCodeButton.append(
    createElement("span", "room-code-label", "Room Code"),
  );
  const roomCodeValue = createElement("span", "room-code-chip-row");
  roomCodeValue.append(
    createElement("span", "room-code-chip-value", lobby.roomCode),
    createIcon(state.roomCodeCopied ? "check" : "copy"),
  );
  roomCodeButton.append(roomCodeValue);
  roomCodeButton.addEventListener("click", actions.onCopyRoomCode);
  const roomCodePanel = createElement("div", "lobby-room-code-panel");
  const invitationActions = createElement("div", "invitation-actions");
  const roomCodeControl = createElement("div", "room-code-control");
  roomCodeControl.append(roomCodeButton);
  const inviteButton = createElement("button", "secondary-button invite-friends-button");
  inviteButton.append(
    createIcon("users"),
    createElement("span", "invite-label-long", "Invite friends"),
    createElement("span", "invite-label-short", "Invite"),
  );
  inviteButton.type = "button";
  const atCapacity = roomAtCapacity(lobby);
  inviteButton.disabled = state.isBusy || state.isInvitationBusy || atCapacity || lobby.locked === true;
  inviteButton.addEventListener("click", actions.onOpenInvitationDialog);
  invitationActions.append(roomCodeControl, inviteButton);
  roomCodePanel.append(invitationActions);

  if (atCapacity) {
    screen.append(createElement("p", "status-message", "This room is full and cannot accept new players."));
  }
  const playerCount = createElement(
    "p",
    "player-count",
    `${lobby.playerCount} ${lobby.playerCount === 1 ? "player" : "players"} in lobby (${lobby.maxPlayers} max)`,
  );
  const localPlayer = lobby.players.find(
    (player) => player.id === state.localPlayerId,
  );
  const isHost = localPlayer?.isHost === true;
  const selectedGameCard = createGameCard(
    { ...lobby.selectedGame, ...lobby.availableGames.find(g => g.id === lobby.selectedGameId) },
    {
      selected: true,
      className: "selected-lobby-game",
      action: isHost && lobby.status === "lobby"
        ? {
            label: "Switch game",
            icon: "switch",
          disabled: state.isBusy,
          onClick: actions.onChooseAnotherGame,
          }
        : undefined,
    },
  );
  const readinessText =
    lobby.availableGames.some(game => game.id === lobby.selectedGameId && game.canSelect === false)
      ? (isHost ? "Choose an accessible game to start." : "Waiting for the host to choose an accessible game.")
      : lobby.readinessStatus === "insufficient-players"
      ? `At least ${lobby.selectedGame.minPlayers} players are required to start.`
      : lobby.readinessStatus === "waiting-for-ready"
        ? "Waiting for everyone to be ready..."
        : lobby.readinessStatus === "ready"
          ? (isHost ? "Everyone's ready! Start!" : "Everyone's ready. Waiting for the host to start.")
          : "The game is starting...";
  const readinessMessage = createElement(
    "p",
    "lobby-readiness-status",
    readinessText,
  );
  readinessMessage.setAttribute("role", "status");
  const playerList = createElement("ul", "player-list");

  const visibilityField = createLobbyVisibilityControl(
    lobby.visibility,
    isHost && lobby.status === "lobby",
    state.isBusy,
    actions.onSetRoomVisibility,
  );

  const orderedPlayers = [...lobby.players].sort((first, second) =>
    Number(second.isHost) - Number(first.isHost));
  for (const player of orderedPlayers) {
    const item = createElement("li", "player-list-item");
    const trigger = createElement("button", `player-card${player.id === state.localPlayerId ? " local-player" : ""}`);
    trigger.type = "button";
    trigger.dataset.playerId = player.id;
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", String(state.selectedPlayerId === player.id));
    const currentStatus = player.isInGame
      ? "in game"
      : player.isHost
        ? "host"
        : player.isReady
          ? "ready"
          : "not ready";
    const playerStatus = player.connected === false
      ? `disconnected, ${currentStatus}`
      : currentStatus;
    const isLocal = player.id === state.localPlayerId;
    trigger.setAttribute("aria-label", `${player.name}${isLocal ? " (you)" : ""}, ${playerStatus}. View player card.`);
    trigger.addEventListener("click", () => actions.onOpenPlayerCard(player.id));
    const avatar = createElement("span", "player-avatar", getPlayerInitials(player.name));
    avatar.setAttribute("aria-hidden", "true");
    const identity = createElement("span", "player-card-identity");
    const name = createElement("span", "player-name", player.name);
    identity.append(name);
    if (player.isHost) {
      const crown = createIcon("crown");
      crown.classList.add("host-crown-icon");
      crown.setAttribute("role", "img");
      crown.removeAttribute("aria-hidden");
      crown.setAttribute("aria-label", "Current host");
      crown.setAttribute("title", "Current host");
      identity.append(crown);
    }
    const badges = createElement("span", "player-card-badges");
    if (player.isInGame) {
      badges.append(createElement("span", "in-game-badge", "In-game"));
    } else if (!player.isHost) {
      badges.append(createElement(
        "span",
        player.isReady ? "ready-badge" : "not-ready-badge",
        player.isReady ? "Ready" : "Not ready",
      ));
    }
    if (player.isHost) badges.append(createElement("span", "host-badge", "Host"));
    if (player.connected === false) {
      badges.append(createElement("span", "disconnected-badge", "Disconnected"));
    }
    trigger.append(avatar, identity, badges);
    item.append(trigger);
    playerList.append(item);
  }

  const leaveButton = createElement("button", "secondary-button", "Leave room");
  leaveButton.type = "button";
  leaveButton.disabled = state.isBusy;
  leaveButton.id = "lobby-leave";
  leaveButton.addEventListener("click", () => actions.onRequestLobbyConfirmation({ kind: "leave" }));

  const readyButton = createElement(
    "button",
    localPlayer?.isReady ? "secondary-button lobby-ready-button" : "primary-button lobby-ready-button",
    localPlayer?.isReady ? "Mark not ready" : "Ready",
  );
  readyButton.type = "button";
  readyButton.disabled = state.isBusy || lobby.status !== "lobby" || localPlayer?.isInGame === true;
  readyButton.addEventListener("click", () => {
    actions.onSetReady(!localPlayer?.isReady);
  });

  let reminderButton: HTMLButtonElement | null = null;
  const headingBar = createElement("div", "lobby-heading-bar");
  headingBar.append(heading);
  if (isHost && lobby.status === "lobby") {
    const lock = createElement("button", "room-lock");
    lock.type = "button";
    lock.title = lobby.locked ? "Unlock room" : "Lock room";
    lock.setAttribute("aria-label", lock.title);
    lock.setAttribute("aria-pressed", String(!!lobby.locked));
    lock.setAttribute("aria-disabled", String(state.isBusy));
    lock.append(createIcon(lobby.locked ? "lock" : "unlock"));
    lock.addEventListener("click", () => {
      if (!state.isBusy) actions.onModerate("set-room-lock", { locked: !lobby.locked });
    });
    headingBar.append(lock);
  } else {
    const status = createElement("span", "room-lock-status");
    status.title = lobby.locked ? "Room locked" : "Room unlocked";
    status.setAttribute("role", "img");
    status.setAttribute("aria-label", status.title);
    status.append(createIcon(lobby.locked ? "lock" : "unlock"));
    headingBar.append(status);
  }
  headingBar.append(visibilityField);
  const roomTools = createElement("div", "lobby-room-tools");
  roomTools.append(roomCodePanel);
  const setup = createElement("div", "lobby-setup");
  setup.append(selectedGameCard, roomTools);
  screen.append(headingBar, setup);

  const roundsField = createElement("div", "round-selector");
  roundsField.setAttribute("role", "group");
  roundsField.setAttribute("aria-label", "Rounds");
  const supportsRoundSelection = lobby.selectedGame.supportsRoundSelection !== false;
  const canSelectRounds = isHost && lobby.status === "lobby";
  if (canSelectRounds) {
    roundsField.append(createElement("span", "field-label", "Rounds"));
  }
  if (supportsRoundSelection && canSelectRounds) {
    const roundOptions = createElement("div", "round-options");
    for (const roundCount of [5, 7, 10] as const) {
      const option = createElement(
        "button",
        `round-option${lobby.selectedRoundCount === roundCount ? " selected" : ""}`,
        String(roundCount),
      );
      option.type = "button";
      option.setAttribute("aria-label", `${roundCount} rounds`);
      option.setAttribute("aria-pressed", String(lobby.selectedRoundCount === roundCount));
      option.disabled = state.isBusy;
      option.addEventListener("click", () => {
        actions.onSelectRoundCount(roundCount, lobby.revision);
      });
      roundOptions.append(option);
    }
    roundsField.append(roundOptions);
  } else if (supportsRoundSelection) {
    roundsField.append(
      createElement("p", "readonly-setting-value", `Number of rounds: ${lobby.selectedRoundCount}`),
    );
  }

  const playerSection = createElement("section", "lobby-panel lobby-player-panel");
  playerSection.setAttribute("aria-labelledby", "lobby-players-title");
  const playersHeading = createElement("h2", "lobby-panel-title", "Players");
  playersHeading.id = "lobby-players-title";
  const rosterHeading = createElement("div", "roster-heading");
  rosterHeading.append(playersHeading, playerCount);
  playerSection.append(rosterHeading);

  const lobbySettingsRow = createElement("div", "lobby-settings-row");
  const lobbyContent = createElement("div", "lobby-content-grid");
  lobbyContent.append(playerSection);
  if (supportsRoundSelection) {
    lobbySettingsRow.append(roundsField);
  }
  if (supportsRoundSelection) roomTools.append(lobbySettingsRow);
  screen.append(lobbyContent);

  const pending = state.lobbyConfirmation;
  const target = pending && pending.kind !== "leave"
    ? lobby.players.find(player => player.id === pending.playerId)
    : null;
  if (pending && (pending.kind === "leave" || (isHost && lobby.status === "lobby" && target && !target.isHost && target.id !== state.localPlayerId))) {
    const backdrop = createElement("div", "kick-confirmation-backdrop");
    const dialog = createElement("section", "kick-confirmation");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "kick-confirmation-title");
    dialog.setAttribute("aria-describedby", "kick-confirmation-description");
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        actions.onCancelLobbyAction();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
      if (controls.length === 0) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && dialog.ownerDocument.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && dialog.ownerDocument.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    });
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) actions.onCancelLobbyAction();
    });
    const copy = {
      leave: ["Leave this room?", "You’ll return to the home screen." + (isHost
        ? " Host responsibility transfers to another eligible player if one remains." : ""), "Leave room"],
      ban: ["Ban this player?", `${target?.name} will be removed and won’t be able to rejoin this room.`, "Ban player"],
      kick: [`Remove ${target?.name} from the room?`, "They can rejoin with the room code.", "Remove player"],
      transfer: [`Make ${target?.name} host?`, "They'll gain control of this lobby.", "Transfer host"],
    }[pending.kind];
    const title = createElement("h2", undefined, copy[0]);
    title.id = "kick-confirmation-title";
    const description = createElement("p", "screen-description", copy[1]);
    description.id = "kick-confirmation-description";
    dialog.append(title, description);
    const confirmationActions = createElement("div", "button-group kick-confirmation-actions");
    const cancel = createElement("button", "secondary-button", pending.kind === "leave" ? "Stay" : "Cancel");
    cancel.type = "button";
    cancel.disabled = state.isBusy;
    cancel.id = "kick-confirmation-cancel";
    cancel.addEventListener("click", actions.onCancelLobbyAction);
    const confirm = createElement(
      "button",
      pending.kind === "transfer" ? "primary-button" : "destructive-button",
      copy[2],
    );
    confirm.type = "button";
    confirm.disabled = state.isBusy;
    confirm.id = "kick-confirmation-submit";
    confirm.setAttribute("aria-busy", String(state.isBusy));
    confirm.addEventListener("click", actions.onConfirmLobbyAction);
    confirmationActions.append(cancel, confirm);
    dialog.append(confirmationActions);
    backdrop.append(dialog);
    screen.append(backdrop);
  }

  const selectedPlayer = lobby.players.find(({ id }) => id === state.selectedPlayerId);
  if (selectedPlayer) screen.append(createPlayerDetailDialog(state, selectedPlayer, isHost, actions));

  const lobbyActions = createElement(
    "div",
    `button-group lobby-actions${isHost ? " host-lobby-actions" : ""}`,
  );
  lobbyActions.append(readinessMessage);

  if (!isHost && lobby.status === "lobby") {
    lobbyActions.append(readyButton);
  }
  if (isHost) {
    const startButton = createElement("button", "primary-button", "Start game");
    startButton.type = "button";
    startButton.disabled = state.isBusy || lobby.readinessStatus !== "ready" ||
      lobby.availableGames.some(g => g.id === lobby.selectedGameId && g.canSelect === false);
    startButton.addEventListener("click", actions.onStartGame);
    lobbyActions.append(startButton);
    if (lobby.reminderSessionId && lobby.status === "lobby") {
      const reminderSent = state.resultsReminderSentSessionId === lobby.reminderSessionId;
      reminderButton = createElement("button", "secondary-button reminder-button");
      reminderButton.type = "button";
      reminderButton.disabled = state.isBusy || state.isSendingResultsReminder;
      reminderButton.setAttribute("aria-busy", String(state.isSendingResultsReminder));
      const reminderIcon = createIcon(reminderSent ? "check" : "users");
      reminderIcon.classList.add("reminder-button-icon");
      reminderButton.append(
        reminderIcon,
        createElement(
          "span",
          undefined,
          state.isSendingResultsReminder
            ? "Sending reminder…"
            : reminderSent
              ? "Reminder sent"
              : "Ask everyone to return to lobby",
        ),
      );
      if (reminderSent) reminderButton.classList.add("reminder-button-sent");
      reminderButton.addEventListener("click", actions.onAskResultsViewersToReturn);
    }
  }

  lobbyActions.append(leaveButton);
  if (reminderButton) lobbyActions.append(reminderButton);
  playerSection.append(playerList);
  lobbyContent.append(renderRoomChat(chatState, chatActions));
  screen.append(lobbyActions);
  if (state.isBusy) {
    screen.append(createElement("p", "status-message", "Updating room…"));
  }
  const error = createErrorMessage(state.errorMessage);
  if (error && !state.isInvitationDialogOpen) {
    screen.append(error);
  }
  if (state.isInvitationDialogOpen && state.invitationUrl) {
    screen.append(createInvitationDialog(state, actions, state.invitationUrl, authState, socialState));
  }
  return screen;
}

function roomAtCapacity(lobby: LobbyState): boolean {
  return Math.max(lobby.playerCount, lobby.players.length) >= lobby.maxPlayers;
}

function createInvitationDialog(
  state: AppState,
  actions: AppActions,
  invitationUrl: string,
  authState: AuthViewState,
  socialState: SocialViewState,
): HTMLDialogElement {
  const isRoomFull = state.lobby !== null && roomAtCapacity(state.lobby);
  const unavailable = isRoomFull || state.lobby?.locked === true;
  const dialog = createElement("dialog", "invitation-dialog");
  dialog.setAttribute("aria-labelledby", "invitation-dialog-title");
  dialog.setAttribute("aria-describedby", "invitation-dialog-description");
  const heading = createElement("div", "invitation-dialog-heading");
  const title = createElement("h2", undefined, "Invite friends");
  title.id = "invitation-dialog-title";
  const closeButton = createElement("button", "invitation-dialog-close");
  closeButton.type = "button";
  closeButton.autofocus = true;
  closeButton.setAttribute("aria-label", "Close invitation dialog");
  closeButton.setAttribute("data-invitation-focus", "close");
  closeButton.addEventListener("click", actions.onCloseInvitationDialog);
  closeButton.append(createIcon("close"));
  heading.append(title, closeButton);
  const description = createElement("p", "invitation-dialog-description", "Share this link with friends to invite them to your room.");
  description.id = "invitation-dialog-description";
  dialog.append(heading, description);

  const url = createElement("p", "invitation-url", invitationUrl);
  url.id = "invitation-url";
  const urlRow = createElement("div", "invitation-url-row");
  const copyButton = createElement("button", "secondary-button invitation-copy-button");
  copyButton.type = "button";
  copyButton.disabled = state.isBusy || state.isInvitationBusy || unavailable;
  copyButton.setAttribute("aria-label", state.invitationFeedback === "Invitation link copied." ? "Invitation link copied" : "Copy invitation link");
  copyButton.title = state.invitationFeedback === "Invitation link copied." ? "Invitation link copied" : "Copy invitation link";
  copyButton.setAttribute("data-invitation-focus", "copy");
  copyButton.append(createIcon(state.invitationFeedback === "Invitation link copied." ? "check" : "copy"));
  copyButton.addEventListener("click", actions.onCopyInvitationLink);
  urlRow.append(url, copyButton);
  dialog.append(urlRow);

  const actionPanel = createElement("div", "invitation-dialog-actions");
  const shareButton = createElement("button", "primary-button", "Share invite");
  shareButton.type = "button";
  shareButton.disabled = state.isBusy || state.isInvitationBusy || unavailable;
  shareButton.setAttribute("data-invitation-focus", "share");
  shareButton.addEventListener("click", actions.onShareInvitationLink);
  const qrButton = createElement("button", "secondary-button", state.isInvitationQrVisible ? "Hide QR code" : "Show QR code");
  qrButton.type = "button";
  qrButton.disabled = state.isBusy || state.isInvitationBusy || unavailable;
  qrButton.setAttribute("aria-expanded", String(state.isInvitationQrVisible));
  qrButton.setAttribute("data-invitation-focus", "qr");
  qrButton.addEventListener("click", actions.onToggleInvitationQr);
  actionPanel.append(shareButton, qrButton);
  dialog.append(actionPanel);

  const friendSection = createElement("section", "invitation-friends");
  friendSection.append(createElement("h3", "social-section-title", "Invite a friend"));
  if (isRoomFull) {
    friendSection.append(createElement("p", "empty-state", "This room is full and cannot accept new players."));
  } else if (state.lobby?.locked) {
    friendSection.append(createElement("p", "empty-state", "The host must unlock this room before friends can join."));
  } else if (!authState.isAuthenticated) {
    friendSection.append(createElement("p", "empty-state", "Sign in to choose a friend, or share this room link."));
  } else if (socialState.isLoading) {
    friendSection.append(createElement("p", "status-message loading-indicator", "Loading friends…"));
  } else if (socialState.errorMessage) {
    const error = createErrorMessage(socialState.errorMessage);
    if (error) friendSection.append(error);
    friendSection.append(createElement("p", "helper-text", "You can still share the room link above."));
  } else if (socialState.friends.length === 0) {
    friendSection.append(createElement("p", "empty-state", "No friends yet. Share this room link to invite someone."));
  } else {
    for (const friend of socialState.friends) {
      const row = createElement("div", "invitation-friend-row");
      row.append(
        createElement("span", "social-profile-name", friend.displayName),
        createElement("span", "social-profile-handle", `@${friend.handle}`),
      );
      const invite = createElement(
        "button",
        "text-button invitation-friend-share",
        `Invite @${friend.handle}`,
      );
      invite.type = "button";
      invite.disabled = state.isInvitationBusy || unavailable;
      invite.addEventListener("click", () => actions.onInviteFriend(friend.handle));
      row.append(invite);
      friendSection.append(row);
    }
  }
  if (authState.authEnabled !== false) {
    dialog.append(friendSection);
  }

  if (state.isInvitationQrVisible && state.invitationQrDataUrl) {
    const qrImage = createElement("img", "invitation-qr-code");
    qrImage.src = state.invitationQrDataUrl;
    qrImage.alt = "QR code for this room invitation link";
    dialog.append(qrImage);
  }
  if (state.errorMessage) {
    const error = createErrorMessage(state.errorMessage);
    if (error) dialog.append(error);
  }
  if (state.invitationFeedback) {
    const feedback = createElement("p", "invitation-dialog-feedback");
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");
    const feedbackIcon = createIcon("check");
    feedbackIcon.classList.add("invitation-dialog-feedback-icon");
    feedback.append(feedbackIcon, createElement("span", undefined, state.invitationFeedback));
    dialog.append(feedback);
  }
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      actions.onCloseInvitationDialog();
    }
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    actions.onCloseInvitationDialog();
  });
  return dialog;
}

function createPlayerDetailDialog(
  state: AppState,
  player: LobbyPlayer,
  isHost: boolean,
  actions: AppActions,
): HTMLDialogElement {
  const dialog = createElement("dialog", "player-detail-dialog");
  dialog.dataset.playerId = player.id;
  dialog.setAttribute("aria-labelledby", "player-detail-title");
  const header = createElement("div", "player-detail-header");
  const avatar = createElement("span", "player-avatar player-detail-avatar", getPlayerInitials(player.name));
  avatar.setAttribute("aria-hidden", "true");
  const title = createElement("h2", undefined, player.name);
  title.id = "player-detail-title";
  const close = createElement("button", "player-detail-close");
  close.type = "button";
  close.autofocus = true;
  close.setAttribute("aria-label", "Close player card");
  close.setAttribute("data-player-detail-focus", "close");
  close.append(createIcon("close"));
  close.addEventListener("click", actions.onClosePlayerCard);
  header.append(avatar, title, close);
  dialog.append(header);

  const status = createElement("div", "player-detail-status");
  if (player.isInGame) {
    status.append(createElement("span", "in-game-badge", "In-game"));
  } else if (!player.isHost) {
    status.append(createElement("span", player.isReady ? "ready-badge" : "not-ready-badge", player.isReady ? "Ready" : "Not ready"));
  }
  if (player.isHost) status.append(createElement("span", "host-badge", "Host"));
  dialog.append(status);

  if (isHost && state.localPlayerId !== player.id && state.lobby?.status === "lobby") {
    const actionsPanel = createElement("div", "player-detail-actions");
    const makeHost = createElement("button", "secondary-button player-action-button", "Make host");
    makeHost.type = "button";
    makeHost.disabled = state.isBusy;
    makeHost.setAttribute("aria-label", `Make ${player.name} host`);
    makeHost.setAttribute("data-player-detail-focus", "make-host");
    makeHost.append(createIcon("crown"));
    makeHost.addEventListener("click", () => actions.onRequestLobbyConfirmation({ kind: "transfer", playerId: player.id }));
    const remove = createElement("button", "destructive-button", "Remove from room");
    remove.type = "button";
    remove.disabled = state.isBusy;
    remove.setAttribute("data-player-detail-focus", "remove");
    remove.addEventListener("click", () => actions.onRequestLobbyConfirmation({ kind: "kick", playerId: player.id }));
    const ban = createElement("button", "destructive-button", "Ban from room");
    ban.type = "button";
    ban.disabled = state.isBusy;
    ban.setAttribute("data-player-detail-focus", "ban");
    ban.addEventListener("click", () => actions.onRequestLobbyConfirmation({ kind: "ban", playerId: player.id }));
    actionsPanel.append(makeHost, remove, ban);
    dialog.append(actionsPanel);
  }

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      actions.onClosePlayerCard();
    }
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    actions.onClosePlayerCard();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog && dialog.matches(":modal")) actions.onClosePlayerCard();
  });
  return dialog;
}

function renderStarting(state: AppState): HTMLElement {
  const screen = createElement("section", "app-screen starting-screen");
  const status = createElement("p", "screen-description loading-indicator", "The host has started the game.");
  status.setAttribute("role", "status");
  screen.append(
    createElement("h1", undefined, "Game starting"),
    status,
  );
  if (state.roomCode) {
    screen.append(createElement("p", "lobby-room-code", state.roomCode));
  }
  return screen;
}

function renderSessionRestoring(state: AppState, actions: AppActions): HTMLElement {
  const screen = createElement("section", "app-screen starting-screen");
  screen.append(
    createElement("h1", undefined, "Restoring your session"),
    createElement(
      "p",
      state.errorMessage ? "screen-description" : "screen-description loading-indicator",
      state.connectionStatus === "connected"
        ? "Checking your current room and game…"
        : state.errorCode === "RECONNECT_EXHAUSTED" ? "Reconnect when you are ready to try again."
          : state.errorCode === "RECOVERY_STORAGE_UNAVAILABLE" ? "Enable session storage and reload this tab."
          : "Reconnecting to your current room and game…",
    ),
  );
  if (state.errorMessage) {
    const error = createElement("p", "error-message", state.errorMessage);
    error.setAttribute("role", "alert");
    screen.append(error);
    if (state.connectionStatus === "connected" || state.errorCode === "RECONNECT_EXHAUSTED") {
      const retry = createElement("button", "primary-button", state.connectionStatus === "connected" ? "Retry restoration" : "Reconnect");
      retry.type = "button";
      retry.addEventListener("click", actions.onRetrySessionRestore);
      screen.append(retry);
    }
  }
  return screen;
}

function renderGame(
  state: AppState,
  actions: AppActions,
  submission: FakeAnswerViewState,
  bruhWtfSubmission: BruhWtfViewState,
  authState: AuthViewState,
  chatState: RoomChatState,
  chatActions: RoomChatActions,
): HTMLElement {
  const game = state.game;
  if (!game) {
    const screen = createElement("section", "app-screen starting-screen");
    screen.append(
      createElement("h1", undefined, "Game starting"),
      createElement("p", "screen-description", "Waiting for the server game state…"),
    );
    return screen;
  }

  let screen: HTMLElement;
  switch (game.gameId) {
    case "fact-or-cap":
    case "fact-or-cap-anime":
      screen = renderFakeAnswerGame(
        game.state,
        submission,
        actions.onSubmitFakeAnswer,
        actions.onSelectVote,
        actions.onVoteFakeAnswer,
        actions.onContinueFakeAnswer,
        actions.onReturnToLobby,
        game.displayName,
        game.status === "finished",
        actions.onDismissRoundFeedback,
        actions.onToggleResultsHistory,
        actions.onResultsHistoryPage,
        actions.onReturnFromResults,
      );
      break;
    case "bruh-wtf":
      screen = renderBruhWtfGame(
        game.state,
        bruhWtfSubmission,
        actions.onSubmitBruhAnswer,
        actions.onBruhAnswerDraftChange,
        actions.onSelectBruhVote,
        actions.onVoteBruhWtf,
        actions.onContinueBruhWtf,
        actions.onReturnToLobby,
        game.displayName,
        game.status === "finished",
        actions.onToggleResultsHistory,
        actions.onResultsHistoryPage,
        actions.onReturnFromResults,
      );
      break;
    default: {
      const screen = createElement("section", "app-screen starting-screen");
      screen.append(
        createElement("h1", undefined, game.displayName),
        createElement("p", "screen-description", "This game is starting."),
      );
      return screen;
    }
  }
  const gameHeading = screen.querySelector<HTMLElement>(".round-heading");
  if (gameHeading) {
    const artwork = state.availableGames.find(entry => entry.id === game.gameId)?.artwork;
    gameHeading.append(createGameCardArt(game.gameId, artwork));
  }
  const gameState = game.state;
  if (authState.isAuthenticated &&
    typeof gameState === "object" &&
    gameState !== null &&
    "phase" in gameState &&
    gameState.phase === "results") {
    const results = "results" in gameState ? gameState.results : null;
    const candidates = results && typeof results === "object"
      ? "activeLeaderboard" in results && Array.isArray(results.activeLeaderboard)
        ? results.activeLeaderboard
        : "standings" in results && Array.isArray(results.standings)
          ? results.standings
          : "leaderboard" in results && Array.isArray(results.leaderboard)
            ? results.leaderboard
            : []
      : [];
    const seenNames = new Set<string>();
    const findPlayers = createElement("section", "results-social-actions");
    findPlayers.append(createElement("h2", "results-section-heading", "Connect with players"));
    findPlayers.append(createElement("p", "screen-description", "Search by display name to find a public profile."));
    for (const candidate of candidates) {
      if (typeof candidate !== "object" || candidate === null || !("name" in candidate) || typeof candidate.name !== "string") continue;
      if (("playerId" in candidate && candidate.playerId === state.localPlayerId) || seenNames.has(candidate.name)) continue;
      seenNames.add(candidate.name);
      const find = createElement("button", "text-button results-find-player", `Find ${candidate.name}`);
      find.type = "button";
      find.addEventListener("click", () => actions.onFindPlayerFromResults(candidate.name));
      findPlayers.append(find);
    }
    if (seenNames.size > 0) screen.append(findPlayers);
  }
  if (game.status === "finished" && gameState && typeof gameState === "object" && "phase" in gameState && gameState.phase === "results") {
    screen.append(renderRoomChat(chatState, chatActions));
    const player = state.lobby?.players.find(p => p.id === state.selectedPlayerId);
    if (player) screen.append(createPlayerDetailDialog(state, player, false, actions));
  }
  return screen;
}

function getRenderScope(state: AppState): string {
  if (state.currentView !== "game" || !state.game) {
    return state.currentView === "lobby" && state.lobby
      ? `lobby:${state.lobby.roomCode}`
      : state.currentView;
  }

  const gameState = state.game.state;
  if (!gameState || typeof gameState !== "object") {
    return `game:${state.game.sessionId}:${state.game.gameId}`;
  }
  const value = gameState as Record<string, unknown>;
  const phase = typeof value.phase === "string" ? value.phase : "unknown";
  const round = typeof value.roundId === "string"
    ? value.roundId
    : typeof value.currentRound === "number"
      ? String(value.currentRound)
      : "unknown";
  return `game:${state.game.sessionId}:${state.game.gameId}:${phase}:${round}`;
}

function isTextEntry(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
  if (!element) return false;
  const tagName = element.tagName.toUpperCase();
  if (tagName === "TEXTAREA") return true;
  if (tagName !== "INPUT") return false;
  return ["text", "search", "url", "tel", "email", "password", "number"].includes(
    (element as HTMLInputElement).type,
  );
}

function findById(root: ParentNode, id: string): HTMLElement | null {
  for (const element of Array.from(root.children) as HTMLElement[]) {
    if (element.id === id) return element;
    const nested = findById(element, id);
    if (nested) return nested;
  }
  return null;
}

function findScreenScope(element: Element): string | null {
  let current: Element | null = element;
  while (current && !current.classList.contains("app-screen")) {
    current = current.parentElement;
  }
  return current ? (current as HTMLElement).dataset.renderScope ?? null : null;
}

function getPath(root: HTMLElement, target: HTMLElement): HTMLElement[] | null {
  const path: HTMLElement[] = [target];
  let current = target;
  while (current !== root) {
    const parent: HTMLElement | null = current.parentElement;
    if (!parent) return null;
    path.unshift(parent);
    current = parent;
  }
  return path;
}

function syncAttributes(current: HTMLElement, next: HTMLElement, preserveValue: boolean): void {
  const readAttributes = (element: HTMLElement): Array<[string, string]> => {
    const attributes = element.attributes as NamedNodeMap | Record<string, string>;
    return typeof attributes.length === "number"
      ? Array.from(attributes as NamedNodeMap, ({ name, value }) => [name, value])
      : Object.entries(attributes as Record<string, string>);
  };
  const nextAttributes = new Map(readAttributes(next));
  for (const [name] of readAttributes(current)) {
    if (!(preserveValue && name === "value") && !nextAttributes.has(name)) {
      current.removeAttribute(name);
    }
  }
  for (const [name, value] of nextAttributes) {
    if (!(preserveValue && name === "value") && current.getAttribute(name) !== value) {
      current.setAttribute(name, value);
    }
  }
  current.className = next.className;
  current.id = next.id;
  for (const property of [
    "type", "name", "placeholder", "autocomplete", "maxLength", "required",
    "disabled", "readOnly", "checked", "selectedIndex",
  ] as const) {
    if (property in next) {
      const value = (next as unknown as Record<string, unknown>)[property];
      if (property === "maxLength" && typeof value === "number" && value < 0) continue;
      (current as unknown as Record<string, unknown>)[property] = value;
    }
  }
}

function preserveTextEntryPath(
  current: HTMLElement,
  next: HTMLElement,
  currentPath: HTMLElement[],
  nextPath: HTMLElement[],
  depth = 0,
): void {
  const isTarget = depth === currentPath.length - 1;
  syncAttributes(current, next, isTarget);
  if (isTarget) return;

  const currentPathChild = currentPath[depth + 1];
  const nextPathChild = nextPath[depth + 1];
  const nextChildren = Array.from(next.children) as HTMLElement[];
  const nextPathIndex = nextChildren.indexOf(nextPathChild);

  // Keep the ancestor leading to the active input attached. Replace only its
  // siblings, so a live update cannot detach the focused control from the DOM.
  for (const child of Array.from(current.children)) {
    if (child !== currentPathChild) child.remove();
  }
  for (let index = 0; index < nextPathIndex; index += 1) {
    current.insertBefore(nextChildren[index], currentPathChild);
  }
  for (let index = nextPathIndex + 1; index < nextChildren.length; index += 1) {
    current.append(nextChildren[index]);
  }
  preserveTextEntryPath(
    currentPathChild,
    nextPathChild,
    currentPath,
    nextPath,
    depth + 1,
  );
}

function renderPreservingActiveTextEntry(root: HTMLElement, next: HTMLElement): boolean {
  const active = root.ownerDocument.activeElement;
  if (!isTextEntry(active) || !root.contains(active) || !active.id) return false;

  const candidate = findById(next, active.id);
  if (!isTextEntry(candidate) || candidate.type !== active.type) return false;
  const scope = findScreenScope(active);
  if (!scope || findScreenScope(candidate) !== scope) return false;

  const currentShell = root.firstElementChild as HTMLElement | null;
  if (!currentShell) return false;
  const currentPath = getPath(currentShell, active);
  const nextPath = getPath(next, candidate);
  if (
    !currentPath ||
    !nextPath ||
    currentPath.length !== nextPath.length ||
    currentPath.some((element, index) => element.tagName !== nextPath[index].tagName)
  ) {
    return false;
  }

  const selection = "selectionStart" in active && "selectionEnd" in active
    ? {
      start: active.selectionStart,
      end: active.selectionEnd,
      direction: active.selectionDirection,
    }
    : null;
  preserveTextEntryPath(currentShell, next, currentPath, nextPath);
  if (
    selection &&
    root.ownerDocument.activeElement === active &&
    typeof active.setSelectionRange === "function" &&
    selection.start !== null &&
    selection.end !== null
  ) {
    active.setSelectionRange(selection.start, selection.end, selection.direction ?? undefined);
  }
  return true;
}

export function renderApp(
  root: HTMLElement,
  state: AppState,
  actions: AppActions,
  fakeAnswerSubmission: FakeAnswerViewState,
  bruhWtfSubmission: BruhWtfViewState,
  authState: AuthViewState = {
    mode: "sign-in",
    email: "",
    password: "",
    passwordConfirmation: "",
    userEmail: null,
    isBusy: false,
    errorMessage: null,
    statusMessage: null,
    verificationRequired: false,
    resendAvailableAt: null,
    hasRecoverySession: false,
    configurationError: null,
    recoveryError: null,
    isAuthenticated: false,
  },
  socialState: SocialViewState = {
    profile: null,
    selectedProfile: null,
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    searchMode: "handle",
    searchQuery: "",
    searchResults: [],
    isLoading: false,
    isBusy: false,
    errorMessage: null,
    statusMessage: null,
    friendsTab: "friends",
    requestsTab: "incoming",
    notificationPopoverOpen: false,
    notifications: [],
    notificationsUnreadCount: 0,
    notificationsOffset: 0,
    notificationsHasMore: false,
    notificationsLoading: false,
    notificationsError: null,
    notificationActionBusyId: null,
  },
  chatState: RoomChatState = {
    expanded: false, messages: [], draft: "", messageCount: 0, historyLoaded: false,
    historyLoading: false, hasOlder: false, loadingOlder: false, cursor: null,
    sending: false, canSend: false, error: null, roomId: null,
  },
  chatActions: RoomChatActions = {
    onToggleExpanded() {}, onDraftChange() {}, onSendMessage() {}, onLoadOlder() {},
  },
): void {
  const authEnabled = authState.authEnabled !== false;
  const accountViews = new Set<AppView>([
    "auth-loading",
    "welcome",
    "email-auth",
    "profile",
    "friends",
    "public-profile",
    "achievements",
  ]);
  if (!authEnabled && accountViews.has(state.currentView)) {
    state.currentView = "home";
  }
  const previousDialog = root.querySelector<HTMLDialogElement>(".invitation-dialog");
  const previousLock = root.querySelector<HTMLButtonElement>(".room-lock");
  const previousChatList = root.querySelector<HTMLElement>(".room-chat-message-list");
  const previousChatScroll = previousChatList ? {
    top: Number(previousChatList.scrollTop) || 0,
    height: Number(previousChatList.scrollHeight) || 0,
    clientHeight: Number(previousChatList.clientHeight) || 0,
  } : null;
  const previousFilter = root.querySelector<HTMLDetailsElement>(".discovery-filter");
  const filterDraft = previousFilter?.open
    ? Array.from(previousFilter.querySelectorAll<HTMLInputElement>("input:checked"), input => input.value)
    : null;
  const previousFocus = root.ownerDocument.activeElement;
  const previousFocusKey =
    previousDialog && previousFocus && previousDialog.contains(previousFocus)
      ? previousFocus.getAttribute("data-invitation-focus")
      : null;
  const previousPlayerDialog = root.querySelector<HTMLDialogElement>(".player-detail-dialog");
  const previousPlayerFocus = root.ownerDocument.activeElement;
  const previousPlayerFocusKey =
    previousPlayerDialog && previousPlayerFocus && previousPlayerDialog.contains(previousPlayerFocus)
      ? previousPlayerFocus.getAttribute("data-player-detail-focus")
      : null;
  const shell = createElement("main", "app-shell");
  shell.append(createHeader(state, actions, authState, socialState));
  const screen =
    state.currentView === "auth-loading"
      ? renderAuthLoading()
      : state.currentView === "welcome"
        ? renderWelcome(state, actions, authState)
      : state.currentView === "email-auth"
        ? renderEmailAuthentication(actions, authState)
      : state.currentView === "restoring"
        ? renderSessionRestoring(state, actions)
      : state.currentView === "profile"
        ? renderProfileScreen(actions, socialState)
      : state.currentView === "friends"
        ? renderFriendsScreen(actions, socialState)
      : state.currentView === "public-profile"
        ? renderPublicProfileScreen(actions, socialState)
      : state.currentView === "achievements"
        ? renderAchievementsScreen(actions)
      : state.currentView === "starting"
      ? renderStarting(state)
      : state.currentView === "game"
        ? renderGame(state, actions, fakeAnswerSubmission, bruhWtfSubmission, authState, chatState, chatActions)
        : state.currentView === "lobby"
          ? renderLobby(state, actions, authState, socialState, chatState, chatActions)
          : state.currentView === "game-selection"
            ? renderGameSelection(state, actions)
          : state.currentView === "public-rooms"
            ? renderPublicRooms(state, actions, filterDraft)
            : renderHome(state, actions);
  screen.dataset.renderScope = getRenderScope(state);
  shell.append(screen);
  if (state.invitationFeedback && !state.isInvitationDialogOpen && !state.roomCodeCopied && state.currentView === "lobby") {
    shell.append(createFloatingNotification(state.invitationFeedback, "invitation-toast"));
  }
  if (state.kickFeedback && state.currentView === "lobby") {
    shell.append(createFloatingNotification(state.kickFeedback, "player-action-toast"));
  }
  if (
    state.connectionNotice &&
    state.roomCode &&
    ["lobby", "starting", "game"].includes(state.currentView)
  ) {
    shell.append(createConnectionNotification(state.connectionNotice));
  }
  if (state.resultsReminderSessionId) {
    const dialog = createElement("dialog", "results-reminder-dialog");
    dialog.setAttribute("aria-labelledby", "results-reminder-title");
    dialog.setAttribute("aria-describedby", "results-reminder-description");
    const title = createElement("h2", undefined, "Return to Lobby?");
    title.id = "results-reminder-title";
    const description = createElement("p", "results-reminder-description", "The host is waiting in the lobby.");
    description.id = "results-reminder-description";
    const heading = createElement("div", "results-reminder-heading");
    const iconBadge = createElement("span", "results-reminder-icon");
    iconBadge.append(createIcon("door"));
    heading.append(iconBadge, title);
    dialog.append(heading, description);
    const actionsPanel = createElement("div", "button-group results-reminder-actions");
    const waitButton = createElement("button", "secondary-button", "Wait");
    waitButton.type = "button";
    waitButton.disabled = state.isBusy;
    waitButton.addEventListener("click", actions.onDismissResultsReminder);
    const returnButton = createElement(
      "button",
      "primary-button",
      state.isBusy ? "Returning…" : "Yes",
    );
    returnButton.type = "button";
    returnButton.autofocus = true;
    returnButton.disabled = state.isBusy;
    returnButton.setAttribute("aria-busy", String(state.isBusy));
    returnButton.addEventListener("click", actions.onAcceptResultsReminder);
    actionsPanel.append(waitButton, returnButton);
    dialog.append(actionsPanel);
    const error = createErrorMessage(state.errorMessage);
    if (error) dialog.append(error);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (!state.isBusy) actions.onDismissResultsReminder();
    });
    dialog.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (!state.isBusy) actions.onDismissResultsReminder();
    });
    shell.append(dialog);
  }
  // Client invariant: same-scope updates must leave active text entry attached.
  // The shared renderer preserves that control without calling focus; phase,
  // round, session, and view changes use the normal replacement path.
  if (!renderPreservingActiveTextEntry(root, shell)) {
    root.replaceChildren(shell);
  }
  if (previousFocus?.classList.contains("choice-input") || previousFocus?.id?.startsWith("discovery-filter-")) {
    root.querySelector<HTMLInputElement>(`#${previousFocus.id}`)?.focus({ preventScroll: true });
  }
  if (state.lobbyConfirmation) {
    const focusId = previousFocus?.id === "kick-confirmation-submit" ? "kick-confirmation-submit" : "kick-confirmation-cancel";
    root.querySelector<HTMLButtonElement>(`#${focusId}`)?.focus({ preventScroll: true });
  }
  const nextLock = root.querySelector<HTMLButtonElement>(".room-lock");
  if (previousLock && nextLock) {
    if (previousFocus === previousLock) nextLock.focus({ preventScroll: true });
    if (previousLock.getAttribute("aria-pressed") !== nextLock.getAttribute("aria-pressed")) {
      nextLock.classList.add("lock-changed");
    }
  }
  if (previousFocus?.classList.contains("room-chat-toggle")) root.querySelector<HTMLButtonElement>(".room-chat-toggle")?.focus({ preventScroll: true });
  const nextChatList = root.querySelector<HTMLElement>(".room-chat-message-list");
  if (previousChatScroll && nextChatList) {
    const wasNearBottom = previousChatScroll.height - previousChatScroll.top - previousChatScroll.clientHeight <= 28;
    if (wasNearBottom) nextChatList.scrollTop = nextChatList.scrollHeight;
    else nextChatList.scrollTop = previousChatScroll.top;
  }
  if (!previousChatScroll && nextChatList) nextChatList.scrollTop = nextChatList.scrollHeight;
  const invitationDialog = root.querySelector<HTMLDialogElement>(".invitation-dialog");
  if (state.isInvitationDialogOpen && invitationDialog) {
    if (typeof invitationDialog.showModal === "function") {
      if (!invitationDialog.open) invitationDialog.showModal();
    } else {
      invitationDialog.setAttribute("open", "");
    }
    if (previousFocusKey) {
      invitationDialog
        .querySelector<HTMLButtonElement>(`[data-invitation-focus="${previousFocusKey}"]`)
        ?.focus();
    }
  }
  const playerDialog = root.querySelector<HTMLDialogElement>(".player-detail-dialog");
  if (state.selectedPlayerId && playerDialog) {
    playerDialog.setAttribute("aria-modal", "false");
    if (typeof playerDialog.show === "function") {
      if (!playerDialog.open) playerDialog.show();
    } else {
      playerDialog.setAttribute("open", "");
    }
    if (previousPlayerFocusKey) {
      playerDialog
        .querySelector<HTMLButtonElement>(`[data-player-detail-focus="${previousPlayerFocusKey}"]`)
        ?.focus();
    } else {
      playerDialog.querySelector<HTMLButtonElement>(".player-detail-close")?.focus();
    }
    positionPlayerDetailDialog(root);
  }
  if (!lobbyPopoverRoots.has(root)) {
    lobbyPopoverRoots.add(root);
    root.addEventListener("pointerdown", (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const notificationCenter = root.querySelector<HTMLDetailsElement>(".notification-center");
      if (notificationCenter?.open && !notificationCenter.contains(target)) {
        actions.onToggleNotifications();
      }
      const accountMenu = root.querySelector<HTMLDetailsElement>(".account-menu");
      if (accountMenu?.open && !accountMenu.contains(target)) {
        accountMenu.open = false;
      }
      const visibilityMenu = root.querySelector<HTMLDetailsElement>(".room-visibility-menu");
      if (visibilityMenu?.open && !visibilityMenu.contains(target)) {
        visibilityMenu.open = false;
      }
      const activeDialog = root.querySelector<HTMLDialogElement>(".player-detail-dialog");
      if (
        activeDialog?.open &&
        !activeDialog.contains(target) &&
        !target.closest(".player-card, .chat-player-trigger")
      ) {
        actions.onClosePlayerCard();
      }
    });
    root.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const notificationCenter = root.querySelector<HTMLDetailsElement>(".notification-center");
      if (notificationCenter?.open) {
        event.preventDefault();
        actions.onToggleNotifications();
        root.querySelector<HTMLElement>(".notification-trigger")?.focus();
        return;
      }
      const accountMenu = root.querySelector<HTMLDetailsElement>(".account-menu");
      if (!accountMenu?.open) return;
      event.preventDefault();
      accountMenu.open = false;
      accountMenu.querySelector<HTMLElement>(".account-menu-trigger")?.focus();
    });
    if (typeof window !== "undefined") {
      window.addEventListener("pointerdown", event => {
        const filter = root.querySelector<HTMLDetailsElement>(".discovery-filter");
        if (filter?.open && event.target instanceof Node && !filter.contains(event.target)) filter.open = false;
      }, true);
      window.addEventListener("resize", () => positionPlayerDetailDialog(root));
      window.addEventListener("scroll", () => positionPlayerDetailDialog(root), true);
      window.visualViewport?.addEventListener("resize", () => positionPlayerDetailDialog(root));
      window.visualViewport?.addEventListener("scroll", () => positionPlayerDetailDialog(root));
    }
  }
  positionPlayerDetailDialog(root);
  const resultsReminderDialog = root.querySelector<HTMLDialogElement>(".results-reminder-dialog");
  if (state.resultsReminderSessionId && resultsReminderDialog) {
    if (typeof resultsReminderDialog.showModal === "function") {
      if (!resultsReminderDialog.open) resultsReminderDialog.showModal();
    } else {
      resultsReminderDialog.setAttribute("open", "");
    }
  }

  function positionPlayerDetailDialog(root: HTMLElement): void {
    if (typeof window === "undefined") return;
    const dialog = root.querySelector<HTMLDialogElement>(".player-detail-dialog");
    if (!dialog?.open) return;
    const trigger = (state.playerCardAnchorId && document.getElementById(state.playerCardAnchorId)) || Array.from(root.querySelectorAll<HTMLButtonElement>(".player-card"))
      .find(({ dataset }) => dataset.playerId === dialog.dataset.playerId);
    if (!trigger) return;

    const viewport = window.visualViewport;
    const viewportLeft = viewport?.offsetLeft ?? 0;
    const viewportTop = viewport?.offsetTop ?? 0;
    const viewportWidth = viewport?.width ?? window.innerWidth;
    const viewportHeight = viewport?.height ?? window.innerHeight;
    const margin = 12;
    const gap = 8;
    dialog.style.maxHeight = `${Math.max(120, viewportHeight - margin * 2)}px`;
    dialog.style.maxWidth = `${Math.max(0, viewportWidth - margin * 2)}px`;

    const anchor = trigger.getBoundingClientRect();
    const card = dialog.getBoundingClientRect();
    const rightSpace = viewportLeft + viewportWidth - anchor.right - gap - margin;
    const leftSpace = anchor.left - viewportLeft - gap - margin;
    let left: number;
    if (rightSpace >= card.width) {
      left = anchor.right + gap;
    } else if (leftSpace >= card.width) {
      left = anchor.left - card.width - gap;
    } else {
      left = Math.max(viewportLeft + margin, Math.min(
        anchor.left,
        viewportLeft + viewportWidth - card.width - margin,
      ));
    }

    const below = anchor.bottom + gap;
    const above = anchor.top - card.height - gap;
    const maxTop = viewportTop + viewportHeight - card.height - margin;
    const preferredTop = below <= maxTop || above < viewportTop + margin ? below : above;
    const top = Math.max(viewportTop + margin, Math.min(preferredTop, maxTop));
    dialog.style.left = `${left}px`;
    dialog.style.top = `${top}px`;
  }
}
