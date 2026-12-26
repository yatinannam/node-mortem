import { byId, el, openModal } from './dom.ts';
import { drawShareImage, drawStoneImage, toPng } from './share.ts';
import { chooseStones, type Grave } from './summary.ts';
import { toMarkdown } from './todo.ts';

export interface Result {
  graves: Grave[];
  examinedAt: Date;
  /** The short link of the repository, if the file came from one. */
  link?: string | undefined;
}

const flashes = new Map<HTMLButtonElement, number>();

/** Shows the outcome on the button for a moment. */
function flash(button: HTMLButtonElement, text: string): void {
  clearTimeout(flashes.get(button));
  const usual = (button.dataset.usual ??= button.textContent ?? '');
  button.textContent = text;
  byId('announcer', HTMLElement).textContent = text;
  flashes.set(button, window.setTimeout(() => (button.textContent = usual), 2000));
}

async function copy(button: HTMLButtonElement, text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    flash(button, 'Copied');
  } catch {
    flash(button, 'Copying was blocked');
  }
}

/** Connects the buttons that take a result out of the page. Returns a function that enables them. */
export function setUpSharing(current: () => Result, chosen: () => Grave | undefined): (isReady: boolean) => void {
  const share = byId('share', HTMLButtonElement);
  const shareOne = byId('share-one', HTMLButtonElement);
  const copyList = byId('copy-list', HTMLButtonElement);
  const copyLink = byId('copy-link', HTMLButtonElement);
  const dialog = byId('share-dialog', HTMLDialogElement);
  const canvas = byId('share-canvas', HTMLCanvasElement);
  const note = byId('share-note', HTMLElement);
  const send = byId('share-send', HTMLButtonElement);
  const download = byId('share-download', HTMLButtonElement);
  const copyImage = byId('share-copy', HTMLButtonElement);
  let fileName = 'node-mortem.png';
  const imageFile = async () => new File([await toPng(canvas)], fileName, { type: 'image/png' });

  copyList.addEventListener('click', () => {
    const { graves, examinedAt, link } = current();
    void copy(copyList, toMarkdown(graves, examinedAt, link));
  });
  copyLink.addEventListener('click', () => void copy(copyLink, location.href));

  async function offer(draw: () => Promise<void>, name: string, hint: string): Promise<void> {
    fileName = name;
    let isDrawn = true;
    try {
      await draw();
    } catch {
      isDrawn = false;
    }
    for (const part of [canvas, download, copyImage]) part.hidden = !isDrawn;
    const probe = new File([], fileName, { type: 'image/png' });
    send.hidden = !isDrawn || !navigator.canShare?.({ files: [probe] });
    if (!dialog.open) openModal(dialog);
    note.textContent = isDrawn ? `${hint}Nothing has been uploaded.` : 'This browser could not draw the image.';
  }
  share.addEventListener('click', () => {
    const { graves, examinedAt, link } = current();
    const draw = () => drawShareImage(canvas, graves, examinedAt, link);
    void offer(draw, 'node-mortem.png', 'It names the packages on the four large stones. ');
  });
  shareOne.addEventListener('click', () => {
    const grave = chosen();
    if (!grave) return;
    const name = grave.facts.name.replace(/[^a-z0-9.-]+/gi, '-').replace(/^-+/, '');
    void offer(() => drawStoneImage(canvas, grave, current().examinedAt), `node-mortem-${name}.png`, '');
  });
  byId('share-close', HTMLButtonElement).addEventListener('click', () => dialog.close());

  send.addEventListener('click', async () => {
    try {
      await navigator.share({ files: [await imageFile()] });
    } catch {
      // The visitor closed the share sheet.
    }
  });
  download.addEventListener('click', async () => {
    const url = URL.createObjectURL(await imageFile());
    el('a', { href: url, download: fileName }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });
  copyImage.addEventListener('click', async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(canvas) })]);
      flash(copyImage, 'Copied');
      // The page behind an open dialog is silent, so this is said inside it.
      note.textContent = 'The image is on your clipboard.';
    } catch {
      note.textContent = 'This browser did not allow copying. Download the image instead.';
    }
  });

  return (isReady) => {
    const { graves, link } = isReady ? current() : { graves: [], link: undefined };
    copyList.disabled = !isReady;
    share.disabled = !isReady || chooseStones(graves).length === 0;
    copyLink.hidden = !link;
  };
}
