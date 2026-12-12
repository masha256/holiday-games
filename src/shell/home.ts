import type { GameDefinition } from '../games/types';

/** Renders the arcade menu into `el`: a card per game plus a disabled "coming soon" card. */
export function renderHome(el: HTMLElement, games: readonly GameDefinition[]): void {
  const heading = document.createElement('h1');
  heading.className = 'home-heading';
  heading.textContent = 'SELECT A GAME';

  const list = document.createElement('ul');
  list.className = 'cards';

  for (const g of games) {
    const card = document.createElement('a');
    card.className = 'card';
    card.href = `#/${g.id}`;
    const title = document.createElement('h2');
    title.className = 'card-title';
    title.textContent = g.title;
    const blurb = document.createElement('p');
    blurb.className = 'card-blurb';
    blurb.textContent = g.blurb;
    const cta = document.createElement('span');
    cta.className = 'card-cta';
    cta.textContent = '▶ PLAY';
    card.append(title, blurb, cta);
    const item = document.createElement('li');
    item.append(card);
    list.append(item);
  }

  const soon = document.createElement('div');
  soon.className = 'card card--soon';
  soon.setAttribute('aria-disabled', 'true');
  soon.textContent = 'More games coming soon';
  const soonItem = document.createElement('li');
  soonItem.append(soon);
  list.append(soonItem);

  el.replaceChildren(heading, list);
}
