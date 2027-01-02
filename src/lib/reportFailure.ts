// Only the mounted error fallback carries a reference. Never persist an
// exception, its message, a component stack, a query string or a save.
export function renderFailureCode(error: unknown, origin: string): string {
  try {
    if (!(error instanceof Error)) return 'RenderError';
    const type = error instanceof TypeError ? 'TypeError' : error instanceof RangeError ? 'RangeError'
      : error instanceof ReferenceError ? 'ReferenceError' : error instanceof SyntaxError ? 'SyntaxError' : 'RenderError';
    for (const line of (error.stack ?? '').split('\n').slice(1, 10)) {
      const match = line.match(/(?:^|[ (@])(https?:\/\/[^\s()@?#]+\/assets\/([\w-]{1,90}\.js)):(\d{1,7}):(\d{1,8})\)?$/);
      if (match && match[1] === origin + '/assets/' + match[2]) {
        return type + ' ' + match[2] + ':' + match[3] + ':' + match[4];
      }
    }
    return type;
  } catch { return 'RenderError'; }
}

function validReference(marker: unknown): string | undefined {
  return typeof marker === 'string' && /^(?:Render|Type|Reference|Range|Syntax)Error(?: [\w-]{1,90}\.js:\d{1,7}:\d{1,8})?$/.test(marker)
    ? marker : undefined;
}

export function currentFailureCode(): string | undefined {
  return validReference(document.querySelector('[data-dukb-render-failure]')?.getAttribute('data-dukb-render-failure'));
}

export function reportedFailureCode(context: unknown): string | undefined {
  if (!context || typeof context !== 'object' || !('diagnostics' in context)) return;
  const diag = context.diagnostics;
  if (diag && typeof diag === 'object' && 'renderFailure' in diag) return validReference(diag.renderFailure);
}
