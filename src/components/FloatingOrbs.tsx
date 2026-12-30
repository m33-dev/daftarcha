/**
 * Pure GPU-accelerated soft light orbs for gradient KPI cards.
 * Uses radial-gradient (zero filter:blur) and transform:translate3d keyframes
 * so budget Android devices maintain a locked 60fps.
 */
export function FloatingOrbs() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
    >
      <span className="orb-glow animate-orb-a absolute -top-10 -right-8 h-40 w-40 rounded-full" />
      <span className="orb-glow-soft animate-orb-b absolute -bottom-12 -left-10 h-44 w-44 rounded-full" />
      <span className="orb-glow-soft animate-orb-c absolute top-1/3 left-1/2 h-28 w-28 rounded-full" />
    </div>
  );
}
