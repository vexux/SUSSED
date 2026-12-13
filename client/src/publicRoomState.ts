import type { AppState, PublicRoom } from "./appState";

export function isPublicRoomJoinable(
  rooms: PublicRoom[],
  roomId: string,
): boolean {
  const room = rooms.find(({ roomId: candidateId }) => candidateId === roomId);
  return room !== undefined && room.playerCount < room.maxPlayers;
}

export function applyPublicJoinError(state: AppState, roomId: string, error: { code: string; message: string }): void {
  if (error.code === "DUPLICATE_PLAYER_NAME" || error.code === "INVALID_NAME") {
    // A newer listing or a disconnect may already have closed this form.
    if (state.pendingPublicRoomId === roomId) {
      state.nameEntryError = error.message;
      state.publicRoomsError = null;
    }
    return;
  }

  state.pendingPublicRoomId = null;
  state.nameEntryError = null;
  if (["PUBLIC_ROOM_NOT_FOUND", "ROOM_NOT_PUBLIC", "ROOM_FULL"].includes(error.code)) {
    state.publicRooms = state.publicRooms.filter(room => room.roomId !== roomId);
    state.publicRoomsError = `${error.message} Refresh the list or choose another room.`;
  } else {
    state.publicRoomsError = error.message;
  }
}

export function reconcilePublicRooms(
  state: AppState,
  rooms: PublicRoom[],
): boolean {
  state.publicRooms = rooms;
  const pendingRoomId = state.pendingPublicRoomId;
  if (!pendingRoomId || isPublicRoomJoinable(rooms, pendingRoomId)) {
    return false;
  }

  state.pendingPublicRoomId = null;
  state.nameEntryError = null;
  state.publicRoomsError =
    "That room is no longer available. Refresh the list or choose another room.";
  return true;
}
