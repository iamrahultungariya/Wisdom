import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  ArrowUpRightIcon,
  EditIcon,
  InstagramIcon,
  LinkIcon,
  PlusIcon,
  RefreshIcon,
  ThreadsIcon,
  TrashIcon,
  XPlatformIcon,
  YouTubeIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { Dialog } from '../../components/ui/Dialog'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { socialAccountSchema } from '../../lib/schemas'
import { fetchSocialProfile } from '../../lib/socialProfile'
import type { SocialAccount, SocialPlatform } from '../../types/domain'

const PLATFORM_META: Record<
  SocialPlatform,
  { label: string; accentBg: string; Icon: typeof XPlatformIcon }
> = {
  x: {
    label: 'X',
    accentBg: 'from-[#1C1C1C] via-[#2D2D2B] to-[#444440]',
    Icon: XPlatformIcon,
  },
  instagram: {
    label: 'Instagram',
    accentBg: 'from-[#ECEBE4] via-[#E4DCD8] to-[#DADDD8]',
    Icon: InstagramIcon,
  },
  youtube: {
    label: 'YouTube',
    accentBg: 'from-[#F5E6E8] via-[#ECEBE4] to-[#DADDD8]',
    Icon: YouTubeIcon,
  },
  threads: {
    label: 'Threads',
    accentBg: 'from-[#EEF0F2] via-[#E5E7EB] to-[#DADDD8]',
    Icon: ThreadsIcon,
  },
}

const PLATFORM_OPTIONS: Array<{ value: SocialPlatform; label: string }> = [
  { value: 'x', label: 'X (Twitter)' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'threads', label: 'Threads' },
]

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

interface SocialAccountsSectionProps {
  postCountsByAccount: Record<string, number>
  onDraftPostForAccount: (account: SocialAccount) => void
}

export function SocialAccountsSection({
  postCountsByAccount,
  onDraftPostForAccount,
}: SocialAccountsSectionProps) {
  const accounts = useLiveQuery(
    () => db.socialAccounts.orderBy('createdAt').reverse().toArray(),
    [],
  )

  const [modalOpen, setModalOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<SocialAccount | null>(
    null,
  )
  const [deletingAccount, setDeletingAccount] = useState<SocialAccount | null>(
    null,
  )
  const [refreshingId, setRefreshingId] = useState<string | null>(null)

  async function handleRefresh(account: SocialAccount) {
    setRefreshingId(account.id)
    try {
      const fresh = await fetchSocialProfile(account.profileUrl, {
        forceRefresh: true,
      })
      const now = Date.now()
      await db.socialAccounts.update(account.id, {
        displayName: fresh.displayName,
        username: fresh.username,
        bio: fresh.bio,
        avatarUrl: fresh.avatarUrl,
        bannerUrl: fresh.bannerUrl ?? account.bannerUrl,
        followersCount: fresh.followersCount ?? account.followersCount,
        postsCount: fresh.postsCount ?? account.postsCount,
        fetchedAt: now,
        updatedAt: now,
      })
      toast.success(`Refreshed @${fresh.username}`)
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to refresh profile',
      )
    } finally {
      setRefreshingId(null)
    }
  }

  async function confirmDelete(account: SocialAccount) {
    await db.socialAccounts.delete(account.id)
    toast(`Removed @${account.username}`, {
      description: PLATFORM_META[account.platform].label,
      action: {
        label: 'Undo',
        onClick: () => {
          void db.socialAccounts.put(account)
        },
      },
    })
  }

  const list = accounts ?? []

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-[#1C1C1C]">
            Creator Accounts
          </h2>
          <p className="text-xs text-[#575754]">
            Paste an Instagram, X, YouTube, or Threads link to auto-fetch avatar,
            banner, and bio.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setEditingAccount(null)
            setModalOpen(true)
          }}
        >
          <LinkIcon size={13} />
          <span>Add Account</span>
        </Button>
      </div>

      {list.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DADDD8] bg-[#EEF0F2]/60 px-4 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs text-[#575754]">
            No social accounts linked yet. Add your X, Instagram, YouTube, or
            Threads profile to keep brand cards &amp; bios handy.
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditingAccount(null)
              setModalOpen(true)
            }}
          >
            <PlusIcon size={13} />
            <span>Link Profile</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((account) => (
            <SocialAccountCard
              key={account.id}
              account={account}
              linkedPosts={postCountsByAccount[account.id] ?? 0}
              refreshing={refreshingId === account.id}
              onRefresh={() => void handleRefresh(account)}
              onEdit={() => {
                setEditingAccount(account)
                setModalOpen(true)
              }}
              onDelete={() => setDeletingAccount(account)}
              onDraftPost={() => onDraftPostForAccount(account)}
            />
          ))}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next)
          if (!next) setEditingAccount(null)
        }}
        title={editingAccount ? 'Edit Creator Account' : 'Add Creator Account'}
        description="Paste a profile URL to auto-fetch profile pic, username, banner, and bio."
      >
        {modalOpen && (
          <SocialAccountForm
            key={editingAccount?.id ?? 'new-social'}
            initialAccount={editingAccount}
            onClose={() => {
              setModalOpen(false)
              setEditingAccount(null)
            }}
          />
        )}
      </Dialog>

      <ConfirmDeleteDialog
        open={deletingAccount !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingAccount(null)
        }}
        title="Remove Account Card?"
        itemLabel={deletingAccount ? `@${deletingAccount.username}` : ''}
        onConfirm={async () => {
          if (deletingAccount) await confirmDelete(deletingAccount)
        }}
      />
    </section>
  )
}

function SocialAccountCard({
  account,
  linkedPosts,
  refreshing,
  onRefresh,
  onEdit,
  onDelete,
  onDraftPost,
}: {
  account: SocialAccount
  linkedPosts: number
  refreshing: boolean
  onRefresh: () => void
  onEdit: () => void
  onDelete: () => void
  onDraftPost: () => void
}) {
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [bannerFailed, setBannerFailed] = useState(false)
  const meta = PLATFORM_META[account.platform]
  const PlatformIcon = meta.Icon

  const initials = (account.displayName || account.username)
    .slice(0, 2)
    .toUpperCase()

  return (
    <article className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] overflow-hidden surface-specular flex flex-col">
      {/* Banner (X / YouTube banner or clean editorial strip) */}
      <div className="relative h-24 w-full bg-[#EEF0F2] border-b border-[#DADDD8] overflow-hidden">
        {account.bannerUrl && !bannerFailed ? (
          <img
            src={account.bannerUrl}
            alt={`${account.displayName} banner`}
            onError={() => setBannerFailed(true)}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div
            className={`h-full w-full bg-gradient-to-br ${meta.accentBg}`}
          />
        )}

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          <a
            href={account.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${account.displayName} on ${meta.label}`}
            className="h-7 px-2 inline-flex items-center gap-1 rounded-[6px] bg-[#FAFAFF]/90 backdrop-blur-sm border border-[#DADDD8] text-[11px] font-medium text-[#1C1C1C] hover:bg-[#FAFAFF] transition-colors"
          >
            <PlatformIcon size={12} />
            <span>{meta.label}</span>
            <ArrowUpRightIcon size={11} />
          </a>
        </div>
      </div>

      {/* Profile Header + Overlapping Avatar */}
      <div className="relative z-10 px-4 pb-4 flex-1 flex flex-col">
        <div className="relative z-10 flex items-end justify-between gap-3 -mt-7 mb-2.5">
          <div className="h-14 w-14 rounded-[12px] border-2 border-[#FAFAFF] bg-[#EEF0F2] overflow-hidden shrink-0 shadow-sm flex items-center justify-center">
            {account.avatarUrl && !avatarFailed ? (
              <img
                src={account.avatarUrl}
                alt={account.displayName}
                onError={() => setAvatarFailed(true)}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <span className="text-sm font-semibold text-[#575754]">
                {initials}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 pt-8">
            {account.followersCount && (
              <Badge tone="neutral">{account.followersCount} followers</Badge>
            )}
            {account.postsCount && (
              <Badge tone="neutral">{account.postsCount} posts</Badge>
            )}
            {linkedPosts > 0 && (
              <Badge tone="accent">
                {linkedPosts} {linkedPosts === 1 ? 'draft' : 'drafts'}
              </Badge>
            )}
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#1C1C1C] truncate">
            {account.displayName}
          </h3>
          <p className="text-xs text-[#575754] truncate">@{account.username}</p>
        </div>

        {account.bio ? (
          <p className="mt-2 text-xs text-[#575754] leading-[1.55] line-clamp-3">
            {account.bio}
          </p>
        ) : (
          <p className="mt-2 text-xs text-[#575754]/60 italic">
            No bio fetched — click edit to add one.
          </p>
        )}

        <div className="mt-auto pt-3 mt-3 border-t border-[#DADDD8] flex items-center justify-between gap-2">
          <Button variant="secondary" size="sm" onClick={onDraftPost}>
            <PlusIcon size={13} />
            <span>Draft Post</span>
          </Button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh profile metadata"
              aria-label={`Refresh @${account.username}`}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshIcon
                size={14}
                className={refreshing ? 'animate-spin' : undefined}
              />
            </button>
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit @${account.username}`}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
            >
              <EditIcon size={14} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Remove @${account.username}`}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#BE123C] hover:bg-[#BE123C]/10 transition-colors cursor-pointer"
            >
              <TrashIcon size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

function SocialAccountForm({
  initialAccount,
  onClose,
}: {
  initialAccount: SocialAccount | null
  onClose: () => void
}) {
  const [profileUrl, setProfileUrl] = useState(
    initialAccount?.profileUrl ?? '',
  )
  const [platform, setPlatform] = useState<SocialPlatform>(
    initialAccount?.platform ?? 'x',
  )
  const [username, setUsername] = useState(initialAccount?.username ?? '')
  const [displayName, setDisplayName] = useState(
    initialAccount?.displayName ?? '',
  )
  const [bio, setBio] = useState(initialAccount?.bio ?? '')
  const [avatarUrl, setAvatarUrl] = useState(initialAccount?.avatarUrl ?? '')
  const [bannerUrl, setBannerUrl] = useState(initialAccount?.bannerUrl ?? '')
  const [followersCount, setFollowersCount] = useState(
    initialAccount?.followersCount ?? '',
  )
  const [postsCount, setPostsCount] = useState(
    initialAccount?.postsCount ?? '',
  )
  const [fetching, setFetching] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleAutoFetch(urlToFetch = profileUrl) {
    if (!urlToFetch.trim()) {
      setError('Paste an Instagram, X, YouTube, or Threads link first.')
      return
    }
    setError(null)
    setFetching(true)
    try {
      const result = await fetchSocialProfile(urlToFetch)
      setPlatform(result.platform)
      setProfileUrl(result.profileUrl)
      setUsername(result.username)
      setDisplayName(result.displayName)
      setBio(result.bio)
      setAvatarUrl(result.avatarUrl ?? '')
      setBannerUrl(result.bannerUrl ?? '')
      setFollowersCount(result.followersCount ?? '')
      setPostsCount(result.postsCount ?? '')
      toast.success(
        result.fromCache
          ? `Loaded @${result.username} from cache`
          : `Fetched @${result.username} details`,
      )
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not fetch profile details.',
      )
    } finally {
      setFetching(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const parsed = socialAccountSchema.safeParse({
      platform,
      profileUrl,
      username: username.replace(/^@/, ''),
      displayName,
      bio,
      avatarUrl: avatarUrl.trim() || undefined,
      bannerUrl: bannerUrl.trim() || undefined,
      followersCount: followersCount.trim() || undefined,
      postsCount: postsCount.trim() || undefined,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid account details.')
      return
    }

    setSubmitting(true)
    try {
      const now = Date.now()
      if (initialAccount) {
        await db.socialAccounts.update(initialAccount.id, {
          ...parsed.data,
          avatarUrl: parsed.data.avatarUrl || undefined,
          bannerUrl: parsed.data.bannerUrl || undefined,
          updatedAt: now,
        })
        toast.success(`Updated @${parsed.data.username}`)
      } else {
        const id = crypto.randomUUID()
        await db.socialAccounts.add({
          id,
          ...parsed.data,
          avatarUrl: parsed.data.avatarUrl || undefined,
          bannerUrl: parsed.data.bannerUrl || undefined,
          fetchedAt: now,
          createdAt: now,
          updatedAt: now,
        })
        toast.success(`Added @${parsed.data.username}`)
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
          htmlFor="social-url"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Account URL (Instagram, X, YouTube, or Threads)<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <div className="flex items-center gap-2">
          <input
            id="social-url"
            type="url"
            autoFocus
            placeholder="https://x.com/naval or https://instagram.com/..."
            value={profileUrl}
            onChange={(e) => setProfileUrl(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text')
              if (pasted && !initialAccount) {
                setTimeout(() => void handleAutoFetch(pasted), 50)
              }
            }}
            className={inputClass}
          />
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={fetching}
            onClick={() => void handleAutoFetch()}
            className="shrink-0"
          >
            {fetching ? 'Fetching...' : 'Fetch'}
          </Button>
        </div>
      </div>

      {/* Live mini preview if we have avatar/banner/displayName */}
      {(avatarUrl || bannerUrl || displayName) && (
        <div className="rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/50 overflow-hidden">
          {bannerUrl && (
            <img
              src={bannerUrl}
              alt="Fetched banner preview"
              className="h-16 w-full object-cover border-b border-[#DADDD8]"
            />
          )}
          <div className="p-3 flex items-center gap-3">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Fetched avatar preview"
                className="h-10 w-10 rounded-[8px] object-cover border border-[#DADDD8] bg-[#FAFAFF] shrink-0"
              />
            ) : (
              <div className="h-10 w-10 rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] shrink-0" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1C1C1C] truncate">
                {displayName || username || 'Preview'}
              </p>
              <p className="text-[11px] text-[#575754] truncate">
                @{username.replace(/^@/, '') || 'handle'} ·{' '}
                {PLATFORM_META[platform].label}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="social-platform"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Platform<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <Select
            id="social-platform"
            value={platform}
            onChange={setPlatform}
            options={PLATFORM_OPTIONS}
            ariaLabel="Platform"
          />
        </div>

        <div>
          <label
            htmlFor="social-username"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Username / Handle<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <input
            id="social-username"
            type="text"
            placeholder="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="social-display-name"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Display Name<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <input
            id="social-display-name"
            type="text"
            placeholder="Creator Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="social-followers"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Followers (opt)
          </label>
          <input
            id="social-followers"
            type="text"
            placeholder="e.g. 12.4K"
            value={followersCount}
            onChange={(e) => setFollowersCount(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="social-bio"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Bio / Description
        </label>
        <textarea
          id="social-bio"
          rows={3}
          placeholder="Profile bio or channel description..."
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="w-full p-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 resize-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="social-avatar"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Profile Pic URL (opt)
          </label>
          <input
            id="social-avatar"
            type="url"
            placeholder="https://..."
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="social-banner"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Banner URL (for X / YT)
          </label>
          <input
            id="social-banner"
            type="url"
            placeholder="https://..."
            value={bannerUrl}
            onChange={(e) => setBannerUrl(e.target.value)}
            className={inputClass}
          />
        </div>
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
            : initialAccount
              ? 'Save Account'
              : 'Add Account Card'}
        </Button>
      </div>
    </form>
  )
}
