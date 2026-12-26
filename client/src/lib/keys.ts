export const isMac = /Mac/.test(navigator.userAgent);

const MAC_KEYS: Record<string, string> = { Ctrl: '⌘', Shift: '⇧', Delete: '⌫', Enter: 'Return' };

/** The name of a key on this computer's keyboard: 'Ctrl' is '⌘' on a Mac. */
export const keyName = (key: string) => (isMac && MAC_KEYS[key]) || key;
