/** Native: app updates come through the stores and EAS Update. See webUpdates.web.ts. */
export async function reloadIfNewVersion(): Promise<boolean> {
  return false;
}

export function useWebUpdateCheck(): void {}
