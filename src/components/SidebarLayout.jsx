/**
 * Global SidebarLayout
 * - Desktop: Fixed position, fixed full-viewport height sidebar (`lg:fixed lg:inset-y-0 lg:h-screen lg:w-64`).
 * - Only `<main>` scrolls (`h-screen overflow-hidden` shell + `overflow-y-auto` main area).
 * - Mobile: Optional `mobileHeader` at top and optional `mobileFooter` at bottom.
 */
export default function SidebarLayout({
  sidebarHeader,
  sidebarNav,
  sidebarFooter,
  mobileHeader = null,
  mobileFooter = null,
  children,
}) {
  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50">
      {/* Fixed Position, Fixed Height Sidebar (Desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden h-dvh w-64 flex-col justify-between border-r border-slate-200 bg-white p-4 lg:flex">
        <div className="flex min-h-0 flex-1 flex-col">
          {sidebarHeader && <div className="shrink-0">{sidebarHeader}</div>}
          {sidebarNav && (
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto">{sidebarNav}</div>
          )}
        </div>
        {sidebarFooter && (
          <div className="mt-4 shrink-0 border-t border-slate-100 pt-4">
            {sidebarFooter}
          </div>
        )}
      </aside>

      {/* Right Shell: Only <main> scrolls */}
      <div className="flex h-dvh min-w-0 flex-1 flex-col lg:pl-64">
        {mobileHeader && (
          <div className="shrink-0 border-b border-slate-200 bg-white lg:hidden">
            {mobileHeader}
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto p-3.5 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] sm:p-5 lg:p-8 lg:pb-8">
          <div className="w-full">{children}</div>
        </main>

        {mobileFooter && <div className="lg:hidden">{mobileFooter}</div>}
      </div>
    </div>
  );
}
