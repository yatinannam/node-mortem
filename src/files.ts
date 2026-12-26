import { byId } from './dom.ts';

const largest = 1_000_000;
const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

/** The package.json when several files come at once, for example with its lockfile. */
const pick = (files: Iterable<File> | null | undefined): File | undefined => {
  const all = [...(files ?? [])];
  return all.find((file) => file.name === 'package.json') ?? all[0];
};

/** Takes a package.json that is dropped or pasted anywhere on the page, or picked with the button. */
export function takeFiles(take: (text: string, name: string) => void, refuse: (reason: string) => void): void {
  const picker = byId('picker', HTMLInputElement);
  // The style sheet then frames the whole window.
  const setDropping = (isDropping: boolean) => document.body.classList.toggle('dropping', isDropping);

  async function read(file: File | undefined): Promise<void> {
    if (!file) return;
    if (file.size > largest) return refuse('That file is too large to be a package.json.');
    try {
      take(await file.text(), file.name);
    } catch {
      refuse('That could not be read. Use a single package.json file.');
    }
  }

  byId('choose', HTMLButtonElement).addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => {
    void read(pick(picker.files));
    // Otherwise choosing the same file again would not count as a change.
    picker.value = '';
  });

  document.addEventListener('dragover', (event) => {
    if (!hasFile(event)) return;
    event.preventDefault();
    setDropping(true);
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) setDropping(false);
  });
  document.addEventListener('drop', (event) => {
    if (!hasFile(event)) return;
    event.preventDefault();
    setDropping(false);
    void read(pick(event.dataTransfer?.files));
  });
  // A file copied in the file manager. Runs before the box, because a Mac adds the name of the file as text.
  document.addEventListener(
    'paste',
    (event) => {
      const files = [...(event.clipboardData?.files ?? [])];
      // Office programs add a picture to the text that was copied.
      if (!files.length || files.every((file) => file.type.startsWith('image/'))) return;
      event.preventDefault();
      void read(pick(files));
    },
    { capture: true },
  );
}
