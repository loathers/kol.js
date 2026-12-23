import {
  AscensionClass,
  Consumable,
  Effect,
  EffectModifiers,
  EffectQuality,
  Equipment,
  Familiar,
  FamiliarModifiers,
  Item,
  ItemModifiers,
  ItemUse,
  Location,
  type Modifier,
  Monster,
  Path,
  Skill,
  SkillModifiers,
  createClient,
} from "data-of-loathing";

import { type CachedFn, cached } from "./utils/cached.js";

export type ItemWithDetail = Item & {
  equipment: Equipment | null;
  consumable: Consumable | null;
};

const FISHY = 549;

/** `folder (red)`. */
const FIRST_FOLDER_ITEM_ID = 6618;

type DataSource = Pick<ReturnType<typeof createClient>, "load" | "query">;

export class GameData {
  #client: DataSource;
  #loadPromise: Promise<void> | null = null;
  #attempt = 0;
  #caches = new Set<Pick<CachedFn<unknown>, "invalidate">>();

  constructor(client: DataSource = createClient()) {
    this.#client = client;
  }

  async load(): Promise<void> {
    this.#loadPromise ??= this.#fetch();
    await this.#loadPromise;
  }

  /** Picks up newer data if there is any, and clears every cache made with {@link GameData.cached}. */
  async reload(): Promise<void> {
    this.#loadPromise = this.#fetch();
    await this.#loadPromise;
    for (const cache of this.#caches) cache.invalidate();
  }

  async #fetch(): Promise<void> {
    const attempt = ++this.#attempt;
    try {
      await this.#client.load();
    } catch (error) {
      // Forget the failure so the next load tries again, unless a newer attempt has already started.
      if (attempt === this.#attempt) this.#loadPromise = null;
      throw error;
    }
  }

  /** Like the `cached` util, but cleared whenever the game data reloads. */
  cached<T>(cb: () => Promise<T>): CachedFn<T> {
    const fn = cached(cb);
    this.#caches.add(fn);
    return fn;
  }

  get query() {
    return this.#client.query;
  }

  async findItemsByIds(ids: number[]): Promise<Item[]> {
    await this.load();
    return this.#client.query.find(Item, { id: { $in: ids } });
  }

  async findItemByName(name: string): Promise<Item | null> {
    await this.load();
    return this.#client.query.findOne(Item, { name: name.trim() });
  }

  async findSkillByName(name: string): Promise<Skill | null> {
    await this.load();
    return this.#client.query.findOne(Skill, { name: name.trim() });
  }

  async findSkillsByIds(ids: number[]): Promise<Skill[]> {
    await this.load();
    return this.#client.query.find(Skill, { id: { $in: ids } });
  }

  async findEffectByName(name: string): Promise<Effect | null> {
    await this.load();
    return this.#client.query.findOne(Effect, { name: name.trim() });
  }

  async findEffectByDescid(descid: string): Promise<Effect | null> {
    await this.load();
    return this.#client.query.findOne(Effect, { descid });
  }

  async findEffectsByIds(ids: number[]): Promise<Effect[]> {
    await this.load();
    return this.#client.query.find(Effect, { id: { $in: ids } });
  }

  async findFamiliarByName(name: string): Promise<Familiar | null> {
    await this.load();
    return this.#client.query.findOne(Familiar, { name: name.trim() });
  }

  async findMonsterByName(name: string): Promise<Monster | null> {
    await this.load();
    return this.#client.query.findOne(Monster, { name: name.trim() });
  }

  async findClassById(id: number): Promise<AscensionClass | null> {
    await this.load();
    return this.#client.query.findOne(AscensionClass, { id });
  }

  async findPathById(id: number): Promise<Path | null> {
    await this.load();
    return this.#client.query.findOne(Path, { id });
  }

  async findItemById(id: number): Promise<Item | null> {
    await this.load();
    return this.#client.query.findOne(Item, { id });
  }

  async findItemWithDetailById(id: number): Promise<ItemWithDetail | null> {
    await this.load();
    return this.#client.query.findOne(
      Item,
      { id },
      { populate: ["equipment", "consumable"] },
    ) as Promise<ItemWithDetail | null>;
  }

  async findItemByDescId(descid: number): Promise<Item | null> {
    await this.load();
    return this.#client.query.findOne(Item, { descid });
  }

  async findMonsterById(id: number): Promise<Monster | null> {
    await this.load();
    return this.#client.query.findOne(Monster, { id });
  }

  async findModifiersForItemIds(
    ids: number[],
  ): Promise<Map<number, Modifier[]>> {
    await this.load();
    const rows = await this.#client.query.find(ItemModifiers, {
      item: { id: { $in: ids } },
    });
    return new Map(rows.map((r) => [r.item.id, r.modifiers]));
  }

  async findModifiersForEffectIds(
    ids: number[],
  ): Promise<Map<number, Modifier[]>> {
    await this.load();
    const rows = await this.#client.query.find(EffectModifiers, {
      effect: { id: { $in: ids } },
    });
    return new Map(rows.map((r) => [r.effect.id, r.modifiers]));
  }

  async findModifiersForSkillIds(
    ids: number[],
  ): Promise<Map<number, Modifier[]>> {
    await this.load();
    const rows = await this.#client.query.find(SkillModifiers, {
      skill: { id: { $in: ids } },
    });
    return new Map(rows.map((r) => [r.skill.id, r.modifiers]));
  }

  async findLocationById(id: number): Promise<Location | null> {
    await this.load();
    return this.#client.query.findOne(Location, { id });
  }

  async findModifiersForFamiliarId(id: number): Promise<Modifier[] | null> {
    await this.load();
    const row = await this.#client.query.findOne(FamiliarModifiers, {
      familiar: { id },
    });
    return row?.modifiers ?? null;
  }

  #getGoodEffects = this.cached(async (): Promise<Effect[]> => {
    await this.load();
    const effects = await this.#client.query.find(Effect, {});
    return effects
      .filter(
        (e) =>
          e.quality === EffectQuality.Good &&
          (!e.nohookah || e.id === FISHY) &&
          !e.notcrs,
      )
      .sort((a, b) => a.id - b.id);
  });

  /** Every good effect up to and including `latestEffectId`, in id order. */
  async getGoodEffects(latestEffectId: number): Promise<Effect[]> {
    const effects = await this.#getGoodEffects();
    return effects.filter((e) => e.id <= latestEffectId);
  }

  /** `folder_holder` gives offsets from `folder (red)`, not item ids. */
  async findFolderByOffset(offset: number): Promise<Item | null> {
    if (offset < 1) return null;
    const item = await this.findItemById(FIRST_FOLDER_ITEM_ID + offset - 1);
    // Rather than trust the arithmetic past the end of the folders.
    return item?.uses.includes(ItemUse.Folder) ? item : null;
  }
}

export const gameData = new GameData();
