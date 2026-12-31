/** jsdom exposes controls in collapsed details to querySelectorAll. Only the
 * first summary remains available in that case, including in nested panels. */
export function visibleReplayChoice(button: HTMLButtonElement) {
  for (let panel = button.closest('details:not([open])'); panel; panel = panel.parentElement?.closest('details:not([open])') ?? null) {
    if (!panel.querySelector(':scope > summary')?.contains(button)) return false;
  }
  return true;
}
