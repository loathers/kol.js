import { selectAll, selectOne } from "css-select";
import { type AnyNode, type Document, type Element, isTag } from "domhandler";
import { innerText, removeElement } from "domutils";

import { ELEMENTS, type KoLElement } from "../elements.js";

export type ProfileHeader = {
  playerId: number;
  playerName: string;
  nameEffect: KoLElement | null;
  avatarCell: Element;
  avatarSrc: string;
};

// Crimbo 2026 decorates names with an elemental animation in a span with class
// ncgi{n}. 1-3 are confirmed from live profiles to follow ELEMENTS order; 4 and
// 5 are assumed to.
function parseNameEffect(nameElement: Element) {
  const id = selectOne<AnyNode, Element>(
    "span[class^=ncgi]",
    nameElement,
  )?.attribs.class.match(/^ncgi(\d+)$/)?.[1];
  return (id && ELEMENTS[Number(id) - 1]) || null;
}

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
    // Some name effects repeat the name in overlay spans
    const nameText =
      selectOne<AnyNode, Element>("span[class$=t][class^=ncgi]", nameElement) ??
      nameElement;
    const playerName = innerText(nameText).replace(/\s+/g, " ").trim();
    if (!playerName) continue;

    return {
      playerId: Number(playerId),
      playerName,
      nameEffect: parseNameEffect(nameElement),
      avatarCell,
      avatarSrc,
    };
  }

  return null;
}
