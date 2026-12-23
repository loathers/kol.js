import { Effect } from "data-of-loathing";

import type { Client } from "../Client.js";
import { EffectList } from "../EffectList.js";
import { gameData } from "../GameData.js";
import { cachedResponse } from "../utils/cached.js";
import type { ApiStatus } from "./ApiStatus.js";

type ParsedEntry = { id: number; duration: number };

export class Effects {
  #client: Client;

  constructor(client: Client) {
    this.#client = client;
    client.on("apiStatus", (status) => this.get.setResponse(status));
  }

  static parseEntries(status: ApiStatus): ParsedEntry[] {
    const effectEntries = Object.values(status.effects).map(
      ([, duration, , , id]) => ({ id, duration }),
    );
    const intrinsicEntries = Object.values(status.intrinsics).map(
      ([, , , id]) => ({ id, duration: Infinity }),
    );
    return [...effectEntries, ...intrinsicEntries];
  }

  static async build(status: ApiStatus): Promise<EffectList> {
    const entries = Effects.parseEntries(status);
    const effects = await gameData.findEffectsByIds(entries.map((e) => e.id));
    const byId = new Map(effects.map((e) => [e.id, e]));
    return new EffectList(
      entries.flatMap(({ id, duration }) => {
        const effect = byId.get(id);
        return effect ? [{ effect, duration }] : [];
      }),
    );
  }

  get = cachedResponse(
    () => this.#client.fetchStatus(),
    (status) => Effects.build(status),
  );

  async hasEffect(effect: Effect): Promise<boolean> {
    return (await this.get()).has(effect);
  }

  async remainingEffectTurns(effect: Effect): Promise<number> {
    return (await this.get()).durationOf(effect);
  }
}
