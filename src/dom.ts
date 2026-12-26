import type { Source } from './types.ts';

type Child = Node | string | undefined | false;

/** Creates an element. Strings are always inserted as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

/** Draws lines. `paths` maps a class to its path, or to several paths that have to move apart. */
export function svg(viewBox: string, className: string, paths: Record<string, string | string[]>): SVGSVGElement {
  const space = 'http://www.w3.org/2000/svg';
  const image = document.createElementNS(space, 'svg');
  image.setAttribute('viewBox', viewBox);
  image.setAttribute('class', className);
  image.setAttribute('aria-hidden', 'true');
  for (const [name, drawn] of Object.entries(paths)) {
    for (const data of [drawn].flat().filter(Boolean)) {
      const path = document.createElementNS(space, 'path');
      path.setAttribute('class', name);
      path.setAttribute('d', data);
      image.append(path);
    }
  }
  return image;
}

/** Opens in a new tab, because the results would be lost otherwise. #new-tab says so to screen readers. */
export const externalLink = ({ text, url }: Source): HTMLAnchorElement =>
  el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-describedby': 'new-tab' }, ...breakable(text, /(?<=[/.])/));

/** Opens a dialog. The style sheet locks the page behind it, and needs to know if a scroll bar goes away. */
export function openModal(dialog: HTMLDialogElement): void {
  const { classList, clientWidth } = document.documentElement;
  classList.toggle('had-scroll-bar', innerWidth > clientWidth);
  dialog.showModal();
}

/** Text that may break at the given places, so long addresses do not break in the middle of a word. */
export const breakable = (text: string, places = /(?<=\/)(?!\/)/): Node[] =>
  text.split(places).flatMap((part, i) => [...(i ? [el('wbr')] : []), document.createTextNode(part)]);

export function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing element #${id}`);
  return element;
}
