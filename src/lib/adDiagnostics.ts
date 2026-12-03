// Local, in-memory ad diagnostics. Nothing here is stored or sent anywhere.
// "initialized" means this page pushed a unit to the publisher queue, not that
// Google received a request; "filled"/"unfilled" come from AdSense's own
// data-ad-status attribute, and nothing here is an impression count.
export type PlacementStatus = 'suppressed' | 'initialized' | 'filled' | 'unfilled' | 'unknown';
export interface AdDiagnostics {
  library: 'absent' | 'loading' | 'loaded' | 'failed';
  personalized: boolean | null;
  placements: Record<string, { status: PlacementStatus; reason?: string; initAttempts: number }>;
}

const state: AdDiagnostics = { library: 'absent', personalized: null, placements: {} };

declare global { interface Window { __DUKB_AD_DIAGNOSTICS__?: () => AdDiagnostics } }
if (typeof window !== 'undefined') window.__DUKB_AD_DIAGNOSTICS__ = () => JSON.parse(JSON.stringify(state));

export function noteLibrary(library: AdDiagnostics['library']): void { state.library = library; }
export function notePersonalized(value: boolean): void { state.personalized = value; }
export function notePlacement(placement: string, status: PlacementStatus, reason?: string): void {
  const prev = state.placements[placement];
  state.placements[placement] = {
    status, ...(reason && { reason }),
    initAttempts: (prev?.initAttempts ?? 0) + (status === 'initialized' ? 1 : 0),
  };
}
export const readAdDiagnostics = (): AdDiagnostics => JSON.parse(JSON.stringify(state));
