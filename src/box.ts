import { byId } from './dom.ts';
import { parsePackageJson } from './parse.ts';
import { parseRepoLink } from './source.ts';

/** What the text in the box is, without asking anyone. `undefined`: nothing that can be examined yet. */
export function readBox(text: string): { packages: number } | { place: string } | undefined {
  const link = parseRepoLink(text);
  if (link) return { place: [link.repo, ...link.folder].join('/') };
  const parsed = parsePackageJson(text);
  return parsed.ok ? { packages: parsed.dependencies.length } : undefined;
}

const inPackages = (count: number) => `${count} ${count === 1 ? 'package' : 'packages'}`;

/** The box for a file, a link or a pasted text. Its button says what it is about to examine. */
export class Box {
  readonly #text = byId('paste', HTMLTextAreaElement);
  readonly #button = byId('examine', HTMLButtonElement);
  readonly #hint = byId('drop-hint', HTMLElement);
  readonly #clear = byId('clear', HTMLButtonElement);
  readonly #status = byId('box-status', HTMLElement);
  #busy = '';

  /** `changed` runs when the visitor changes the text, and not when the page does. */
  constructor(changed: () => void) {
    this.#text.addEventListener('input', (event) => {
      this.#refresh();
      changed();
      if ((event as InputEvent).inputType === 'insertFromPaste') this.#showStart();
    });
    this.#clear.addEventListener('click', () => {
      this.text = '';
      this.#text.focus();
      changed();
    });
    // Whoever pastes right after opening the page means this box.
    document.addEventListener('paste', (event) => {
      const isElsewhere = event.target instanceof Element && event.target.closest('input, textarea');
      const isCovered = this.#text.closest('[hidden]') || document.querySelector('dialog[open]');
      const text = event.clipboardData?.getData('text/plain');
      if (event.defaultPrevented || isElsewhere || isCovered || !text) return;
      event.preventDefault();
      this.text = text;
      this.#text.focus();
      changed();
      this.#showStart();
    });
    this.#refresh();
  }

  get text(): string {
    return this.#text.value;
  }

  set text(text: string) {
    this.#text.value = text;
    this.#refresh();
  }

  /** The button stays focusable while busy, so keyboard users keep their place. Without a label it is free again. */
  setBusy(label: string): void {
    this.#busy = label;
    this.#button.setAttribute('aria-disabled', String(label !== ''));
    this.#refresh();
  }

  #refresh(): void {
    const { value } = this.#text;
    const content = readBox(value);
    const what = !content ? 'dependencies' : 'place' in content ? content.place : inPackages(content.packages);
    this.#button.textContent = this.#busy || `Examine ${what}`;
    this.#clear.hidden = !value;
    this.#hint.hidden = !!value;
    const found = content && 'packages' in content ? `${inPackages(content.packages)} found` : '';
    if (this.#status.textContent !== found) this.#status.textContent = found;
  }

  /** The end of a package.json is a row of braces. The start says what it is. */
  #showStart(): void {
    requestAnimationFrame(() => (this.#text.scrollTop = 0));
  }
}
