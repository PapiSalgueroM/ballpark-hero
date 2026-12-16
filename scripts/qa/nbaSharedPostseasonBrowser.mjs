// Drive newly created Linked NBA worlds through each accepted postseason command.
export async function playNbaSharedPostseasonRounds(page) {
  const phase = page.locator('[data-shared-season-phase]');
  const command = page.getByRole('button', { name: 'Play next postseason round', exact: true });
  for (const label of ['Play-in', 'First round', 'Conference semifinals', 'Conference finals', 'NBA Finals']) {
    await phase.filter({ hasText: new RegExp('^Postseason · ' + label + ' next$') }).waitFor({ timeout: 30_000 });
    await command.click({ timeout: 30_000 });
  }
  await phase.filter({ hasText: /^Season complete$/ }).waitFor({ timeout: 30_000 });
}
