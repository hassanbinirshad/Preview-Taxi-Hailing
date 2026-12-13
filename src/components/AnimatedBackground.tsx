export function AnimatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#070B14]">
      {/* Subtle drifting city grid */}
      <div className="absolute -inset-24 bg-city-grid opacity-30 animate-grid-drift" />

      {/* Floating neon aurora orbs */}
      <div className="absolute -top-32 -left-24 w-[34rem] h-[34rem] rounded-full bg-yellow-400/20 blur-[110px] animate-orb-volt" />
      <div className="absolute top-[18%] -right-28 w-[36rem] h-[36rem] rounded-full bg-cyan-400/20 blur-[120px] animate-orb-cyan" />
      <div className="absolute -bottom-36 left-[24%] w-[38rem] h-[38rem] rounded-full bg-fuchsia-500/20 blur-[130px] animate-orb-violet" />

      {/* Gliding neon traffic light-streaks */}
      <div className="absolute top-[16%] left-0 w-72 h-[2px] bg-gradient-to-r from-transparent via-yellow-300/70 to-transparent blur-[1px] animate-streak-fast" />
      <div className="absolute top-[38%] left-0 w-96 h-[2px] bg-gradient-to-r from-transparent via-cyan-300/65 to-transparent blur-[1px] animate-streak-reverse" />
      <div className="absolute top-[62%] left-0 w-64 h-[2px] bg-gradient-to-r from-transparent via-fuchsia-400/65 to-transparent blur-[1px] animate-streak-mid" />
      <div className="absolute top-[82%] left-0 w-80 h-[2px] bg-gradient-to-r from-transparent via-yellow-400/55 to-transparent blur-[1px] animate-streak-slow" />

      {/* Soft vignette to keep foreground crisp */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(5,8,16,0.68)_100%)]" />
    </div>
  );
}
