// One process walks separate declining, played-season and cohort simulations.
// A slow worker gets the same 120 seconds per phase. Only the next completed
// phase in the hash-held harness can renew it, never a repeated log line.
// The workflow's total deadline still bounds the full set of seeds.
const milestones = [
  /^5\. declining is main: \d+ of \d+ seasons byte identical, \d+ desk cards met and declined$/,
  /^7\. summers: \d+ crossed with a desk on the save, \d+ cards carried across$/,
  /^4\. answers: \d+ applied, \d+ of \d+ card answers walked,/,
];

export function watchDecisionProgress(onStall) {
  let next = 0;
  let last = 'startup';
  const arm = () => setTimeout(() => onStall(last), 120_000);
  let timer = arm();
  return {
    line(text) {
      if (!timer || !milestones[next]?.test(text)) return;
      last = text;
      next++;
      clearTimeout(timer);
      timer = arm();
    },
    stop() { clearTimeout(timer); timer = null; },
  };
}
