import wallpaper from "@/assets/wallpaper.jpg";

/**
 * Fixed, animated background layer.
 * Slowly drifting wallpaper image + floating colour orbs for a "living" feel.
 */
const DynamicWallpaper = () => (
  <div aria-hidden className="fixed inset-0 -z-10 overflow-hidden bg-background">
    <img
      src={wallpaper}
      alt=""
      width={1920}
      height={1280}
      className="absolute inset-0 h-full w-full object-cover opacity-70 dark:opacity-25 animate-wallpaper-drift"
    />
    <div className="absolute -top-32 -left-24 h-[28rem] w-[28rem] rounded-full bg-primary/20 blur-3xl animate-float-slow" />
    <div className="absolute top-1/3 -right-32 h-[32rem] w-[32rem] rounded-full bg-accent/20 blur-3xl animate-float-slower" />
    <div className="absolute -bottom-40 left-1/3 h-[26rem] w-[26rem] rounded-full bg-[hsl(var(--tag-community)/0.2)] blur-3xl animate-float-slowest" />
    <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/30 to-background/80" />
  </div>
);

export default DynamicWallpaper;
