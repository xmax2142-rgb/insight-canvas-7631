/**
 * Fixed, animated background layer — CyberGRC operations-center backdrop.
 * Drifting security grid + glowing signal orbs (cyan/gold).
 * Fully theme-driven: deep navy at night, a soft daylight wash in light mode.
 */
const DynamicWallpaper = () => (
  <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-background">
    {/* Base gradient — lighter toward the top-left like the reference banners */}
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_15%_-10%,hsl(var(--secondary)/0.9),transparent_60%),radial-gradient(ellipse_100%_60%_at_100%_110%,hsl(var(--wallpaper-tint)/0.8),transparent_55%)]" />

    {/* Dot-matrix "world map" texture */}
    <div className="absolute inset-0 grc-dots opacity-[0.35] [mask-image:radial-gradient(ellipse_90%_70%_at_50%_20%,black,transparent_75%)] animate-wallpaper-drift" />

    {/* Fine circuit grid */}
    <div className="absolute inset-0 grc-grid opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />

    {/* Glowing signal orbs */}
    <div className="absolute -top-32 -left-24 h-[28rem] w-[28rem] rounded-full bg-[hsl(var(--orb-1)/0.25)] blur-[100px] animate-float-slow" />
    <div className="absolute top-1/3 -right-32 h-[32rem] w-[32rem] rounded-full bg-[hsl(var(--orb-2)/0.18)] blur-[110px] animate-float-slower" />
    <div className="absolute -bottom-40 left-1/3 h-[26rem] w-[26rem] rounded-full bg-[hsl(var(--orb-1)/0.15)] blur-[100px] animate-float-slowest" />

    {/* Vignette to keep foreground content legible */}
    <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/10 to-background/70" />
  </div>
);

export default DynamicWallpaper;
