import { renderFailureCode } from '@/lib/reportFailure';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isStaleChunkError, reloadOnceForStaleChunk } from '@/lib/freshBuild';
import { releasePendingSaves } from '@/lib/safeStorage';
import { browserStorage, heldSaveHere, openGame, setAsideSave } from '@/lib/brokenSaveRecovery';
import type { ContinueSave } from '@/data/continueSaves';

/**
 * Round 544: one game falling over must not take the site with it.
 *
 * WHY THIS EXISTS. On 2026-09-11 a player reported that Club Manager crashed on
 * "See Season Review" and they could not progress. Round 541 fixed the throw.
 * This is the other half: there was no error boundary anywhere in the app, so
 * that throw unmounted the entire React root. The visitor got a white page with
 * no header, no footer, no link home, and no report-a-bug button, because all
 * of those live inside the tree that just came down. From the outside it looks
 * exactly like the whole site is broken, and the only move left is closing the
 * tab.
 *
 * A grep for ErrorBoundary, componentDidCatch and getDerivedStateFromError
 * across the repo returned nothing before this file, so every render bug on any
 * of the 130-odd routes has always cost the whole site rather than one page.
 *
 * WHAT IT DOES NOT DO. It fixes no bug and hides none. A caught error is still
 * logged to the console with its component stack, and the screen says plainly
 * that something broke rather than pretending the page is empty on purpose. The
 * point is that the visitor keeps a way out, and that a save-backed game says
 * out loud that the save is still on the device, because "the page went blank"
 * and "my career is gone" feel identical from the player's side and only one of
 * them is true.
 *
 * WHY IT SITS AROUND Routes AND NOT AROUND App. Inside the Suspense boundary
 * and around the routes only, so the header above it and the global footer
 * below it both survive. The footer is where the report-a-bug button lives, per
 * the standing rule that it stays there, and it is the single most useful thing
 * on the screen at the moment a page has just broken.
 *
 * KEEP THIS COMPONENT'S OWN RENDER TRIVIAL. It is the last thing standing when
 * something else has already failed, so it does no data access, no hooks, no
 * lazy imports and no clock reads. If it throws, there is nothing underneath.
 */

interface Props {
  children: ReactNode;
  /** Resets the boundary when the route changes, so navigating away recovers. */
  resetKey: string;
}

interface State {
  failed: boolean;
  code?: string;
  copy?: 'pending' | 'copied' | 'manual';
  reportMissing?: boolean;
  /** Round 958: the long game on this route, when this browser holds its save. */
  recover?: ContinueSave | null;
  /** Round 958: a fresh start was asked for and the save could not be copied aside. */
  recoverFailed?: boolean;
  /** Round 1144: a game under this boundary was holding a save the browser still refused. */
  unsaved?: boolean;
}

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };
  private copyAttempt = 0;
  private reference: HTMLInputElement | null = null;

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentWillUnmount() {
    this.copyAttempt++;
  }

  copyCode = async () => {
    const { code } = this.state;
    if (!code || this.state.copy === 'pending') return;
    const attempt = ++this.copyAttempt;
    this.setState({ copy: 'pending' });
    try {
      await navigator.clipboard.writeText(code);
      if (attempt === this.copyAttempt) this.setState({ copy: 'copied' });
    } catch {
      if (attempt !== this.copyAttempt) return;
      this.setState({ copy: 'manual' }, () => {
        this.reference?.focus();
        this.reference?.select();
      });
    }
  };

  openReport = () => {
    const trigger = document.getElementById('dukb-report-problem');
    if (!trigger) { this.setState({ reportMissing: true }); return; }
    this.setState({ reportMissing: false });
    trigger.focus();
    trigger.click();
  };

  /* Round 958: before this, the only button here reloaded the page, which read
     the same broken save and broke the same way, so a long game whose save
     throws while drawing trapped the player. Starting fresh moves the save to a
     dated backup key first (src/lib/brokenSaveRecovery.ts copies it, reads the
     copy back, and only then removes the original), then opens the game's own
     address, which with no save is its start screen. If the copy fails nothing
     is removed and the screen says so. This screen cannot tell a broken save
     from a code bug, so the move is reversible: on the game's page
     src/components/BrokenSaveRestore.tsx offers the backup back. */
  startFresh = () => {
    const entry = this.state.recover;
    if (!entry) return;
    const moved = setAsideSave(entry, browserStorage());
    if (!moved.ok) { this.setState({ recoverFailed: true }); return; }
    openGame(entry.path);
  };

  componentDidCatch(error: Error, info: ErrorInfo) {
    /* Round 1144 review: the game under this boundary is unmounted by now,
       and a save the browser had refused, which it was holding in the open
       page for the player's Retry, went with it. Each waiting save gets one
       last try here, and after that nothing is held: the reload below used to
       be refused for the sake of a save that was already gone, which swapped
       a page one reload away from working for this screen. When a save was
       still refused the screen says so instead of only "it is still on this
       device". */
    const unsaved = !releasePendingSaves();
    /* Round 667: a stale chunk after a deploy is not a broken page, it is a
       page one reload away from working. Reload once, through the same guard
       freshBuild uses, before painting the boundary. */
    if (isStaleChunkError(error) && reloadOnceForStaleChunk()) { this.setState({ failed: false }); return; }
    /* Console only. No network call: a crash reporter here would be one more
       thing that can fail while something is already failing, and the report a
       bug button below gives the player a way to tell us in their own words. */
    console.error('A page failed to render:', error, info.componentStack);
    /* Round 958: looked up here, once, and not in render, which stays free of
       storage reads. Null on any route without a save in this browser, and
       null for a chunk that failed to load: that is the network or a deploy,
       never the save, so the reload is the only honest offer there. */
    this.setState({ code: renderFailureCode(error, window.location.origin), recover: isStaleChunkError(error) ? null : heldSaveHere(), recoverFailed: false, unsaved });
  }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) {
      this.copyAttempt++;
      this.setState({ failed: false, code: undefined, copy: undefined, reportMissing: false, recover: null, recoverFailed: false, unsaved: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="min-w-0 max-w-md w-full py-6 text-center">
          <div className="text-4xl mb-3" aria-hidden="true">😬</div>
          <h1 className="text-xl font-bold font-display text-foreground mb-2">
            This page broke
          </h1>
          <p className="text-sm text-muted-foreground mb-1">
            We couldn’t display this page. Try loading it again.
          </p>
          <p className="text-sm text-muted-foreground mb-5">
            Any progress saved in this browser is still on this device.
          </p>
          {this.state.unsaved && (
            <p role="status" data-dukb-unsaved-lost="" className="text-sm text-muted-foreground mb-5">
              Your latest changes had not been saved yet when this happened, so those did not make
              it. Everything saved before them is still here.
            </p>
          )}
          <div className="flex flex-wrap gap-2 justify-center">
            <a
              href="/"
              className="px-5 py-2.5 bg-primary text-primary-foreground rounded-full font-bold text-sm hover:opacity-90 transition-opacity"
            >
              Back to the games
            </a>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-secondary text-foreground rounded-full font-bold text-sm hover:bg-secondary/70 transition-colors"
            >
              Try this page again
            </button>
            {this.state.recover && (
              <button
                type="button"
                data-dukb-fresh-start=""
                onClick={this.startFresh}
                className="px-5 py-2.5 bg-secondary text-foreground rounded-full font-bold text-sm hover:bg-secondary/70 transition-colors"
              >
                Start a fresh game
              </button>
            )}
          </div>
          {this.state.recover && !this.state.recoverFailed && (
            <p className="mt-4 text-xs text-muted-foreground">
              If trying again keeps breaking, you can start a fresh game. Your old save gets moved
              aside to a backup in this browser, not deleted, and the game offers to put it back
              next time you open it. Each game keeps its three newest backups.
            </p>
          )}
          {this.state.recoverFailed && (
            <p role="alert" className="mt-4 text-xs text-muted-foreground">
              Your browser would not let us move the old save aside, so we left it exactly where it
              was and did not start over.
            </p>
          )}
          {this.state.code && (
            <section aria-label="Error reference" data-dukb-render-failure={this.state.code}
              className="mt-5 space-y-2 rounded-xl border border-border bg-card p-3 text-left text-sm">
              <h2 className="font-semibold">Error reference</h2>
              <input ref={el => { this.reference = el; }} aria-label="Error code" readOnly value={this.state.code}
                onFocus={event => event.currentTarget.select()}
                className="min-h-11 w-full rounded-md border border-border bg-background px-2 font-mono text-xs" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Tell us the last action you took. Leave game and browser details on to include this reference for this page.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={this.copyCode} disabled={this.state.copy === 'pending'}
                  className="min-h-11 flex-1 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-60">
                  Copy error code
                </button>
                <button type="button" onClick={this.openReport} aria-label="Report a problem with this page" className="min-h-11 flex-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground">
                  Report a problem
                </button>
              </div>
              <div role="status" className="text-xs text-muted-foreground">
                {this.state.copy === 'copied' && 'Error code copied.'}
                {this.state.copy === 'manual' && 'Use Copy on the selected code. You can still report the error.'}
                {this.state.reportMissing && <p>Use Report a problem at the bottom of the page when it loads.</p>}
              </div>
            </section>
          )}
          {!this.state.code && <p className="mt-5 text-xs text-muted-foreground">Use Report a problem at the bottom of the page.</p>}
        </div>
      </div>
    );
  }
}

export default RouteErrorBoundary;
