import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  EditIcon,
  PlusIcon,
  PostsIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { postEntrySchema } from '../../lib/schemas'
import type {
  PostItem,
  PostPlatform,
  PostStatus,
  SocialAccount,
} from '../../types/domain'
import { SocialAccountsSection } from './SocialAccountsSection'

type PostsQueryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; items: PostItem[] }

const LOADING_STATE: PostsQueryState = { status: 'loading' }

const STAGE_TABS: Array<{ id: PostStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'idea', label: 'Idea' },
  { id: 'draft', label: 'Draft' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'published', label: 'Published' },
]

const STATUS_OPTIONS: Array<{ value: PostStatus; label: string }> = [
  { value: 'idea', label: 'Idea' },
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'published', label: 'Published' },
]

const PLATFORM_OPTIONS: Array<{ value: PostPlatform; label: string }> = [
  { value: 'x', label: 'X' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'threads', label: 'Threads' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'blog', label: 'Blog' },
  { value: 'other', label: 'Other' },
]

const STATUS_TONE: Record<
  PostStatus,
  'neutral' | 'warning' | 'accent' | 'credit'
> = {
  idea: 'neutral',
  draft: 'warning',
  scheduled: 'accent',
  published: 'credit',
}

const PLATFORM_LABEL: Record<PostPlatform, string> = {
  x: 'X',
  instagram: 'Instagram',
  youtube: 'YouTube',
  threads: 'Threads',
  linkedin: 'LinkedIn',
  blog: 'Blog',
  other: 'Other',
}

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

export function PostsView() {
  const [stageFilter, setStageFilter] = useState<PostStatus | 'all'>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<PostItem | null>(null)
  const [draftAccount, setDraftAccount] = useState<SocialAccount | null>(null)
  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null)
  const [retryTick, setRetryTick] = useState(0)

  const socialAccounts = useLiveQuery(() => db.socialAccounts.toArray(), [])

  const accountById = useMemo(() => {
    const map = new Map<string, SocialAccount>()
    for (const acc of socialAccounts ?? []) {
      map.set(acc.id, acc)
    }
    return map
  }, [socialAccounts])

  const rawState = useLiveQuery<PostsQueryState>(async () => {
    try {
      const items = await db.posts.toArray()
      return { status: 'ready', items }
    } catch (err) {
      return {
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to load posts.',
      }
    }
  }, [retryTick])

  const state = rawState ?? LOADING_STATE

  const retry = useCallback(() => {
    setRetryTick((t) => t + 1)
  }, [])

  const { counts, filtered, postCountsByAccount } = useMemo(() => {
    const countMap: Record<PostStatus | 'all', number> = {
      all: 0,
      idea: 0,
      draft: 0,
      scheduled: 0,
      published: 0,
    }
    const accountCountMap: Record<string, number> = {}

    if (state.status !== 'ready') {
      return {
        counts: countMap,
        filtered: [] as PostItem[],
        postCountsByAccount: accountCountMap,
      }
    }

    const sorted = [...state.items].sort((a, b) => b.updatedAt - a.updatedAt)
    countMap.all = sorted.length
    for (const post of sorted) {
      countMap[post.status] += 1
      if (post.socialAccountId) {
        accountCountMap[post.socialAccountId] =
          (accountCountMap[post.socialAccountId] ?? 0) + 1
      }
    }

    const visible =
      stageFilter === 'all'
        ? sorted
        : sorted.filter((p) => p.status === stageFilter)

    return {
      counts: countMap,
      filtered: visible,
      postCountsByAccount: accountCountMap,
    }
  }, [state, stageFilter])

  async function updateStatus(post: PostItem, nextStatus: PostStatus) {
    if (post.status === nextStatus) return
    await db.posts.update(post.id, {
      status: nextStatus,
      updatedAt: Date.now(),
    })
    toast.success(`Moved "${post.title}" to ${nextStatus}`)
  }

  async function confirmDelete(post: PostItem) {
    await db.posts.delete(post.id)
    toast(`Deleted "${post.title}"`, {
      description: `${PLATFORM_LABEL[post.platform]} · ${post.status}`,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.posts.put(post)
        },
      },
    })
  }

  function openAddModal() {
    setEditingPost(null)
    setDraftAccount(null)
    setModalOpen(true)
  }

  function openDraftForAccount(account: SocialAccount) {
    setEditingPost(null)
    setDraftAccount(account)
    setModalOpen(true)
  }

  function openEditModal(post: PostItem) {
    setEditingPost(post)
    setDraftAccount(null)
    setModalOpen(true)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            Posts Pipeline
          </h1>
          <p className="mt-1.5 text-sm text-[#575754]">
            Idea → Draft → Scheduled → Published.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={openAddModal}>
          <PlusIcon size={14} />
          <span>New Post</span>
        </Button>
      </div>

      {/* Creator Accounts (Instagram, X, YouTube, Threads) */}
      <SocialAccountsSection
        postCountsByAccount={postCountsByAccount}
        onDraftPostForAccount={openDraftForAccount}
      />

      {/* Pipeline Stage Filter */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#575754]">Stage</span>
          <Select
            value={stageFilter}
            onChange={setStageFilter}
            options={STAGE_TABS.map((tab) => ({
              value: tab.id,
              label: `${tab.label} (${counts[tab.id]})`,
            }))}
            ariaLabel="Filter posts by stage"
            size="sm"
            className="w-[152px]"
          />
        </div>

        <span className="text-xs text-[#575754] tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'post' : 'posts'}
        </span>
      </div>

      {/* 4-State Pipeline List */}
      {state.status === 'loading' && (
        <div
          aria-busy="true"
          className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] overflow-hidden"
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="p-4 space-y-2 animate-pulse">
              <div className="h-4 w-1/2 rounded bg-[#ECEBE4]" />
              <div className="h-3 w-3/4 rounded bg-[#EEF0F2]" />
            </div>
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#BE123C]/25 bg-[#BE123C]/5 p-6 text-center"
        >
          <p className="text-sm font-medium text-[#1C1C1C]">
            Unable to load posts
          </p>
          <p className="mt-1 text-xs text-[#575754]">{state.message}</p>
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {state.status === 'ready' && filtered.length === 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-8 sm:p-10 text-center surface-specular">
          <div className="mx-auto h-9 w-9 rounded-[8px] bg-[#FAFAFF] border border-[#DADDD8] flex items-center justify-center text-[#575754]">
            <PostsIcon size={18} />
          </div>
          <p className="mt-3 text-sm font-medium text-[#1C1C1C]">
            {counts.all === 0
              ? 'No posts in your pipeline yet'
              : `No posts in "${stageFilter}"`}
          </p>
          <p className="mt-1.5 text-xs text-[#575754] max-w-sm mx-auto leading-[1.6]">
            Capture a hook, draft, or scheduled post to track it from idea to
            publish.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <PlusIcon size={14} />
              <span>New Post</span>
            </Button>
            {counts.all > 0 && stageFilter !== 'all' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStageFilter('all')}
              >
                Show all stages
              </Button>
            )}
          </div>
        </div>
      )}

      {state.status === 'ready' && filtered.length > 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] surface-specular">
          {filtered.map((post) => (
            <div
              key={post.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EEF0F2]/60 transition-colors duration-100 first:rounded-t-[12px] last:rounded-b-[12px]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{PLATFORM_LABEL[post.platform]}</Badge>
                  <Badge tone={STATUS_TONE[post.status]} dot>
                    {post.status}
                  </Badge>
                  {post.socialAccountId && accountById.get(post.socialAccountId) && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#575754] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] px-1.5 py-0.5">
                      @{accountById.get(post.socialAccountId)!.username}
                    </span>
                  )}
                  {post.scheduledDate && (
                    <span className="text-xs text-[#575754] tabular-nums">
                      {post.scheduledDate}
                    </span>
                  )}
                </div>

                <h2 className="mt-2 text-sm font-semibold text-[#1C1C1C] truncate">
                  {post.title}
                </h2>
                {post.content && (
                  <p className="mt-1 text-xs text-[#575754] line-clamp-2 max-w-[65ch] leading-[1.5]">
                    {post.content}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Select
                  value={post.status}
                  onChange={(next) => void updateStatus(post, next)}
                  options={STATUS_OPTIONS}
                  ariaLabel={`Change stage for ${post.title}`}
                  size="sm"
                  align="right"
                  className="w-[116px]"
                />

                <button
                  type="button"
                  onClick={() => openEditModal(post)}
                  aria-label={`Edit ${post.title}`}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors duration-100 cursor-pointer"
                >
                  <EditIcon size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setDeletingPost(post)}
                  aria-label={`Delete ${post.title}`}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#BE123C] hover:bg-[#BE123C]/10 transition-colors duration-100 cursor-pointer"
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Page-Specific Add / Edit Dialog */}
      <Dialog
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next)
          if (!next) setEditingPost(null)
        }}
        title={editingPost ? 'Edit Post' : 'New Post'}
        description={
          editingPost
            ? 'Refine copy, platform, or target date.'
            : 'Capture a post idea, draft, or scheduled piece.'
        }
      >
        {modalOpen && (
          <PostForm
            key={editingPost?.id ?? draftAccount?.id ?? 'new'}
            initialPost={editingPost}
            defaultAccount={draftAccount}
            socialAccounts={socialAccounts ?? []}
            onClose={() => {
              setModalOpen(false)
              setEditingPost(null)
              setDraftAccount(null)
            }}
          />
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deletingPost !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingPost(null)
        }}
        title="Delete Post?"
        itemLabel={deletingPost ? deletingPost.title : ''}
        onConfirm={async () => {
          if (deletingPost) {
            await confirmDelete(deletingPost)
          }
        }}
      />
    </div>
  )
}

function PostForm({
  initialPost,
  defaultAccount,
  socialAccounts,
  onClose,
}: {
  initialPost: PostItem | null
  defaultAccount: SocialAccount | null
  socialAccounts: SocialAccount[]
  onClose: () => void
}) {
  const [title, setTitle] = useState(initialPost?.title ?? '')
  const [platform, setPlatform] = useState<PostPlatform>(
    initialPost?.platform ?? defaultAccount?.platform ?? 'x',
  )
  const [status, setStatus] = useState<PostStatus>(
    initialPost?.status ?? 'idea',
  )
  const [scheduledDate, setScheduledDate] = useState(
    initialPost?.scheduledDate ?? '',
  )
  const [socialAccountId, setSocialAccountId] = useState(
    initialPost?.socialAccountId ?? defaultAccount?.id ?? '',
  )
  const [content, setContent] = useState(initialPost?.content ?? '')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const parsed = postEntrySchema.safeParse({
      title,
      content,
      status,
      platform,
      scheduledDate: scheduledDate.trim() || undefined,
      socialAccountId: socialAccountId || undefined,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid post details.')
      return
    }

    setSubmitting(true)
    try {
      const now = Date.now()
      if (initialPost) {
        await db.posts.update(initialPost.id, {
          ...parsed.data,
          updatedAt: now,
        })
        toast.success(`Updated "${parsed.data.title}"`)
      } else {
        const id = crypto.randomUUID()
        await db.posts.add({
          id,
          ...parsed.data,
          createdAt: now,
          updatedAt: now,
        })
        toast.success(`Post saved: "${parsed.data.title}"`, {
          description: `${PLATFORM_LABEL[parsed.data.platform]} · ${parsed.data.status}`,
          action: {
            label: 'Undo',
            onClick: () => {
              void db.posts.delete(id)
            },
          },
        })
      }
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="post-title"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Title / hook<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <input
          id="post-title"
          type="text"
          autoFocus
          placeholder="Why integer paise math matters..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor="post-platform"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Platform<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <Select
            id="post-platform"
            value={platform}
            onChange={setPlatform}
            options={PLATFORM_OPTIONS}
            ariaLabel="Platform"
          />
        </div>

        <div>
          <label
            htmlFor="post-status"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Status<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <Select
            id="post-status"
            value={status}
            onChange={setStatus}
            options={STATUS_OPTIONS}
            ariaLabel="Status"
          />
        </div>

        <div>
          <label
            htmlFor="post-date"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Date (opt)
          </label>
          <DatePicker
            id="post-date"
            value={scheduledDate}
            onChange={setScheduledDate}
            placeholder="Optional"
            optional
            ariaLabel="Scheduled date"
            align="right"
          />
        </div>
      </div>

      {socialAccounts.length > 0 && (
        <div>
          <label
            htmlFor="post-account"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Creator Account (opt)
          </label>
          <Select
            id="post-account"
            value={socialAccountId}
            onChange={(val) => {
              setSocialAccountId(val)
              const acc = socialAccounts.find((a) => a.id === val)
              if (acc) setPlatform(acc.platform)
            }}
            options={[
              { value: '', label: 'None' },
              ...socialAccounts.map((acc) => ({
                value: acc.id,
                label: `@${acc.username} (${PLATFORM_LABEL[acc.platform]})`,
              })),
            ]}
            ariaLabel="Creator Account"
          />
        </div>
      )}

      <div>
        <label
          htmlFor="post-content"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Content / outline
        </label>
        <textarea
          id="post-content"
          rows={4}
          placeholder="Core points..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 resize-none"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-[#BE123C] bg-[#BE123C]/8 border border-[#BE123C]/20 rounded-[6px] px-3 py-2"
        >
          {error}
        </p>
      )}

      <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#DADDD8]">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={submitting}>
          {submitting
            ? 'Saving...'
            : initialPost
              ? 'Save Changes'
              : 'Save Post'}
        </Button>
      </div>
    </form>
  )
}
