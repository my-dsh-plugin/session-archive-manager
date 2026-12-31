window.__ModuleLoader__.load({
  id: "@suninx/session-archive-manager",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

    // src/client/index.ts
    var index_exports = {};
    __export(index_exports, {
      apply: () => apply,
      inject: () => inject
    });
    module.exports = __toCommonJS(index_exports);

    // src/client/section.tsx
    var import_react = require("react");
    var import_client = require("@deepseek-ai/dsh-client-ui-primitives/client");

    // src/client/section.module.css
    var section_default = { "section": "sam2MnVf_section", "title": "sam2MnVf_title", "intro": "sam2MnVf_intro", "toolbar": "sam2MnVf_toolbar", "selectAll": "sam2MnVf_selectAll", "spacer": "sam2MnVf_spacer", "preference": "sam2MnVf_preference", "preferenceText": "sam2MnVf_preferenceText", "preferenceLabel": "sam2MnVf_preferenceLabel", "preferenceHint": "sam2MnVf_preferenceHint", "groupTitle": "sam2MnVf_groupTitle", "group": "sam2MnVf_group", "groupCount": "sam2MnVf_groupCount", "list": "sam2MnVf_list", "row": "sam2MnVf_row", "checkbox": "sam2MnVf_checkbox", "cellTitle": "sam2MnVf_cellTitle", "name": "sam2MnVf_name", "meta": "sam2MnVf_meta", "badge": "sam2MnVf_badge", "badgeRunning": "sam2MnVf_badgeRunning", "badgeBlank": "sam2MnVf_badgeBlank", "updated": "sam2MnVf_updated", "empty": "sam2MnVf_empty", "notice": "sam2MnVf_notice", "noticeOk": "sam2MnVf_noticeOk", "noticeError": "sam2MnVf_noticeError", "confirm": "sam2MnVf_confirm", "confirmText": "sam2MnVf_confirmText" };

    // src/client/sidebar-hide.ts
    var SIDEBAR_HIDE_STORAGE_KEY = "dsh-session-archive-manager.hideArchivedInSidebar";
    function shouldResetArchivedFilter(hide, filter) {
      return hide && filter !== "default";
    }
    function initialHide() {
      if (typeof localStorage === "undefined") return true;
      try {
        return localStorage.getItem(SIDEBAR_HIDE_STORAGE_KEY) !== "false";
      } catch {
        return true;
      }
    }
    var hideInSidebar = initialHide();
    var listeners = /* @__PURE__ */ new Set();
    var sidebarHidePreference = {
      /** Read the current preference (stable boolean snapshot). */
      getSnapshot: () => hideInSidebar,
      /**
       * Observe preference changes.
       * @param listener - called after each change.
       * @returns unsubscribe.
       */
      subscribe: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      /**
       * Persist and publish a new preference value.
       * @param next - whether archived sessions stay hidden in the Sidebar.
       */
      set: (next) => {
        if (next === hideInSidebar) return;
        hideInSidebar = next;
        if (typeof localStorage !== "undefined") {
          try {
            localStorage.setItem(SIDEBAR_HIDE_STORAGE_KEY, String(next));
          } catch {
          }
        }
        for (const listener of [...listeners]) listener();
      }
    };

    // src/client/section.tsx
    var import_jsx_runtime = require("react/jsx-runtime");
    function failureReason(t, failure) {
      switch (failure.code) {
        case "session-archive/session-not-found":
          return t("errNotFound");
        case "session-archive/delete-busy":
          return t("errBusy");
        case "session-archive/delete-origin":
          return t("errOrigin");
        case "session-archive/delete-unsupported":
          return t("errUnsupported");
        case "session-archive/delete-failed":
          return t("errDeleteFailed");
        case "session-archive/connection":
        case "gateway/carrier-lost":
        case "gateway/cancelled":
        case "gateway/internal":
          return t("errConnection");
        default:
          return failure.message;
      }
    }
    function ArchiveManagerSection(props) {
      const { t } = props;
      const snapshot = props.useArchivedRows((value) => value);
      const [selected, setSelected] = (0, import_react.useState)(/* @__PURE__ */ new Set());
      const [busy, setBusy] = (0, import_react.useState)(false);
      const [confirm, setConfirm] = (0, import_react.useState)(void 0);
      const [notice, setNotice] = (0, import_react.useState)(void 0);
      const selectAllRef = (0, import_react.useRef)(null);
      const hideInSidebar2 = (0, import_react.useSyncExternalStore)(sidebarHidePreference.subscribe, sidebarHidePreference.getSnapshot);
      const rows = snapshot.rows;
      const rowIds = (0, import_react.useMemo)(() => rows.map((row) => row.sessionId), [rows]);
      (0, import_react.useEffect)(() => {
        setSelected((current) => {
          const present = new Set(rowIds);
          const next = new Set([...current].filter((id) => present.has(id)));
          return next.size === current.size ? current : next;
        });
        setConfirm(void 0);
      }, [rowIds]);
      const allSelected = rowIds.length > 0 && selected.size === rowIds.length;
      const partlySelected = selected.size > 0 && !allSelected;
      (0, import_react.useEffect)(() => {
        if (selectAllRef.current !== null) selectAllRef.current.indeterminate = partlySelected;
      }, [partlySelected]);
      const toggle = (sessionId, checked) => {
        setSelected((current) => {
          const next = new Set(current);
          if (checked) next.add(sessionId);
          else next.delete(sessionId);
          return next;
        });
      };
      const run = async (ids, action) => {
        setBusy(true);
        setNotice(void 0);
        try {
          const result = await action(ids);
          const failedIds = new Set(result.failed.map((failure) => failure.sessionId));
          if (result.failed.length === 0) {
            setNotice({ kind: "ok", text: t("done") });
          } else {
            const first = result.failed[0];
            const reason = first === void 0 ? "" : failureReason(t, first);
            setNotice({
              kind: "error",
              text: result.failed.length === 1 ? t("failedDetail", { message: reason }) : t("failedSummary", { count: result.failed.length, reason })
            });
          }
          setSelected((current) => new Set([...current].filter((id) => failedIds.has(id))));
        } catch (error) {
          setNotice({
            kind: "error",
            text: t("failedDetail", { message: error instanceof Error ? error.message : String(error) })
          });
        } finally {
          setBusy(false);
        }
      };
      const onUnarchive = () => {
        if (selected.size === 0) return;
        void run([...selected], props.actions.unarchive);
      };
      const onConfirmDelete = () => {
        if (confirm === void 0) return;
        const ids = confirm.kind === "all" ? rowIds : [...selected];
        if (ids.length === 0) {
          setConfirm(void 0);
          return;
        }
        setConfirm(void 0);
        void run(ids, props.actions.remove);
      };
      if (snapshot.status === "loading" && rows.length === 0) {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: section_default.section, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: section_default.title, children: t("title") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.intro, children: t("intro") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.notice, role: "status", children: t("loading") })
        ] });
      }
      if (!props.capable) {
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: section_default.section, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: section_default.title, children: t("title") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.intro, children: t("intro") }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: `${section_default.notice} ${section_default.noticeError}`, children: t("unsupported") }),
          rows.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.notice, children: t("readOnly") })
        ] });
      }
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: section_default.section, "aria-busy": busy, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { className: section_default.title, children: t("title") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.intro, children: t("intro") }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: section_default.preference, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "input",
            {
              type: "checkbox",
              className: section_default.checkbox,
              checked: hideInSidebar2,
              disabled: busy,
              onChange: (event) => {
                sidebarHidePreference.set(event.target.checked);
              }
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: section_default.preferenceText, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.preferenceLabel, children: t("sidebarHide") }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.preferenceHint, children: t("sidebarHideHint") })
          ] })
        ] }),
        rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.empty, children: t("empty") }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: section_default.toolbar, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: section_default.selectAll, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "input",
                {
                  ref: selectAllRef,
                  type: "checkbox",
                  className: section_default.checkbox,
                  checked: allSelected,
                  "aria-label": t("selectAll"),
                  disabled: busy,
                  onChange: (event) => {
                    setSelected(event.target.checked ? new Set(rowIds) : /* @__PURE__ */ new Set());
                  }
                }
              ),
              t("selectAll")
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.spacer }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client.Button,
              {
                variant: "outline",
                disabled: selected.size === 0 || busy,
                onClick: onUnarchive,
                children: t("unarchive")
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client.Button,
              {
                variant: "outline",
                disabled: selected.size === 0 || busy,
                onClick: () => {
                  setConfirm({ kind: "selection" });
                },
                children: t("deleteSelection")
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client.Button,
              {
                variant: "outline",
                disabled: busy,
                onClick: () => {
                  setConfirm({ kind: "all" });
                },
                children: t("deleteAll")
              }
            )
          ] }),
          confirm !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: section_default.confirm, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.confirmText, children: confirm.kind === "all" ? t("confirmDeleteAll", { count: String(rows.length) }) : t("confirmDeleteSelection", { count: String(selected.size) }) }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
              import_client.Button,
              {
                variant: "primary",
                disabled: busy,
                onClick: () => {
                  void onConfirmDelete();
                },
                children: t("confirm")
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_client.Button, { variant: "outline", disabled: busy, onClick: () => {
              setConfirm(void 0);
            }, children: t("cancel") })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { "aria-live": "polite", children: [
            busy && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: section_default.notice, role: "status", children: t("working") }),
            notice !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: notice.kind === "ok" ? `${section_default.notice} ${section_default.noticeOk}` : `${section_default.notice} ${section_default.noticeError}`, children: notice.text })
          ] }),
          snapshot.groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { className: section_default.group, children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", { className: section_default.groupTitle, children: [
              group.workspaceTitle ?? t("ungrouped"),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.groupCount, children: group.rows.length })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { className: section_default.list, children: group.rows.map((row) => {
              const checked = selected.has(row.sessionId);
              return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { className: section_default.row, children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                  "input",
                  {
                    type: "checkbox",
                    className: section_default.checkbox,
                    checked,
                    "aria-label": row.title ?? String(row.sessionId),
                    disabled: busy,
                    onChange: (event) => {
                      toggle(row.sessionId, event.target.checked);
                    }
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { className: section_default.cellTitle, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.name, title: String(row.sessionId), children: row.title === void 0 ? row.updatedAt === 0 ? t("missing") : t("untitled") : row.title }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.meta, children: row.cwd ?? String(row.sessionId) })
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
                  row.running ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `${section_default.badge} ${section_default.badgeRunning}`, children: t("running") }) : null,
                  row.blank && !row.running ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `${section_default.badge} ${section_default.badgeBlank}`, children: t("blank") }) : null
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: section_default.updated, children: row.updatedAt === 0 ? "" : new Date(row.updatedAt).toLocaleString() })
              ] }, String(row.sessionId));
            }) })
          ] }, group.workspaceId ?? "\0ungrouped"))
        ] })
      ] });
    }

    // src/client/filter-guard.tsx
    var import_react2 = require("react");
    function ArchivedFilterGuard({ useStore, actions }) {
      const filter = useStore((state) => state.archivedFilter ?? "default");
      const hide = (0, import_react2.useSyncExternalStore)(sidebarHidePreference.subscribe, sidebarHidePreference.getSnapshot);
      (0, import_react2.useLayoutEffect)(() => {
        if (shouldResetArchivedFilter(hide, filter)) actions.setArchivedFilter("default");
      }, [hide, filter, actions]);
      return null;
    }

    // src/client/section-controller.ts
    var DELETE_ENDPOINT = "sessionArchive/deleteSession";
    var ArchiveActionError = class extends Error {
      /**
       * @param rpcCode - stable Host/Remote failure code.
       * @param message - business diagnostic from the Host.
       * @param details - typed failure details, when the Host supplied them.
       */
      constructor(rpcCode, message, details) {
        super(`workspace session delete failed: ${rpcCode}: ${message}`);
        this.rpcCode = rpcCode;
        this.details = details;
        this.name = "ArchiveActionError";
      }
    };
    async function deleteSessionThrough(rpc, sessionId) {
      let result;
      try {
        result = await rpc.call("/api", DELETE_ENDPOINT, { args: { sessionId: String(sessionId) } });
      } catch (error) {
        throw new ArchiveActionError(
          "session-archive/connection",
          error instanceof Error ? error.message : String(error)
        );
      }
      if (!result.ok) throw new ArchiveActionError(result.error.code, result.error.message, result.error.details);
    }
    function titleOf(summary) {
      return summary.displayTitle || summary.title;
    }
    function assembleRows(archived, byId, workspaces) {
      const account = /* @__PURE__ */ new Map();
      for (const workspace of workspaces) {
        for (const sessionId of workspace.sessionIds) account.set(sessionId, workspace);
      }
      return archived.map((sessionId) => {
        const summary = byId[String(sessionId)];
        const workspace = account.get(sessionId);
        return {
          sessionId,
          ...summary === void 0 ? { title: void 0, cwd: void 0, updatedAt: 0, blank: true, running: false } : {
            title: titleOf(summary),
            cwd: summary.cwd,
            updatedAt: summary.updatedAt,
            blank: summary.blank,
            running: summary.running
          },
          workspaceId: workspace?.workspaceId,
          workspaceTitle: workspace?.title
        };
      });
    }
    function groupRows(rows, workspaces) {
      const byWorkspace = /* @__PURE__ */ new Map();
      const ungrouped = [];
      for (const row of rows) {
        if (row.workspaceId === void 0) {
          ungrouped.push(row);
          continue;
        }
        const list = byWorkspace.get(row.workspaceId);
        if (list === void 0) byWorkspace.set(row.workspaceId, [row]);
        else list.push(row);
      }
      const groups = [];
      for (const workspace of workspaces) {
        const list = byWorkspace.get(workspace.workspaceId);
        if (list === void 0) continue;
        byWorkspace.delete(workspace.workspaceId);
        groups.push({ workspaceId: workspace.workspaceId, workspaceTitle: workspace.title, rows: list });
      }
      if (ungrouped.length > 0) {
        groups.push({ workspaceId: void 0, workspaceTitle: void 0, rows: ungrouped });
      }
      return groups;
    }
    function rowsEqual(left, right) {
      if (left.length !== right.length) return false;
      return left.every((row, index) => {
        const other = right[index];
        return other !== void 0 && row.sessionId === other.sessionId && row.title === other.title && row.cwd === other.cwd && row.updatedAt === other.updatedAt && row.blank === other.blank && row.running === other.running && row.workspaceId === other.workspaceId && row.workspaceTitle === other.workspaceTitle;
      });
    }
    function groupsEqual(left, right) {
      return left.length === right.length && left.every((group, index) => group.workspaceId === right[index]?.workspaceId);
    }
    function createArchiveSource(workspaces, sessions) {
      const build = () => {
        const workspace = workspaces.getSnapshot();
        const session = sessions.getSnapshot();
        const byId = session.byId;
        const rows = assembleRows(workspace.archivedSessionIds, byId, workspace.items);
        const groups = groupRows(rows, workspace.items);
        const ready = workspace.phase === "ready" && session.phase === "ready";
        return { status: ready ? "ready" : "loading", rows, groups };
      };
      let snapshot = build();
      const listeners2 = /* @__PURE__ */ new Set();
      const rebuild = () => {
        const next = build();
        if (next.status === snapshot.status && rowsEqual(next.rows, snapshot.rows) && groupsEqual(next.groups, snapshot.groups)) return;
        snapshot = next;
        for (const listener of [...listeners2]) listener();
      };
      const offWorkspaces = workspaces.subscribe(rebuild);
      const offSessions = sessions.subscribe(rebuild);
      return {
        source: {
          getSnapshot: () => snapshot,
          subscribe: (listener) => {
            listeners2.add(listener);
            return () => {
              listeners2.delete(listener);
            };
          }
        },
        dispose: () => {
          offWorkspaces();
          offSessions();
        }
      };
    }
    async function runActions(sessionIds, action) {
      const failed = [];
      for (const sessionId of sessionIds) {
        try {
          await action(sessionId);
        } catch (error) {
          failed.push(failureOf(sessionId, error));
        }
      }
      return { failed };
    }
    function failureCodeOf(error) {
      if (typeof error === "object" && error !== null) {
        const rpcCode = error.rpcCode;
        if (typeof rpcCode === "string") return rpcCode;
        const rpcError = error.rpcError;
        if (typeof rpcError?.code === "string") return rpcError.code;
        const code = error.code;
        if (typeof code === "string" && code !== "WORKSPACE_COMMAND_REFUSED") return code;
      }
      const message = error instanceof Error ? error.message : String(error);
      return /^workspace session (?:unarchive|delete) failed: ([^\s:]+): /.exec(message)?.[1];
    }
    function failureOf(sessionId, error) {
      const message = error instanceof Error ? error.message : String(error);
      const code = failureCodeOf(error);
      return {
        sessionId,
        message,
        ...code === void 0 ? {} : { code }
      };
    }

    // src/client/locales.ts
    var en = {
      nav: "Archived Sessions",
      title: "Archived Sessions",
      intro: "Archived sessions are hidden from session lists, but their logs and workspace slots are kept. Unarchive them to bring them back, or delete them permanently.",
      unsupported: "This version of DeepSeek Harness is too old: it lacks the workspace.unarchiveSession API this page needs. Update DeepSeek Harness and restart.",
      readOnly: "The archive list is shown read-only until the API is available.",
      empty: "No archived sessions.",
      loading: "Loading\u2026",
      working: "Working\u2026",
      selectAll: "Select all",
      sidebarHide: "Hide archived sessions in the sidebar",
      sidebarHideHint: "Keeps the sidebar's archived filter on \u201CHide archived\u201D, so the \u201Cfilter archived sessions\u201D toast and the view options never reveal archived rows there. Uncheck to restore DSH's built-in filters.",
      unarchive: "Unarchive",
      deleteSelection: "Delete selected",
      deleteAll: "Delete all",
      confirmDeleteSelection: "Delete the {count} selected sessions? Their logs are permanently removed; this cannot be undone.",
      confirmDeleteAll: "Delete all {count} archived sessions? Their logs are permanently removed; this cannot be undone.",
      confirm: "Confirm delete",
      cancel: "Cancel",
      untitled: "(untitled)",
      missing: "(session no longer exists)",
      ungrouped: "Ungrouped",
      running: "Running",
      blank: "Blank",
      done: "Done",
      failedDetail: "Failed: {message}",
      failedSummary: "{count} sessions failed: {reason}",
      errNotFound: "The session no longer exists; unarchive it to remove this stale entry.",
      errBusy: "The session is still busy in Harness; try again in a moment.",
      errOrigin: "A subagent session can only be deleted together with its parent session.",
      errUnsupported: "The current session storage does not support permanent deletion.",
      errDeleteFailed: "Deletion failed; the stored history may be partially removed.",
      errConnection: "Could not reach the Harness host; check the connection and retry."
    };
    var zh = {
      nav: "\u5F52\u6863\u4F1A\u8BDD",
      title: "\u5F52\u6863\u4F1A\u8BDD",
      intro: "\u5F52\u6863\u4F1A\u8BDD\u4F1A\u4ECE\u4F1A\u8BDD\u5217\u8868\u4E2D\u9690\u85CF\uFF0C\u4F46\u65E5\u5FD7\u4E0E\u5DE5\u4F5C\u533A\u5F52\u5C5E\u4ECD\u7136\u4FDD\u7559\u3002\u53D6\u6D88\u5F52\u6863\u5373\u53EF\u6062\u590D\u663E\u793A\uFF0C\u5220\u9664\u5219\u4F1A\u6C38\u4E45\u79FB\u9664\u4F1A\u8BDD\u65E5\u5FD7\u3002",
      unsupported: "\u5F53\u524D DeepSeek Harness \u7248\u672C\u8FC7\u65E7\uFF0C\u7F3A\u5C11\u672C\u9875\u6240\u9700\u7684 workspace.unarchiveSession API\u3002\u8BF7\u5347\u7EA7 DeepSeek Harness \u540E\u91CD\u542F\u3002",
      readOnly: "\u5728 API \u53EF\u7528\u4E4B\u524D\uFF0C\u672C\u9875\u4EC5\u4EE5\u53EA\u8BFB\u65B9\u5F0F\u663E\u793A\u5F52\u6863\u5217\u8868\u3002",
      empty: "\u6682\u65E0\u5F52\u6863\u4F1A\u8BDD\u3002",
      loading: "\u6B63\u5728\u52A0\u8F7D\u2026",
      working: "\u6B63\u5728\u5904\u7406\u2026",
      selectAll: "\u5168\u9009",
      sidebarHide: "\u5728\u4FA7\u8FB9\u680F\u9690\u85CF\u5F52\u6863\u4F1A\u8BDD",
      sidebarHideHint: "\u5F00\u542F\u540E\uFF0C\u4FA7\u8FB9\u680F\u7684\u5F52\u6863\u7B5B\u9009\u4F1A\u4FDD\u6301\u4E3A\u300C\u9690\u85CF\u5DF2\u5F52\u6863\u300D\uFF1B\u5185\u7F6E\u7684\u300C\u7B5B\u9009\u5DF2\u5F52\u6863\u4F1A\u8BDD\u300D\u63D0\u793A\u4E0E\u89C6\u56FE\u9009\u9879\u4E0D\u4F1A\u5728\u4FA7\u8FB9\u680F\u663E\u793A\u5F52\u6863\u4F1A\u8BDD\u3002\u5173\u95ED\u540E\u6062\u590D DSH \u5185\u7F6E\u7B5B\u9009\u3002",
      unarchive: "\u53D6\u6D88\u5F52\u6863",
      deleteSelection: "\u5220\u9664\u6240\u9009",
      deleteAll: "\u5168\u91CF\u5220\u9664",
      confirmDeleteSelection: "\u786E\u5B9A\u5220\u9664\u9009\u4E2D\u7684 {count} \u4E2A\u4F1A\u8BDD\u5417\uFF1F\u4F1A\u8BDD\u65E5\u5FD7\u5C06\u88AB\u6C38\u4E45\u5220\u9664\uFF0C\u6B64\u64CD\u4F5C\u65E0\u6CD5\u64A4\u9500\u3002",
      confirmDeleteAll: "\u786E\u5B9A\u5220\u9664\u5168\u90E8 {count} \u4E2A\u5F52\u6863\u4F1A\u8BDD\u5417\uFF1F\u4F1A\u8BDD\u65E5\u5FD7\u5C06\u88AB\u6C38\u4E45\u5220\u9664\uFF0C\u6B64\u64CD\u4F5C\u65E0\u6CD5\u64A4\u9500\u3002",
      confirm: "\u786E\u8BA4\u5220\u9664",
      cancel: "\u53D6\u6D88",
      untitled: "\uFF08\u672A\u547D\u540D\uFF09",
      missing: "\uFF08\u4F1A\u8BDD\u5DF2\u4E0D\u5B58\u5728\uFF09",
      ungrouped: "\u672A\u5206\u7EC4",
      running: "\u8FD0\u884C\u4E2D",
      blank: "\u7A7A\u767D",
      done: "\u64CD\u4F5C\u5B8C\u6210",
      failedDetail: "\u5931\u8D25\uFF1A{message}",
      failedSummary: "{count} \u4E2A\u4F1A\u8BDD\u64CD\u4F5C\u5931\u8D25\uFF1A{reason}",
      errNotFound: "\u4F1A\u8BDD\u5DF2\u4E0D\u5B58\u5728\uFF1B\u53D6\u6D88\u5F52\u6863\u53EF\u79FB\u9664\u8FD9\u6761\u5931\u6548\u8BB0\u5F55\u3002",
      errBusy: "\u4F1A\u8BDD\u4ECD\u88AB\u5360\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002",
      errOrigin: "\u5B50\u4F1A\u8BDD\u53EA\u80FD\u968F\u5176\u7236\u4F1A\u8BDD\u4E00\u8D77\u5220\u9664\u3002",
      errUnsupported: "\u5F53\u524D\u4F1A\u8BDD\u5B58\u50A8\u4E0D\u652F\u6301\u6C38\u4E45\u5220\u9664\u3002",
      errDeleteFailed: "\u5220\u9664\u5931\u8D25\uFF0C\u4F1A\u8BDD\u65E5\u5FD7\u53EF\u80FD\u5DF2\u90E8\u5206\u79FB\u9664\u3002",
      errConnection: "\u65E0\u6CD5\u8FDE\u63A5 Harness \u5BBF\u4E3B\uFF0C\u8BF7\u68C0\u67E5\u8FDE\u63A5\u540E\u91CD\u8BD5\u3002"
    };

    // src/client/index.ts
    var NS = "session-archive-manager";
    var inject = ["slots", "locale", "workspaces", "sessions", "connection"];
    function isViewStoreHandle(value) {
      return typeof value === "object" && value !== null && typeof value.create === "function";
    }
    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), "session-archive-manager: section dictionaries");
      const capable = typeof ctx.workspaces.unarchiveSession === "function";
      const source = createArchiveSource(ctx.workspaces.list, ctx.sessions.list);
      ctx.effect(() => () => source.dispose(), "session-archive-manager: rows subscription");
      ctx.effect(() => {
        let disposeGuard;
        let installedHandle;
        let disposed = false;
        const tryInstall = () => {
          if (disposed) return;
          const entry = ctx.slots.entriesOfSlot("sidebar.workspaces").find((candidate) => typeof candidate.store !== "function" && isViewStoreHandle(candidate.store));
          if (entry === void 0 || typeof entry.store === "function" || !isViewStoreHandle(entry.store)) return;
          const handle = entry.store;
          if (installedHandle === handle) return;
          disposeGuard?.();
          installedHandle = handle;
          disposeGuard = ctx.slots.inject("shell.overlay", () => ctx.slots.register({
            name: "shell.overlay",
            id: "session-archive-manager.archived-filter-guard",
            order: 1e3,
            store: handle
          }, ArchivedFilterGuard));
        };
        tryInstall();
        const offSidebar = ctx.slots.subscribe("sidebar.workspaces", tryInstall);
        return () => {
          disposed = true;
          offSidebar();
          disposeGuard?.();
        };
      }, "session-archive-manager: hide archived sessions in the sidebar");
      ctx.slots.inject("settings.section", () => ctx.slots.register({
        name: "settings.section",
        // Settings ships General (0), Models (10) and Plugins (15); sit after them.
        id: "session-archive-manager",
        order: 16,
        label: () => t("nav"),
        locale: NS,
        inject: () => ({
          capable,
          hooks: {
            archivedRows: source.source
          },
          actions: {
            unarchive: (sessionIds) => runActions(sessionIds, (sessionId) => ctx.workspaces.unarchiveSession(sessionId)),
            remove: async (sessionIds) => {
              const result = await runActions(sessionIds, (sessionId) => deleteSessionThrough(ctx.connection.rpc, sessionId));
              if (result.failed.length < sessionIds.length) {
                await ctx.sessions.refresh().catch(() => {
                });
              }
              return result;
            }
          }
        })
      }, ArchiveManagerSection));
    }
    return module.exports;
  },
  meta: () => ({ stylesheets: {"src/client/section.module.css":{text:()=>"/* Archived-sessions settings page. Geometry and tokens follow the harness\n * feature packages (ui-settings-models, ui-primitives): 14/22 body text,\n * --dsw-alias-* semantic tokens only. */\n\n.sam2MnVf_section {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  max-width: 760px;\n}\n\n.sam2MnVf_title {\n  margin: 0;\n  font-size: 16px;\n  line-height: 24px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n\n.sam2MnVf_intro {\n  margin: 0;\n  font-size: 14px;\n  line-height: 22px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.sam2MnVf_toolbar {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  /* Align the select-all checkbox with the row checkboxes below (rows carry\n   * the same 12px left padding). */\n  padding-left: 12px;\n}\n\n.sam2MnVf_selectAll {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.sam2MnVf_spacer {\n  flex: 1;\n}\n\n.sam2MnVf_preference {\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  cursor: pointer;\n}\n\n.sam2MnVf_preferenceText {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.sam2MnVf_preferenceLabel {\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.sam2MnVf_preferenceHint {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.sam2MnVf_groupTitle {\n  margin: 2px 0 4px;\n  font-size: 14px;\n  line-height: 20px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.sam2MnVf_group + .sam2MnVf_group {\n  margin-top: 12px;\n}\n\n.sam2MnVf_groupCount {\n  margin-left: 6px;\n  font-weight: 400;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.sam2MnVf_list {\n  display: flex;\n  flex-direction: column;\n  /* The harness ships no global list reset: a plain <ul> carries the UA\n   * 40px left padding and disc markers. Reset both so rows start at the\n   * border. */\n  margin: 0;\n  padding: 0;\n  list-style: none;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 12px;\n  overflow: hidden;\n}\n\n.sam2MnVf_row {\n  display: grid;\n  /* auto column: the checkbox hugs the row's left padding instead of a fixed\n   * centered column, which would leave dead space beside it. */\n  grid-template-columns: auto minmax(0, 1fr) auto auto;\n  align-items: center;\n  gap: 8px;\n  padding: 7px 10px;\n  border-top: 1px solid var(--dsw-alias-border-l2);\n}\n\n.sam2MnVf_row:first-child {\n  border-top: none;\n}\n\n.sam2MnVf_row:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.sam2MnVf_checkbox {\n  margin: 0;\n  display: block;\n  cursor: pointer;\n}\n\n.sam2MnVf_cellTitle {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n}\n\n.sam2MnVf_name {\n  font-size: 14px;\n  line-height: 22px;\n  color: var(--dsw-alias-label-primary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.sam2MnVf_meta {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.sam2MnVf_badge {\n  font-size: 12px;\n  line-height: 18px;\n  padding: 1px 8px;\n  border-radius: 999px;\n}\n\n.sam2MnVf_badgeRunning {\n  color: var(--dsw-alias-state-business-primary);\n  background: var(--dsw-alias-interactive-bg-hover-solid);\n}\n\n.sam2MnVf_badgeBlank {\n  color: var(--dsw-alias-label-tertiary);\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.sam2MnVf_updated {\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n  white-space: nowrap;\n}\n\n.sam2MnVf_empty {\n  margin: 0;\n  padding: 24px 12px;\n  font-size: 14px;\n  line-height: 22px;\n  color: var(--dsw-alias-label-tertiary);\n  text-align: center;\n}\n\n.sam2MnVf_notice {\n  margin: 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.sam2MnVf_noticeOk {\n  color: var(--dsw-alias-state-success-primary);\n}\n\n.sam2MnVf_noticeError {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.sam2MnVf_confirm {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  padding: 10px 12px;\n  border: 1px solid var(--dsw-alias-state-error-primary);\n  border-radius: 12px;\n}\n\n.sam2MnVf_confirmText {\n  flex: 1;\n  margin: 0;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-state-error-primary);\n}\n"}} }),
});
