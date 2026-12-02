import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

interface Props { open: boolean; onOpenChange: (open: boolean) => void; }

export function HockeyHLHowToPlay({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-md">
        <DialogHeader className="shrink-0">
          <DialogTitle className="text-center text-[hsl(var(--hk-silver))] text-xl font-display">🏒 How to Play</DialogTitle>
          <DialogDescription className="text-center text-muted-foreground">Hockey Higher or Lower</DialogDescription>
        </DialogHeader>
        <div role="region" aria-label="Hockey game instructions" tabIndex={0} className="min-h-0 space-y-4 overflow-y-auto overscroll-contain text-sm text-foreground">
          <div className="space-y-2">
            <p className="font-semibold text-[hsl(var(--hk-silver))]">Goal</p>
            <p>Guess which hockey player has more career points.</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[hsl(var(--hk-silver))]">How it works</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>Two players show up with name, position, and country flag</li>
              <li>Tap the one you think has MORE career points</li>
              <li>We reveal both totals right after your pick</li>
              <li>10 rounds per game</li>
              <li>After round 10, open Review matchups to see the pairs, point totals and picks you missed</li>
              <li>Practice your misses pairs a player from each miss with a new opponent. Your original score stays put.</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[hsl(var(--hk-silver))]">Scoring</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li><strong>10 points</strong> per correct answer</li>
              <li><strong>+5 bonus</strong> for every consecutive correct answer</li>
              <li>Your first three correct picks in a row earn 10, 15 and 20 points. A tie keeps the streak going whichever player you picked.</li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-[hsl(var(--hk-silver))]">Modes</p>
            <p className="text-muted-foreground"><strong>Daily:</strong> same matchups for everyone. <strong>Unlimited:</strong> random matchups, play again anytime.</p>
            <p className="text-muted-foreground">Your unfinished Unlimited run stays in this browser. Choose New run for fresh matchups.</p>
            <p className="text-muted-foreground">Confidence challenge gives you eight matchups and two boosts to spend. Its scoring table appears before play.</p>
          </div>
        </div>
        <button type="button" onClick={() => onOpenChange(false)} className="min-h-11 shrink-0 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">Let's play</button>
      </DialogContent>
    </Dialog>
  );
}
