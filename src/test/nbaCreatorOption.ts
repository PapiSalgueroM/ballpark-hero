import { screen, within } from '@testing-library/react';

// Resolve a unique visible label, then check the button's accessible name
// among its peers without computing names for every avatar accessory.
export function nbaCreatorOption(label: RegExp) {
  const group = screen.getByText(label).closest('button')?.parentElement;
  if (!group) throw new Error(`Missing creator option group for ${label}`);
  return within(group).getByRole('button', { name: label });
}
