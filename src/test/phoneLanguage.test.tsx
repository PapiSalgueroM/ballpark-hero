import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PhonePanel from '@/components/soccer-career/PhonePanel';
import { portuguese } from '@/components/soccer-career/phonePortuguese';
import { answerPhoneText, initCareer, type CareerState } from '@/lib/soccerCareerEngine';
import { PHONE_POOL } from '@/lib/careerEras';
import { CONVOS, CONTACTS, convoTopic, mirrorLegacyMessage, phoneThreads, threadReplies } from '@/lib/soccerPhone';

const key = 'dukb-phone-language';
function fixture() {
  const c = initCareer('Taylor', 'England', 'CM', 'modern',
    { pace: 60, shooting: 60, passing: 60, dribbling: 60, defending: 60, physical: 60, reflexes: 60 }, 60, 2026,
    [{ id: 'fixture-club', name: 'Fixture Academy', country: 'England', tier: 2, color: '#168256', league: 'Fixture League' }]);
  c.phone!.threads = [];
  c.phoneInbox = [];
  return c;
}

function mount(initial: CareerState) {
  const answered = vi.fn();
  let current = initial;
  function Harness() {
    const [c, set] = useState(initial);
    return <PhonePanel career={c} onClose={vi.fn()} onBuyItem={vi.fn()} onMoney={vi.fn()}
      onAnswer={(id, i) => {
        answered(id, i);
        current = answerPhoneText(structuredClone(c), id, i);
        set(current);
      }} />;
  }
  return { ...render(<Harness />), answered, state: () => current };
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const pt = async () => {
  press('Português');
  await screen.findByRole('dialog', { name: 'Seu celular' });
};
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(0.314159);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('Soccer Career phone language', () => {
  it('covers every contact, topic, prompt, reply and legacy inbox entry without interpreting unknown strings', () => {
    const lines = [
      ...CONTACTS.flatMap(c => [c.name, c.blurb]),
      ...CONVOS.flatMap(c => [convoTopic(c), ...c.beats.flatMap(b => [
        b.text, ...b.replies.flatMap(r => [r.say, r.label, r.back, r.nextText]),
      ])]),
      ...PHONE_POOL.flatMap(m => [m.from, m.text, ...m.choices.flatMap(c => [c.label, c.reply])]),
    ];
    // These labels and the emoji have the same spelling in both languages.
    const unchanged = new Set(lines.filter(line => line && portuguese(line) === line));
    expect(unchanged).toEqual(new Set(['Rival', 'Ok', 'Podcast', '👍']));
    for (const text of ['__proto__', 'toString', 'constructor', 'A note from a previous season']) expect(portuguese(text)).toBe(text);
  });

  it('opens a contact, keeps a live choice through language switches and gets the same result as English', async () => {
    const c = fixture();
    const original = JSON.stringify(c);
    const ui = mount(c);
    expect(localStorage.length).toBe(0);
    await pt();
    expect(localStorage.getItem(key)).toBe('pt-BR');
    press(/Contatos/);
    press(/Mãe/);
    press('Deixar sua mãe cuidar de você');
    expect(ui.answered).toHaveBeenCalledWith('open:mum', 0);
    const thread = phoneThreads(ui.state())[0];
    expect(thread.pending).toMatchObject({ convo: 'mum_checkin', beat: 0 });
    const before = JSON.stringify(ui.state());
    const wanted = answerPhoneText(structuredClone(ui.state()), thread.id, 1);
    press('English');
    expect(button('Be honest')).toBeVisible();
    expect(JSON.stringify(ui.state())).toBe(before);
    await pt();
    press('Ser sincero');
    expect(ui.answered).toHaveBeenCalledTimes(2);
    expect(ui.answered).toHaveBeenLastCalledWith(thread.id, 1);
    expect(ui.state()).toEqual(wanted);
    expect(screen.getByText(/mandar uma lasanha/)).toBeVisible();
    expect(button('Contar a verdade')).toBeVisible();
    expect(JSON.stringify(c)).toBe(original);
    ui.unmount();
    const reopened = mount(structuredClone(wanted));
    await screen.findByRole('dialog', { name: 'Seu celular' });
    press(/Mensagens/);
    press(/Mãe/);
    expect(button('Contar a verdade')).toBeVisible();
    press('English');
    expect(button('Tell her the truth')).toBeVisible();
    expect(reopened.answered).not.toHaveBeenCalled();
    expect(reopened.state()).toEqual(wanted);
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem(key)).toBe('en');
  });

  it('replies to a saved inbox message once and keeps the original penalty and relationship change', async () => {
    const c = fixture();
    const msg = PHONE_POOL.find(m => m.id === 'mum_call')!;
    c.phoneInbox = [{ ...msg, id: 'old-answer', defId: msg.id, year: 2026 }];
    mirrorLegacyMessage(c, 'old-answer', msg.from, msg.text, 2026);
    const thread = phoneThreads(c)[0];
    const expected = answerPhoneText(structuredClone(c), thread.id, 1);
    const ui = mount(c);
    await pt();
    press(/Mensagens/);
    press(/Mãe/);
    press('Ler e não responder');
    expect(ui.state()).toEqual(expected);
    expect(ui.state().phoneInbox![0].answered).toBe(1);
    expect(ui.state().karma).toBeLessThan(c.karma!);
    expect(ui.answered).toHaveBeenCalledExactlyOnceWith(thread.id, 1);
    expect(screen.queryByRole('button', { name: 'Ler e não responder' })).toBeNull();
    expect(threadReplies(c, thread)).toHaveLength(2);
  });

  it('resumes a deferred relocation decision, applies its effect once and closes the prompt in both languages', async () => {
    const c = fixture();
    Object.assign(c, { phase: 'playing', age: 22, hasRelationship: true, morale: 50, karma: 50 });
    const ui = mount(c);
    await pt();
    press(/Contatos/);
    press(/Seu amor/);
    press('Perguntar se toparia uma mudança');
    const before = phoneThreads(ui.state())[0];
    expect(before.pending).toMatchObject({ convo: 'partner_move', beat: 0 });
    press('Dizer que sim de coração');
    const saved = structuredClone(ui.state());
    expect(saved.morale).toBe(56);
    expect(saved.karma).toBe(54);
    expect(phoneThreads(saved)[0].rel).toBe(before.rel + 10);
    ui.unmount();
    const restored = mount(structuredClone(saved));
    await screen.findByRole('dialog', { name: 'Seu celular' });
    press(/Contatos/);
    press(/Seu amor/);
    press(/Abrir conversa/);
    expect(restored.state()).toEqual(saved);
    press('Onde pudesse jogar');
    const after = restored.state();
    expect(phoneThreads(after)[0].pending).toBeNull();
    expect(after.phone!.offers).toBe(saved.phone!.offers + 1);
    press('English');
    expect(screen.getByText(/Nothing to answer right now/)).toBeVisible();
    expect(answerPhoneText(after, before.id, 1)).toEqual(after);
    expect(restored.answered).toHaveBeenCalledExactlyOnceWith(before.id, 1);
  });

  it('leaves an existing save alone when preference writes fail, keeps replies accessible and permits a retry', async () => {
    const c = fixture();
    const bytes = JSON.stringify(c);
    localStorage.setItem('soccerCareerSave', bytes);
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('Full'); });
    const ui = mount(c);
    await pt();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Idioma só nesta sessão.'));
    expect(write).toHaveBeenCalledExactlyOnceWith(key, 'pt-BR');
    expect(button(/Contatos/)).toBeVisible();
    press('English');
    await pt();
    expect(localStorage.getItem(key)).toBe('pt-BR');
    expect(localStorage.getItem('soccerCareerSave')).toBe(bytes);
    expect(ui.answered).not.toHaveBeenCalled();
    expect(JSON.stringify(ui.state())).toBe(bytes);
  });
});
