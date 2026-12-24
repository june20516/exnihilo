/** 단축키 표시 */
export function KeyCap({ children }: { children: string }) {
  return (
    <kbd className="rounded border border-slate-500 bg-slate-950 px-1 text-[10px] font-bold text-slate-200">
      {children}
    </kbd>
  )
}
