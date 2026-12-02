import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deep?: boolean;
}

export function FootballGridHowToPlay({ open, onOpenChange, deep = false }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl font-display">{deep ? 'How to play Deep Cuts' : 'How to Play'}</DialogTitle>
          <DialogDescription>Fill the 3×3 grid with valid players.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>Each cell needs a player who matches its row and <strong>every part</strong> of its column. Use a different player in each cell.</p>
          {deep && <p>For Colts, 1,000 rushing yards in a season and Round 6 or later, you need a player who played for the Colts, hit 1,000 rushing yards in a season and was picked in Round 6 or later. These can come from different years. Stats cover NFL regular seasons from 1999 to 2024.</p>}
          <ul className="list-disc list-inside space-y-1">
            <li>Tap a cell, type a player name, and submit</li>
            <li>Correct answers turn green and show a rarity percentage</li>
            <li>A wrong answer costs one guess</li>
            <li>{deep ? 'You get nine guesses for nine squares.' : 'You get 15 guesses or can switch on unlimited guesses.'}</li>
          </ul>
          <div className="pt-2 border-t border-border">
            <p className="font-semibold text-foreground mb-1">Rarity Score</p>
            <p className="text-xs">
              Each correct pick shows what percent of players picked the same name. Lower is more impressive.
            </p>
          </div>
          <p>A new grid drops at midnight Eastern time. Deep Cuts and Classic keep separate progress.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
