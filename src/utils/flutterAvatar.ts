// The Flutter AppAvatar palette and name hash, so a traveler has the same colour in both apps.
const AVATARS = ['#0E6B5E', '#B98A3E', '#5B7FBD', '#8B5FBF', '#C16E5C', '#4F9B6E', '#B5548E', '#3D8FA6', '#A6763D', '#6B7FA0'];

export const avatarColor = (name: string) =>
  AVATARS[[...name.trim().toLowerCase()].reduce((hash, ch) => (hash * 31 + ch.charCodeAt(0)) % 4294967296, 0) % AVATARS.length];
