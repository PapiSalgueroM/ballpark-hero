import assert from 'node:assert/strict';

const button = (target, name) => target.getByRole('button', { name, exact: typeof name === 'string' });

export async function acknowledgeSoccerChance(page, save, savedChange) {
  const wheel = save.career.chanceWheel;
  if (!wheel || wheel.seen) return save;
  const dialog = page.locator('[data-career-chance-wheel]');
  await button(dialog, 'Show result').click();
  await button(dialog, 'Continue').click();
  const after = await savedChange(page, save.raw);
  assert.deepEqual(after.career.chanceWheel, { ...wheel, seen: true });
  return after;
}

export async function settleSoccerSeason(page, save, year, savedChange) {
  let current = save;
  for (let step = 0; step < 24; step++) {
    current = await acknowledgeSoccerChance(page, current, savedChange);
    const { career } = current;
    assert.equal(career.seasons.at(-1).year, year);
    if (career.phase === 'playing') return current;
    let action;
    switch (career.phase) {
      case 'newspaper':
        action = button(page, /^Continue to Season Summary/);
        break;
      case 'season_summary': case 'international_debut': case 'world_cup':
      case 'rivalry_event': case 'red_card_appeal_result': case 'ballon_dor':
        action = button(page, /^Continue/);
        break;
      case 'rehab_choice':
        action = button(page, /Follow the club's plan/);
        break;
      case 'random_events': case 'moral_dilemma': {
        const pending = career.phase === 'random_events' ? career.pendingEvents[0] : career.pendingMoralDilemma;
        if (pending) {
          const label = page.getByText(pending.choices[0].label, { exact: true });
          action = page.locator('button:visible').filter({ has: label });
        } else action = button(page, /^Continue/);
        break;
      }
      case 'social_media_action':
        action = career.pendingCoverAthleteEvent ? button(page, /Decline: Stay Selective/)
          : career.socialMediaActionUsedThisSeason ? button(page, /^Continue/) : button(page, /Post training video/i);
        break;
      case 'transfer_window':
        action = button(page, /^(?:Stay (?:at|and|with)|Reject & Stay|Reject and stay|Renew at current club|Accept (?:the )?extension|Sign (?:the )?extension|Refuse to leave|Continue at)/i);
        if (!await action.first().isVisible()) {
          await button(page, /^Review contract with/).first().click();
          action = button(page.locator('[data-soccer-offer-review]'), 'Sign contract');
        }
        break;
      default:
        throw new Error('No normal settlement action for the ' + year + ' phase ' + career.phase);
    }
    try {
      await action.first().click();
    } catch (error) {
      const pending = career.phase === 'random_events' ? career.pendingEvents[0] : career.pendingMoralDilemma;
      const headings = await page.getByRole('heading').allTextContents();
      throw new Error(year + ' ' + career.phase + ' ' + (pending?.title ?? '') + ' visible headings ' + JSON.stringify(headings), { cause: error });
    }
    current = await savedChange(page, current.raw);
  }
  throw new Error('The normal ' + year + ' season did not return to its career hub.');
}
