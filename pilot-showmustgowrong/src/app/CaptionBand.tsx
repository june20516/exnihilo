import type { PerformerDef } from '@/content/types'
import type { Caption, CaptionKind } from '@/script/scriptRunner'

interface CaptionBandProps {
  caption: Caption | null
  performers: ReadonlyMap<string, PerformerDef>
}

const TEXT_STYLES: Record<CaptionKind, string> = {
  script: 'text-white',
  cut: 'text-white',
  recover: 'text-amber-300',
  resume: 'text-amber-300',
  stall: 'text-slate-300 italic',
  system: 'text-slate-400',
}

/** 송출 화면 아래쪽에 겹치는 대본 자막(큐시트 spec 5.2). 클로즈업 끌기를 막지 않는다. 부모가 relative여야 한다. */
export function CaptionBand({ caption, performers }: CaptionBandProps) {
  if (caption === null) return null
  const speaker = caption.speakerId === null ? undefined : performers.get(caption.speakerId)
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-slate-950/80 px-2 py-1">
      <span
        data-testid="caption"
        data-kind={caption.kind}
        className="line-clamp-2 text-center text-[clamp(11px,3.2cqw,20px)] leading-snug font-bold break-keep"
      >
        {speaker !== undefined && (
          <span style={{ color: speaker.color }} className="mr-1.5">
            {speaker.shortName}
          </span>
        )}
        <span className={TEXT_STYLES[caption.kind]}>{caption.text}</span>
      </span>
    </span>
  )
}
