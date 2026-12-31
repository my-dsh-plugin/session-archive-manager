/**
 * The archived-sessions settings page: the archive set as a checkbox list
 * with per-row and batch actions. Rows come from the live derived source
 * (workspaces archive set × session summaries); actions ride the core
 * unarchive Remote and this plugin's Host delete Remote.
 *
 * @module dsh-session-archive-manager/client/section
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import css from './section.module.css'
import type { ArchiveSnapshot, BatchResult, CardSource } from './section-controller.ts'
import { sidebarHidePreference } from './sidebar-hide.ts'

/** The registration-side face the section injects. */
export interface ArchiveManagerSectionFace {
  /**
   * Whether the harness ships the core unarchive API. When false the page
   * degrades to a read-only list with an upgrade notice.
   */
  capable: boolean
  hooks: {
    /** Live archive-set snapshot bound by the renderer as useArchivedRows. */
    archivedRows: CardSource<ArchiveSnapshot>
  }
  /** The unarchive and delete batch actions, closing over the runtime services. */
  actions: {
    /** Unarchive one or more sessions (reversible). */
    unarchive(sessionIds: readonly SessionId[]): Promise<BatchResult>
    /** Delete one or more sessions durably (irreversible). */
    remove(sessionIds: readonly SessionId[]): Promise<BatchResult>
  }
}

/** Props the renderer binds for the section. */
export type ArchiveManagerSectionProps =
  PropsRuntime<'settings.section'>
  & PropsLocale<'session-archive-manager'>
  & InjectFace<ArchiveManagerSectionFace>

/** The delete confirmation in flight, or undefined when none. */
type Confirm = { kind: 'selection' | 'all' }

type SectionTranslate = PropsLocale<'session-archive-manager'>['t']

/** Localized reason for one failed session action, keyed by its RPC code. */
function failureReason(t: SectionTranslate, failure: BatchResult['failed'][number]): string {
  switch (failure.code) {
    case 'session-archive/session-not-found':
      return t('errNotFound')
    case 'session-archive/delete-busy':
      return t('errBusy')
    case 'session-archive/delete-origin':
      return t('errOrigin')
    case 'session-archive/delete-unsupported':
      return t('errUnsupported')
    case 'session-archive/delete-failed':
      return t('errDeleteFailed')
    case 'session-archive/connection':
    case 'gateway/carrier-lost':
    case 'gateway/cancelled':
    case 'gateway/internal':
      return t('errConnection')
    default:
      return failure.message
  }
}

/**
 * Render the archived-sessions settings page.
 * @param props - locale copy, the live snapshot, and the batch actions.
 * @returns the section.
 */
export function ArchiveManagerSection(props: ArchiveManagerSectionProps): React.ReactElement | null {
  const { t } = props
  const snapshot = props.useArchivedRows(value => value)
  // Selected session ids; pruned whenever the live rows move.
  const [selected, setSelected] = useState<Set<SessionId>>(new Set())
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | undefined>(undefined)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | undefined>(undefined)
  const selectAllRef = useRef<HTMLInputElement>(null)
  const hideInSidebar = useSyncExternalStore(sidebarHidePreference.subscribe, sidebarHidePreference.getSnapshot)

  const rows = snapshot.rows
  const rowIds = useMemo(() => rows.map(row => row.sessionId), [rows])

  // Drop selections whose rows disappeared (unarchived or deleted elsewhere).
  useEffect(() => {
    setSelected(current => {
      const present = new Set(rowIds)
      const next = new Set([...current].filter(id => present.has(id)))
      return next.size === current.size ? current : next
    })
    setConfirm(undefined)
  }, [rowIds])

  const allSelected = rowIds.length > 0 && selected.size === rowIds.length
  const partlySelected = selected.size > 0 && !allSelected

  useEffect(() => {
    if (selectAllRef.current !== null) selectAllRef.current.indeterminate = partlySelected
  }, [partlySelected])

  /** Toggle one row's selection. */
  const toggle = (sessionId: SessionId, checked: boolean): void => {
    setSelected(current => {
      const next = new Set(current)
      if (checked) next.add(sessionId)
      else next.delete(sessionId)
      return next
    })
  }

  /** Apply a batch action, report its failures, and prune failed ids from the selection. */
  const run = async (
    ids: readonly SessionId[],
    action: (list: readonly SessionId[]) => Promise<BatchResult>,
  ): Promise<void> => {
    setBusy(true)
    setNotice(undefined)
    try {
      const result = await action(ids)
      const failedIds = new Set(result.failed.map(failure => failure.sessionId))
      if (result.failed.length === 0) {
        setNotice({ kind: 'ok', text: t('done') })
      } else {
        const first = result.failed[0]
        const reason = first === undefined ? '' : failureReason(t, first)
        setNotice({
          kind: 'error',
          text: result.failed.length === 1
            ? t('failedDetail', { message: reason })
            : t('failedSummary', { count: result.failed.length, reason }),
        })
      }
      // Successful ids disappear through the live feeds; keep only failed
      // rows selected so the user can retry them.
      setSelected(current => new Set([...current].filter(id => failedIds.has(id))))
    } catch (error: unknown) {
      setNotice({
        kind: 'error',
        text: t('failedDetail', { message: error instanceof Error ? error.message : String(error) }),
      })
    } finally {
      setBusy(false)
    }
  }

  const onUnarchive = (): void => {
    if (selected.size === 0) return
    void run([...selected], props.actions.unarchive)
  }

  const onConfirmDelete = (): void => {
    if (confirm === undefined) return
    const ids = confirm.kind === 'all' ? rowIds : [...selected]
    if (ids.length === 0) {
      setConfirm(undefined)
      return
    }
    setConfirm(undefined)
    void run(ids, props.actions.remove)
  }

  if (snapshot.status === 'loading' && rows.length === 0) {
    return (
      <div className={css.section}>
        <h2 className={css.title}>{t('title')}</h2>
        <p className={css.intro}>{t('intro')}</p>
        <p className={css.notice} role="status">{t('loading')}</p>
      </div>
    )
  }

  if (!props.capable) {
    return (
      <div className={css.section}>
        <h2 className={css.title}>{t('title')}</h2>
        <p className={css.intro}>{t('intro')}</p>
        <p className={`${css.notice} ${css.noticeError}`}>{t('unsupported')}</p>
        {rows.length > 0 && (
          <p className={css.notice}>{t('readOnly')}</p>
        )}
      </div>
    )
  }

  return (
    <div className={css.section} aria-busy={busy}>
      <h2 className={css.title}>{t('title')}</h2>
      <p className={css.intro}>{t('intro')}</p>

      <label className={css.preference}>
        <input
          type="checkbox"
          className={css.checkbox}
          checked={hideInSidebar}
          disabled={busy}
          onChange={event => { sidebarHidePreference.set(event.target.checked) }}
        />
        <span className={css.preferenceText}>
          <span className={css.preferenceLabel}>{t('sidebarHide')}</span>
          <span className={css.preferenceHint}>{t('sidebarHideHint')}</span>
        </span>
      </label>

      {rows.length === 0
        ? <p className={css.empty}>{t('empty')}</p>
        : (
          <>
            <div className={css.toolbar}>
              <label className={css.selectAll}>
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  className={css.checkbox}
                  checked={allSelected}
                  aria-label={t('selectAll')}
                  disabled={busy}
                  onChange={event => {
                    setSelected(event.target.checked ? new Set(rowIds) : new Set())
                  }}
                />
                {t('selectAll')}
              </label>
              <span className={css.spacer} />
              <Button
                variant="outline"
                disabled={selected.size === 0 || busy}
                onClick={onUnarchive}
              >
                {t('unarchive')}
              </Button>
              <Button
                variant="outline"
                disabled={selected.size === 0 || busy}
                onClick={() => { setConfirm({ kind: 'selection' }) }}
              >
                {t('deleteSelection')}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => { setConfirm({ kind: 'all' }) }}
              >
                {t('deleteAll')}
              </Button>
            </div>

            {confirm !== undefined && (
              <div className={css.confirm}>
                <p className={css.confirmText}>
                  {confirm.kind === 'all'
                    ? t('confirmDeleteAll', { count: String(rows.length) })
                    : t('confirmDeleteSelection', { count: String(selected.size) })}
                </p>
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => { void onConfirmDelete() }}
                >
                  {t('confirm')}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => { setConfirm(undefined) }}>
                  {t('cancel')}
                </Button>
              </div>
            )}

            <div aria-live="polite">
              {busy && <p className={css.notice} role="status">{t('working')}</p>}
              {notice !== undefined && (
                <p className={notice.kind === 'ok' ? `${css.notice} ${css.noticeOk}` : `${css.notice} ${css.noticeError}`}>
                  {notice.text}
                </p>
              )}
            </div>

            {snapshot.groups.map(group => (
              <section key={group.workspaceId ?? '\u0000ungrouped'} className={css.group}>
                <h3 className={css.groupTitle}>
                  {group.workspaceTitle ?? t('ungrouped')}
                  <span className={css.groupCount}>{group.rows.length}</span>
                </h3>
                <ul className={css.list}>
                  {group.rows.map(row => {
                    const checked = selected.has(row.sessionId)
                    return (
                      <li key={String(row.sessionId)} className={css.row}>
                        <input
                          type="checkbox"
                          className={css.checkbox}
                          checked={checked}
                          aria-label={row.title ?? String(row.sessionId)}
                          disabled={busy}
                          onChange={event => { toggle(row.sessionId, event.target.checked) }}
                        />
                        <span className={css.cellTitle}>
                          <span className={css.name} title={String(row.sessionId)}>
                            {row.title === undefined ? (row.updatedAt === 0 ? t('missing') : t('untitled')) : row.title}
                          </span>
                          <span className={css.meta}>
                            {row.cwd ?? String(row.sessionId)}
                          </span>
                        </span>
                        <span>
                          {row.running
                            ? <span className={`${css.badge} ${css.badgeRunning}`}>{t('running')}</span>
                            : null}
                          {row.blank && !row.running
                            ? <span className={`${css.badge} ${css.badgeBlank}`}>{t('blank')}</span>
                            : null}
                        </span>
                        <span className={css.updated}>
                          {row.updatedAt === 0 ? '' : new Date(row.updatedAt).toLocaleString()}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </>
        )}
    </div>
  )
}
