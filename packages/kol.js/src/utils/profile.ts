import { selectAll, selectOne } from "css-select";
import { type AnyNode, type Document, type Element, isTag } from "domhandler";
import { innerText, removeElement } from "domutils";

export type ProfileHeader = {
  playerId: number;
  playerName: string;
  avatarCell: Element;
  avatarSrc: string;
};

export function findProfileHeader(document: Document): ProfileHeader | null {
  for (const cell of selectAll<AnyNode, Element>("td", document)) {
    const text = innerText(cell);
    const playerId = text.match(/\(#(\d+)\)/)?.[1];
    const nameElement = selectOne<AnyNode, Element>("b", cell);
    if (!playerId || !nameElement) continue;

    let row = cell.parent;
    while (row && (!isTag(row) || row.name !== "tr")) row = row.parent;
    if (!row || !isTag(row)) continue;

    const rowCells = row.children.filter(
      (child): child is Element => isTag(child) && child.name === "td",
    );
    const avatarCell = rowCells.find(
      (candidate) =>
        candidate !== cell &&
        selectOne<AnyNode, Element>("img", candidate) !== null,
    );
    const avatarSrc = avatarCell
      ? selectOne<AnyNode, Element>("img", avatarCell)?.attribs.src
      : undefined;
    if (!avatarCell || !avatarSrc) continue;

    for (const style of selectAll<AnyNode, Element>("style", nameElement))
      removeElement(style);
    const playerName = innerText(nameElement).replace(/\s+/g, " ").trim();
    if (!playerName) continue;

    return { playerId: Number(playerId), playerName, avatarCell, avatarSrc };
  }

  return null;
}
