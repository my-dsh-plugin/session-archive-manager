/**
 * Locale dictionaries for the archived-sessions settings page.
 *
 * @module dsh-session-archive-manager/client/locales
 */

/** English product copy (the dictionary key source of truth). */
export const en = {
  nav: 'Archived Sessions',
  title: 'Archived Sessions',
  intro: 'Archived sessions are hidden from session lists, but their logs and workspace slots are kept. Unarchive them to bring them back, or delete them permanently.',
  unsupported: 'This version of DeepSeek Harness is too old: it lacks the workspace.unarchiveSession API this page needs. Update DeepSeek Harness and restart.',
  readOnly: 'The archive list is shown read-only until the API is available.',
  empty: 'No archived sessions.',
  loading: 'Loading…',
  working: 'Working…',
  selectAll: 'Select all',
  sidebarHide: 'Hide archived sessions in the sidebar',
  sidebarHideHint: "Keeps the sidebar's archived filter on “Hide archived”, so the “filter archived sessions” toast and the view options never reveal archived rows there. Uncheck to restore DSH's built-in filters.",
  unarchive: 'Unarchive',
  deleteSelection: 'Delete selected',
  deleteAll: 'Delete all',
  confirmDeleteSelection: 'Delete the {count} selected sessions? Their logs are permanently removed; this cannot be undone.',
  confirmDeleteAll: 'Delete all {count} archived sessions? Their logs are permanently removed; this cannot be undone.',
  confirm: 'Confirm delete',
  cancel: 'Cancel',
  untitled: '(untitled)',
  missing: '(session no longer exists)',
  ungrouped: 'Ungrouped',
  running: 'Running',
  blank: 'Blank',
  done: 'Done',
  failedDetail: 'Failed: {message}',
  failedSummary: '{count} sessions failed: {reason}',
  errNotFound: 'The session no longer exists; unarchive it to remove this stale entry.',
  errBusy: 'The session is still busy in Harness; try again in a moment.',
  errOrigin: 'A subagent session can only be deleted together with its parent session.',
  errUnsupported: 'The current session storage does not support permanent deletion.',
  errDeleteFailed: 'Deletion failed; the stored history may be partially removed.',
  errConnection: 'Could not reach the Harness host; check the connection and retry.',
}

export type Dictionary = keyof typeof en

/** Simplified Chinese product copy. */
export const zh: { [Key in Dictionary]: string } = {
  nav: '归档会话',
  title: '归档会话',
  intro: '归档会话会从会话列表中隐藏，但日志与工作区归属仍然保留。取消归档即可恢复显示，删除则会永久移除会话日志。',
  unsupported: '当前 DeepSeek Harness 版本过旧，缺少本页所需的 workspace.unarchiveSession API。请升级 DeepSeek Harness 后重启。',
  readOnly: '在 API 可用之前，本页仅以只读方式显示归档列表。',
  empty: '暂无归档会话。',
  loading: '正在加载…',
  working: '正在处理…',
  selectAll: '全选',
  sidebarHide: '在侧边栏隐藏归档会话',
  sidebarHideHint: '开启后，侧边栏的归档筛选会保持为「隐藏已归档」；内置的「筛选已归档会话」提示与视图选项不会在侧边栏显示归档会话。关闭后恢复 DSH 内置筛选。',
  unarchive: '取消归档',
  deleteSelection: '删除所选',
  deleteAll: '全量删除',
  confirmDeleteSelection: '确定删除选中的 {count} 个会话吗？会话日志将被永久删除，此操作无法撤销。',
  confirmDeleteAll: '确定删除全部 {count} 个归档会话吗？会话日志将被永久删除，此操作无法撤销。',
  confirm: '确认删除',
  cancel: '取消',
  untitled: '（未命名）',
  missing: '（会话已不存在）',
  ungrouped: '未分组',
  running: '运行中',
  blank: '空白',
  done: '操作完成',
  failedDetail: '失败：{message}',
  failedSummary: '{count} 个会话操作失败：{reason}',
  errNotFound: '会话已不存在；取消归档可移除这条失效记录。',
  errBusy: '会话仍被占用，请稍后重试。',
  errOrigin: '子会话只能随其父会话一起删除。',
  errUnsupported: '当前会话存储不支持永久删除。',
  errDeleteFailed: '删除失败，会话日志可能已部分移除。',
  errConnection: '无法连接 Harness 宿主，请检查连接后重试。',
}
