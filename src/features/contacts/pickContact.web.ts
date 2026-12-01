// Web: browsers have no address book, so the "from contacts" buttons are hidden.
export const canPickContact = false;

export type PickedContact = { name: string; phone?: string };

export type PickContactResult = PickedContact | { error: 'permission' } | null;

export async function pickContact(): Promise<PickContactResult> {
  return null;
}
