/**
 * Props that give an element a tooltip, drawn by the Tooltip component.
 * The shortcut is written for Windows, such as Ctrl+Z.
 */
export const tip = (text: string, shortcut?: string) => ({ 'data-tip': text, 'data-tip-keys': shortcut });
