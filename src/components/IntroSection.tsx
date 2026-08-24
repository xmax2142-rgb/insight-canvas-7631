import { Shield, Lock } from "lucide-react";

const IntroSection = () => {
  return (
    <section className="relative max-w-5xl mx-auto py-10 md:py-16 px-4 animate-fade-in overflow-hidden">
      {/* Glowing shield/lock emblem, echoing the security operations-center visual */}
      <div className="relative mx-auto mb-6 flex h-28 w-28 md:h-32 md:w-32 items-center justify-center animate-scale-in" aria-hidden>
        <div className="absolute inset-0 rounded-full border border-primary/25 animate-spin-slow" />
        <div className="absolute inset-3 rounded-full border border-dashed border-primary/20 animate-spin-slow-reverse" />
        <div className="absolute inset-0 rounded-full bg-primary/10 blur-2xl" />
        <Shield className="h-14 w-14 md:h-16 md:w-16 text-primary animate-pulse-glow" strokeWidth={1.5} />
        <Lock className="absolute h-5 w-5 md:h-6 md:w-6 text-accent" strokeWidth={2} />
      </div>

      <div className="text-center space-y-4">
        <div className="flex items-center justify-center gap-2 text-accent animate-slide-up">
          <span className="h-px w-8 bg-accent/60" />
          <span className="text-sm font-semibold uppercase tracking-widest">GRC Command Center</span>
          <span className="h-px w-8 bg-accent/60" />
        </div>
        <h2 className="text-2xl md:text-4xl font-bold leading-tight tracking-tight animate-slide-up stagger-1 text-glow">
          Monitor violations, track remediation, and manage compliance activities.
        </h2>
        <p className="text-base text-muted-foreground leading-relaxed max-w-2xl mx-auto animate-slide-up stagger-2">
          Your centralized dashboard for governance, risk, and compliance oversight. Stay ahead of threats, maintain audit readiness, and ensure organizational security posture.
        </p>
      </div>
    </section>
  );
};

export default IntroSection;
