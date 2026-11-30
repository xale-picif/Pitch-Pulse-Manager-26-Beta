import { CareerSave, Club, GameSettings, Player } from '../types/game';
import { CLUBS } from '../data/clubs';
import { INITIAL_PLAYERS } from '../data/players';
import { COMPETITIONS } from '../data/competitions';

const KEYS = {
  CAREERS: 'pp26_careers_v1',
  ACTIVE_CAREER: 'pp26_active_career_v1',
  SETTINGS: 'pp26_settings_v1',
  CUSTOM_PACK: 'pp26_custom_pack_v1',
  ASSETS_CACHE: 'pp26_assets_cache_v2'
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getCareers(): CareerSave[] {
  return readJson<CareerSave[]>(KEYS.CAREERS, []);
}

export function saveCareer(career: CareerSave): CareerSave {
  const all = getCareers();
  const updated: CareerSave = { ...career, updatedAt: new Date().toISOString() };
  const idx = all.findIndex((c) => c.id === updated.id);
  if (idx >= 0) all[idx] = updated;
  else all.unshift(updated);
  writeJson(KEYS.CAREERS, all);
  writeJson(KEYS.ACTIVE_CAREER, updated.id);
  return updated;
}

export function deleteCareer(careerId: string): void {
  const all = getCareers().filter((c) => c.id !== careerId);
  writeJson(KEYS.CAREERS, all);
  if (getActiveCareerId() === careerId) {
    writeJson(KEYS.ACTIVE_CAREER, all[0]?.id ?? null);
  }
}

export function getActiveCareerId(): string | null {
  return readJson<string | null>(KEYS.ACTIVE_CAREER, null);
}

export function setActiveCareerId(id: string | null): void {
  writeJson(KEYS.ACTIVE_CAREER, id);
}

export function getActiveCareer(): CareerSave | null {
  const id = getActiveCareerId();
  if (!id) return null;
  return getCareers().find((c) => c.id === id) ?? null;
}

export function getSettings(): GameSettings {
  return readJson<GameSettings>(KEYS.SETTINGS, {
    currency: 'BRL',
    matchDurationMin: 3,
    soundEnabled: true,
    autoSyncAssets: true
  });
}

export function saveSettings(settings: GameSettings): void {
  writeJson(KEYS.SETTINGS, settings);
}

export interface CustomDbPack {
  clubs: Club[];
  players: Player[];
}

export function getCustomPack(): CustomDbPack {
  return readJson<CustomDbPack>(KEYS.CUSTOM_PACK, { clubs: [], players: [] });
}

export function saveCustomPack(pack: CustomDbPack): void {
  writeJson(KEYS.CUSTOM_PACK, pack);
}

export interface AssetsCache {
  clubs: Record<string, { badge?: string; jersey?: string; teamId?: string }>;
  players: Record<string, { cutout?: string }>;
}

export function getAssetsCache(): AssetsCache {
  return readJson<AssetsCache>(KEYS.ASSETS_CACHE, { clubs: {}, players: {} });
}

export function saveAssetsCache(cache: AssetsCache): void {
  writeJson(KEYS.ASSETS_CACHE, cache);
}

export function getMergedDatabase() {
  const custom = getCustomPack();
  const clubMap = new Map<string, Club>();
  CLUBS.forEach((c) => clubMap.set(c.id, c));
  (custom.clubs || []).forEach((c) => clubMap.set(c.id, c));

  const playerMap = new Map<string, Player>();
  INITIAL_PLAYERS.forEach((p) => playerMap.set(p.id, p));
  (custom.players || []).forEach((p) => playerMap.set(p.id, p));

  return {
    clubs: Array.from(clubMap.values()),
    players: Array.from(playerMap.values()),
    competitions: COMPETITIONS
  };
}

export function auditDatabase() {
  const { clubs, players, competitions } = getMergedDatabase();
  const issues: string[] = [];
  const clubIds = new Set(clubs.map((c) => c.id));
  const compIds = new Set(competitions.map((c) => c.id));
  const compMap = new Map(competitions.map((c) => [c.id, c]));
  const seen = new Map<string, string>();
  const seenClubNames = new Set<string>();
  const countByClub: Record<string, number> = {};

  for (const pl of players) {
    if (pl.clubId && !clubIds.has(pl.clubId)) {
      issues.push(`Jogador "${pl.name}" vinculado a clube inexistente: ${pl.clubId}`);
    }
    if (pl.clubId) {
      countByClub[pl.clubId] = (countByClub[pl.clubId] || 0) + 1;
      const sig = `${pl.name.toLowerCase()}::${pl.nationality}::${pl.age}`;
      if (seen.has(sig) && seen.get(sig) !== pl.clubId) {
        issues.push(`Duplicação detectada: "${pl.name}" (${seen.get(sig)} e ${pl.clubId})`);
      } else {
        seen.set(sig, pl.clubId);
      }
    }
  }

  for (const c of clubs) {
    if (!compIds.has(c.leagueId)) {
      issues.push(`Clube "${c.name}" possui liga inválida: ${c.leagueId}`);
    }
    const nameKey = `${c.name.toLowerCase()}::${c.country}`;
    if (seenClubNames.has(nameKey)) {
      issues.push(`Clube duplicado no país: "${c.name}" (${c.country})`);
    } else {
      seenClubNames.add(nameKey);
    }
    if (c.country === 'BRA' && c.stateLeagueId) {
      const est = compMap.get(c.stateLeagueId);
      if (!est || (c.state && est.state !== c.state)) {
        issues.push(`Clube "${c.name}" (${c.state}) vinculado a estadual incorreto: ${c.stateLeagueId}`);
      }
    }
  }

  const clubsWithSquad = clubs.filter((c) => (countByClub[c.id] || 0) > 0).length;
  return {
    totalClubs: clubs.length,
    totalPlayers: players.length,
    totalCompetitions: competitions.length,
    clubsWithSquad,
    clubsPendingSquad: clubs.length - clubsWithSquad,
    issues
  };
}

export function importJsonPack(raw: string): { ok: true; addedClubs: number; addedPlayers: number } | { ok: false; error: string } {
  let parsed: Partial<CustomDbPack>;
  try {
    parsed = JSON.parse(raw) as Partial<CustomDbPack>;
  } catch {
    return { ok: false, error: 'JSON inválido. Verifique a sintaxe.' };
  }
  const incomingClubs = Array.isArray(parsed.clubs) ? parsed.clubs : [];
  const incomingPlayers = Array.isArray(parsed.players) ? parsed.players : [];

  for (const c of incomingClubs) {
    if (!c.id || !c.name || !c.country || !c.leagueId) {
      return { ok: false, error: `Clube inválido: ${c.name || c.id || 'sem identificação'}` };
    }
  }
  for (const pl of incomingPlayers) {
    if (!pl.id || !pl.name || !pl.pos) {
      return { ok: false, error: `Jogador inválido: ${pl.name || pl.id || 'sem identificação'}` };
    }
  }

  const cur = getCustomPack();
  const cMap = new Map((cur.clubs || []).map((c) => [c.id, c]));
  incomingClubs.forEach((c) => cMap.set(c.id, c));
  const pMap = new Map((cur.players || []).map((p) => [p.id, p]));
  incomingPlayers.forEach((p) => pMap.set(p.id, p));

  saveCustomPack({
    clubs: Array.from(cMap.values()),
    players: Array.from(pMap.values())
  });

  return { ok: true, addedClubs: incomingClubs.length, addedPlayers: incomingPlayers.length };
}

export function formatMoney(eurAmount: number, currency: GameSettings['currency']): string {
  const rate = currency === 'BRL' ? 6.0 : currency === 'USD' ? 1.08 : 1;
  const symbol = currency === 'BRL' ? 'R$' : currency === 'USD' ? 'US$' : '€';
  const val = (eurAmount || 0) * rate;
  if (Math.abs(val) >= 1_000_000) return `${symbol} ${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${symbol} ${(val / 1_000).toFixed(0)}K`;
  return `${symbol} ${val.toFixed(0)}`;
}
