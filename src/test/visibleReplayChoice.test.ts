import { describe, expect, it } from 'vitest';
import { visibleReplayChoice } from './visibleReplayChoice';

describe('US career replay controls', () => {
  it('keeps the recorded extension choices in order until a counter is opened', () => {
    const card = document.createElement('div');
    card.innerHTML = '<details><summary>Set your own counteroffer</summary><button>Send counter</button></details>'
      + '<button>Sign</button><button>Ask for more</button><button>Decline</button>';
    const choices = () => [...card.querySelectorAll('button')].filter(visibleReplayChoice).map(b => b.textContent);
    const details = card.querySelector('details')!;
    expect(choices()).toEqual(['Sign', 'Ask for more', 'Decline']);
    details.open = true;
    expect(choices()).toEqual(['Send counter', 'Sign', 'Ask for more', 'Decline']);
    details.open = false;
    expect(choices()).toEqual(['Sign', 'Ask for more', 'Decline']);
  });

  it('keeps summary actions reachable only when every enclosing panel allows them', () => {
    const outer = document.createElement('details');
    outer.innerHTML = '<summary><button>Read</button></summary><details><summary><button>Inspect</button></summary>'
      + '<button>Send</button></details>';
    const choices = () => [...outer.querySelectorAll('button')].filter(visibleReplayChoice).map(b => b.textContent);
    expect(choices()).toEqual(['Read']);
    outer.open = true;
    expect(choices()).toEqual(['Read', 'Inspect']);
    outer.querySelector('details')!.open = true;
    expect(choices()).toEqual(['Read', 'Inspect', 'Send']);
    outer.open = false;
    expect(choices()).toEqual(['Read']);
  });
});
