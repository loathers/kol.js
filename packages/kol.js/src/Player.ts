import { parseDocument } from "htmlparser2";

import type { Client } from "./Client.js";
import { DisplayCase, type PublicDisplayCase } from "./domains/DisplayCase.js";
import type { KoLElement } from "./elements.js";
import { generateAvatarSvg } from "./utils/avatar.js";
import type { CacheOptions } from "./utils/cached.js";
import { findProfileHeader } from "./utils/profile.js";
import { parsePlayerDate } from "./utils/utils.js";

export type ProfileData = {
  id: number;
  name: string;
  nameEffect: KoLElement | null;
  level: number;
  kolClass: string;
  avatar: string;
  ascensions: number;
  trophies: number;
  tattoos: number;
  favoriteFood: string | null;
  favoriteBooze: string | null;
  createdDate: Date;
  lastLogin: Date;
  hasDisplayCase: boolean;
  inRonin: boolean;
  inHardcore: boolean;
  path: string | null;
  goldStars: number;
  silverMoons: number;
  bronzeButtons: number;
};

export class Player {
  readonly id: number;
  readonly name: string;
  #client: Client;

  constructor(client: Client, id: number, name: string) {
    this.#client = client;
    this.id = id;
    this.name = name;
  }

  async fetch(options?: CacheOptions): Promise<Player.Profiled | null> {
    if (this instanceof Player.Profiled && options?.cache !== false)
      return this;
    return this.#client.players.fetch(this.id, options);
  }

  async isOnline(): Promise<boolean> {
    const response = await this.#client.chat.macro(`/whois ${this.name}`);
    return response.output.includes("This player is currently online");
  }

  async getDisplayCase(): Promise<PublicDisplayCase | null> {
    return new DisplayCase(this.#client).getPlayer(this.id);
  }

  matches(identifier: string | number): boolean {
    const id = Number(identifier);
    if (!Number.isNaN(id) || typeof identifier === "number") {
      return this.id === id;
    }
    return this.name.toLowerCase() === identifier.toLowerCase();
  }

  toString(): string {
    return `${this.name} (#${this.id})`;
  }

  static parseSearch(
    html: string,
  ): { id: number; name: string; level: number; kolClass: string } | null {
    const matcher =
      /<tr><td class=small><b><a target=mainpane href="showplayer\.php\?who=(?<playerId>\d+)">(?<playerName>[^<]+)<\/a><\/b>.*?<\/td><td valign=top class=small>\d*<\/td><td valign=top class=small>(?:<img src=".*?">|(?<level>\d+))<\/td><td class=small valign=top>(?<class>[^<]*)<\/td><\/tr>/i;
    const match = matcher.exec(html)?.groups;
    if (!match) return null;

    return {
      id: Number(match.playerId),
      name: match.playerName,
      level: parseInt(match.level) || 0,
      kolClass: match.level ? match.class : "Astral Spirit",
    };
  }

  static parseNameFromWhois(html: string): string | null {
    return html.match(/<a.*?><b.*?>(.*?) \(#(\d+)\)<\/b><\/a>/)?.[1] ?? null;
  }
}

// Namespace merges with the Player class to expose Player.Profiled.
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Player {
  export class Profiled extends Player {
    readonly nameEffect: KoLElement | null;
    readonly level: number;
    readonly kolClass: string;
    readonly avatar: string;
    readonly ascensions: number;
    readonly trophies: number;
    readonly tattoos: number;
    readonly favoriteFood: string | null;
    readonly favoriteBooze: string | null;
    readonly createdDate: Date;
    readonly lastLogin: Date;
    readonly hasDisplayCase: boolean;
    readonly inHardcore: boolean;
    readonly inRonin: boolean;
    readonly path: string | null;
    readonly goldStars: number;
    readonly silverMoons: number;
    readonly bronzeButtons: number;

    constructor(client: Client, data: ProfileData) {
      super(client, data.id, data.name);
      this.nameEffect = data.nameEffect;
      this.level = data.level;
      this.kolClass = data.kolClass;
      this.avatar = data.avatar;
      this.ascensions = data.ascensions;
      this.trophies = data.trophies;
      this.tattoos = data.tattoos;
      this.favoriteFood = data.favoriteFood;
      this.favoriteBooze = data.favoriteBooze;
      this.createdDate = data.createdDate;
      this.lastLogin = data.lastLogin;
      this.hasDisplayCase = data.hasDisplayCase;
      this.inHardcore = data.inHardcore;
      this.inRonin = data.inRonin;
      this.path = data.path;
      this.goldStars = data.goldStars;
      this.silverMoons = data.silverMoons;
      this.bronzeButtons = data.bronzeButtons;
    }

    override fetch(options?: CacheOptions): Promise<Player.Profiled | null> {
      if (options?.cache === false) return super.fetch(options);
      return Promise.resolve(this);
    }

    static async parseProfile(
      html: string,
      expectedPlayerId?: number,
    ): Promise<Omit<ProfileData, "id" | "level" | "kolClass"> | null> {
      const header = findProfileHeader(parseDocument(html));
      if (!header || header.playerId !== (expectedPlayerId ?? header.playerId))
        return null;

      const profileHeaderEnd = html.search(
        /<tr><td colspan=2 height=1 bgcolor=black/i,
      );
      const profileHeader =
        profileHeaderEnd >= 0 ? html.slice(0, profileHeaderEnd) : html;

      return {
        name: header.playerName,
        nameEffect: header.nameEffect,
        avatar: (await generateAvatarSvg(html)) || header.avatarSrc,
        ascensions:
          Number(
            html
              .match(/>Ascensions<\/a>:<\/b><\/td><td>(.*?)<\/td>/)?.[1]
              ?.replace(/,/g, ""),
          ) || 0,
        trophies: Number(
          html.match(/>Trophies Collected:<\/b><\/td><td>(.*?)<\/td>/)?.[1] ??
            0,
        ),
        tattoos: Number(
          html.match(/>Tattoos Collected:<\/b><\/td><td>(.*?)<\/td>/)?.[1] ?? 0,
        ),
        favoriteFood:
          html.match(/>Favorite Food:<\/b><\/td><td>(.*?)<\/td>/)?.[1] ?? null,
        favoriteBooze:
          html.match(/>Favorite Booze:<\/b><\/td><td>(.*?)<\/td>/)?.[1] ?? null,
        createdDate: parsePlayerDate(
          html.match(/>Account Created:<\/b><\/td><td>(.*?)<\/td>/)?.[1],
        ),
        lastLogin: parsePlayerDate(
          html.match(/>Last Login:<\/b><\/td><td>(.*?)<\/td>/)?.[1],
        ),
        hasDisplayCase:
          html.match(/Display Case<\/b><\/a> in the Museum<\/td>/) !== null,
        inRonin: profileHeader.match(/<b>\s*\(In\s+Ronin\)\s*<\/b>/i) !== null,
        inHardcore: profileHeader.match(/<b>\s*\(Hardcore\)\s*<\/b>/i) !== null,
        path: html.match(/>Path:<\/b><\/td><td>(.*?)<\/td>/)?.[1] ?? null,
        goldStars:
          Number(
            html
              .match(/alt="Gold Star".*?<b[^>]*>([\d,]+) /)?.[1]
              ?.replace(/,/g, ""),
          ) || 0,
        silverMoons:
          Number(
            html
              .match(/alt="Silver Moon".*?<b[^>]*>([\d,]+) /)?.[1]
              ?.replace(/,/g, ""),
          ) || 0,
        bronzeButtons:
          Number(
            html
              .match(/alt="Bronze Button".*?<b[^>]*>([\d,]+) /)?.[1]
              ?.replace(/,/g, ""),
          ) || 0,
      };
    }
  }
}
