import { ArrowUpRightIcon, InstagramIcon } from '../../components/icons/Icons'
import { getInstagramEmbedUrl } from './watchLaterUtils'

interface InstagramReelPlayerProps {
  url: string
  title: string
}

export function InstagramReelPlayer({ url, title }: InstagramReelPlayerProps) {
  const embedUrl = getInstagramEmbedUrl(url)

  if (!embedUrl) {
    return (
      <div className="w-full aspect-[9/16] max-h-[72dvh] max-w-[360px] mx-auto overflow-hidden rounded-[12px] border border-[#DADDD8] bg-[#1C1C1C] flex flex-col items-center justify-center gap-3 text-[#FAFAFF] p-6 text-center">
        <InstagramIcon size={32} />
        <div className="space-y-1">
          <p className="text-sm font-medium">Invalid Instagram Reel link</p>
          <p className="text-xs text-[#FAFAFF]/70">
            Open the original link directly on Instagram.
          </p>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] text-xs font-medium bg-[#FAFAFF] text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors"
        >
          <span>Open on Instagram</span>
          <ArrowUpRightIcon size={13} />
        </a>
      </div>
    )
  }

  return (
    <div className="relative w-full aspect-[9/16] max-h-[72dvh] max-w-[360px] mx-auto overflow-hidden rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF]">
      <iframe
        key={embedUrl}
        src={embedUrl}
        title={title}
        scrolling="no"
        loading="lazy"
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
        className="w-full h-full border-0"
      />
    </div>
  )
}
