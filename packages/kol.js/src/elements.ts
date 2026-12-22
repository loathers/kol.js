export const ELEMENTS = ["hot", "cold", "stench", "spooky", "sleaze"] as const;

export type KoLElement = (typeof ELEMENTS)[number];
