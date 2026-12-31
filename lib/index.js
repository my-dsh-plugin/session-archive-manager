// src/index.ts
import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";

// src/delete-errors.ts
import { RemoteError } from "@deepseek-ai/dsh-typert-protocol";
function errorNameOf(error) {
  if (typeof error !== "object" || error === null) return void 0;
  const name = error.name;
  return typeof name === "string" ? name : void 0;
}
function remainingOf(error) {
  if (typeof error !== "object" || error === null) return [];
  const remaining = error.remainingSessionIds;
  return Array.isArray(remaining) ? remaining.map(String) : [];
}
function deleteFailure(sessionId, error) {
  const message = error instanceof Error ? error.message : String(error);
  const id = String(sessionId);
  switch (errorNameOf(error)) {
    case "WorkspaceUnknownSessionError":
      return new RemoteError("session-archive/session-not-found", message, { sessionId: id });
    case "WorkspaceSessionDeleteOriginError":
      return new RemoteError("session-archive/delete-origin", message, { sessionId: id });
    case "WorkspaceSessionDeleteUnsupportedError":
      return new RemoteError("session-archive/delete-unsupported", message, { sessionId: id });
    case "WorkspaceSessionReleaseTimeoutError":
    case "SessionAlreadyOwnedError":
      return new RemoteError("session-archive/delete-busy", message, { sessionId: id });
    case "WorkspaceSessionDeleteFailedError":
      return new RemoteError("session-archive/delete-failed", message, {
        sessionId: id,
        remainingSessionIds: remainingOf(error)
      });
    default:
      return new RemoteError("session-archive/delete-failed", message, {
        sessionId: id,
        remainingSessionIds: []
      });
  }
}

// src/remote-marker.ts
import { Remote } from "@deepseek-ai/dsh-typert-protocol";
function attachRemote(prototype, method, options) {
  const decorate = typeof options === "string" ? Remote(options) : Remote(options);
  const initializers = [];
  decorate(Reflect.get(prototype, method), {
    kind: "method",
    name: method,
    static: false,
    private: false,
    addInitializer(initializer) {
      initializers.push(initializer);
    }
  });
  const probe = Object.create(prototype);
  for (const initializer of initializers) initializer.call(probe);
}

// src/index.ts
var REMOTE_NAMESPACE = "sessionArchive";
var SessionArchiveHost = class extends TypertRemoteService {
  static inject = ["workspaceRegistry"];
  /**
   * @param ctx - Host plugin context carrying the Workspace registry.
   */
  constructor(ctx) {
    super(ctx, REMOTE_NAMESPACE, { namespace: REMOTE_NAMESPACE });
  }
  /**
   * Permanently delete one Session with its subagent and side-conversation
   * descendants. Live work is stopped by the registry before removal.
   * @param sessionId - Session to delete.
   * @returns the deleted Session ids, root first.
   */
  async deleteSession(sessionId) {
    try {
      const deleted = await this.ctx.workspaceRegistry.deleteSession(sessionId);
      for (const id of deleted) this.ctx.emit("api-session/removed", id);
      return { deletedSessionIds: [...deleted] };
    } catch (error) {
      throw deleteFailure(sessionId, error);
    }
  }
};
attachRemote(SessionArchiveHost.prototype, "deleteSession", {
  name: "deleteSession",
  resources: { session: (sessionId) => sessionId }
});
export {
  REMOTE_NAMESPACE,
  SessionArchiveHost as default
};
