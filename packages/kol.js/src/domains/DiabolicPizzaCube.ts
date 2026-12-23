import { Effect, EffectQuality, getModifier } from "data-of-loathing";

import { gameData } from "../GameData.js";
import { cached } from "../utils/cached.js";

/** The letters a pizza needs to narrow its roll to an effect, and how many effects share them. */
export type PizzaLetters = {
  letters: string;
  options: number;
};

export type PizzaEffects = {
  effects: Effect[];
  /** How many of the given letters narrowed the roll; the rest change nothing. */
  functionalLetters: number;
};

class PizzaNode {
  children = new Map<string, PizzaNode>();
  effects: Effect[] = [];

  constructor(readonly letters: string) {}

  get options(): Effect[] {
    return [...this.children.values()].reduce<Effect[]>(
      (acc, child) => acc.concat(child.options),
      this.effects,
    );
  }
}

/**
 * A pizza rolls from the effects whose names start with the first letters of
 * its four ingredients, up to the first character that can't start an item.
 */
class PizzaTree {
  #root = new PizzaNode("");
  #letters = new Map<number, PizzaLetters>();

  constructor(effects: Effect[]) {
    for (const effect of effects) this.#add(effect);
    this.#precalculate(this.#root);
  }

  #add(effect: Effect) {
    let node = this.#root;
    for (const letter of effect.name.toLowerCase()) {
      if (node.letters.length === 4 || !/[a-z0-9"']/.test(letter)) break;
      let child = node.children.get(letter);
      if (!child) {
        child = new PizzaNode(node.letters + letter);
        node.children.set(letter, child);
      }
      node = child;
    }
    node.effects.push(effect);
  }

  #precalculate(node: PizzaNode) {
    const options = node.options;
    for (const option of options) {
      this.#letters.set(option.id, {
        letters: node.letters.toUpperCase(),
        options: options.length,
      });
    }
    if (options.length <= 1) return;
    for (const child of node.children.values()) this.#precalculate(child);
  }

  effectsFor(letters: string): PizzaEffects {
    let node = this.#root;
    let functionalLetters = 0;
    for (const letter of letters.toLowerCase()) {
      const child = node.children.get(letter);
      if (!child) break;
      node = child;
      functionalLetters++;
    }
    return { effects: node.options, functionalLetters };
  }

  lettersFor(id: number): PizzaLetters | null {
    return this.#letters.get(id) ?? null;
  }
}

function canBeRolled(effect: Effect): boolean {
  return (
    effect.quality !== EffectQuality.Bad &&
    !effect.nohookah &&
    !getModifier(effect, "Avatar")
  );
}

const loadTree = cached(async () => {
  await gameData.load();
  const effects = await gameData.query.find(
    Effect,
    {},
    { populate: ["modifiers"] },
  );
  return new PizzaTree(effects.filter((e) => canBeRolled(e)));
});

export class DiabolicPizzaCube {
  /** The effects a pizza baked from ingredients starting with these letters can grant. */
  static async effectsFor(letters: string): Promise<PizzaEffects> {
    return (await loadTree()).effectsFor(letters);
  }

  /** The letters needed to target this effect, or null if no pizza can grant it. */
  static async lettersFor(effect: {
    id: number;
  }): Promise<PizzaLetters | null> {
    return (await loadTree()).lettersFor(effect.id);
  }
}
