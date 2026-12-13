import assert from "node:assert/strict";
import test from "node:test";
import {
  createInitialAppState,
  getConnectionNotice,
  HOME_TAGLINE,
  LANDING_TAGLINE,
  persistThemePreference,
  persistDiscoveryGames,
  readThemePreference,
  resolveThemePreference,
  roomLockFeedback,
  resolveAuthEntryView,
  resolveInitialAppView,
  THEME_STORAGE_KEY,
} from "../src/appState.ts";
import { validatePlayerName } from "../src/playerName.ts";
import { applyPublicJoinError, reconcilePublicRooms } from "../src/publicRoomState.ts";
import { resolveAuthFeatureFlag } from "../src/authFeatureFlag.ts";
import { shouldConnectSocket } from "../src/socketConfig.ts";
import { renderApp } from "../src/views.ts";
import { updateBruhSubmissionProgress } from "../src/games/bruhWtf.ts";
import {
  addRoomChatMessage,
  applyRoomChatHistoryPage,
  createInitialRoomChatState,
  renderRoomChat,
  prependRoomChatMessages,
  canSubmitRoomChatMessage,
  settleRoomChatSend,
  syncRoomChatComposer,
  updateRoomChatPanelMessages,
} from "../src/roomChat.ts";

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.parentElement = null;
    this.ownerDocument = globalThis.document;
    this.listeners = {};
    this.dataset = {};
    this.className = "";
    this.textContent = "";
    this.value = "";
    this.type = "text";
    this._maxLength = -1;
    this.selectionStart = 0;
    this.selectionEnd = 0;
    this.selectionDirection = "none";
    this.style = { width: "" };
    this.classList = {
      add: (...names) => { this.className = `${this.className} ${names.join(" ")}`.trim(); },
      contains: (name) => this.className.split(/\s+/u).includes(name),
    };
  }
  append(...children) {
    for (const child of children) {
      child.remove();
      child.parentElement = this;
      this.children.push(child);
    }
  }
  insertBefore(child, before) {
    child.remove();
    const index = this.children.indexOf(before);
    child.parentElement = this;
    this.children.splice(index < 0 ? this.children.length : index, 0, child);
    return child;
  }
  remove() {
    if (!this.parentElement) return;
    const index = this.parentElement.children.indexOf(this);
    if (index >= 0) this.parentElement.children.splice(index, 1);
    if (this.ownerDocument?.activeElement && this.contains(this.ownerDocument.activeElement)) {
      this.ownerDocument.activeElement = null;
    }
    this.parentElement = null;
  }
  replaceChildren(...children) {
    for (const child of [...this.children]) child.remove();
    this.append(...children);
  }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  removeAttribute(name) { delete this.attributes[name]; }
  focus() { this.ownerDocument.activeElement = this; }
  get maxLength() { return this._maxLength; }
  set maxLength(value) {
    if (value < 0) throw new RangeError("maxLength must not be negative");
    this._maxLength = value;
  }
  setSelectionRange(start, end, direction = "none") {
    this.selectionStart = start;
    this.selectionEnd = end;
    this.selectionDirection = direction;
  }
  dispatch(type, extra = {}) { return this.listeners[type]?.({ preventDefault() {}, stopPropagation() {}, ...extra }); }
  query(predicate) {
    if (predicate(this)) return this;
    for (const child of this.children) {
      const result = child.query(predicate);
      if (result) return result;
    }
    return null;
  }
  queryAll(predicate) {
    return [
      ...(predicate(this) ? [this] : []),
      ...this.children.flatMap((child) => child.queryAll(predicate)),
    ];
  }
  querySelector(selector) {
    const attributeMatch = selector.match(/^\[([^=]+)="([^"]+)"\]$/u);
    if (attributeMatch) {
      return this.query((element) => element.getAttribute(attributeMatch[1]) === attributeMatch[2]);
    }
    if (selector.startsWith("#")) {
      return this.query((element) => element.id === selector.slice(1));
    }
    if (selector.startsWith(".")) {
      return this.query((element) => element.classList.contains(selector.slice(1)));
    }
    return this.query((element) => element.tagName === selector.toLowerCase());
  }
  get firstElementChild() { return this.children[0] ?? null; }
  contains(node) { return node === this || this.children.some((child) => child.contains(node)); }
  get text() { return `${this.textContent}${this.children.map((child) => child.text).join("")}`; }
}

function withFakeDocument(callback) {
  const previousDocument = globalThis.document;
  globalThis.document = {
    activeElement: null,
    createElement: (tagName) => new FakeElement(tagName),
    createElementNS: (_namespace, tagName) => new FakeElement(tagName),
  };
  function restore() {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
  try {
    const result = callback();
    if (result instanceof Promise) return result.finally(restore);
  } catch (error) { restore(); throw error; }
  restore();
}

function createAnswerEntryState(gameId) {
  const state = createInitialAppState();
  state.currentView = "game";
  state.localPlayerId = "local";
  state.game = {
    roomCode: "ABCD",
    sessionId: "session-1",
    gameId,
    displayName: gameId,
    status: "active",
    players: [],
    state: gameId === "bruh-wtf"
      ? {
        phase: "answer-submission",
        currentRound: 1,
        totalRounds: 5,
        roundId: "round-1",
        prompt: "What would Alex do?",
        playerCount: 3,
        submissionCount: 0,
        submissionProgress: [
          { playerId: "local", name: "Alex", submitted: false },
          { playerId: "remote", name: "Sam", submitted: false },
          { playerId: "remote-2", name: "Riley", submitted: false },
        ],
      }
      : {
        phase: "answer-submission",
        currentRound: 1,
        totalRounds: 5,
        roundId: "round-1",
        prompt: { id: "prompt-1", text: "Complete this fact." },
        playerCount: 3,
        submissionCount: 0,
        submissionProgress: [
          { playerId: "local", name: "Alex", submitted: false },
          { playerId: "remote", name: "Sam", submitted: false },
          { playerId: "remote-2", name: "Riley", submitted: false },
        ],
      },
  };
  return state;
}

function createActions() {
  return new Proxy({}, { get: () => () => {} });
}

test("connection notices are emitted only for player connection transitions", () => {
  const previous = {
    status: "starting",
    players: [
      { id: "local", name: "Alex", isHost: true, isReady: true, isInGame: true },
      { id: "remote", name: "Sam", isHost: false, isReady: true, isInGame: true },
    ],
  };
  const disconnected = {
    ...previous,
    players: previous.players.map((player) =>
      player.id === "remote" ? { ...player, connected: false } : player
    ),
  };
  assert.equal(
    getConnectionNotice(previous, disconnected, "local"),
    "Sam disconnected. Their seat is reserved for 90 seconds.",
  );
  assert.equal(getConnectionNotice(disconnected, disconnected, "local"), null);
  assert.equal(
    getConnectionNotice(disconnected, previous, "local"),
    "Sam reconnected as a spectator until the next question.",
  );
  assert.equal(
    getConnectionNotice(previous, previous, "local"),
    null,
  );
});

test("connection notifications use a polite accessible live region", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "game";
    state.roomCode = "ABCD";
    state.connectionNotice = "Sam disconnected. Their seat is reserved for 90 seconds.";
    const root = new FakeElement("root");

    renderApp(root, state, createActions(), {}, {});

    const notification = root.query((element) => element.classList.contains("connection-toast"));
    assert.ok(notification);
    assert.equal(notification.getAttribute("role"), "status");
    assert.equal(notification.getAttribute("aria-live"), "polite");
    assert.match(notification.text, /Sam disconnected/u);
  });
});

test("authentication panel renders verification, recovery, OAuth, and signed-in states", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "email-auth";
    const root = new FakeElement("root");
    const authState = {
      mode: "sign-up",
      email: "player@example.com",
      password: "",
      passwordConfirmation: "",
      userEmail: null,
      isAuthenticated: true,
      isBusy: false,
      errorMessage: null,
      statusMessage: "Check your inbox for a verification link.",
      verificationRequired: true,
      resendAvailableAt: Date.now() + 10_000,
      hasRecoverySession: false,
      configurationError: null,
      recoveryError: null,
    };
    const render = () => renderApp(root, state, createActions(), {}, {}, authState);

    render();
    let panel = root.query((element) => element.classList.contains("auth-panel"));
    assert.ok(panel);
    assert.match(panel.text, /Create account/u);
    assert.match(panel.text, /Continue with Google/u);
    assert.match(panel.text, /Resend verification email/u);
    assert.ok(panel.query((element) => element.id === "auth-email"));

    authState.mode = "recovery";
    authState.userEmail = "player@example.com";
    authState.hasRecoverySession = true;
    render();
    panel = root.query((element) => element.classList.contains("auth-panel"));
    assert.match(panel.text, /Choose a new password/u);
    assert.ok(panel.query((element) => element.id === "auth-passwordConfirmation"));

    authState.mode = "sign-in";
    authState.userEmail = "player@example.com";
    render();
    panel = root.query((element) => element.classList.contains("auth-panel"));
    assert.equal(panel.query((element) => element.id === "auth-password").type, "password");
    assert.equal(panel.query((element) => element.id === "profile-display-name"), null);
    assert.equal(root.query((element) => element.classList.contains("auth-account-email")), null);
  });
});

test("welcome screen presents the three entry actions and exact tagline", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "welcome";
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });

    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});

    assert.equal(root.query((element) => element.classList.contains("welcome-tagline")).textContent, "Your friends. Your lies. Your problem.");
    assert.deepEqual(
      root.queryAll((element) => element.classList.contains("welcome-button")).map((button) => button.text),
      ["Continue with Google", "Continue with email", "Play as a guest"],
    );

    root.query((element) => element.classList.contains("welcome-google-button")).dispatch("click");
    root.query((element) => element.classList.contains("welcome-email-button")).dispatch("click");
    root.query((element) => element.classList.contains("guest-entry-button")).dispatch("click");
    assert.deepEqual(calls.map(([name]) => name), [
      "onAuthGoogle",
      "onOpenEmailAuth",
      "onPlayAsGuest",
    ]);
  });
});

test("session restoration announces progress and exposes an accessible retry after failure", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "restoring";
    state.connectionStatus = "connecting";
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });
    const root = new FakeElement("root");

    renderApp(root, state, actions, {}, {});
    assert.match(root.text, /Restoring your session/u);
    assert.match(root.text, /Reconnecting to your current room and game/u);
    assert.equal(root.query((element) => element.text === "Retry restoration"), null);

    state.connectionStatus = "connected";
    state.errorMessage = "Your room could not be restored right now.";
    renderApp(root, state, actions, {}, {});
    const alert = root.query((element) => element.getAttribute("role") === "alert");
    const retry = root.query((element) => element.text === "Retry restoration");
    assert.ok(alert);
    assert.equal(alert.textContent, state.errorMessage);
    assert.ok(retry);
    retry.dispatch("click");
    assert.equal(calls[0][0], "onRetrySessionRestore");

    state.connectionStatus = "disconnected";
    state.errorCode = "RECONNECT_EXHAUSTED";
    renderApp(root, state, actions, {}, {});
    root.query(element => element.text === "Reconnect").dispatch("click");
    assert.equal(calls[1][0], "onRetrySessionRestore");
    state.errorCode = "RECOVERY_STORAGE_UNAVAILABLE";
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query(element => element.text === "Reconnect"), null);
  });
});

test("auth feature flag strictly defaults to disabled and accepts explicit values", () => {
  assert.deepEqual(resolveAuthFeatureFlag(undefined), { enabled: false, error: null });
  assert.deepEqual(resolveAuthFeatureFlag("true"), { enabled: true, error: null });
  assert.deepEqual(resolveAuthFeatureFlag("false"), { enabled: false, error: null });
  assert.match(resolveAuthFeatureFlag("yes").error, /VITE_AUTH_ENABLED/u);
  assert.equal(shouldConnectSocket("http://localhost:3000", false, "partial Firebase config"), true);
  assert.equal(shouldConnectSocket("http://localhost:3000", true, "partial Firebase config"), false);
  assert.equal(shouldConnectSocket("http://localhost:3000", true, null), true);
});

test("disabled authentication routes directly to guest home without a welcome step", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "welcome";
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {}, {
      authEnabled: false,
      mode: "sign-in",
      email: "",
      password: "",
      passwordConfirmation: "",
      userEmail: null,
      isAuthenticated: false,
      isBusy: false,
      errorMessage: null,
      statusMessage: null,
      verificationRequired: false,
      resendAvailableAt: null,
      hasRecoverySession: false,
      configurationError: null,
      recoveryError: null,
    });

    assert.equal(state.currentView, "home");
    assert.ok(root.query((element) => element.classList.contains("home-screen")));
    assert.equal(root.query((element) => element.classList.contains("welcome-screen")), null);
    assert.equal(root.query((element) => element.textContent === "Play as a guest"), null);
    assert.equal(root.query((element) => element.textContent === "Appearance"), null);
    assert.equal(root.query((element) => element.textContent === "Profile"), null);
    assert.equal(root.query((element) => element.textContent === "Friends"), null);
  });
});

test("disabled account routes render the guest home instead of account screens", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "profile";
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {}, {
      authEnabled: false,
      mode: "sign-in",
      email: "",
      password: "",
      passwordConfirmation: "",
      userEmail: null,
      isAuthenticated: true,
      isBusy: false,
      errorMessage: null,
      statusMessage: null,
      verificationRequired: false,
      resendAvailableAt: null,
      hasRecoverySession: false,
      configurationError: null,
      recoveryError: null,
    });

    assert.equal(state.currentView, "home");
    assert.ok(root.query((element) => element.classList.contains("home-screen")));
    assert.equal(root.query((element) => element.classList.contains("profile-screen")), null);
    assert.equal(root.query((element) => element.textContent === "Achievements"), null);
  });
});

test("email authentication is separate and its back control returns to welcome", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "email-auth";
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    assert.ok(root.query((element) => element.classList.contains("auth-panel")));
    assert.equal(root.query((element) => element.classList.contains("welcome-screen")), null);
    root.query((element) => element.classList.contains("auth-back-button")).dispatch("click");
    assert.deepEqual(calls.map(([name]) => name), ["onBackToWelcome"]);
  });
});

test("account menu shows guest sign-in and authenticated profile navigation options", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "home";
    const root = new FakeElement("root");
    const calls = [];
    const actions = new Proxy({}, { get: (_target, name) => (...args) => calls.push([name, ...args]) });
    const render = (isAuthenticated) => renderApp(root, state, actions, {}, {}, {
      isAuthenticated,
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
    });
    render(false);
    assert.match(root.query((element) => element.classList.contains("account-menu-trigger")).text, /Guest/u);
    assert.deepEqual(
      root.queryAll((element) => element.classList.contains("account-menu-item")).map((item) => item.text),
      ["Sign in", "Light", "Dark", "System"],
    );
    assert.equal(root.query((element) => element.classList.contains("notification-center")), null);
    render(true);
    assert.deepEqual(
      root.queryAll((element) => element.classList.contains("account-menu-item")).map((item) => item.text),
      ["Profile", "Friends", "Achievements", "Light", "Dark", "System", "Sign out"],
    );
    assert.ok(root.query((element) => element.classList.contains("notification-center")));
    root.queryAll((element) => element.classList.contains("account-menu-item"))[0].dispatch("click");
    assert.deepEqual(calls, [["onNavigateAccount", "profile"]]);
    assert.equal(root.query((element) => element.classList.contains("header-account-button")), null);
  });
});

test("notification popover renders the three safe categories, unread count, and per-item actions", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "home";
    const root = new FakeElement("root");
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });
    const socialState = {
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
      notificationPopoverOpen: true,
      notifications: [
        {
          id: "notice-request",
          type: "friend_request",
          createdAt: "2026-10-26T10:00:00.000Z",
          readAt: null,
          actor: { displayName: "Sam", handle: "sam123" },
          requestId: "request-1",
          invitation: null,
        },
        {
          id: "notice-accepted",
          type: "accepted_friend_request",
          createdAt: "2026-10-26T09:00:00.000Z",
          readAt: "2026-10-26T09:30:00.000Z",
          actor: { displayName: "Riley", handle: "riley1" },
          requestId: "request-2",
          invitation: null,
        },
        {
          id: "notice-invite",
          type: "game_invitation",
          createdAt: "2026-10-26T08:00:00.000Z",
          readAt: null,
          actor: { displayName: "Taylor", handle: "taylor1" },
          requestId: null,
          invitation: {
            id: "invite-1",
            roomCode: "ABCD",
            expiresAt: "2099-10-27T08:00:00.000Z",
            status: "pending",
          },
        },
      ],
      notificationsUnreadCount: 2,
      notificationsOffset: 3,
      notificationsHasMore: true,
      notificationsLoading: false,
      notificationsError: null,
      notificationActionBusyId: null,
    };
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    const bell = root.query((element) => element.classList.contains("notification-trigger"));
    assert.ok(bell);
    assert.equal(bell.getAttribute("aria-expanded"), "true");
    assert.equal(bell.query((element) => element.classList.contains("notification-unread-badge")).textContent, "2");
    assert.match(root.text, /@sam123 sent you a friend request/u);
    assert.match(root.text, /@riley1 accepted your friend request/u);
    assert.match(root.text, /@taylor1 invited you to room ABCD/u);
    assert.ok(root.query((element) => element.textContent === "Review request"));
    assert.ok(root.query((element) => element.textContent === "View profile"));
    assert.ok(root.query((element) => element.textContent === "Join"));
    root.query((element) => element.textContent === "Review request").dispatch("click");
    root.query((element) => element.textContent === "Decline").dispatch("click");
    root.query((element) => element.textContent === "Mark read").dispatch("click");
    root.query((element) => element.textContent === "Show older").dispatch("click");
    assert.deepEqual(calls.map(([name]) => name).sort(), [
      "onDeclineGameInvitation",
      "onLoadMoreNotifications",
      "onMarkNotificationRead",
      "onNotificationAction",
    ].sort());
    assert.equal(calls.find(([name]) => name === "onMarkNotificationRead")[1], "notice-request");
    assert.equal(calls.find(([name]) => name === "onNotificationAction")[1].type, "friend_request");
  });
});

test("notification popover exposes loading, empty, error, retry, and keyboard dismissal states", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    const root = new FakeElement("root");
    const socialState = {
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
      notificationPopoverOpen: true,
      notifications: [],
      notificationsUnreadCount: 0,
      notificationsOffset: 0,
      notificationsHasMore: false,
      notificationsLoading: true,
      notificationsError: null,
      notificationActionBusyId: null,
    };
    let toggles = 0;
    const actions = {
      onToggleNotifications() {
        toggles += 1;
        socialState.notificationPopoverOpen = false;
        renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
      },
      onReloadNotifications() {},
    };
    const render = () => renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    render();
    assert.match(root.text, /Loading notifications…/u);
    socialState.notificationsLoading = false;
    render();
    assert.match(root.text, /You’re all caught up\./u);
    socialState.notificationsError = "Could not load.";
    render();
    assert.match(root.text, /Could not load\./u);
    assert.ok(root.query((element) => element.textContent === "Try again"));
    socialState.notificationsError = null;
    render();
    root.dispatch("keydown", { key: "Escape" });
    assert.equal(toggles, 1);
    assert.equal(socialState.notificationPopoverOpen, false);
    assert.equal(root.ownerDocument.activeElement.classList.contains("notification-trigger"), true);
    const guestRoot = new FakeElement("root");
    renderApp(guestRoot, state, actions, {}, {}, { isAuthenticated: false }, socialState);
    assert.equal(guestRoot.query((element) => element.classList.contains("notification-center")), null);
  });
});

test("profile, friends, public profile, and achievements screens expose safe empty/loading states", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    const root = new FakeElement("root");
    const actions = createActions();
    const socialState = {
      profile: null,
      selectedProfile: null,
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      searchMode: "handle",
      searchQuery: "",
      searchResults: [],
      isLoading: true,
      isBusy: false,
      errorMessage: null,
      statusMessage: null,
    };
    const render = (view) => {
      state.currentView = view;
      renderApp(root, state, actions, {}, {}, {
        isAuthenticated: true,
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
      }, socialState);
    };
    render("profile");
    assert.match(root.text, /Profile/u);
    assert.match(root.text, /Loading/u);
    render("friends");
    assert.match(root.text, /No friends yet\./u);
    socialState.friendsTab = "requests";
    render("friends");
    assert.match(root.text, /No incoming requests\./u);
    socialState.requestsTab = "outgoing";
    render("friends");
    assert.match(root.text, /No sent requests\./u);
    socialState.friendsTab = "find";
    socialState.requestsTab = "incoming";
    render("friends");
    assert.ok(root.query((element) => element.id === "player-search"));
    render("public-profile");
    assert.match(root.text, /Player/u);
    render("achievements");
    assert.match(root.text, /No achievements yet\./u);
    assert.ok(root.query((element) => element.classList.contains("theme-control")));
    assert.ok(root.query((element) => element.classList.contains("appearance-option")));
  });
});

test("public profiles show friendship state and only offer valid social actions", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "public-profile";
    const root = new FakeElement("root");
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });
    const socialState = {
      profile: { displayName: "Me", handle: "myhandle", handleChangeAvailableAt: null },
      selectedProfile: { displayName: "Sam", handle: "sam123" },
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
    };
    const render = () => renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);

    render();
    root.query((element) => element.textContent === "Add friend").dispatch("click");
    assert.deepEqual(calls.pop(), ["onSendFriendRequest", "sam123"]);
    socialState.outgoingRequests = [{ requestId: "out-1", displayName: "Sam", handle: "sam123" }];
    render();
    assert.match(root.text, /Request pending/u);
    assert.equal(root.query((element) => element.textContent === "Add friend"), null);
    socialState.outgoingRequests = [];
    socialState.incomingRequests = [{ requestId: "in-1", displayName: "Sam", handle: "sam123" }];
    render();
    assert.equal(root.query((element) => element.textContent === "Accept") !== null, true);
    assert.equal(root.query((element) => element.textContent === "Decline") !== null, true);
    root.query((element) => element.textContent === "Accept").dispatch("click");
    assert.deepEqual(calls.pop(), ["onRespondToFriendRequest", "in-1", "accept"]);
    socialState.incomingRequests = [];
    socialState.friends = [{ displayName: "Sam", handle: "sam123" }];
    render();
    assert.match(root.text, /Already friends/u);
    assert.equal(root.query((element) => element.textContent === "Add friend"), null);
  });
});

test("profile and friend-search controls dispatch their requested updates", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "profile";
    const root = new FakeElement("root");
    const calls = [];
    const socialState = {
      profile: { displayName: "Alex", handle: "alex123", handleChangeAvailableAt: null },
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
    };
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => {
        calls.push([name, ...args]);
        if (name === "onSearchModeChange") socialState.searchMode = args[0];
      },
    });
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    root.query((element) => element.id === "profile-display-name").value = "New Name";
    root.query((element) => element.textContent === "Save display name").dispatch("click");
    root.query((element) => element.id === "profile-handle").value = "newhandle";
    root.query((element) => element.textContent === "Change handle").dispatch("click");
    root.query((element) => element.classList.contains("copy-profile-handle")).dispatch("click");
    assert.deepEqual(calls.map(([name]) => name), [
      "onProfileDisplayNameChange",
      "onProfileHandleChange",
      "onCopyProfileHandle",
    ]);
    assert.deepEqual(calls.slice(0, 2), [
      ["onProfileDisplayNameChange", "New Name"],
      ["onProfileHandleChange", "newhandle"],
    ]);

    state.currentView = "friends";
    socialState.friendsTab = "find";
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    root.queryAll((element) => element.classList.contains("search-mode-button"))[1].dispatch("click");
    const query = root.query((element) => element.id === "player-search");
    query.value = "Jordan";
    root.query((element) => element.classList.contains("player-search-form")).dispatch("submit");
    assert.deepEqual(calls.slice(3).map(([name]) => name), [
      "onSearchModeChange",
      "onSearchProfiles",
    ]);
    assert.deepEqual(calls[3], ["onSearchModeChange", "displayName"]);
    assert.deepEqual(calls[4], ["onSearchProfiles", "displayName", "Jordan"]);
  });
});

test("auth entry resolution waits for restored sessions and protects unverified users", () => {
  assert.equal(resolveAuthEntryView({
    restored: false,
    hasUser: false,
    isAuthenticated: false,
    requiresEmailVerification: false,
  }), "auth-loading");
  assert.equal(resolveAuthEntryView({
    restored: true,
    hasUser: true,
    isAuthenticated: true,
    requiresEmailVerification: false,
  }), "home");
  assert.equal(resolveAuthEntryView({
    restored: true,
    hasUser: true,
    isAuthenticated: false,
    requiresEmailVerification: true,
  }), "email-auth");
  assert.equal(resolveAuthEntryView({
    restored: true,
    hasUser: false,
    isAuthenticated: false,
    requiresEmailVerification: false,
  }), "welcome");
});

test("initial guest startup opens home while authentication-enabled startup keeps its entry flow", () => {
  const initialAuthState = {
    restored: true,
    hasUser: false,
    isAuthenticated: false,
    requiresEmailVerification: false,
  };
  assert.equal(resolveInitialAppView(false, initialAuthState), "home");
  assert.equal(resolveInitialAppView(true, initialAuthState), "welcome");
  assert.equal(resolveInitialAppView(true, { ...initialAuthState, restored: false }), "auth-loading");
  assert.equal(resolveInitialAppView(true, {
    ...initialAuthState,
    hasUser: true,
    isAuthenticated: true,
  }), "home");
});

function createSubmissionView(gameId) {
  return gameId === "bruh-wtf"
    ? {
      currentPlayerId: "local", answerDraft: "", isSubmitting: false,
      submitError: null, selectedOptionId: null, isVoting: false,
      hasVoted: false, voteError: null, isContinuing: false,
      continueError: null, isHost: false, isReturningToLobby: false,
      returnToLobbyError: null,
    }
    : {
      currentPlayerId: "local", hasSubmitted: false, completionDraft: "",
      isSubmitting: false, submissionError: null, hasVoted: false,
      isVoting: false, selectedOptionId: null, voteError: null,
      isContinuing: false, continueError: null, isHost: false,
      isReturningToLobby: false, returnToLobbyError: null,
      isRoundFeedbackDismissed: true,
    };
}

test("Fact or Cap remembers typed drafts and closes the form immediately after acknowledgement", () => {
  withFakeDocument(() => {
    const state = createAnswerEntryState("fact-or-cap");
    const submission = createSubmissionView("fact-or-cap");
    submission.onDraftChange = (value) => { submission.completionDraft = value; };
    const root = new FakeElement("root");
    const render = () => renderApp(root, state, createActions(), submission, {});
    render();
    const field = root.query((element) => element.id === "fake-completion");
    field.value = "My bluff";
    field.dispatch("input");
    assert.equal(submission.completionDraft, "My bluff");
    submission.hasSubmitted = true;
    render();
    assert.equal(root.query((element) => element.id === "fake-completion"), null);
    assert.match(root.text, /Answer submitted/u);
  });
});

test("remote game updates preserve active answer inputs in both shared game flows", () => {
  for (const [gameId, inputId] of [
    ["fact-or-cap", "fake-completion"],
    ["fact-or-cap-anime", "fake-completion"],
    ["bruh-wtf", "bruh-answer"],
  ]) {
    withFakeDocument(() => {
      const state = createAnswerEntryState(gameId);
      const submission = createSubmissionView(gameId);
      const root = new FakeElement("root");
      const render = () => renderApp(
        root,
        state,
        createActions(),
        gameId === "bruh-wtf" ? {} : submission,
        gameId === "bruh-wtf" ? submission : {},
      );
      render();

      const input = root.query((element) => element.id === inputId);
      assert.ok(input);
      input.value = "unfinished answer";
      input.selectionStart = 7;
      input.selectionEnd = 7;
      globalThis.document.activeElement = input;

      for (let submittedCount = 1; submittedCount <= 2; submittedCount += 1) {
        const currentState = state.game.state;
        currentState.submissionCount = submittedCount;
        currentState.submissionProgress[submittedCount].submitted = true;
        if (gameId === "bruh-wtf") {
          assert.equal(updateBruhSubmissionProgress(root, currentState, "local"), true);
          assert.equal(root.querySelector(".submission-progress").textContent, `${submittedCount} of 3 answers submitted`);
          assert.equal(root.querySelector("#bruh-answer"), input);
        }
        state.connectionStatus = submittedCount === 1 ? "disconnected" : "connected";
        render();

        assert.equal(root.query((element) => element.id === inputId), input, `${gameId} after remote update ${submittedCount}`);
        assert.equal(globalThis.document.activeElement, input);
        assert.equal(input.value, "unfinished answer");
        assert.equal(input.selectionStart, 7);
        assert.equal(input.selectionEnd, 7);
      }

      // A local submission is a legitimate end to the entry session.
      state.game.state.submissionCount = 3;
      state.game.state.submissionProgress[0].submitted = true;
      state.game.state.submissionProgress[1].submitted = true;
      state.game.state.submissionProgress[2].submitted = true;
      render();
      assert.equal(root.query((element) => element.id === inputId), null);
      assert.equal(globalThis.document.activeElement, null);
    });
  }
});

test("an intentionally blurred text input is not refocused by a later render", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    const input = root.query((element) => element.id === "player-name");
    globalThis.document.activeElement = input;
    globalThis.document.activeElement = null;
    state.connectionStatus = "disconnected";
    renderApp(root, state, createActions(), {}, {});
    assert.notEqual(root.query((element) => element.id === "player-name"), input);
    assert.equal(globalThis.document.activeElement, null);
  });
});

test("a new game round starts a fresh answer-entry input", () => {
  withFakeDocument(() => {
    const state = createAnswerEntryState("fact-or-cap");
    const submission = createSubmissionView("fact-or-cap");
    const root = new FakeElement("root");
    const render = () => renderApp(root, state, createActions(), submission, {});
    render();
    const firstRoundInput = root.query((element) => element.id === "fake-completion");
    firstRoundInput.value = "answer from the previous round";
    globalThis.document.activeElement = firstRoundInput;

    state.game.state.roundId = "round-2";
    state.game.state.currentRound = 2;
    state.game.state.submissionCount = 0;
    state.game.state.submissionProgress.forEach((player) => { player.submitted = false; });
    submission.completionDraft = "";
    render();

    const secondRoundInput = root.query((element) => element.id === "fake-completion");
    assert.notEqual(secondRoundInput, firstRoundInput);
    assert.equal(secondRoundInput.value, "");
    assert.equal(globalThis.document.activeElement, null);
  });
});

test("guest home keeps original branding and room controls", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "home";
    state.connectionStatus = "connected";
    assert.equal(state.landingTagline, LANDING_TAGLINE);
    state.availableGames = [
      { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
    ];
    const calls = { create: 0, join: [], names: [] };
    const actions = {
      onPlayerNameChange(name) { state.playerName = name; state.errorMessage = null; state.errorCode = null; calls.names.push(name); },
      onCreateRoom() { calls.create += 1; },
      onJoinRoom(code) { calls.join.push(code); },
      onRoomCodeChange(code) { state.joinRoomCode = code.toUpperCase(); },
      onBrowsePublicRooms() { calls.browse = true; },
    };
    const root = new FakeElement("root");
    const render = () => renderApp(root, state, actions, {}, {}, {
      authEnabled: false,
      isAuthenticated: false,
      isBusy: false,
    });
    render();
    const nameInput = root.query((element) => element.id === "player-name");
    const codeInput = root.query((element) => element.id === "room-code");
    assert.equal(root.query((element) => element.classList.contains("landing-wordmark")).text, "SUSSED!");
    assert.equal(root.query((element) => element.classList.contains("landing-tagline")).textContent, HOME_TAGLINE);
    assert.equal(root.query((element) => element.classList.contains("welcome-screen")), null);
    assert.equal(root.query((element) => element.textContent === "Play as a guest"), null);
    assert.equal(root.query((element) => element.classList.contains("auth-panel")), null);
    assert.equal(root.query((element) => element.id === "profile-display-name"), null);
    assert.equal(root.query((element) => element.classList.contains("account-menu")), null);
    const themeToggle = root.query((element) => element.classList.contains("theme-control"));
    assert.equal(themeToggle.getAttribute("aria-label"), "Color theme");
    assert.ok(themeToggle.query((element) => element.classList.contains("icon-sun")));
    assert.ok(themeToggle.query((element) => element.classList.contains("icon-moon")));
    assert.equal(root.query((element) => element.textContent === "Appearance"), null);
    assert.equal(codeInput.placeholder, "CODE");
    assert.ok(root.query((element) => element.tagName === "button" && element.textContent === "Choose a game"));
    const actionCards = root.query((element) => element.className.includes("landing-actions")).children;
    assert.equal(actionCards.length, 3);
    assert.deepEqual(actionCards.map((card) => card.query((element) => element.tagName === "h2").text), [
      "Create a room", "Join with code", "Browse public roomsFind an open game and join the chaos.",
    ]);
    nameInput.value = "Alex";
    nameInput.dispatch("input");
    render();
    assert.equal(root.query((element) => element.id === "player-name").value, "Alex");
    root.query((element) => element.textContent === "Choose a game").dispatch("click");
    root.query((element) => element.id === "room-code").value = "ABCD";
    root.query((element) => element.textContent === "Join room").dispatch("click");
    root.query((element) => element.tagName === "button" && element.getAttribute("aria-labelledby") === "browse-public-title").dispatch("click");
    assert.equal(calls.create, 1);
    assert.deepEqual(calls.join, ["ABCD"]);
    assert.deepEqual(calls.names, ["Alex"]);
    assert.equal(calls.browse, true);
  });
});

test("invitation code is prefilled without automatically joining and remains editable", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.connectionStatus = "connected";
    state.joinRoomCode = "ZING";
    state.invitationMessage = "Invitation code ready. Enter your name, then join the room.";
    let joins = 0;
    const actions = {
      onRoomCodeChange(code) { state.joinRoomCode = code.toUpperCase(); },
      onJoinRoom() { joins += 1; },
    };
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.id === "room-code").value, "ZING");
    assert.equal(root.query((element) => element.className.includes("invitation-message")).attributes.role, "status");
    assert.equal(joins, 0);
    const code = root.query((element) => element.id === "room-code");
    code.value = "beam";
    code.dispatch("input");
    assert.equal(state.joinRoomCode, "BEAM");
    code.selectionStart = 2;
    code.selectionEnd = 2;
    globalThis.document.activeElement = code;
    state.errorMessage = "A room update arrived.";
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.id === "room-code"), code);
    assert.equal(globalThis.document.activeElement, code);
    assert.equal(code.value, "beam");
    assert.equal(code.selectionStart, 2);
    root.query((element) => element.textContent === "Join room").dispatch("click");
    assert.equal(joins, 1);
  });
});

test("malformed invitation information is announced and leaves manual joining available", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.connectionStatus = "connected";
    state.invitationMessage = "This invitation link has an invalid room code. You can enter a room code manually.";
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    assert.equal(root.query((element) => element.className.includes("invitation-message")).attributes.role, "alert");
    assert.ok(root.query((element) => element.id === "room-code"));
    assert.equal(root.query((element) => element.textContent === "Join room").disabled, false);
  });
});

test("lobby offers a room-code chip and invitation dialog while preserving host-only kick actions", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.localPlayerId = "host";
    state.lobby = {
      roomCode: "ZING", revision: 1, playerCount: 2, readinessStatus: "waiting-for-ready",
      status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 5,
      reminderSessionId: null,
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Game", minPlayers: 2, maxPlayers: 8 },
      availableGames: [],
      players: [
        { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
        { id: "guest", name: "Guest", isHost: false, isReady: false, isInGame: false },
      ],
    };
    const calls = [];
    const actions = new Proxy({}, { get: (_target, name) => (...args) => calls.push([name, ...args]) });
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    const roomCodeButton = root.query((element) => element.className.includes("room-code-chip"));
    assert.equal(roomCodeButton.getAttribute("aria-label"), "Copy room code ZING");
    assert.equal(roomCodeButton.children[0].textContent, "Room Code");
    assert.equal(roomCodeButton.children[1].className, "room-code-chip-row");
    assert.equal(roomCodeButton.children[1].children[0].textContent, "ZING");
    roomCodeButton.dispatch("click");
    const inviteButton = root.query((element) => element.className.includes("invite-friends-button"));
    assert.equal(inviteButton.className.includes("secondary-button"), true);
    assert.equal(inviteButton.children[0].tagName, "svg");
    inviteButton.dispatch("click");
    assert.equal(root.query((element) => element.textContent === "Copy invite link"), null);
    state.invitationUrl = "https://play.example/?code=ZING";
    state.isInvitationDialogOpen = true;
    renderApp(root, state, actions, {}, {});
    const invitationDialog = root.query((element) => element.className.includes("invitation-dialog"));
    assert.equal(invitationDialog.getAttribute("aria-labelledby"), "invitation-dialog-title");
    assert.equal(invitationDialog.getAttribute("open"), "");
    assert.match(invitationDialog.text, /https:\/\/play\.example\/\?code=ZING/u);
    assert.equal(invitationDialog.query((element) => element.textContent === "Copy link"), null);
    const inlineCopyButton = invitationDialog.query((element) => element.getAttribute("aria-label") === "Copy invitation link");
    assert.ok(inlineCopyButton);
    assert.equal(inlineCopyButton.className.includes("invitation-copy-button"), true);
    assert.equal(inlineCopyButton.getAttribute("data-invitation-focus"), "copy");
    assert.ok(invitationDialog.query((element) => element.className.includes("invitation-url-row")));
    inlineCopyButton.dispatch("click");
    assert.ok(calls.some(([name]) => name === "onCopyInvitationLink"));
    assert.ok(invitationDialog.query((element) => element.textContent === "Share invite"));
    assert.ok(invitationDialog.query((element) => element.textContent === "Show QR code"));
    const socialState = {
      profile: null,
      selectedProfile: null,
      friends: [{ displayName: "Sam", handle: "sam123" }],
      incomingRequests: [],
      outgoingRequests: [],
      searchMode: "handle",
      searchQuery: "",
      searchResults: [],
      isLoading: false,
      isBusy: false,
      errorMessage: null,
      statusMessage: null,
    };
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    const friendInvite = root.query((element) => element.className.includes("invitation-friend-share"));
    assert.equal(friendInvite.textContent, "Invite @sam123");
    friendInvite.dispatch("click");
    assert.ok(calls.some(([name, handle]) => name === "onInviteFriend" && handle === "sam123"));
    renderApp(root, state, actions, {}, {}, { authEnabled: false, isAuthenticated: false }, socialState);
    assert.ok(root.query((element) => element.className.includes("invitation-dialog")));
    assert.equal(root.query((element) => element.className.includes("invitation-friends")), null);
    assert.equal(root.query((element) => element.textContent === "Profile"), null);
    renderApp(root, state, actions, {}, {}, { isAuthenticated: false }, socialState);
    assert.match(root.text, /Sign in to choose a friend/u);
    socialState.errorMessage = "Social features are temporarily unavailable.";
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    assert.match(root.text, /Social features are temporarily unavailable/u);
    assert.match(root.text, /You can still share the room link/u);
    socialState.errorMessage = null;
    state.lobby.playerCount = state.lobby.maxPlayers;
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    assert.equal(root.query((element) => element.className.includes("invite-friends-button")).disabled, true);
    assert.match(root.text, /This room is full and cannot accept new players/u);
    assert.equal(root.query((element) => element.className.includes("invitation-copy-button")).disabled, true);
    state.lobby.playerCount = 2;
    renderApp(root, state, actions, {}, {}, { isAuthenticated: true }, socialState);
    invitationDialog.dispatch("cancel", { preventDefault() {} });
    assert.ok(calls.some(([name]) => name === "onCloseInvitationDialog"));
    state.invitationQrDataUrl = "data:image/png;base64,encoded";
    state.isInvitationQrVisible = true;
    renderApp(root, state, actions, {}, {});
    const qrImage = root.query((element) => element.tagName === "img");
    assert.equal(qrImage.src, "data:image/png;base64,encoded");
    assert.equal(qrImage.alt, "QR code for this room invitation link");
    state.isInvitationDialogOpen = false;
    renderApp(root, state, actions, {}, {});
    state.invitationFeedback = "Room code copied.";
    state.roomCodeCopied = true;
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.className.includes("invitation-toast")), null);
    assert.equal(
      root.query((element) => element.className.includes("room-code-chip")).children[1].children[1].children[0].attributes.d,
      "m5 12 4 4L19 6",
    );
    state.invitationFeedback = null;
    state.roomCodeCopied = false;
    renderApp(root, state, actions, {}, {});
    const guestKick = root.query((element) => element.getAttribute("aria-label") === "Remove Guest from room");
    assert.equal(guestKick, null);
    const guestCard = root.query((element) => element.className.includes("player-card") && element.dataset.playerId === "guest");
    assert.ok(guestCard);
    assert.equal(guestCard.tagName, "button");
    assert.equal(guestCard.getAttribute("aria-haspopup"), "dialog");
    assert.match(guestCard.text, /Guest/u);
    assert.match(guestCard.text, /Not ready/u);
    assert.match(guestCard.text, /GU/u);
    guestCard.dispatch("click");
    assert.ok(calls.some(([name]) => name === "onCopyRoomCode"));
    assert.ok(calls.some(([name]) => name === "onOpenInvitationDialog"));
    assert.ok(calls.some(([name, playerId]) => name === "onOpenPlayerCard" && playerId === "guest"));

    state.selectedPlayerId = "guest";
    renderApp(root, state, actions, {}, {});
    const playerDialog = root.query((element) => element.className.includes("player-detail-dialog"));
    assert.equal(playerDialog.getAttribute("aria-labelledby"), "player-detail-title");
    assert.doesNotMatch(playerDialog.text, /Report player|Report reason/u);
    assert.equal(playerDialog.query(node => node.getAttribute("aria-label") === "Report reason"), null);
    assert.equal(playerDialog.getAttribute("aria-modal"), "false");
    assert.equal(globalThis.document.activeElement.className, "player-detail-close");
    const makeHostButton = playerDialog.query((element) => element.getAttribute("aria-label") === "Make Guest host");
    assert.ok(makeHostButton);
    assert.equal(makeHostButton.query((element) => element.tagName === "svg").children[0].getAttribute("d"), "m2 8 5 4 5-8 5 8 5-4-2 12H4L2 8Zm2 15h16");
    assert.ok(playerDialog.query((element) => element.textContent === "Remove from room"));
    playerDialog.dispatch("keydown", { key: "Escape" });
    assert.ok(calls.some(([name]) => name === "onClosePlayerCard"));

    state.selectedPlayerId = "host";
    renderApp(root, state, actions, {}, {});
    const ownCard = root.query((element) => element.className.includes("player-detail-dialog"));
    assert.equal(globalThis.document.activeElement.className, "player-detail-close");
    assert.match(ownCard.text, /Host/u);
    assert.ok(ownCard.query((element) => element.textContent === "Host"));
    assert.equal(ownCard.query((element) => element.textContent === "Ready"), null);
    assert.equal(ownCard.query((element) => element.textContent === "Not ready"), null);
    assert.equal(ownCard.query((element) => element.textContent === "Make host"), null);
    assert.equal(ownCard.query((element) => element.textContent === "Remove from room"), null);

    state.selectedPlayerId = null;
    state.lobbyConfirmation = { kind: "transfer", playerId: "guest" };
    renderApp(root, state, actions, {}, {});
    const transferConfirmation = root.query((element) => element.className.includes("kick-confirmation"));
    assert.equal(transferConfirmation.query((element) => element.tagName === "h2").textContent, "Make Guest host?");
    assert.match(transferConfirmation.text, /gain control of this lobby/u);
    assert.ok(transferConfirmation.query((element) => element.textContent === "Transfer host"));
    assert.equal(transferConfirmation.query((element) => element.className.includes("destructive-button")), null);
    transferConfirmation.query((element) => element.textContent === "Transfer host").dispatch("click");
    assert.ok(calls.some(([name]) => name === "onConfirmLobbyAction"));
    state.lobby.players.find(({ id }) => id === "guest").isHost = true;
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.className.includes("kick-confirmation")), null);
    state.lobby.players.find(({ id }) => id === "guest").isHost = false;

    state.lobbyConfirmation = { kind: "kick", playerId: "guest" };
    renderApp(root, state, actions, {}, {});
    const removeConfirmation = root.query((element) => element.className.includes("kick-confirmation"));
    assert.equal(removeConfirmation.query((element) => element.tagName === "h2").textContent, "Remove Guest from the room?");
    assert.match(removeConfirmation.text, /can rejoin with the room code/u);
    assert.ok(removeConfirmation.query((element) => element.textContent === "Remove player"));
    removeConfirmation.query((element) => element.textContent === "Cancel").dispatch("click");
    removeConfirmation.dispatch("keydown", { key: "Escape" });
    removeConfirmation.query((element) => element.textContent === "Remove player").dispatch("click");
    assert.equal(calls.some(([name]) => name === "onCancelLobbyAction"), true);
    assert.equal(calls.some(([name]) => name === "onConfirmLobbyAction"), true);

    state.localPlayerId = "guest";
    state.lobbyConfirmation = null;
    state.selectedPlayerId = "host";
    renderApp(root, state, actions, {}, {});
    const guestViewCard = root.query((element) => element.className.includes("player-detail-dialog"));
    assert.ok(guestViewCard);
    assert.equal(guestViewCard.query((element) => element.textContent === "Make host"), null);
    assert.equal(guestViewCard.query((element) => element.textContent === "Remove from room"), null);
    state.selectedPlayerId = null;
    state.kickFeedback = "Guest is now the host.";
    renderApp(root, state, actions, {}, {});
    const notification = root.query((element) => element.className.includes("player-action-toast"));
    assert.equal(notification.text, "Guest is now the host.");
    assert.equal(notification.getAttribute("role"), "status");
    assert.equal(notification.getAttribute("aria-live"), "polite");
    assert.ok(notification.query((element) => element.className.includes("icon-check")));
  });
});

test("lobby and game screens identify players within their disconnect grace period", () => {
    withFakeDocument(() => {
      const state = createInitialAppState();
      state.connectionStatus = "connected";
      state.currentView = "lobby";
      state.localPlayerId = "host";
      state.lobby = {
        roomCode: "ZING", revision: 1, playerCount: 2, readinessStatus: "waiting-for-ready",
        status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 5,
        reminderSessionId: null,
        selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Game", minPlayers: 2, maxPlayers: 8 },
        availableGames: [],
        players: [
          { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
          { id: "offline", name: "Offline", isHost: false, isReady: true, isInGame: false, connected: false },
        ],
      };
      const root = new FakeElement("root");
      renderApp(root, state, createActions(), {}, {});
      assert.ok(root.query((element) => element.className.includes("room-chat")));
      const offlinePlayer = root.query((element) => element.dataset.playerId === "offline");
      assert.match(offlinePlayer.getAttribute("aria-label"), /disconnected/u);
      assert.equal(root.query((element) => element.className === "disconnected-badge").textContent, "Disconnected");

      state.currentView = "game";
      state.lobby = null;
      state.game = {
        roomCode: "ZING",
        sessionId: "session-1",
        gameId: "fact-or-cap",
        displayName: "Fact or Cap",
        status: "active",
        players: [{ id: "offline", name: "Offline", connected: false }],
        state: {
          phase: "answer-submission", currentRound: 1, totalRounds: 5, roundId: "active-round",
          prompt: { id: "prompt", text: "Question" }, playerCount: 1, submissionCount: 0,
          submissionProgress: [{ playerId: "offline", name: "Offline", submitted: false }],
        },
      };
      renderApp(root, state, createActions(), {}, {});
      assert.equal(root.query((element) => element.className === "game-disconnected-notice"), null);
      assert.equal(root.query((element) => element.className.includes("room-chat")), null);
    });
  });

test("authenticated players can search results participants without using their game IDs as identity", () => {
  withFakeDocument(() => {
      const state = createInitialAppState();
      state.currentView = "game";
      state.localPlayerId = "local";
      state.lobby = { roomCode: "ABCD", status: "starting", players: [{ id: "local", isInGame: false }] };
      state.game = {
        roomCode: "ABCD",
        sessionId: "session-1",
        gameId: "bruh-wtf",
        displayName: "Bruh wtf?",
        status: "finished",
        players: [],
        state: {
          phase: "results",
          currentRound: 1,
          totalRounds: 1,
          roundId: "round-1",
          prompt: "Prompt",
          playerCount: 2,
          results: {
            prompt: "Prompt",
            answers: [],
            roundScores: [],
            leaderboard: [
              { playerId: "local", name: "Me", score: 3, rank: 1 },
              { playerId: "other-socket-id", name: "Sam", score: 1, rank: 2 },
            ],
            activeLeaderboard: [
              { playerId: "local", name: "Me", score: 3, rank: 1 },
              { playerId: "other-socket-id", name: "Sam", score: 1, rank: 2 },
            ],
            winners: [{ playerId: "local", name: "Me" }],
          },
        },
      };
      const calls = [];
      const actions = new Proxy({}, {
        get: (_target, name) => (...args) => calls.push([name, ...args]),
      });
      const root = new FakeElement("root");
      renderApp(root, state, actions, {}, {}, { isAuthenticated: true });
      assert.ok(root.query((element) => element.className.includes("room-chat")));
      assert.equal(root.query((element) => element.textContent === "Find Me"), null);
      root.query((element) => element.textContent === "Find Sam").dispatch("click");
      assert.deepEqual(calls, [["onFindPlayerFromResults", "Sam"]]);
      state.lobby.status = "lobby";
      state.lobby.players[0].isInGame = true;
      renderApp(root, state, actions, {}, {}, { isAuthenticated: true });
      assert.ok(root.query((element) => element.className.includes("room-chat")));
  });
});

test("game selection is registry-driven and selecting a card does not create a room", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.connectionStatus = "connected";
    state.currentView = "game-selection";
    state.availableGames = [
      { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
      { id: "fact-or-cap-anime", displayName: "Fact or Cap Anime", description: "Anime facts.", minPlayers: 2, maxPlayers: 8 },
      { id: "future-game", displayName: "Future Game", description: "A registered future game.", minPlayers: 4, maxPlayers: 8 },
    ];
    const calls = { selected: [], created: [] };
    const actions = {
      onChooseGame(gameId) { state.pendingGameId = gameId; calls.selected.push(gameId); },
      onChooseRoomVisibility(visibility) { state.pendingRoomVisibility = visibility; calls.visibility = visibility; },
      onConfirmCreateRoom(gameId) { calls.created.push(gameId); },
      onBackToHome() {},
    };
    const root = new FakeElement("root");
    const render = () => renderApp(root, state, actions, {}, {});
    render();

    const cards = root.query((element) => element.className.includes("game-card-grid"));
    assert.equal(cards.children.length, 3);
    assert.deepEqual(cards.children.map((card) => card.dataset.gameId), [
      "fact-or-cap", "fact-or-cap-anime", "future-game",
    ]);
    assert.match(root.text, /Future Game/u);
    assert.match(root.text, /4–8 players/u);
    const create = root.query((element) => element.className.includes("create-selected-game"));
    assert.equal(create.disabled, true);
    assert.deepEqual(cards.children.map((card) => card.children[0].className), [
      "game-card-art game-art-fact-or-cap",
      "game-card-art game-art-fact-or-cap-anime",
      "game-card-art game-art-generic",
    ]);

    const animePlay = root.query((element) => element.tagName === "button" && element.textContent === "Select game" && element.parentElement.parentElement.dataset.gameId === "fact-or-cap-anime");
    animePlay.dispatch("click");
    assert.deepEqual(calls.selected, ["fact-or-cap-anime"]);
    assert.deepEqual(calls.created, []);
    state.pendingGameId = "fact-or-cap-anime";
    render();
    assert.equal(root.query((element) => element.className.includes("create-selected-game")).disabled, false);
    const privateVisibility = root.query((element) => element.id === "create-room-visibility-private");
    const publicVisibility = root.query((element) => element.id === "create-room-visibility-public");
    assert.equal(privateVisibility.checked, true);
    assert.equal(publicVisibility.checked, false);
    const publicVisibilityTitle = publicVisibility.parentElement.query((element) => element.className.includes("visibility-option-title"));
    assert.ok(publicVisibilityTitle);
    const publicIcon = publicVisibilityTitle.query((element) => element.className.includes("icon-globe"));
    assert.ok(publicIcon);
    assert.ok(publicIcon.classList.contains("room-visibility-icon-public"));
    assert.equal(publicIcon.getAttribute("aria-hidden"), "true");
    const privateVisibilityTitle = privateVisibility.parentElement.query((element) => element.className.includes("visibility-option-title"));
    const privateIcon = privateVisibilityTitle.query((element) => element.className.includes("icon-lock"));
    assert.ok(privateIcon);
    assert.ok(privateIcon.classList.contains("room-visibility-icon-private"));
    assert.equal(privateIcon.getAttribute("aria-hidden"), "true");
    privateVisibility.checked = false;
    publicVisibility.checked = true;
    publicVisibility.dispatch("change");
    assert.equal(calls.visibility, "public");
    render();
    assert.ok(root.query((element) => element.className.includes("icon-globe")).classList.contains("room-visibility-icon-public"));
    assert.ok(root.query((element) => element.className.includes("icon-lock")).classList.contains("room-visibility-icon-private"));
    root.query((element) => element.className.includes("create-selected-game")).dispatch("click");
    assert.deepEqual(calls.created, ["fact-or-cap-anime"]);
    Object.assign(state.availableGames[1], { category: "Bluffing", access: "premium", available: true, canSelect: false });
    render();
    assert.equal(root.query(element => element.className.includes("game-card-grid")).children.length, 3);
    assert.doesNotMatch(root.text, /Premium|Host access required/u);
    assert.equal(root.query(node => node.textContent === "Bluffing"), null);
    assert.equal(root.query(element => element.className.includes("create-selected-game")).disabled, true);
    state.availableGames[1].canSelect = true;
    render();
    assert.doesNotMatch(root.text, /You have host access/u);
    assert.equal(root.query(element => element.getAttribute("aria-label") === "All categories"), null);
  });
});

test("lobby game card shows authoritative metadata and only hosts can open game selection in both themes", () => {
  withFakeDocument(() => {
    for (const theme of ["dark", "light"]) {
      const state = createInitialAppState();
      state.theme = theme;
      state.currentView = "lobby";
      state.localPlayerId = "host";
      state.lobby = {
        roomCode: "ZING", revision: 2, playerCount: 2, readinessStatus: "waiting-for-ready",
        status: "lobby", visibility: "public", maxPlayers: 8, selectedGameId: "future-game", selectedRoundCount: 7,
        reminderSessionId: null,
        selectedGame: {
          id: "future-game",
          displayName: "Future Game",
          description: "A registered game with its own description.",
          minPlayers: 3,
          maxPlayers: 6,
        },
        availableGames: [
          { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
          { id: "future-game", displayName: "Future Game", description: "A registered game with its own description.", minPlayers: 3, maxPlayers: 6 },
        ],
        players: [
          { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
          { id: "guest", name: "Guest", isHost: false, isReady: true, isInGame: false },
        ],
      };
      const calls = [];
      const actions = new Proxy({}, { get: (_target, name) => (...args) => calls.push([name, ...args]) });
      const root = new FakeElement("root");
      renderApp(root, state, actions, {}, {});

      const card = root.query((element) => element.className.includes("selected-lobby-game"));
      assert.equal(card.dataset.gameId, "future-game");
      assert.equal(card.children[0].className.includes("game-card-art"), true);
      assert.equal(card.children[0].className, "game-card-art game-art-generic");
      assert.match(card.text, /A registered game with its own description\./u);
      assert.match(card.text, /3–6 players/u);
      assert.ok(root.query((element) => element.className.includes("lobby-room-code-panel")));
      const choose = root.query((element) => element.tagName === "button" && element.textContent === "Switch game");
      assert.ok(choose.classList.contains("primary-button"));
      assert.ok(choose.query((element) => element.className.includes("icon-switch")));
      choose.dispatch("click");
      assert.deepEqual(calls, [["onChooseAnotherGame"]]);

      state.localPlayerId = "guest";
      renderApp(root, state, actions, {}, {});
      assert.equal(root.query((element) => element.tagName === "button" && element.textContent === "Switch game"), null);
      assert.equal(root.query((element) => element.textContent === "Select game"), null);
    }
  });
});

test("lobby game selection uses registered cards and returns through the existing selection action", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.connectionStatus = "connected";
    state.currentView = "game-selection";
    state.localPlayerId = "host";
    state.roomCode = "ZING";
    state.lobby = {
      roomCode: "ZING", revision: 4, playerCount: 2, readinessStatus: "waiting-for-ready",
      status: "lobby", visibility: "public", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 7,
      reminderSessionId: null,
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
      availableGames: [
        { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
        { id: "future-game", displayName: "Future Game", description: "A registered future game.", minPlayers: 3, maxPlayers: 6 },
      ],
      players: [
        { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
        { id: "guest", name: "Guest", isHost: false, isReady: true, isInGame: false },
      ],
    };
    state.availableGames = state.lobby.availableGames;
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});

    assert.match(root.text, /Choose another game/u);
    assert.equal(root.query((element) => element.id === "create-room-visibility-public"), null);
    assert.equal(root.query((element) => element.className.includes("create-selected-game")), null);
    const cards = root.query((element) => element.className.includes("game-card-grid"));
    assert.deepEqual(cards.children.map((card) => card.dataset.gameId), ["fact-or-cap", "future-game"]);
    const futureGameButton = root.query((element) =>
      element.tagName === "button" &&
      element.textContent === "Select game" &&
      element.parentElement.parentElement.dataset.gameId === "future-game");
    assert.equal(futureGameButton.disabled, false);
    futureGameButton.dispatch("click");
    assert.deepEqual(calls, [["onChooseGame", "future-game"]]);

    state.localPlayerId = "guest";
    renderApp(root, state, actions, {}, {});
    const guestChoice = root.query((element) => element.textContent === "Select game");
    assert.ok(guestChoice.disabled);
    assert.equal(root.query((element) => element.tagName === "button" && element.textContent === "Choose another game"), null);
  });
});

test("room visibility uses accessible radio choices and remains read-only for guests", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.localPlayerId = "host";
    state.lobby = {
      roomCode: "ZING", revision: 2, playerCount: 2, readinessStatus: "waiting-for-ready",
      status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 5,
      reminderSessionId: "finished-session",
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
      availableGames: [],
      players: [
        { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
        { id: "guest", name: "Guest", isHost: false, isReady: false, isInGame: false },
      ],
    };
    const changes = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => changes.push([name, ...args]),
    });

    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});

    const visibilityMenu = root.query((element) => element.className.includes("room-visibility-menu"));
    const visibilityPill = visibilityMenu.query((element) => element.tagName === "summary");
    assert.equal(visibilityPill.getAttribute("aria-label"), "Room visibility: Private");
    assert.equal(visibilityPill.getAttribute("aria-haspopup"), "menu");
    assert.equal(visibilityPill.getAttribute("aria-expanded"), "false");
    assert.ok(visibilityPill.query((element) => element.className.includes("room-visibility-icon-private")));
    assert.equal(visibilityPill.query((element) => element.className.includes("room-visibility-icon-public")), null);
    const menu = visibilityMenu.query((element) => element.getAttribute("role") === "menu");
    const makePublic = menu.query((element) => element.getAttribute("role") === "menuitem");
    assert.equal(makePublic.textContent, "Make public");
    visibilityMenu.open = true;
    visibilityMenu.dispatch("toggle");
    assert.equal(visibilityPill.getAttribute("aria-expanded"), "true");
    makePublic.dispatch("click");
    assert.deepEqual(changes, [["onSetRoomVisibility", "public"]]);
    assert.equal(root.query((element) => element.getAttribute("aria-label") === "5 rounds").disabled, false);
    assert.ok(root.query((element) => element.className.includes("lobby-content-grid")));
    const headingBar = root.query((element) => element.className.includes("lobby-heading-bar"));
    assert.equal(headingBar.children[0].textContent, "Lobby");
    const rounds = root.query((element) => element.className.includes("round-selector"));
    assert.equal(rounds.parentElement.className, "lobby-settings-row");
    assert.equal(rounds.children[0].textContent, "Rounds");
    assert.equal(
      rounds.query((element) => element.className.includes("round-options")).children.map((button) => button.textContent).join(", "),
      "5, 7, 10",
    );
    assert.equal(root.query((element) => element.className.includes("lobby-settings-panel")), null);
    const hostActions = root.query((element) => element.className.includes("host-lobby-actions"));
    assert.deepEqual(hostActions.children.filter((element) => element.tagName === "button").map((button) => button.text), [
      "Start game", "Leave room", "Ask everyone to return to lobby",
    ]);
    headingBar.children[1].dispatch("click");
    assert.deepEqual(changes.at(-1), ["onModerate", "set-room-lock", { locked: true }]);
    state.lobby.locked = true;
    renderApp(root, state, actions, {}, {});
    assert.ok(root.query((element) => element.getAttribute("aria-label") === "Unlock room"));
    assert.equal(root.query(node => node.textContent === "Room locked · New players cannot join."), null);
    assert.equal(roomLockFeedback(true), "Room locked. New players cannot join.");
    assert.equal(roomLockFeedback(false), "Room unlocked. New players can join.");
    assert.equal(root.query((element) => element.className.includes("invite-friends-button")).disabled, true);
    const lobbyContent = hostActions.parentElement.querySelector(".lobby-content-grid");
    assert.ok(lobbyContent.querySelector(".player-list"));
    assert.ok(lobbyContent.querySelector(".room-chat"));
    assert.ok(hostActions.parentElement.children.indexOf(hostActions) >
      hostActions.parentElement.children.indexOf(lobbyContent));
    assert.equal(root.query((element) => element.className.includes("visibility-field")), null);

    state.localPlayerId = "guest";
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.getAttribute("aria-label") === "Unlock room"), null);
    assert.equal(root.query((element) => element.className.includes("room-visibility-menu")), null);
    assert.equal(root.query((element) => element.getAttribute("aria-label") === "Room visibility: Private").tagName, "span");
    assert.doesNotMatch(root.text, /Room visibility/u);
    assert.equal(root.query((element) => element.getAttribute("aria-label") === "5 rounds"), null);
    const readonlyRounds = root.query((element) => element.className.includes("readonly-setting-value"));
    assert.ok(readonlyRounds);
    assert.equal(readonlyRounds.textContent, "Number of rounds: 5");
    assert.equal(
      root.query((element) => element.className.includes("round-selector"))
        .children.some((element) => element.className.includes("field-label")),
      false,
    );
    assert.match(root.text, /Number of rounds: 5/u);
    assert.doesNotMatch(root.text, /Rounds\s+5 rounds/u);
    const guestActions = root.query((element) => element.className.includes("lobby-actions"));
    assert.deepEqual(guestActions.children.filter((element) => element.tagName === "button").map((button) => button.textContent), ["Ready", "Leave room"]);
    assert.equal(root.queryAll((element) => element.tagName === "button" && element.textContent === "Ready").length, 1);

    state.lobby.visibility = "public";
    state.localPlayerId = "host";
    renderApp(root, state, actions, {}, {});
    const publicMenu = root.query((element) => element.className.includes("room-visibility-menu"));
    assert.equal(publicMenu.query((element) => element.tagName === "summary").getAttribute("aria-label"), "Room visibility: Public");
    assert.ok(publicMenu.query((element) => element.className.includes("room-visibility-icon-public")));
    const makePrivate = publicMenu.query((element) => element.getAttribute("role") === "menuitem");
    assert.equal(makePrivate.textContent, "Make private");
    makePrivate.dispatch("click");
    assert.deepEqual(changes.at(-1), ["onSetRoomVisibility", "private"]);

    state.isBusy = true;
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.getAttribute("role") === "menuitem").disabled, true);
  });
});

test("player name validation matches the server length, trim, and control-character rules", () => {
  assert.equal(validatePlayerName("  Alex  "), null);
  assert.equal(validatePlayerName("a".repeat(20)), null);
  assert.match(validatePlayerName("   "), /1 and 20/u);
  assert.match(validatePlayerName("a".repeat(21)), /1 and 20/u);
  assert.match(validatePlayerName("Alex\n"), /1 and 20/u);
});

test("game selection provides in-flow name entry and keeps selected creation settings", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "game-selection";
    state.connectionStatus = "connected";
    state.pendingGameId = "fact-or-cap";
    state.playerName = "Alex";
    state.pendingRoomVisibility = "public";
    state.availableGames = [
      { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
    ];
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});

    const name = root.query((element) => element.id === "selection-player-name");
    assert.equal(name.value, "Alex");
    assert.equal(name.placeholder, "Your name");
    assert.equal(name.required, true);
    assert.equal(name.maxLength, -1);
    assert.equal(root.query((element) => element.id === "create-room-visibility-public").checked, true);
    assert.equal(root.query((element) => element.textContent === "Create room").disabled, false);
    const visibilityField = root.query((element) => element.className.includes("create-visibility-field"));
    assert.equal(visibilityField.children[0].tagName, "legend");
    assert.equal(visibilityField.children[0].textContent, "Room visibility");
    const visibilityOptions = visibilityField.query((element) => element.className.includes("visibility-options"));
    assert.equal(visibilityOptions.children.length, 2);
    assert.ok(visibilityOptions.children.every((option) => option.className.includes("visibility-option")));
    assert.equal(visibilityOptions.children[0].query((child) => child.tagName === "input").value, "public");
    assert.equal(visibilityOptions.children[1].query((child) => child.tagName === "input").value, "private");
    assert.ok(visibilityOptions.children[0].className.includes("selected"));
    assert.equal(visibilityOptions.children[1].className.includes("selected"), false);

    state.nameEntryError = "Enter a player name between 1 and 20 characters.";
    name.focus();
    assert.doesNotThrow(() => renderApp(root, state, createActions(), {}, {}));
    assert.equal(globalThis.document.activeElement, name);
    assert.equal(root.query((element) => element.id === "selection-player-name").getAttribute("aria-invalid"), "true");
    assert.match(root.text, /Enter a player name between 1 and 20 characters/u);
  });
});

test("game library retry follows connection state and preserves the creation selections", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "game-selection";
    state.libraryError = "The game library could not be loaded.";
    state.pendingRoomVisibility = "private";
    let attempts = 0;
    const actions = { ...createActions(), onRetryLibrary() { attempts++; } };
    const root = new FakeElement("root");
    const retry = () => root.query((element) => element.textContent === "Retry game library");
    renderApp(root, state, actions, {}, {});
    assert.equal(retry().disabled, true);
    state.connectionStatus = "connected";
    renderApp(root, state, actions, {}, {});
    assert.equal(retry().disabled, false);
    retry().dispatch("click");
    assert.equal(attempts, 1);
    assert.equal(root.query((element) => element.id === "create-room-visibility-private").checked, true);
  });
});

test("public-room name entry retains the selected room until the user continues", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "public-rooms";
    state.connectionStatus = "connected";
    state.pendingPublicRoomId = "public-room-1";
    state.publicRooms = [{
      roomId: "public-room-1",
      hostName: "Alex",
      gameId: "fact-or-cap",
      gameName: "Fact or Cap",
      gameDescription: "Bluff with facts.",
      playerCount: 2,
      maxPlayers: 8,
      status: "lobby",
    }];
    const calls = [];
    const actions = new Proxy({}, {
      get: (_target, name) => (...args) => calls.push([name, ...args]),
    });
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});

    const roomCard = root.query((element) => element.dataset.roomId === "public-room-1");
    assert.equal(roomCard.query((element) => element.textContent === "Alex's room").tagName, "h2");
    assert.equal(roomCard.query((element) => element.textContent === "Join").getAttribute("aria-expanded"), "true");
    assert.equal(root.query((element) => element.id === "public-room-player-name").required, true);
    root.query((element) => element.textContent === "Join room").dispatch("click");
    root.query((element) => element.textContent === "Cancel").dispatch("click");
    assert.deepEqual(calls.map(([action]) => action), [
      "onContinuePublicRoomJoin",
      "onCancelPublicRoomJoin",
    ]);
    assert.equal(state.pendingPublicRoomId, "public-room-1");
    state.isBusy = true;
    renderApp(root, state, actions, {}, {});
    assert.equal(root.querySelector("#public-room-player-name").disabled, true);
    assert.equal(root.querySelector(".public-room-continue-join").disabled, true);
    assert.equal(root.querySelector(".public-room-join").getAttribute("aria-expanded"), "true");
  });
});

test("lobby lists the authoritative host first with a crown and no host readiness badge", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.localPlayerId = "host";
    state.lobby = {
      roomCode: "ZING", revision: 2, playerCount: 3, readinessStatus: "waiting-for-ready",
      status: "lobby", visibility: "public", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 7,
      reminderSessionId: null,
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
      availableGames: [],
      players: [
        { id: "guest", name: "Guest Player", isHost: false, isReady: true, isInGame: false },
        { id: "host", name: "Host Player", isHost: true, isReady: false, isInGame: false },
        { id: "other", name: "Other Player", isHost: false, isReady: false, isInGame: false },
      ],
    };
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    const playerList = root.query((element) => element.className.includes("player-list"));
    const getPlayerId = (item) => item.children[0].dataset.playerId;
    assert.deepEqual(playerList.children.map(getPlayerId), ["host", "guest", "other"]);
    const hostRow = playerList.children[0].children[0];
    const guestRow = playerList.children[1].children[0];
    assert.ok(hostRow.query((element) => element.className.includes("host-crown-icon")));
    assert.equal(guestRow.query((element) => element.className.includes("host-crown-icon")), null);
    assert.equal(hostRow.query((element) => element.className.includes("ready-badge")), null);
    assert.equal(hostRow.query((element) => element.className.includes("not-ready-badge")), null);
    assert.ok(guestRow.query((element) => element.className.includes("ready-badge")));

    state.localPlayerId = "host";
    state.lobby.players[0].isHost = true;
    state.lobby.players[1].isHost = false;
    renderApp(root, state, createActions(), {}, {});
    const transferredList = root.query((element) => element.className.includes("player-list"));
    assert.deepEqual(transferredList.children.map(getPlayerId), ["guest", "host", "other"]);
    assert.ok(transferredList.children[0].query((element) => element.className.includes("host-crown-icon")));
    assert.equal(transferredList.children[1].query((element) => element.className.includes("host-crown-icon")), null);
    assert.equal(root.query((element) => element.id === "room-visibility-public"), null);
    assert.equal(root.query((element) => element.getAttribute("aria-label") === "Room visibility: Public").tagName, "span");
    assert.doesNotMatch(root.text, /Room visibility/u);
  });
});

test("lobby controls expose compact invitation and visibility hooks and hide unsupported rounds", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.localPlayerId = "host";
    state.roomCodeCopied = true;
    state.lobby = {
      roomCode: "ZING", revision: 2, playerCount: 2, readinessStatus: "waiting-for-ready",
      status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "future-game", selectedRoundCount: 5,
      reminderSessionId: null,
      selectedGame: {
        id: "future-game", displayName: "Future Game", description: "A future game.",
        minPlayers: 2, maxPlayers: 8, supportsRoundSelection: false,
      },
      availableGames: [],
      players: [
        { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
        { id: "guest", name: "Guest", isHost: false, isReady: true, isInGame: false },
      ],
    };
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    const roomCode = root.query((element) => element.className.includes("room-code-chip"));
    const invite = root.query((element) => element.className.includes("invite-friends-button"));
    assert.match(root.text, /Room CodeZING/u);
    assert.equal(roomCode.className.includes("room-code-chip"), true);
    assert.equal(invite.children[1].className, "invite-label-long");
    assert.equal(invite.children[2].className, "invite-label-short");
    assert.match(roomCode.getAttribute("aria-label"), /copied/u);
    assert.ok(invite.query((element) => element.tagName === "svg"));
    assert.equal(root.query((element) => element.className.includes("round-selector")), null);
    assert.equal(root.query((element) => element.className.includes("lobby-settings-panel")), null);
    assert.equal(root.query((element) => element.className.includes("lobby-heading-bar")).children.at(-1).className.includes("room-visibility-menu"), true);
    assert.doesNotMatch(root.text, /Discoverable while seats are open|Join with a room code/u);
    const changeGame = root.query((element) => element.textContent === "Switch game");
    assert.ok(changeGame.query((element) => element.className.includes("icon-switch")));
  });
});

test("public-room host names are rendered as text and long names remain available", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "public-rooms";
    state.publicRooms = [{
      roomId: "opaque-long-name-room",
      hostName: "<abcdefghijklmnopqr>",
      gameId: "fact-or-cap",
      gameName: "Fact or Cap",
      gameDescription: "Bluff with facts.",
      playerCount: 1,
      maxPlayers: 8,
      status: "lobby",
    }];
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    const title = root.query((element) => element.className.includes("public-room-room-name"));
    assert.equal(title.textContent, "<abcdefghijklmnopqr>'s room");
    assert.equal(root.query((element) => element.tagName === "img"), null);
  });
});

test("landing action label leads to game selection while joining and public-room browsing remain available", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.connectionStatus = "connected";
    state.availableGames = [
      { id: "fact-or-cap", displayName: "Fact or Cap", description: "Bluff with facts.", minPlayers: 2, maxPlayers: 8 },
    ];
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    assert.ok(root.query((element) => element.tagName === "button" && element.textContent === "Choose a game"));
    assert.ok(root.query((element) => element.id === "room-code"));
    assert.ok(root.query((element) => element.textContent === "Browse public rooms"));
  });
});

test("public room browser renders compact cards, accessible refresh, and a concise empty state", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "public-rooms";
    state.connectionStatus = "connected";
    state.isLoadingPublicRooms = true;
    const calls = [];
    const actions = {
      onRefreshPublicRooms() { calls.push("refresh"); },
      onBackFromPublicRooms() { calls.push("back"); },
      onJoinPublicRoom(roomId) { calls.push(roomId); },
    };
    const root = new FakeElement("root");
    const render = () => renderApp(root, state, actions, {}, {});
    render();
    assert.match(root.text, /Finding open rooms/u);
    const pendingRefresh = root.query((element) => element.className.includes("public-room-refresh"));
    assert.equal(pendingRefresh.disabled, true);
    assert.equal(pendingRefresh.getAttribute("aria-busy"), "true");
    assert.ok(pendingRefresh.query((element) => element.className.includes("public-room-refresh-icon")));

    state.isLoadingPublicRooms = false;
    render();
    assert.ok(root.query((element) => element.tagName === "h1" && element.textContent === "Find a table"));
    assert.match(root.text, /No open rooms yet/u);
    assert.equal(root.text.includes("Choose a game"), false);
    const refresh = root.query((element) => element.className.includes("public-room-refresh"));
    assert.equal(refresh.attributes["aria-label"], "Refresh public rooms");
    assert.equal(refresh.title, "Refresh public rooms");
    assert.equal(refresh.children[0].tagName, "svg");
    assert.equal(refresh.children[0].attributes["aria-hidden"], "true");
    const refreshPath = refresh.children[0].query((element) => element.tagName === "path");
    assert.match(refreshPath.attributes.d, /M21 2v6h-6/u);
    assert.match(refreshPath.attributes.d, /a9 9 0 1 1/u);
    assert.doesNotMatch(refreshPath.attributes.d, /M4 17/u);

    state.publicRooms = [{
      roomId: "opaque-public-id",
      hostName: "Alex",
      gameId: "fact-or-cap",
      gameName: "Fact or Cap",
      gameDescription: "Bluff with facts.",
      playerCount: 3,
      maxPlayers: 8,
      status: "lobby",
    }, {
      roomId: "opaque-anime-room",
      hostName: "James",
      gameId: "fact-or-cap-anime",
      gameName: "Fact or Cap (Anime)",
      gameDescription: "Anime facts.",
      playerCount: 1,
      maxPlayers: 8,
      status: "lobby",
    }, {
      roomId: "opaque-bruh-room",
      hostName: "Riley",
      gameId: "bruh-wtf",
      gameName: "Bruh wtf?",
      gameDescription: "Answer and vote.",
      playerCount: 2,
      maxPlayers: 8,
      status: "lobby",
    }, {
      roomId: "opaque-future-room",
      hostName: "Taylor",
      gameId: "future-game",
      gameName: "Future game",
      gameDescription: "More surprises.",
      playerCount: 3,
      maxPlayers: 8,
      status: "lobby",
    }];
    render();
    assert.match(root.text, /3\/8 players/u);
    assert.equal(root.text.includes("ABCD"), false);
    assert.equal(root.text.includes("Bluff with facts."), false);
    const publicCards = root.query((element) => element.className.includes("public-room-grid")).children;
    assert.ok(publicCards[0].query((element) => element.textContent === "Alex's room"));
    assert.ok(publicCards[0].query((element) => element.textContent === "Fact or Cap"));
    assert.ok(publicCards[0].query((element) => element.textContent === "3/8 players"));
    assert.ok(publicCards[0].query((element) => element.textContent === "Join"));
    assert.ok(publicCards[1].query((element) => element.textContent === "James' room"));
    const occupancy = publicCards[0].query((element) => element.getAttribute("role") === "progressbar");
    assert.equal(occupancy.getAttribute("aria-valuemin"), "0");
    assert.equal(occupancy.getAttribute("aria-valuemax"), "8");
    assert.equal(occupancy.getAttribute("aria-valuenow"), "3");
    assert.equal(occupancy.getAttribute("aria-valuetext"), "3 of 8 players");
    assert.equal(publicCards[0].query((element) => element.className.includes("public-room-occupancy-fill")).style.width, "37.5%");
    assert.deepEqual(publicCards.map((card) => card.children[0].className), [
      "game-card-art game-art-fact-or-cap",
      "game-card-art game-art-fact-or-cap-anime",
      "game-card-art game-art-bruh-wtf",
      "game-card-art game-art-generic",
    ]);
    assert.deepEqual(publicCards.map((card) => card.dataset.gameId), [
      "fact-or-cap", "fact-or-cap-anime", "bruh-wtf", "future-game",
    ]);
    assert.equal(root.text.includes("Anime facts."), false);
    for (const game of ["fact-or-cap", "fact-or-cap-anime", "bruh-wtf"]) {
      state.discoveryGames = [game];
      render();
      assert.deepEqual(root.query((element) => element.className.includes("public-room-grid")).children.map(card => card.dataset.gameId), [game]);
    }
    state.discoveryGames = [];
    render();
    assert.match(root.text, /No games selected/u);
    state.discoveryGames = ["fact-or-cap", "fact-or-cap-anime", "bruh-wtf"];
    const originalArtByRoom = new Map(publicCards.map((card) => [card.dataset.roomId, card.children[0].className]));
    state.publicRooms.reverse();
    render();
    const reorderedCards = root.query((element) => element.className.includes("public-room-grid")).children;
    assert.deepEqual(
      new Map(reorderedCards.map((card) => [card.dataset.roomId, card.children[0].className])),
      originalArtByRoom,
    );
    root.query((element) => element.dataset.roomId === "opaque-public-id")
      .query((element) => element.tagName === "button" && element.textContent === "Join")
      .dispatch("click");
    refresh.dispatch("click");
    root.query((element) => element.textContent === "Back").dispatch("click");
    assert.deepEqual(calls, ["opaque-public-id", "refresh", "back"]);

    state.publicRoomsError = "That room is full.";
    state.isLoadingPublicRooms = true;
    render();
    assert.equal(root.query((element) => element.className.includes("public-room-refresh")).disabled, true);
    state.isLoadingPublicRooms = false;
    render();
    assert.equal(root.query((element) => element.className.includes("public-room-refresh")).disabled, false);
    assert.equal(root.query((element) => element.attributes.role === "alert").textContent, "That room is full.");
    state.publicRooms = [];
    render();
    assert.equal(root.query((element) => element.className.includes("public-room-empty")), null);
  });
});

test("the game filter can be cleared after the last public room disappears", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "public-rooms";
    state.discoveryGames = ["bruh-wtf"];
    const actions = { onApplyDiscoveryGames(ids) { state.discoveryGames = ids; } };
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    assert.match(root.text, /No open rooms match your game filter/u);
    const controls = root.queryAll(element => element.type === "checkbox");
    assert.deepEqual(controls.map(option => option.checked), [false, false, true]);
    root.querySelector("#discovery-filter-clear").dispatch("click");
    assert.deepEqual(controls.map(option => option.checked), [true, true, true]);
    assert.deepEqual(state.discoveryGames, ["bruh-wtf"]);
    root.querySelector("#discovery-filter-apply").dispatch("click");
    renderApp(root, state, actions, {}, {});
    assert.match(root.text, /No open rooms yet/u);
  });
});

test("same-tab discovery preferences recover earlier selections, including an intentional empty filter", (t) => {
  const storage = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
    getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value),
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else delete globalThis.sessionStorage;
  });
  const read = () => createInitialAppState().discoveryGames;
  const all = ["fact-or-cap", "fact-or-cap-anime", "bruh-wtf"];
  assert.deepEqual(read(), all);
  storage.set("sussed-discovery-game", "fact-or-cap-anime");
  assert.deepEqual(read(), ["fact-or-cap-anime"]);
  for (const ids of [[], ["fact-or-cap", "bruh-wtf"], all]) {
    persistDiscoveryGames(ids);
    assert.deepEqual(read(), ids);
  }
  storage.set("sussed-discovery-game", "invalid");
  assert.deepEqual(read(), all);
});

for (const [code, message] of [
  ["PUBLIC_ROOM_NOT_FOUND", "That public room is no longer available."],
  ["ROOM_NOT_PUBLIC", "That room is no longer public."],
  ["ROOM_FULL", "That room is full."],
]) {
  test(`a ${code} acknowledgement clears the public join form and explains the unavailable room`, () => {
    const state = createInitialAppState();
    state.publicRooms = [{ roomId: "gone" }, { roomId: "other" }];
    state.pendingPublicRoomId = "gone";
    state.nameEntryError = "Old error";
    applyPublicJoinError(state, "gone", { code, message });
    assert.equal(state.pendingPublicRoomId, null);
    assert.equal(state.nameEntryError, null);
    assert.equal(state.publicRoomsError, `${message} Refresh the list or choose another room.`);
    assert.deepEqual(state.publicRooms, [{ roomId: "other" }]);
  });
}

test("a session rejection closes the public join form without removing the listing", () => {
  const state = createInitialAppState();
  state.pendingPublicRoomId = "room";
  state.publicRooms = [{ roomId: "room" }];
  applyPublicJoinError(state, "room", { code: "ALREADY_IN_ROOM", message: "You are already in a room." });
  assert.equal(state.pendingPublicRoomId, null);
  assert.equal(state.publicRoomsError, "You are already in a room.");
  assert.equal(state.nameEntryError, null);
  assert.equal(state.publicRooms.length, 1);
});

test("public-room selection is cleared when its room disappears or fills", () => {
  const state = createInitialAppState();
  const room = {
    roomId: "public-room-1",
    hostName: "Alex",
    gameId: "fact-or-cap",
    gameName: "Fact or Cap",
    gameDescription: "Bluff with facts.",
    playerCount: 2,
    maxPlayers: 8,
    status: "lobby",
  };
  state.pendingPublicRoomId = room.roomId;
  state.nameEntryError = "Enter a player name between 1 and 20 characters.";
  state.publicRooms = [room];
  assert.equal(reconcilePublicRooms(state, [{ ...room, playerCount: 3 }]), false);
  assert.equal(state.pendingPublicRoomId, room.roomId);
  assert.equal(state.nameEntryError !== null, true);

  assert.equal(reconcilePublicRooms(state, [{ ...room, playerCount: 8 }]), true);
  assert.equal(state.pendingPublicRoomId, null);
  assert.equal(state.nameEntryError, null);
  assert.match(state.publicRoomsError, /no longer available/u);
  assert.equal(state.publicRooms[0].playerCount, 8);

  state.pendingPublicRoomId = room.roomId;
  state.nameEntryError = "Enter your name.";
  assert.equal(reconcilePublicRooms(state, []), true);
  assert.equal(state.pendingPublicRoomId, null);
  assert.equal(state.nameEntryError, null);
  assert.deepEqual(state.publicRooms, []);
  applyPublicJoinError(state, room.roomId, { code: "DUPLICATE_PLAYER_NAME", message: "Duplicate name" });
  assert.equal(state.nameEntryError, null);
  assert.equal(state.pendingPublicRoomId, null);
  withFakeDocument(() => {
    state.currentView = "public-rooms";
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    assert.equal(root.query((element) => element.id === "public-room-player-name"), null);
    assert.match(root.text, /That room is no longer available/u);
  });
});

test("full public rooms remain visible but cannot be selected to join", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "public-rooms";
    state.publicRooms = [{
      roomId: "full-room",
      hostName: "Alex",
      gameId: "fact-or-cap",
      gameName: "Fact or Cap",
      gameDescription: "Bluff with facts.",
      playerCount: 8,
      maxPlayers: 8,
      status: "lobby",
    }];
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    const fullButton = root.query((element) => element.className.includes("public-room-join"));
    assert.equal(fullButton.textContent, "Full");
    assert.equal(fullButton.disabled, true);
    assert.equal(fullButton.getAttribute("aria-expanded"), "false");
  });
});

test("room-code copy feedback uses the copied control state without a duplicate toast", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.localPlayerId = "host";
    state.roomCodeCopied = true;
    state.invitationFeedback = "Room code copied.";
    state.lobby = {
      roomCode: "ZING", revision: 1, playerCount: 1, readinessStatus: "insufficient-players",
      status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 5,
      reminderSessionId: null,
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Game", minPlayers: 2, maxPlayers: 8 },
      availableGames: [],
      players: [{ id: "host", name: "Host", isHost: true, isReady: false, isInGame: false }],
    };
    const root = new FakeElement("root");
    renderApp(root, state, createActions(), {}, {});
    const roomCode = root.query((element) => element.className.includes("room-code-chip"));
    assert.equal(roomCode.attributes["aria-label"], "Room code ZING copied");
    assert.equal(roomCode.children[1].children[1].children[0].attributes.d, "m5 12 4 4L19 6");
    assert.equal(root.query((element) => element.className.includes("invitation-toast")), null);
  });
});

test("theme preference persists light, dark, and system choices in the account appearance menu", () => {
  const values = new Map();
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
  };
  assert.equal(readThemePreference(storage), "dark");
  values.set(THEME_STORAGE_KEY, "invalid");
  assert.equal(readThemePreference(storage), "dark");
  persistThemePreference("light", storage);
  assert.equal(readThemePreference(storage), "light");
  persistThemePreference("system", storage);
  assert.equal(readThemePreference(storage), "system");
  assert.equal(resolveThemePreference("system", "light"), "light");
  assert.equal(resolveThemePreference("system", "dark"), "dark");
  assert.equal(resolveThemePreference("light", "dark"), "light");
  assert.doesNotThrow(() => readThemePreference({ getItem() { throw new Error("storage blocked"); }, setItem() {} }));

  withFakeDocument(() => {
    const state = createInitialAppState();
    state.theme = "dark";
    const actions = {
      onSetThemePreference(theme) {
        state.theme = theme;
        persistThemePreference(theme, storage);
      },
    };
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    assert.ok(root.query((element) => element.className.includes("theme-control")));
    assert.equal(root.text.includes("Appearance"), false);
    const system = root.query((element) => element.classList.contains("appearance-option") && element.textContent === "System");
    assert.equal(system.attributes["aria-pressed"], "false");
    system.dispatch("click");
    assert.equal(state.theme, "system");
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.classList.contains("appearance-option") && element.textContent === "System").attributes["aria-pressed"], "true");
    assert.equal(readThemePreference(storage), "system");
  });
});

test("guest theme choices expose the active theme and apply explicit preferences", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "home";
    state.theme = "dark";
    const calls = [];
    const root = new FakeElement("root");
    const actions = {
      onSetThemePreference(theme) {
        calls.push(theme);
        state.theme = theme;
      },
    };
    const authState = { authEnabled: false, isAuthenticated: false };

    renderApp(root, state, actions, {}, {}, authState);
    const choice = theme => root.query(element => element.id === "header-theme-" + theme);
    assert.equal(choice("dark").checked, true);
    assert.equal(choice("light").checked, false);
    assert.equal(choice("light").getAttribute("aria-label"), "Light theme");
    choice("light").dispatch("click");
    assert.deepEqual(calls, ["light"]);
    renderApp(root, state, actions, {}, {}, authState);
    assert.equal(choice("light").checked, true);
    assert.equal(choice("dark").checked, false);
  });
});

test("results viewers remain marked in-game and can accept or dismiss host return reminders", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.connectionStatus = "connected";
    state.localPlayerId = "host";
    state.roomCode = "ABCD";
    state.lobby = {
      roomCode: "ABCD", revision: 3, playerCount: 1, readinessStatus: "insufficient-players",
      status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "fact-or-cap", selectedRoundCount: 5,
      reminderSessionId: "finished-session",
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Game", minPlayers: 2, maxPlayers: 8 },
      availableGames: [],
      players: [
        { id: "host", name: "Host", isHost: true, isReady: false, isInGame: false },
        { id: "viewer", name: "Viewer", isHost: false, isReady: false, isInGame: true },
      ],
    };
    const calls = [];
    const actions = new Proxy({}, { get: (_target, name) => () => calls.push(name) });
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    assert.match(root.text, /1 player in lobby/u);
    assert.match(root.text, /1 player in lobby \(8 max\)/u);
    const visibilityMenu = root.query((element) => element.className.includes("room-visibility-menu"));
    assert.equal(visibilityMenu.query((element) => element.tagName === "summary").getAttribute("aria-label"), "Room visibility: Private");
    assert.doesNotMatch(root.text, /Join with a room code/u);
    assert.match(root.text, /Viewer.*In-game/u);
    const hostCard = root.query((element) => element.className.includes("player-card") && element.text.includes("Host"));
    assert.equal(hostCard.querySelector(".player-name").textContent, "Host");
    const identity = hostCard.querySelector(".player-card-identity");
    assert.deepEqual(identity.children, [hostCard.querySelector(".player-name"), hostCard.querySelector(".host-crown-icon")]);
    assert.equal(hostCard.querySelector(".player-card-badges").text, "Host");
    assert.equal(hostCard.children.some((element) => element.textContent === "Ready" || element.textContent === "Not ready"), false);
    assert.equal(root.query((element) => element.tagName === "button" && element.textContent === "Ready"), null);
    const reminder = root.query((element) => element.className.includes("reminder-button"));
    assert.ok(reminder);
    reminder.dispatch("click");
    assert.equal(calls.includes("onAskResultsViewersToReturn"), true);

    state.isBusy = true;
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.className.includes("reminder-button")).disabled, true);
    state.isBusy = false;
    state.isSendingResultsReminder = true;
    renderApp(root, state, actions, {}, {});
    const sending = root.query((element) => element.className.includes("reminder-button"));
    assert.equal(sending.text, "Sending reminder…");
    assert.equal(sending.disabled, true);
    assert.equal(sending.attributes["aria-busy"], "true");
    state.isSendingResultsReminder = false;
    state.resultsReminderSentSessionId = "finished-session";
    renderApp(root, state, actions, {}, {});
    const sent = root.query((element) => element.className.includes("reminder-button"));
    assert.equal(sent.text, "Reminder sent");
    assert.equal(sent.disabled, false);
    assert.ok(sent.query((element) => element.className.includes("icon-check")));
    assert.equal(root.query((element) => element.className.includes("floating-notification")), null);
    sent.dispatch("click");
    assert.equal(calls.filter((name) => name === "onAskResultsViewersToReturn").length, 2);
    state.resultsReminderSentSessionId = null;
    renderApp(root, state, actions, {}, {});
    const reusableReminder = root.query((element) => element.className.includes("reminder-button"));
    assert.equal(reusableReminder.text, "Ask everyone to return to lobby");
    reusableReminder.dispatch("click");
    assert.equal(calls.filter((name) => name === "onAskResultsViewersToReturn").length, 3);

    state.lobby.playerCount = 2;
    state.lobby.readinessStatus = "ready";
    state.lobby.players[1].isInGame = false;
    state.lobby.players[1].isReady = true;
    renderApp(root, state, actions, {}, {});
    const start = root.query((element) => element.tagName === "button" && element.textContent === "Start game");
    assert.equal(start.disabled, false);
    assert.equal(root.query((element) => element.tagName === "button" && element.textContent === "Ready"), null);

    state.localPlayerId = "viewer";
    state.resultsReminderSentSessionId = null;
    state.lobby.players[1].isReady = false;
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.id === "room-visibility-private"), null);
    assert.equal(root.query((element) => element.getAttribute("aria-label") === "Room visibility: Private").tagName, "span");
    assert.doesNotMatch(root.text, /Room visibility/u);
    assert.equal(root.query((element) => element.tagName === "button" && element.textContent === "Ready").disabled, false);
    state.lobby.players[1].isInGame = true;
    state.lobby.playerCount = 1;
    state.lobby.readinessStatus = "insufficient-players";
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.tagName === "button" && element.textContent === "Ready").disabled, true);
    assert.equal(root.query((element) => element.className.includes("reminder-button")), null);

    state.currentView = "game";
    state.resultsReminderSessionId = "finished-session";
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.id === "room-chat-draft"), null);
    assert.match(root.text, /The host is waiting in the lobby\./u);
    assert.match(root.text, /Return to Lobby\?/u);
    const reminderDialog = root.query((element) => element.className.includes("results-reminder-dialog"));
    assert.equal(reminderDialog.tagName, "dialog");
    assert.equal(reminderDialog.getAttribute("aria-labelledby"), "results-reminder-title");
    assert.equal(reminderDialog.getAttribute("aria-describedby"), "results-reminder-description");
    assert.equal(reminderDialog.getAttribute("open"), "");
    assert.ok(reminderDialog.query((element) => element.className.includes("icon-door")));
    assert.equal(reminderDialog.query((element) => element.tagName === "h2").textContent, "Return to Lobby?");
    assert.equal(reminderDialog.query((element) => element.textContent === "Yes").textContent, "Yes");
    assert.ok(reminderDialog.query((element) => element.className.includes("results-reminder-actions")));
    reminderDialog.dispatch("keydown", { key: "Escape", preventDefault() {} });
    reminderDialog.dispatch("cancel", { preventDefault() {} });
    root.query((element) => element.textContent === "Wait").dispatch("click");
    root.query((element) => element.textContent === "Yes").dispatch("click");
    assert.equal(calls.includes("onDismissResultsReminder"), true);
    assert.equal(calls.includes("onAcceptResultsReminder"), true);

    state.isBusy = true;
    state.errorMessage = "The server did not respond.";
    renderApp(root, state, actions, {}, {});
    const pendingDialog = root.query((element) => element.className.includes("results-reminder-dialog"));
    assert.equal(pendingDialog.query((element) => element.textContent === "Wait").disabled, true);
    assert.equal(pendingDialog.query((element) => element.textContent === "Returning…").disabled, true);
    assert.equal(pendingDialog.query((element) => element.attributes.role === "alert").textContent, state.errorMessage);
    const dismissCallsBeforePendingEscape = calls.filter(([name]) => name === "onDismissResultsReminder").length;
    pendingDialog.dispatch("keydown", { key: "Escape", preventDefault() {} });
    pendingDialog.dispatch("cancel", { preventDefault() {} });
    assert.equal(
      calls.filter(([name]) => name === "onDismissResultsReminder").length,
      dismissCallsBeforePendingEscape,
    );
  });
});

test("duplicate-name feedback is shown by the name field and can be cleared for retry", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.connectionStatus = "connected";
    state.playerName = "Alex";
    state.errorCode = "DUPLICATE_PLAYER_NAME";
    state.errorMessage = "That name is already used in this room. Choose another name.";
    const actions = {
      onPlayerNameChange(name) { state.playerName = name; state.errorMessage = null; state.errorCode = null; },
      onCreateRoom() {},
      onJoinRoom() {},
    };
    const root = new FakeElement("root");
    renderApp(root, state, actions, {}, {});
    const error = root.query((element) => element.className.includes("duplicate-name-error"));
    assert.equal(error.textContent, state.errorMessage);
    assert.equal(error.attributes.role, "alert");
    assert.equal(root.query((element) => element.tagName === "input" && element.id === "player-name").value, "Alex");

    const editedName = root.query((element) => element.id === "player-name");
    editedName.value = "Alex Two";
    editedName.dispatch("input");
    assert.equal(state.playerName, "Alex Two");
    assert.equal(state.errorCode, null);
    renderApp(root, state, actions, {}, {});
    assert.equal(root.query((element) => element.className.includes("duplicate-name-error")), null);
  });
});

test("room chat retains scrollable collapsed history, exposes expansion and keeps its composer available", () => {
  withFakeDocument(() => {
    const state = createInitialRoomChatState();
    state.canSend = true;
    state.messages = Array.from({ length: 60 }, (_, index) => ({
      id: String(index), type: "player", senderName: `Player ${index}`, text: `Message ${index}`,
      createdAt: "2026-11-20T12:00:00Z",
    }));
    let sent = null;
    const actions = {
      onToggleExpanded() { state.expanded = !state.expanded; },
      onDraftChange(draft) { state.draft = draft; },
      onSendMessage(text) { sent = text; },
      onLoadOlder() {},
    };
    let panel = renderRoomChat(state, actions);
    assert.equal(panel.queryAll((node) => node.className === "room-chat-message").length, 60);
    assert.ok(panel.query(node => node.getAttribute("aria-label") === "Send room chat message"));
    assert.ok(panel.query((node) => node.className === "room-chat-composer"));
    const toggle = panel.query((node) => node.className === "room-chat-toggle");
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    toggle.dispatch("click");
    panel = renderRoomChat(state, actions);
    assert.equal(panel.queryAll((node) => node.className === "room-chat-message").length, 60);
    state.loadingOlder = true;
    applyRoomChatHistoryPage(state, {
      messages: [{ ...state.messages[0], id: "earlier", text: "<script>example</script>" }],
      totalCount: 61, cursor: "earlier", hasMore: false,
    });
    panel = renderRoomChat(state, actions);
    assert.equal(panel.queryAll((node) => node.className === "room-chat-message").length, 61);
    const earlier = panel.query((node) => node.dataset.messageId === "earlier");
    assert.equal(earlier.query(node => node.className === "room-chat-message-text").textContent, "<script>example</script>");
    assert.equal(earlier.query(node => node.tagName === "script"), null);
    assert.equal(panel.query((node) => node.className === "room-chat-toggle").getAttribute("aria-expanded"), "true");
    assert.ok(panel.query((node) => node.className === "room-chat-composer"));
    const input = panel.query((node) => node.id === "room-chat-draft");
    assert.equal(input.maxLength, 200);
    input.value = "Hello 🙂";
    input.dispatch("input");
    assert.equal(state.draft, "Hello 🙂");
    assert.equal(panel.query((node) => node.className.split(/\s+/u).includes("room-chat-send")).disabled, false);
    panel.query((node) => node.className === "room-chat-composer").dispatch("submit");
    assert.equal(sent, "Hello 🙂");
    input.value = " ";
    input.dispatch("input");
    assert.equal(panel.query((node) => node.className.split(/\s+/u).includes("room-chat-send")).disabled, true);
    assert.equal(canSubmitRoomChatMessage({ ...state, draft: "  " }), false);
    assert.equal(canSubmitRoomChatMessage({ ...state, draft: "x".repeat(201) }), false);
    assert.equal(canSubmitRoomChatMessage({ ...state, canSend: false }), false);
  });
});

test("unread counts track unique incoming player messages while reading older history", () => {
  withFakeDocument(() => {
    const state = createInitialRoomChatState();
    const message = { id: "1", type: "player", senderName: "Sam", senderId: "sam", text: "Hi", createdAt: "2026-11-20T10:00:00Z" };
    addRoomChatMessage(state, message, true, "me");
    addRoomChatMessage(state, message, true, "me");
    addRoomChatMessage(state, { ...message, id: "2", senderId: "me" }, true, "me");
    addRoomChatMessage(state, { ...message, id: "3", type: "system" }, true, "me");
    addRoomChatMessage(state, { ...message, id: "4" }, false, "me");
    applyRoomChatHistoryPage(state, { messages: [message], cursor: "1", hasMore: false, totalCount: 4 });
    const panel = renderRoomChat(state, {});
    const indicator = panel.querySelector(".chat-unread");
    assert.equal(indicator.parentElement, panel.querySelector(".room-chat-message-list").parentElement);
    assert.equal(indicator.textContent, "1 new message");
    indicator.dispatch("click");
    assert.equal(indicator.hidden, true);
    assert.equal(state.unread, 0);
  });
});

test("room chat older-message insertion preserves the visible scroll anchor", () => {
  const list = {
    children: [{ id: "newest" }], scrollTop: 40, scrollHeight: 100,
    get firstElementChild() { return this.children[0] ?? null; },
    insertBefore(node, before) {
      const index = this.children.indexOf(before);
      this.children.splice(index < 0 ? this.children.length : index, 0, node);
      this.scrollHeight += 30;
    },
  };
  prependRoomChatMessages(list, [{ id: "older-a" }, { id: "older-b" }]);
  assert.deepEqual(list.children.map(({ id }) => id), ["older-a", "older-b", "newest"]);
  assert.equal(list.scrollTop, 100);
});

test("reaction picker opens from a button, offers more emoji and renders the viewer's grouped selection", async () => {
  await withFakeDocument(async () => {
    document.documentElement = { clientWidth: 360, clientHeight: 800 };
    const create = document.createElement;
    document.createElement = tag => {
      const node = create(tag);
      node.getBoundingClientRect = () => ({ top: 50, bottom: 80, right: 200, width: 200, height: 44 });
      if (tag === "dialog") {
        node.showModal = () => { node.open = true; };
        node.close = () => node.dispatch("close");
        node.prepend = (...items) => items.reverse().forEach(item => node.insertBefore(item, node.firstElementChild));
      }
      return node;
    };
    const state = createInitialRoomChatState();
    state.messages = [{ id: "1", type: "player", senderName: "Sam", text: "Hi", createdAt: "2026-11-20T10:00:00Z",
      reactions: [{ emoji: "🔥", count: 1 }, { emoji: "😂", count: 12 }, { emoji: "❤️", count: 123 }], reactionVersion: 2, myReaction: "🔥" }];
    let selected;
    const panel = renderRoomChat(state, { onReact(message, emoji) { selected = [message.id, emoji]; } });
    const row = panel.querySelector(".room-chat-message");
    row.isConnected = true;
    const chips = row.queryAll(node => node.className === "reaction-chip");
    assert.deepEqual(chips.map(chip => chip.getAttribute("aria-pressed")), ["true", "false", "false"]);
    assert.deepEqual(chips.map(chip => chip.querySelector(".reaction-count")?.textContent), [undefined, "12", "123"]);
    chips[1].dispatch("click");
    assert.deepEqual(selected, ["1", "😂"]);
    row.querySelector(".reaction-trigger").dispatch("click");
    const dialog = row.querySelector("dialog");
    assert.ok(dialog.open);
    for (const emoji of ["👍", "❤️", "😂", "😮", "😭", "🔥"]) assert.ok(dialog.query(node => node.textContent === emoji));
    assert.equal(dialog.query(node => node.textContent === "More" || node.textContent === "Close"), null);
    await dialog.query(node => node.getAttribute("aria-label") === "Browse all emoji").dispatch("click");
    const input = dialog.querySelector("input");
    const activityTab = dialog.query(node => node.getAttribute("aria-label") === "Activities");
    assert.equal(activityTab.textContent, "");
    activityTab.dispatch("click");
    assert.equal(activityTab.getAttribute("aria-pressed"), "true");
    assert.equal(dialog.query(node => node.getAttribute("aria-label") === "Recently Used"), null);
    const scroller = dialog.querySelector(".emoji-scroll");
    scroller.children[0].children.forEach((section, index) => { section.offsetTop = 8 + index * 100; });
    scroller.scrollTop = 0;
    scroller.dispatch("scroll");
    assert.equal(dialog.query(node => node.getAttribute("aria-label") === "Smileys & People").getAttribute("aria-pressed"), "true");
    activityTab.dispatch("click");
    const previousTop = scroller.scrollTop;
    input.value = "laugh";
    input.dispatch("input");
    assert.ok(dialog.query(node => node.textContent === "🤣"));
    input.value = "unknown phrase";
    input.dispatch("input");
    assert.equal(dialog.querySelector(".emoji-grid").textContent, "No matching emoji.");
    dialog.query(node => node.getAttribute("aria-label") === "Clear emoji search").dispatch("click");
    assert.equal(scroller.scrollTop, previousTop);
    dialog.query(node => node.textContent === "🚀").dispatch("click");
    assert.deepEqual(selected, ["1", "🚀"]);
    assert.equal(row.querySelector("dialog"), null);
    assert.equal(document.activeElement, row.querySelector(".reaction-trigger"));
    const trigger = row.querySelector(".reaction-trigger");
    trigger.dispatch("click");
    row.query(node => node.textContent === "😭").dispatch("click");
    trigger.dispatch("click");
    await row.query(node => node.getAttribute("aria-label") === "Browse all emoji").dispatch("click");
    const recentTab = row.query(node => node.getAttribute("aria-label") === "Recently Used");
    assert.equal(recentTab.getAttribute("aria-pressed"), "true");
    const recentSection = row.querySelector(".emoji-scroll").children[0].children[0];
    assert.deepEqual(recentSection.querySelector(".emoji-grid").children.map(node => node.textContent), ["😭", "🚀"]);
  });
});

test("pending, rejected and confirmed sends preserve the focused composer and subsequent edits", () => {
  withFakeDocument(() => {
    const state = createInitialRoomChatState();
    state.canSend = true;
    state.draft = "First";
    const panel = renderRoomChat(state, {});
    const input = panel.querySelector(".room-chat-input");
    const send = panel.querySelector(".room-chat-send");
    input.focus();
    state.sending = true;
    syncRoomChatComposer(panel, state);
    assert.equal(send.disabled, true);
    settleRoomChatSend(state, "First", "Try again.");
    syncRoomChatComposer(panel, state);
    assert.equal(input.value, "First");
    assert.equal(send.disabled, false);
    state.draft = input.value = "Next";
    settleRoomChatSend(state, "First", null);
    syncRoomChatComposer(panel, state);
    assert.equal(input.value, "Next");
    settleRoomChatSend(state, "Next", null);
    syncRoomChatComposer(panel, state);
    assert.equal(input.value, "");
    assert.equal(send.disabled, true);
    assert.equal(panel.querySelector(".room-chat-input"), input);
    assert.equal(document.activeElement, input);
  });
});

test("room chat rerenders preserve the active draft input and focus", () => {
  withFakeDocument(() => {
    const state = createInitialAppState();
    state.currentView = "lobby";
    state.localPlayerId = "host";
    state.lobby = {
      roomCode: "CHAT", revision: 1, playerCount: 1, readinessStatus: "insufficient-players",
      status: "lobby", visibility: "private", maxPlayers: 8, selectedGameId: "fact-or-cap",
      selectedRoundCount: 5, reminderSessionId: null,
      selectedGame: { id: "fact-or-cap", displayName: "Fact or Cap", description: "Game", minPlayers: 2, maxPlayers: 8 },
      availableGames: [],
      players: [{ id: "host", name: "Host", isHost: true, isReady: false, isInGame: false }],
    };
    const chat = createInitialRoomChatState();
    const root = new FakeElement("root");
    const render = () => renderApp(root, state, createActions(), {}, {}, undefined, undefined, chat, {
      onToggleExpanded() {}, onDraftChange(value) { chat.draft = value; }, onSendMessage() {}, onLoadOlder() {},
    });
    render();
    const input = root.query((node) => node.id === "room-chat-draft");
    input.value = "draft survives";
    input.focus();
    chat.draft = input.value;
    chat.messages.push({ id: "incoming", type: "player", senderName: "Sam", text: "Hello", createdAt: "2026-11-20T12:00:00Z" });
    render();
    assert.equal(root.query((node) => node.id === "room-chat-draft"), input);
    assert.equal(input.value, "draft survives");
    assert.equal(globalThis.document.activeElement, input);
  });
});

test("room chat merges overlapping history and live messages and retains drafts on send failure", () => {
  const state = createInitialRoomChatState();
  const message = (id, text) => ({
    id, type: "player", senderName: "Sam", text,
    createdAt: `2026-11-20T10:00:0${id === "older" ? "0" : id.slice(-1)}.000Z`,
  });
  applyRoomChatHistoryPage(state, {
    messages: [message("m1", "one"), message("m2", "two")],
    cursor: "m1", hasMore: true, totalCount: 52,
  });
  assert.equal(state.historyLoaded, true);
  assert.equal(state.messageCount, 52);
  assert.equal(addRoomChatMessage(state, message("m3", "live")), true);
  assert.equal(addRoomChatMessage(state, message("m2", "duplicate")), false);
  applyRoomChatHistoryPage(state, {
    messages: [message("m1", "one"), message("older", "older")],
    cursor: "older", hasMore: false, totalCount: 53,
  });
  assert.deepEqual(state.messages.map(({ id }) => id), ["older", "m1", "m2", "m3"]);
  assert.equal(new Set(state.messages.map(({ id }) => id)).size, state.messages.length);
  assert.equal(state.messageCount, 53);

  state.draft = "still here";
  state.sending = true;
  assert.equal(settleRoomChatSend(state, "still here", "Rate limit reached. Try again shortly."), false);
  assert.equal(state.draft, "still here");
  assert.equal(state.error, "Rate limit reached. Try again shortly.");
  assert.equal(state.sending, false);
  state.sending = true;
  assert.equal(settleRoomChatSend(state, "still here", null), true);
  assert.equal(state.draft, "");
  assert.equal(state.error, null);
});

test("incoming room chat updates only the message list and leaves the composer node focused", () => {
  withFakeDocument(() => {
    const state = createInitialRoomChatState();
    state.canSend = true;
    const actions = {
      onToggleExpanded() {}, onDraftChange(value) { state.draft = value; },
      onSendMessage() {}, onLoadOlder() {},
    };
    const panel = renderRoomChat(state, actions);
    const input = panel.query((node) => node.id === "room-chat-draft");
    input.value = "unfinished draft";
    input.focus();
    state.draft = input.value;
    assert.equal(addRoomChatMessage(state, {
      id: "live-1", type: "player", senderName: "Alex", text: "New message", createdAt: "2026-11-20T10:00:00.000Z",
    }), true);
    updateRoomChatPanelMessages(panel, state, actions, "append");
    assert.equal(panel.query((node) => node.id === "room-chat-draft"), input);
    assert.equal(input.value, "unfinished draft");
    assert.equal(globalThis.document.activeElement, input);
    assert.equal(panel.query((node) => node.className === "room-chat-message").text.includes("New message"), true);
  });
});

test("chat author controls resolve the stable sender for both triggers", () => {
  withFakeDocument(() => {
    const state = createInitialRoomChatState();
    const base = {type:"player", senderName:"Sam", text:"Hi", createdAt:"2026-01-01"};
    state.messages = [{...base,id:"a",senderId:"member"},{...base,id:"b",senderId:"departed"},{...base,id:"c",type:"system"}];
    const calls = [];
    const panel = renderRoomChat(state,{playerTarget: id => id === "member" ? (...args) => calls.push(args) : undefined});
    const controls = panel.queryAll(node => node.classList.contains("chat-player-trigger"));
    assert.equal(controls.length,2);
    controls.forEach(button => button.dispatch("click"));
    assert.deepEqual(calls,[["member","room-chat-avatar-a"],["member","room-chat-sender-a"]]);
    assert.ok(panel.query(node=>node.classList.contains("icon-expand")));
    state.expanded=true;
    assert.ok(renderRoomChat(state,{}).query(node=>node.classList.contains("icon-collapse")));
  });
});
