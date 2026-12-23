import { describe, expect, it, vi } from "vitest";

import { GameData, gameData } from "./GameData.js";

describe("findFolderByOffset", () => {
  it("walks the folders in order", async () => {
    for (let offset = 1; offset <= 28; offset += 1) {
      const folder = await gameData.findFolderByOffset(offset);
      expect(folder?.id).toBe(6617 + offset);
    }
  });

  it("resolves 01 to folder (red), not to item 1", async () => {
    // Item 1 is the seal-clubbing club, which is what an offset read as an
    // item id produces.
    const folder = await gameData.findFolderByOffset(1);
    expect(folder).toMatchObject({ id: 6618, name: "folder (red)" });
  });

  it("only ever resolves to a folder", async () => {
    for (const offset of [1, 12, 20, 22, 28]) {
      const folder = await gameData.findFolderByOffset(offset);
      expect(folder?.name).toMatch(/^folder \(/);
    }
  });

  it.each([0, -1, 999])("has no folder at %i", async (offset) => {
    await expect(gameData.findFolderByOffset(offset)).resolves.toBeNull();
  });
});

describe("reload", () => {
  it("clears caches made with gameData.cached", async () => {
    let calls = 0;
    const count = gameData.cached(() => Promise.resolve(++calls));
    await count();
    await count();
    expect(calls).toBe(1);

    await gameData.reload();
    await expect(count()).resolves.toBe(2);
  });

  it("leaves the data usable", async () => {
    await gameData.reload();
    await expect(gameData.findFolderByOffset(1)).resolves.toMatchObject({
      id: 6618,
    });
  });
});

function source(load: () => Promise<void>) {
  return {
    load,
    get query(): never {
      throw new Error("not used");
    },
  };
}

describe("load", () => {
  it("tries again after a failed load", async () => {
    const load = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("unreachable"))
      .mockResolvedValueOnce(undefined);
    const data = new GameData(source(load));

    await expect(data.load()).rejects.toThrow("unreachable");
    await expect(data.load()).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("loads only once when it succeeds", async () => {
    const load = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const data = new GameData(source(load));

    await data.load();
    await data.load();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
