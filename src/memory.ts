// The few choices this page remembers. Other projects share the same address, hence the prefix.

type Choice = 'theme' | 'sound' | 'snow' | 'fog';

const key = (choice: Choice) => `node-mortem-${choice}`;

export function recall(choice: Choice): string | null {
  try {
    return localStorage.getItem(key(choice));
  } catch {
    return null;
  }
}

export function remember(choice: Choice, value: string): void {
  try {
    localStorage.setItem(key(choice), value);
  } catch {
    // Storage is blocked. The choice lasts until the page is closed.
  }
}
