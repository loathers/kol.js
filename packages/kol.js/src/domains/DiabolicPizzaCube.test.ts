import { describe, expect, it } from "vitest";

import { DiabolicPizzaCube } from "./DiabolicPizzaCube.js";

const X_RAY_VISION = 924;
const SUGAR_RUSH = 17;
const EGG_STRA_ARM = 124;
const SLEEPY = 2;
const PURPLE_TONGUE = 139;
const AVATAR_EFFECT = 1888;

describe("DiabolicPizzaCube.lettersFor", () => {
  it("needs only as many letters as it takes to single out an effect", async () => {
    await expect(
      DiabolicPizzaCube.lettersFor({ id: X_RAY_VISION }),
    ).resolves.toEqual({ letters: "X", options: 1 });
  });

  it("stops at four letters", async () => {
    await expect(
      DiabolicPizzaCube.lettersFor({ id: SUGAR_RUSH }),
    ).resolves.toEqual({ letters: "SUGA", options: 8 });
  });

  it("stops at a character that can't start an ingredient", async () => {
    await expect(
      DiabolicPizzaCube.lettersFor({ id: EGG_STRA_ARM }),
    ).resolves.toEqual({ letters: "EGG", options: 8 });
  });

  it.each([
    ["bad", SLEEPY],
    ["nohookah", PURPLE_TONGUE],
    ["avatar", AVATAR_EFFECT],
  ])("can't target a %s effect", async (_, id) => {
    await expect(DiabolicPizzaCube.lettersFor({ id })).resolves.toBeNull();
  });
});

describe("DiabolicPizzaCube.effectsFor", () => {
  it("finds every effect sharing the letters", async () => {
    const { effects } = await DiabolicPizzaCube.effectsFor("egg");
    expect(effects).toHaveLength(8);
    expect(effects.map((e) => e.id)).toContain(EGG_STRA_ARM);
  });

  it("reports how many of the letters narrowed the roll", async () => {
    const { effects, functionalLetters } =
      await DiabolicPizzaCube.effectsFor("xq");
    expect(effects.map((e) => e.id)).toEqual([X_RAY_VISION]);
    expect(functionalLetters).toBe(1);
  });

  it("ignores case", async () => {
    const lower = await DiabolicPizzaCube.effectsFor("egg");
    const upper = await DiabolicPizzaCube.effectsFor("EGG");
    expect(upper.effects).toEqual(lower.effects);
  });
});
