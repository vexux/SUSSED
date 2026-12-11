export type AppView =
  | "auth-loading"
  | "welcome"
  | "email-auth"
  | "restoring"
  | "home"
  | "profile"
  | "friends"
  | "public-profile"
  | "achievements"
  | "game-selection"
  | "public-rooms"
  | "lobby"
  | "starting"
  | "game";
export type ConnectionStatus = "connecting" | "connected" | "disconnected";
export type RoomStatus = "lobby" | "starting";
export type ThemePreference = "dark" | "light" | "system";

export function resolveThemePreference(
  preference: ThemePreference,
  systemPreference: "dark" | "light",
): "dark" | "light" {
  return preference === "system" ? systemPreference : preference;
}

export function resolveAuthEntryView(options: {
  restored: boolean;
  hasUser: boolean;
  isAuthenticated: boolean;
  requiresEmailVerification: boolean;
  isRecoveryFlow?: boolean;
}): AppView {
  if (options.isRecoveryFlow) return "email-auth";
  if (!options.restored) return "auth-loading";
  if (!options.hasUser) return "welcome";
  return options.isAuthenticated && !options.requiresEmailVerification
    ? "home"
    : "email-auth";
}

export function resolveInitialAppView(
  authEnabled: boolean,
  options: Parameters<typeof resolveAuthEntryView>[0],
): AppView {
  return authEnabled ? resolveAuthEntryView(options) : "home";
}

export function roomLockFeedback(locked: boolean): string {
  return locked ? "Room locked. New players cannot join." : "Room unlocked. New players can join.";
}

export const DISCOVERY_GAMES = [
  ["fact-or-cap", "Fact or Cap"],
  ["fact-or-cap-anime", "Fact or Cap (Anime)"],
  ["bruh-wtf", "Bruh WTF"],
] as const;

const discoveryKey = "sussed-discovery-game";
function readDiscoveryGames(): string[] {
  const all = DISCOVERY_GAMES.map(([id]) => id);
  try {
    const stored = globalThis.sessionStorage?.getItem(discoveryKey);
    if (!stored) return all;
    // Earlier versions saved a single unquoted game ID.
    const legacy = all.find(id => id === stored);
    if (legacy) return [legacy];
    const ids: unknown = JSON.parse(stored);
    if (Array.isArray(ids) && ids.every(id => all.includes(id))) {
      return all.filter(id => ids.includes(id));
    }
  } catch {
    // Unavailable storage or an invalid preference falls back to all games.
  }
  return all;
}

export function persistDiscoveryGames(ids: readonly string[]): void {
  try {
    globalThis.sessionStorage?.setItem(discoveryKey, JSON.stringify(ids));
  } catch {
    // In-memory filtering also works when browser storage is unavailable.
  }
}

export const THEME_STORAGE_KEY = "sussed-theme";

type ThemeStorage = Pick<Storage, "getItem" | "setItem">;

function getBrowserStorage(): ThemeStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function readThemePreference(
  storage: ThemeStorage | undefined = getBrowserStorage(),
): ThemePreference {
  try {
    const stored = storage?.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "system" ? stored : "dark";
  } catch {
    return "dark";
  }
}

export function persistThemePreference(
  theme: ThemePreference,
  storage: ThemeStorage | undefined = getBrowserStorage(),
): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Theme choice still applies for this page when storage is unavailable.
  }
}

export interface LobbyPlayer {
  id: string;
  name: string;
  isHost: boolean;
  isReady: boolean;
  isInGame: boolean;
  connected?: boolean;
}

export interface LobbyState {
  locked?: boolean;
  roomCode: string;
  revision: number;
  playerCount: number;
  readinessStatus: "insufficient-players" | "waiting-for-ready" | "ready" | "starting";
  status: RoomStatus;
  visibility: "public" | "private";
  maxPlayers: number;
  selectedGameId: string;
  selectedRoundCount: 5 | 7 | 10;
  selectedGame: LobbyGame;
  reminderSessionId: string | null;
  availableGames: LobbyGame[];
  players: LobbyPlayer[];
}

export function getConnectionNotice(
  previousLobby: Pick<LobbyState, "players" | "status">,
  nextLobby: Pick<LobbyState, "players" | "status">,
  localPlayerId: string | null,
): string | null {
  const disconnectedPlayers = nextLobby.players.filter((player) =>
    player.id !== localPlayerId &&
    player.connected === false &&
    previousLobby.players.find(({ id }) => id === player.id)?.connected !== false
  );
  if (disconnectedPlayers.length > 0) {
    const names = disconnectedPlayers.map(({ name }) => name).join(", ");
    return `${names} disconnected. Their seat is reserved for 90 seconds.`;
  }

  const reconnectedPlayers = nextLobby.players.filter((player) =>
    player.id !== localPlayerId &&
    player.connected !== false &&
    previousLobby.players.find(({ id }) => id === player.id)?.connected === false
  );
  if (reconnectedPlayers.length === 0) return null;

  const names = reconnectedPlayers.map(({ name }) => name).join(", ");
  return nextLobby.status === "starting"
    ? `${names} reconnected as a spectator until the next question.`
    : `${names} reconnected.`;
}

export interface LobbyGame {
  artwork?: string;
  category?: string;
  access?: "free" | "premium";
  available?: boolean;
  canSelect?: boolean;
  id: string;
  displayName: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  supportsRoundSelection?: boolean;
}

export interface PublicRoom {
  roomId: string;
  hostName: string;
  gameId: string;
  gameName: string;
  gameDescription: string;
  playerCount: number;
  maxPlayers: number;
  status: "lobby";
}

export interface GameParticipant {
  id: string;
  name: string;
  connected?: boolean;
}

export interface GameSessionState {
  roomCode: string;
  sessionId: string;
  revision?: number;
  gameId: string;
  displayName: string;
  status: "active" | "finished";
  players: GameParticipant[];
  state: unknown;
}

export type LobbyConfirmation = { kind: "leave" } | { kind: "kick" | "ban" | "transfer"; playerId: string };

export interface AppState {
  libraryError?: string;
  canReviewReports?: boolean;
  currentView: AppView;
  theme: ThemePreference;
  connectionStatus: ConnectionStatus;
  playerName: string;
  nameEntryError: string | null;
  pendingPublicRoomId: string | null;
  joinRoomCode: string;
  pendingGameInvitationId: string | null;
  invitationMessage: string | null;
  isInvitationBusy: boolean;
  isInvitationDialogOpen: boolean;
  invitationUrl: string | null;
  invitationQrDataUrl: string | null;
  isInvitationQrVisible: boolean;
  roomCodeCopied: boolean;
  landingTagline: string;
  localPlayerId: string | null;
  roomCode: string | null;
  lobby: LobbyState | null;
  game: GameSessionState | null;
  errorMessage: string | null;
  errorCode: string | null;
  isBusy: boolean;
  availableGames: LobbyGame[];
  pendingGameId: string | null;
  pendingRoomVisibility: "public" | "private";
  lobbyConfirmation: LobbyConfirmation | null;
  playerCardAnchorId?: string;
  selectedPlayerId: string | null;
  kickFeedback: string | null;
  connectionNotice: string | null;
  invitationFeedback: string | null;
  discoveryGames: string[];
  publicRooms: PublicRoom[];
  isLoadingPublicRooms: boolean;
  publicRoomsError: string | null;
  resultsReminderSessionId: string | null;
  isSendingResultsReminder: boolean;
  resultsReminderSentSessionId: string | null;
}

export const LANDING_TAGLINE = "Your friends. Your lies. Your problem.";
export const HOME_TAGLINE = "Gather your friends. Ruin their self-esteem.";

export function createInitialAppState(): AppState {
  return {
    currentView: "home",
    theme: readThemePreference(),
    connectionStatus: "connecting",
    playerName: "",
    nameEntryError: null,
    pendingPublicRoomId: null,
    joinRoomCode: "",
    pendingGameInvitationId: null,
    invitationMessage: null,
    isInvitationBusy: false,
    isInvitationDialogOpen: false,
    invitationUrl: null,
    invitationQrDataUrl: null,
    isInvitationQrVisible: false,
    roomCodeCopied: false,
    landingTagline: LANDING_TAGLINE,
    localPlayerId: null,
    roomCode: null,
    lobby: null,
    game: null,
    errorMessage: null,
    errorCode: null,
    isBusy: false,
    availableGames: [],
    pendingGameId: null,
    pendingRoomVisibility: "private",
    lobbyConfirmation: null,
    selectedPlayerId: null,
    kickFeedback: null,
    connectionNotice: null,
    invitationFeedback: null,
    discoveryGames: readDiscoveryGames(),
    publicRooms: [],
    isLoadingPublicRooms: false,
    publicRoomsError: null,
    resultsReminderSessionId: null,
    isSendingResultsReminder: false,
    resultsReminderSentSessionId: null,
  };
}
