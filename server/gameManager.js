const { randomUUID } = require("node:crypto");
const gameRegistry = require("./gameRegistry");

const sessions = new Map();

class GameSessionError extends Error {
    constructor(code, message) {
        super(message);
        this.name = "GameSessionError";
        this.code = code;
    }
}

function isPlayerCountSupported(game, playerCount) {
    return (
        Number.isInteger(playerCount) &&
        playerCount >= game.supportedPlayers.min &&
        (game.supportedPlayers.max === undefined ||
            playerCount <= game.supportedPlayers.max)
    );
}

function getGameDefinition(gameId) {
    const game = gameRegistry.get(gameId);
    if (!game) {
        throw new GameSessionError("GAME_NOT_FOUND", "That game is not available.");
    }
    return game;
}

function validatePlayerCount(game, playerCount) {
    if (!isPlayerCountSupported(game, playerCount)) {
        const supportedCount = game.supportedPlayers.max === undefined
            ? `at least ${game.supportedPlayers.min}`
            : game.supportedPlayers.min === game.supportedPlayers.max
              ? `exactly ${game.supportedPlayers.min}`
              : `${game.supportedPlayers.min} to ${game.supportedPlayers.max}`;
        throw new GameSessionError(
            "UNSUPPORTED_PLAYER_COUNT",
            `${game.displayName} supports ${supportedCount} players.`
        );
    }
}

function validateGameStart(room, gameId) {
    if (!room || room.status !== "lobby") {
        throw new GameSessionError("ROOM_NOT_IN_LOBBY", "The room is no longer in the lobby.");
    }
    if (sessions.has(room.code)) {
        throw new GameSessionError("GAME_ALREADY_STARTED", "A game session already exists for this room.");
    }
    const game = getGameDefinition(gameId);
    validatePlayerCount(game, room.players.length);
    return game;
}

function projectPlayers(players) {
    return players.map(({ id, name, connected }) => ({
        id,
        name,
        ...(connected === false ? { connected: false } : {})
    }));
}

function startGame(room, gameId) {
    if (!room || room.status !== "starting") {
        throw new GameSessionError("ROOM_NOT_STARTING", "The room must be starting before the game can begin.");
    }
    if (sessions.has(room.code)) {
        throw new GameSessionError("GAME_ALREADY_STARTED", "A game session already exists for this room.");
    }
    const game = getGameDefinition(gameId);
    validatePlayerCount(game, room.players.length);

    // Game-start projections share this private map with the room across rematches.
    const questionHistory = room.questionHistoryByGame?.get(game.id) ?? new Set();
    const initialState = game.createInitialState(
        room.players.map(({ id, name }) => ({ id, name })),
        { roundCount: room.selectedRoundCount, questionHistory }
    );
    const privateState = game.start(initialState);
    const session = {
        roomCode: room.code,
        sessionId: randomUUID(),
        revision: 0,
        gameId: game.id,
        displayName: game.displayName,
        status: "active",
        players: projectPlayers(room.players),
        implementation: game,
        privateState
    };
    for (const player of session.players) {
        if (player.connected === false) {
            session.implementation.setPlayerConnectionStatus?.(
                session.privateState,
                player.id,
                false
            );
        }
    }
    room.questionHistoryByGame?.set(game.id, questionHistory);
    sessions.set(room.code, session);
    return createPublicGameState(session);
}

function createPublicGameState(session, playerId) {
    return {
        roomCode: session.roomCode,
        sessionId: session.sessionId,
        revision: session.revision,
        gameId: session.gameId,
        displayName: session.displayName,
        status: session.status,
        players: projectPlayers(session.players),
        state: session.implementation.createPublicState(session.privateState, playerId)
    };
}

function performGameAction(
    roomCode,
    gameId,
    playerId,
    action,
    payload,
    viewerId = playerId,
    expectedSessionId
) {
    const session = sessions.get(roomCode);
    if (!session || session.status !== "active") {
        throw new GameSessionError("GAME_NOT_ACTIVE", "There is no active game in this room.");
    }
    if (expectedSessionId !== undefined && session.sessionId !== expectedSessionId) {
        throw new GameSessionError(
            "SESSION_MISMATCH",
            "That action belongs to a different game session."
        );
    }
    if (session.gameId !== gameId) {
        throw new GameSessionError("GAME_MISMATCH", "That game is not active in this room.");
    }
    if (playerId !== null) {
        const player = session.players.find((candidate) => candidate.id === playerId);
        if (!player) {
            throw new GameSessionError("NOT_A_GAME_PLAYER", "You are not participating in this game.");
        }
        if (player.connected === false) {
            throw new GameSessionError("PLAYER_DISCONNECTED", "Disconnected players cannot act in the game.");
        }
        if (
            session.implementation.isParticipantEligible?.(session.privateState, playerId) === false
        ) {
            throw new GameSessionError("SPECTATOR", "You are spectating this round and cannot act.");
        }
    }
    if (typeof session.implementation.handleAction !== "function") {
        throw new GameSessionError("ACTION_NOT_SUPPORTED", "This game does not support that action.");
    }

    const result = session.implementation.handleAction(
        session.privateState,
        action,
        playerId,
        payload
    );
    session.revision += 1;
    if (
        session.implementation.isFinished?.(session.privateState) === true
    ) {
        session.status = "finished";
    }
    return {
        result,
        gameState: createPublicGameState(session, viewerId)
    };
}

function removeParticipant(roomCode, playerId, expectedSessionId) {
    const session = sessions.get(roomCode);
    if (!session) return null;
    if (expectedSessionId !== undefined && session.sessionId !== expectedSessionId) {
        return null;
    }
    if (!session.players.some((player) => player.id === playerId)) {
        return { removed: false, sessionId: session.sessionId, gameId: session.gameId, players: session.players };
    }
    if (typeof session.implementation.removeParticipant !== "function") {
        throw new GameSessionError("PARTICIPANT_REMOVAL_UNSUPPORTED", "This game cannot remove a player during a session.");
    }
    const result = session.implementation.removeParticipant(session.privateState, playerId);
    if (!result?.removed) {
        throw new GameSessionError("PARTICIPANT_REMOVAL_FAILED", "The player could not be removed from the game session.");
    }
    session.players = session.players.filter((player) => player.id !== playerId);
    session.status = session.implementation.isFinished?.(session.privateState) ? "finished" : "active";
    session.revision += 1;
    return {
        ...result,
        sessionId: session.sessionId,
        gameId: session.gameId,
        status: session.status,
        players: session.players
    };
}

function setPlayerConnectionStatus(roomCode, playerId, connected) {
    const session = sessions.get(roomCode);
    if (!session) return false;
    const player = session.players.find((candidate) => candidate.id === playerId);
    if (!player) return false;
    const wasConnected = player.connected !== false;
    if (wasConnected === connected) return { changed: false, advancedRound: false };
    if (connected) {
        delete player.connected;
    } else {
        player.connected = false;
    }
    const lifecycle = session.implementation.setPlayerConnectionStatus?.(
        session.privateState,
        playerId,
        connected
    ) ?? { changed: true, advancedRound: false };
    session.status = session.implementation.isFinished?.(session.privateState) === true
        ? "finished"
        : "active";
    session.revision += 1;
    return {
        changed: true,
        advancedRound: lifecycle.advancedRound === true,
        sessionId: session.sessionId,
        gameId: session.gameId
    };
}

function getGamePlayerIds(roomCode) {
    const session = sessions.get(roomCode);
    return session ? session.players.map(({ id }) => id) : [];
}

function getPublicGameState(roomCode, playerId) {
    const session = sessions.get(roomCode);
    if (!session || (session.status !== "active" && session.status !== "finished")) {
        throw new GameSessionError("GAME_NOT_ACTIVE", "There is no active game in this room.");
    }
    if (!session.players.some((player) => player.id === playerId)) {
        throw new GameSessionError("NOT_A_GAME_PLAYER", "You are not participating in this game.");
    }
    return createPublicGameState(session, playerId);
}

function removeGame(roomCode, expectedSessionId) {
    const session = sessions.get(roomCode);
    if (
        expectedSessionId !== undefined &&
        (!session || session.sessionId !== expectedSessionId)
    ) {
        return false;
    }
    return sessions.delete(roomCode);
}

function retireFinishedGame(roomCode, expectedSessionId) {
    const session = sessions.get(roomCode);
    if (!session) {
        throw new GameSessionError(
            "GAME_SESSION_NOT_FOUND",
            "There is no game session to retire for this room."
        );
    }
    if (session.status !== "finished") {
        throw new GameSessionError(
            "GAME_NOT_FINISHED",
            "The game must be finished before returning to the lobby."
        );
    }
    if (session.sessionId !== expectedSessionId) {
        throw new GameSessionError(
            "SESSION_MISMATCH",
            "That request belongs to a different game session."
        );
    }
    const snapshot = {
        roomCode,
        sessionId: session.sessionId,
        revision: session.revision,
        gameId: session.gameId,
        displayName: session.displayName,
        status: session.status,
        players: projectPlayers(session.players),
        state: session.implementation.createPublicState(session.privateState, null)
    };
    sessions.delete(roomCode);
    return snapshot;
}

function abortActiveGame(roomCode, expectedSessionId) {
    const session = sessions.get(roomCode);
    if (
        !session ||
        session.status !== "active" ||
        (expectedSessionId !== undefined && session.sessionId !== expectedSessionId)
    ) {
        return false;
    }
    sessions.delete(roomCode);
    return true;
}

module.exports = {
    abortActiveGame,
    GameSessionError,
    getGameDefinition,
    getGamePlayerIds,
    getPublicGameState,
    isPlayerCountSupported,
    performGameAction,
    removeParticipant,
    setPlayerConnectionStatus,
    retireFinishedGame,
    removeGame,
    startGame,
    validateGameStart
};
