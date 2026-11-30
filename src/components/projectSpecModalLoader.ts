type ProjectSpecModalModule = typeof import('./ProjectSpecModal');

let modulePromise: Promise<ProjectSpecModalModule> | null = null;

/**
 * Shared, memoized loader for the spec modal chunk. Called on card hover/focus
 * so the chunk is already parsed by the time the user clicks, which keeps the
 * first morph from stalling on a network fetch + Suspense round-trip.
 */
export function loadProjectSpecModal(): Promise<ProjectSpecModalModule> {
  if (!modulePromise) {
    modulePromise = import('./ProjectSpecModal').catch((error: unknown) => {
      modulePromise = null;
      throw error;
    });
  }
  return modulePromise;
}
