import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FootballConnect4HowToPlay({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-primary font-display">
            How to Play
          </DialogTitle>
          <DialogDescription>
            <strong>Soccer Connect 4</strong> mixes classic Connect 4 with soccer trivia. Two players, one board.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm text-foreground">
          <div className="space-y-2">
            <h4 className="font-semibold text-primary">Rules:</h4>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>🔵 Blue and 🔴 Red take turns</li>
              <li>Pick a column. Your piece drops to the lowest empty row</li>
              <li>
                Name a soccer player who matches <strong>both</strong> the column attribute
                (top) and the row attribute (left side)
              </li>
              <li>Valid answer places your piece</li>
              <li>First to <strong>4 in a row</strong> wins, horizontal, vertical, or diagonal</li>
              <li>Each player gets used once per game</li>
            </ul>
          </div>
          <div className="space-y-2">
            <h4 className="font-semibold text-primary">Example:</h4>
            <p className="text-muted-foreground">
              Column says <em>"Played for Barcelona"</em>, row says{' '}
              <em>"World Cup Winner"</em>. Answer: <strong>Thierry Henry</strong>{' '}
              (Barcelona and the 1998 World Cup).
            </p>
          </div>
          <div className="space-y-2">
            <h4 className="font-semibold text-primary">What the clues mean:</h4>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li><em>"Played for X"</em> counts ANY time in their career, not just right now</li>
              <li><em>"Played with Messi"</em> means an actual teammate at some point: same club at the same time (Barca, PSG or Inter Miami years all count)</li>
              <li>Award clues (Ballon d'Or, World Cup) count any year they won it</li>
              <li>Peak market value uses the highest recorded estimate in euros. A transfer fee is the amount a club paid for a move.</li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
