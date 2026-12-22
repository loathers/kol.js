import { describe, expect, test, vi } from "vitest";

import { Client } from "./Client.js";
import { Player } from "./Player.js";
import { expectNotNull, loadFixture } from "./testUtils.js";
import { resolveKoLImage } from "./utils/utils.js";

const { json, text } = vi.hoisted(() => ({ json: vi.fn(), text: vi.fn() }));

vi.mock("./Client.js", async (importOriginal) => {
  const client = await importOriginal<typeof import("./Client.js")>();
  client.Client.prototype.login = () => Promise.resolve(true);
  client.Client.prototype.checkLoggedIn = () => Promise.resolve(true);
  client.Client.prototype.fetchText = text;
  client.Client.prototype.fetchJson = json;
  return client;
});

const client = new Client("", "");

describe("Player.parseSearch", () => {
  test("Can parse a player search result", async () => {
    const html = await loadFixture(__dirname, "searchplayer_mad_carew.html");
    const result = Player.parseSearch(html);

    expectNotNull(result);
    expect(result.id).toBe(263717);
    expect(result.name).toBe("Mad Carew");
  });

  test("Can parse a player in Valhalla", async () => {
    const html = await loadFixture(__dirname, "searchplayer_beldur.html");
    const result = Player.parseSearch(html);

    expectNotNull(result);
    expect(result.id).toBe(1046951);
    expect(result.name).toBe("Beldur");
    expect(result.level).toBe(0);
    expect(result.kolClass).toBe("Astral Spirit");
  });
});

describe("Player.Profiled.parseProfile", () => {
  test.each([
    ["no class attribute", "", "black"],
    ["gold class", ' class="gold"', "gold"],
    ["red class", ' class="red"', "red"],
  ])(
    "Parses an avatar with %s",
    async (_description, classAttribute, color) => {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(() =>
          Promise.resolve(
            new Response(
              Buffer.from(
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lS8AAAAASUVORK5CYII=",
                "base64",
              ),
            ),
          ),
        );
      const html = `<center><table><tr><td><center><table><tr><td><div${classAttribute}><span class=""><img src="/images/avatar.png"></span><img src="/images/moustache.png" style="position: absolute; top: 30px; left: 2px;" /></div></td><td valign=center><center><b>Test Player</b> (#1)<br>Level 10<br></td></tr></table>`;

      try {
        const result = await Player.Profiled.parseProfile(html);

        expectNotNull(result);
        expect(result.avatar).toContain("<svg");
        expect(result.avatar).toContain(`flood-color="${color}"`);
      } finally {
        fetchMock.mockRestore();
      }
    },
  );

  test("Can parse a profile picture", async () => {
    const html = await loadFixture(__dirname, "showplayer_regular.html");
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.avatar).toContain("<svg");
    expect(result.name).toBe("SSBBHax");
  });

  test("Parses a profile header with effects around the player name", async () => {
    const html = `<center><table><tr><td><img src="/images/avatar.gif"></td><td valign=center><center><b><style>@keyframes effect { from { opacity: 0; } }</style><span class="effect">Haxxi</span></b> (#2264486)<br>Level 27000<br></td></tr></table>`;

    const result = await Player.Profiled.parseProfile(html, 2264486);

    expectNotNull(result);
    expect(result.name).toBe("Haxxi");
    expect(result.avatar).toBe("/images/avatar.gif");
  });

  test.each([
    ["hot", 3469406, "Irrat"],
    ["cold", 1, "Jick"],
    ["stench", 1197090, "gAUsIe"],
  ] as const)("Parses a %s name effect", async (element, playerId, name) => {
    const html = await loadFixture(
      __dirname,
      `showplayer_name_effect_${element}.html`,
    );

    const result = await Player.Profiled.parseProfile(html, playerId);

    expectNotNull(result);
    expect(result.name).toBe(name);
    expect(result.nameEffect).toBe(element);
  });

  test("Parses no name effect from a plain profile", async () => {
    const html = await loadFixture(__dirname, "showplayer_regular.html");

    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.nameEffect).toBeNull();
  });

  test("Rejects a profile that belongs to a different player", async () => {
    const html = `<center><table><tr><td><img src="/images/avatar.gif"></td><td valign=center><center><b>Test Player</b> (#1)<br>Level 10<br></td></tr></table>`;

    await expect(Player.Profiled.parseProfile(html, 2)).resolves.toBeNull();
  });

  test("Parses Ronin status from the profile header", async () => {
    const html = `<center><table><tr><td><center><table><tr><td><img src="/images/test.gif"></td><td valign=center><center><b>Test Player</b> (#1)<br>Level 10<br><b>(In Ronin)</b></td></tr></table><table><tr><td colspan=2 height=1 bgcolor=black></td></tr></table>`;

    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.inRonin).toBe(true);
  });

  test("Does not infer Ronin from status text outside the profile header", async () => {
    const html = `<center><table><tr><td><center><table><tr><td><img src="/images/test.gif"></td><td valign=center><center><b>Test Player</b> (#1)<br>Level 10</td></tr></table><table><tr><td colspan=2 height=1 bgcolor=black></td></tr></table><b>(In Ronin)</b>`;

    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.inRonin).toBe(false);
  });

  test("Can parse a profile picture on dependence day", async () => {
    const html = await loadFixture(__dirname, "showplayer_dependence_day.html");
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.avatar).toContain("<svg");
  });

  test("Can parse an avatar when the player has been painted gold", async () => {
    const html = await loadFixture(__dirname, "showplayer_golden_gun.html");
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.avatar).toContain("<svg");
  });

  test("Parses commendations correctly; player with all 3 types", async () => {
    const html = await loadFixture(__dirname, "showplayer_gold_star.html");
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.goldStars).toBe(8);
    expect(result.silverMoons).toBe(25);
    expect(result.bronzeButtons).toBe(2);
  });

  test("Parses commendations correctly; player with exactly 1 silver moon", async () => {
    const html = await loadFixture(__dirname, "showplayer_dependence_day.html");
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.goldStars).toBe(0);
    expect(result.silverMoons).toBe(1);
    expect(result.bronzeButtons).toBe(2);
  });

  test("Parses commendations correctly; player with no commendations", async () => {
    const html = await loadFixture(__dirname, "showplayer_golden_gun.html");
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.goldStars).toBe(0);
    expect(result.silverMoons).toBe(0);
    expect(result.bronzeButtons).toBe(0);
  });

  test("Parses commendations correctly; player with Red commendation", async () => {
    const html = await loadFixture(
      __dirname,
      "showplayer_red_commendation.html",
    );
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.goldStars).toBe(3);
    expect(result.silverMoons).toBe(6);
    expect(result.bronzeButtons).toBe(3);
  });

  test("Parses commendations correctly; player with Blue commendation", async () => {
    const html = await loadFixture(
      __dirname,
      "showplayer_blue_commendation.html",
    );
    const result = await Player.Profiled.parseProfile(html);

    expectNotNull(result);
    expect(result.goldStars).toBe(2);
    expect(result.silverMoons).toBe(21);
    expect(result.bronzeButtons).toBe(18);
  });
});

describe("Player class", () => {
  test("toString returns formatted string", () => {
    const player = new Player(client, 1197090, "gausie");
    expect(player.toString()).toBe("gausie (#1197090)");
  });

  test("matches by id", () => {
    const player = new Player(client, 1197090, "gausie");
    expect(player.matches(1197090)).toBe(true);
    expect(player.matches(999)).toBe(false);
  });

  test("matches by name case-insensitively", () => {
    const player = new Player(client, 1197090, "gausie");
    expect(player.matches("gausie")).toBe(true);
    expect(player.matches("GAUSIE")).toBe(true);
    expect(player.matches("other")).toBe(false);
  });

  test("Profiled.fetch() returns itself", async () => {
    const profiled = new Player.Profiled(client, {
      id: 1,
      name: "test",
      nameEffect: null,
      level: 15,
      kolClass: "Sauceror",
      avatar: "test.gif",
      ascensions: 100,
      trophies: 5,
      tattoos: 3,
      favoriteFood: null,
      favoriteBooze: null,
      createdDate: new Date(),
      lastLogin: new Date(),
      hasDisplayCase: false,
      inHardcore: false,
      inRonin: false,
      path: null,
      goldStars: 0,
      silverMoons: 0,
      bronzeButtons: 0,
    });
    expect(await profiled.fetch()).toBe(profiled);
  });
});

test("Can resolve KoL images", () => {
  expect(resolveKoLImage("/iii/otherimages/classav31_f.gif")).toBe(
    "https://s3.amazonaws.com/images.kingdomofloathing.com/otherimages/classav31_f.gif",
  );
  expect(resolveKoLImage("/itemimages/oaf.gif")).toBe(
    "https://s3.amazonaws.com/images.kingdomofloathing.com/itemimages/oaf.gif",
  );
  expect(
    resolveKoLImage(
      "https://s3.amazonaws.com/images.kingdomofloathing.com/itemimages/oaf.gif",
    ),
  ).toBe(
    "https://s3.amazonaws.com/images.kingdomofloathing.com/itemimages/oaf.gif",
  );
});
