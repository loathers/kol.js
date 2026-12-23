import { Item } from "data-of-loathing";

import type { Client } from "../Client.js";
import { gameData } from "../GameData.js";
import { cachedResponse } from "../utils/cached.js";

export class Inventory {
  #client: Client;

  constructor(client: Client) {
    this.#client = client;
    client.on("equip", () => this.get.invalidate());
    client.on("unequip", () => this.get.invalidate());
  }

  get = cachedResponse(
    () =>
      this.#client.fetchJson<Record<string, string>>("api.php", {
        query: { what: "inventory", for: `${this.#client.username} bot` },
      }),
    async (raw): Promise<Map<Item, number>> => {
      const ids = Object.keys(raw).map(Number);
      const items = await gameData.findItemsByIds(ids);
      return new Map(items.map((item) => [item, Number(raw[String(item.id)])]));
    },
  );
}
