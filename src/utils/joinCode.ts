export const JOIN_CODE_LENGTH = 6;

/** Keeps the code characters from typed or pasted text, including a pasted invite link. */
export function cleanJoinCode(raw: string): string {
  const fromLink = /\/join\/([a-z0-9]+)/i.exec(raw);
  return (fromLink ? fromLink[1] : raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, JOIN_CODE_LENGTH);
}
