export const validPrefix = value => typeof value === 'string' && /^[A-Z][A-Z0-9]{1,5}$/.test(value);
export const validLanguage = value => typeof value === 'string' && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(value);
export const hasLatinLetters = name => /[A-Z]/.test(name.toUpperCase());

export function derivePrefix(name) {
  const words = name.toUpperCase().match(/[A-Z]+/g) ?? [];
  const initials = words.map(word => word[0]).join('');
  const result = (initials.length >= 2 ? initials : words.join('')).slice(0, 5);
  return result.length >= 2 ? result : 'ATB';
}
