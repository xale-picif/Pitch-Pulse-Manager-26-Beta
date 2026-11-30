import {
  CareerSave,
  Club,
  CupStageTie,
  Fixture,
  FormationName,
  JobOffer,
  Player,
  PlayerPosition,
  StandingRow,
  TransferOffer
} from '../types/game';
import { CLUBS } from '../data/clubs';
import { COMPETITIONS } from '../data/competitions';
import { getMergedDatabase } from '../services/storage';

const MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const LEAGUE_PROMOTION_PAIRS: Array<{ upper: string; lower: string; slots: number }> = [
  { upper: 'bra_serie_a', lower: 'bra_serie_b', slots: 4 },
  { upper: 'bra_serie_b', lower: 'bra_serie_c', slots: 4 },
  { upper: 'bra_serie_c', lower: 'bra_serie_d', slots: 4 },
  { upper: 'eng_pl', lower: 'eng_championship', slots: 3 },
  { upper: 'esp_laliga', lower: 'esp_segunda', slots: 3 },
  { upper: 'ita_serie_a', lower: 'ita_serie_b', slots: 3 },
  { upper: 'ger_bundesliga', lower: 'ger_bundesliga_2', slots: 2 },
  { upper: 'fra_ligue1', lower: 'fra_ligue2', slots: 2 },
  { upper: 'arg_primera', lower: 'arg_primera_nacional', slots: 2 }
];

export function getEffectiveClubs(career: Pick<CareerSave, 'clubLeagueOverrides'> | null | undefined, baseClubs: Club[]): Club[] {
  const overrides = career?.clubLeagueOverrides;
  if (!overrides || Object.keys(overrides).length === 0) return baseClubs;
  return baseClubs.map((c) => (overrides[c.id] ? { ...c, leagueId: overrides[c.id] } : c));
}

export function dayIndexToDateLabel(dayIndex: number, seasonYear: number): string {
  const base = new Date(seasonYear, 0, 1);
  base.setDate(base.getDate() + Math.max(0, dayIndex - 1));
  const d = String(base.getDate()).padStart(2, '0');
  const m = MONTHS_PT[base.getMonth()];
  return `${d} ${m} ${base.getFullYear()}`;
}

export function dayIndexToMonth(dayIndex: number): number {
  const base = new Date(2026, 0, 1);
  base.setDate(base.getDate() + Math.max(0, dayIndex - 1));
  return base.getMonth() + 1;
}

export function getClubStrength(clubId: string, players: Player[], clubs: Club[]): number {
  const squad = players.filter((p) => p.clubId === clubId && p.injuredDays === 0 && p.suspendedMatches === 0);
  if (squad.length >= 11) {
    const top11 = [...squad].sort((a, b) => b.overall - a.overall).slice(0, 11);
    return Math.round(top11.reduce((acc, p) => acc + p.overall, 0) / 11);
  }
  const club = clubs.find((c) => c.id === clubId);
  return club?.reputation ?? 72;
}

/**
 * Gera confrontos de turno único ou turno+returno usando algoritmo round-robin (círculo de Berger)
 */
function buildRoundRobin(teamIds: string[], doubleRound: boolean): Array<Array<[string, string]>> {
  const teams = [...teamIds];
  if (teams.length % 2 === 1) teams.push('__BYE__');
  const n = teams.length;
  const half = n / 2;
  const firstHalfRounds: Array<Array<[string, string]>> = [];

  for (let r = 0; r < n - 1; r++) {
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < half; i++) {
      const t1 = teams[i];
      const t2 = teams[n - 1 - i];
      if (t1 !== '__BYE__' && t2 !== '__BYE__') {
        pairs.push(r % 2 === 0 ? [t1, t2] : [t2, t1]);
      }
    }
    firstHalfRounds.push(pairs);
    const last = teams.pop()!;
    teams.splice(1, 0, last);
  }

  if (!doubleRound) return firstHalfRounds;

  const secondHalfRounds = firstHalfRounds.map((pairs) =>
    pairs.map(([home, away]): [string, string] => [away, home])
  );
  return [...firstHalfRounds, ...secondHalfRounds];
}

function createInitialStandings(clubIds: string[]): StandingRow[] {
  return clubIds.map((clubId) => ({
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
    form: []
  }));
}

export function sortStandings(rows: StandingRow[]): StandingRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.won !== a.won) return b.won - a.won;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    return b.gf - a.gf;
  });
}

function pickBestLineup(clubPlayers: Player[], formation: FormationName): { lineup: string[]; bench: string[] } {
  const desiredMap: Record<FormationName, PlayerPosition[]> = {
    '4-3-3': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'ATA', 'ATA', 'ATA'],
    '4-4-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MC', 'MEI', 'ATA', 'ATA'],
    '4-2-3-1': ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'VOL', 'MEI', 'ATA', 'ATA', 'ATA'],
    '3-5-2': ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LD', 'VOL', 'MC', 'MEI', 'LE', 'ATA', 'ATA'],
    '5-3-2': ['GOL', 'LD', 'ZAG', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'ATA', 'ATA']
  };
  const available = clubPlayers
    .filter((p) => p.injuredDays === 0 && p.suspendedMatches === 0)
    .sort((a, b) => b.overall - a.overall);

  const chosen: string[] = [];
  const slots = desiredMap[formation];

  for (const slot of slots) {
    const exact = available.find((p) => p.pos === slot && !chosen.includes(p.id));
    if (exact) chosen.push(exact.id);
  }
  for (const p of available) {
    if (chosen.length >= 11) break;
    if (!chosen.includes(p.id)) chosen.push(p.id);
  }

  const bench = clubPlayers
    .filter((p) => !chosen.includes(p.id))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 7)
    .map((p) => p.id);

  return { lineup: chosen, bench };
}

/**
 * Constrói toda a temporada cronológica integrada (Estadual + Liga + Copa Nacional + Continental + Playoffs/Liguilla)
 */
export function buildSeasonSchedule(club: Club, season: number, allClubs: Club[]): {
  fixtures: Fixture[];
  standings: Record<string, StandingRow[]>;
  cupTies: CupStageTie[];
} {
  const fixtures: Fixture[] = [];
  const standings: Record<string, StandingRow[]> = {};
  const cupTies: CupStageTie[] = [];
  let seq = 1;

  const compName = (id: string) => COMPETITIONS.find((c) => c.id === id)?.shortName || id;
  const addFix = (
    competitionId: string,
    roundLabel: string,
    dayIndex: number,
    homeClubId: string,
    awayClubId: string,
    opts?: Partial<Fixture>
  ): Fixture => {
    const fix: Fixture = {
      id: `fix_${season}_${seq++}`,
      competitionId,
      competitionName: compName(competitionId),
      roundLabel,
      dayIndex,
      dateLabel: dayIndexToDateLabel(dayIndex, season),
      homeClubId,
      awayClubId,
      played: false,
      homeGoals: null,
      awayGoals: null,
      ...opts
    };
    fixtures.push(fix);
    return fix;
  };

  // 1. Liga principal do clube do usuário
  const allLeagueClubs = allClubs.filter((c) => c.leagueId === club.leagueId);
  const isMexico = club.leagueId === 'mex_ligamx';
  const isBrazil = club.country === 'BRA';
  const isSerieD = club.leagueId === 'bra_serie_d';
  const isArgPrimera = club.leagueId === 'arg_primera';
  const isArgNacional = club.leagueId === 'arg_primera_nacional';

  if (isSerieD) {
    // Brasileirão Série D (96 clubes): Grupo regional do usuário (6 clubes, turno e returno = 10 rodadas) + mata-mata de acesso
    const targetGroup = club.groupHint || 'A1';
    let groupClubs = allLeagueClubs.filter((c) => c.groupHint === targetGroup);
    if (!groupClubs.some((c) => c.id === club.id)) {
      const others = allLeagueClubs.filter((c) => c.id !== club.id).slice(0, 5);
      groupClubs = [club, ...others];
    }
    const groupIds = groupClubs.map((c) => c.id);
    if (groupIds.length >= 2) {
      standings[club.leagueId] = createInitialStandings(groupIds);
      const rounds = buildRoundRobin(groupIds, true);
      rounds.forEach((pairs, rIdx) => {
        const dayIndex = 95 + rIdx * 7;
        pairs.forEach(([h, a]) => addFix(club.leagueId, `Grupo ${targetGroup} R${rIdx + 1}`, dayIndex, h, a));
      });

      // Mata-mata de acesso Série D: Quartas (Série C), Semis e Final
      const otherGroupLeaders = allLeagueClubs
        .filter((c) => !groupIds.includes(c.id))
        .sort((a, b) => b.reputation - a.reputation)
        .slice(0, 6)
        .map((c) => c.id);
      const qfTeams = [club.id, groupIds.find((id) => id !== club.id) || groupIds[0], ...otherGroupLeaders].slice(0, 8);
      for (let i = 0; i + 1 < qfTeams.length; i += 2) {
        const h = qfTeams[i];
        const a = qfTeams[i + 1];
        const l1 = addFix(club.leagueId, 'Mata-Mata Quartas (Ida)', 176, h, a, { leg: 1 });
        const l2 = addFix(club.leagueId, 'Mata-Mata Quartas (Volta)', 183, a, h, {
          isKnockout: true,
          leg: 2,
          firstLegFixtureId: l1.id
        });
        cupTies.push({
          id: `tie_seried_qf_${i}_${season}`,
          competitionId: club.leagueId,
          stageName: 'Quartas de Final',
          homeClubId: h,
          awayClubId: a,
          fixtureIds: [l1.id, l2.id]
        });
      }
    }
  } else if (isArgPrimera) {
    // Argentina Liga Profesional (30 clubes): Apertura (14 rodadas na Zona) + Clausura (14 rodadas na Zona)
    const userZone = club.groupHint || 'Zona A';
    let zoneClubs = allLeagueClubs.filter((c) => c.groupHint === userZone);
    if (!zoneClubs.some((c) => c.id === club.id)) {
      zoneClubs = [club, ...allLeagueClubs.filter((c) => c.id !== club.id).slice(0, 14)];
    }
    const zoneIds = zoneClubs.map((c) => c.id);
    if (zoneIds.length >= 2) {
      standings[club.leagueId] = createInitialStandings(zoneIds);
      const aperturaRounds = buildRoundRobin(zoneIds, false);
      const clausuraRounds = aperturaRounds.map((pairs) => pairs.map(([h, a]): [string, string] => [a, h]));

      aperturaRounds.forEach((pairs, rIdx) => {
        const dayIndex = 22 + rIdx * 6;
        pairs.forEach(([h, a]) => addFix(club.leagueId, `Apertura (${userZone}) R${rIdx + 1}`, dayIndex, h, a));
      });
      clausuraRounds.forEach((pairs, rIdx) => {
        const dayIndex = 165 + rIdx * 6;
        pairs.forEach(([h, a]) => addFix(club.leagueId, `Clausura (${userZone}) R${rIdx + 1}`, dayIndex, h, a));
      });
    }
  } else if (isArgNacional) {
    // Primera Nacional (36 clubes): Zona A (18) ou Zona B (18) em turno e returno
    const userZone = club.groupHint || 'Zona A';
    let zoneClubs = allLeagueClubs.filter((c) => c.groupHint === userZone);
    if (!zoneClubs.some((c) => c.id === club.id)) {
      zoneClubs = [club, ...allLeagueClubs.filter((c) => c.id !== club.id).slice(0, 17)];
    }
    const zoneIds = zoneClubs.map((c) => c.id);
    if (zoneIds.length >= 2) {
      standings[club.leagueId] = createInitialStandings(zoneIds);
      const rounds = buildRoundRobin(zoneIds, true);
      rounds.forEach((pairs, rIdx) => {
        const dayIndex = 32 + rIdx * 7;
        pairs.forEach(([h, a]) => addFix(club.leagueId, `${userZone} R${rIdx + 1}`, dayIndex, h, a));
      });
    }
  } else {
    const leagueIds = allLeagueClubs.map((c) => c.id);
    if (leagueIds.length >= 2) {
      standings[club.leagueId] = createInitialStandings(leagueIds);
      const isSerieC = club.leagueId === 'bra_serie_c';
      const rounds = buildRoundRobin(leagueIds, !isMexico && !isSerieC);
      const stepDays = rounds.length > 40 ? 6 : isBrazil ? 6 : 7;

      rounds.forEach((pairs, rIdx) => {
        const dayIndex = isBrazil
          ? 95 + rIdx * stepDays
          : isMexico
            ? 20 + rIdx * 7
            : 25 + rIdx * stepDays;
        const roundLabel = isMexico ? `Apertura R${rIdx + 1}` : `Rodada ${rIdx + 1}`;
        pairs.forEach(([h, a]) => addFix(club.leagueId, roundLabel, dayIndex, h, a));
      });
    }
  }

  // 2. Se for clube brasileiro: Campeonato Estadual ESTRITAMENTE da própria federação (Jan–Mar)
  if (isBrazil && club.stateLeagueId) {
    const sameStateClubs = allClubs.filter(
      (c) => c.country === 'BRA' && c.stateLeagueId === club.stateLeagueId
    );
    const stateParticipants = sameStateClubs.map((c) => c.id);

    if (stateParticipants.length >= 2) {
      standings[club.stateLeagueId] = createInitialStandings(stateParticipants);
      const useDouble = stateParticipants.length <= 5;
      const estRounds = buildRoundRobin(stateParticipants, useDouble).slice(0, 9);
      estRounds.forEach((pairs, idx) => {
        const day = 12 + idx * 6;
        pairs.forEach(([h, a]) => addFix(club.stateLeagueId!, `Estadual R${idx + 1}`, day, h, a));
      });

      const stateRival = stateParticipants.find((id) => id !== club.id) || stateParticipants[0];
      const estFinal = addFix(club.stateLeagueId, 'Final Estadual', 74, club.id, stateRival, { isKnockout: true });
      cupTies.push({
        id: `tie_est_${season}`,
        competitionId: club.stateLeagueId,
        stageName: 'Final Estadual',
        homeClubId: club.id,
        awayClubId: stateRival,
        fixtureIds: [estFinal.id]
      });
    }
  }

  // 3. Copa Nacional (Copa do Brasil, Copa Argentina, FA Cup, Copa del Rey, etc.)
  const cupMap: Record<string, string> = {
    BRA: 'bra_copa_brasil',
    ARG: 'arg_copa',
    ENG: 'eng_facup',
    ESP: 'esp_copa',
    ITA: 'ita_coppa',
    GER: 'ger_pokal',
    FRA: 'fra_coupe'
  };
  const nationalCupId = cupMap[club.country];
  if (nationalCupId) {
    const pool = allClubs
      .filter((c) => c.country === club.country && c.id !== club.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 7)
      .map((c) => c.id);
    const cupTeams = [club.id, ...pool];
    if (cupTeams.length >= 4) {
      const pairs: Array<[string, string]> = [];
      for (let i = 0; i < Math.floor(cupTeams.length / 2) * 2; i += 2) {
        pairs.push([cupTeams[i], cupTeams[i + 1]]);
      }
      pairs.forEach(([h, a], idx) => {
        const d1 = isBrazil ? 116 : club.country === 'ARG' ? 118 : 92;
        const d2 = isBrazil ? 137 : club.country === 'ARG' ? 140 : 113;
        const leg1 = addFix(nationalCupId, 'Quartas (Ida)', d1, h, a, { isKnockout: false, leg: 1 });
        const leg2 = addFix(nationalCupId, 'Quartas (Volta)', d2, a, h, {
          isKnockout: true,
          leg: 2,
          firstLegFixtureId: leg1.id
        });
        cupTies.push({
          id: `tie_nat_qf_${idx}_${season}`,
          competitionId: nationalCupId,
          stageName: 'Quartas de Final',
          homeClubId: h,
          awayClubId: a,
          fixtureIds: [leg1.id, leg2.id]
        });
      });
    }
  }

  // 4. Competição Continental (Libertadores, Sul-Americana, Champions, Europa League, Conference)
  if (club.continentalId) {
    const isConmebol = club.continentalId.startsWith('conmebol');
    const conmebolCountries = ['BRA', 'ARG', 'URU', 'COL', 'CHI', 'PAR', 'ECU', 'PER', 'BOL'];
    const uefaCountries = ['ENG', 'ESP', 'ITA', 'GER', 'FRA', 'POR', 'NED', 'BEL', 'SCO', 'TUR', 'GRE', 'AUT', 'UKR', 'CZE', 'NOR', 'DEN', 'SUI'];

    const sameConfed = allClubs.filter((c) => {
      if (c.id === club.id) return false;
      if (isConmebol) return conmebolCountries.includes(c.country) && c.reputation >= 70;
      return uefaCountries.includes(c.country) && c.reputation >= 76;
    });

    const preferredTier = sameConfed.filter((c) => c.continentalId === club.continentalId);
    const pool = preferredTier.length >= 3 ? preferredTier : sameConfed;
    const groupRivals = pool
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((c) => c.id);

    if (groupRivals.length === 3) {
      const groupTeams = [club.id, ...groupRivals];
      standings[club.continentalId] = createInitialStandings(groupTeams);
      const groupRounds = buildRoundRobin(groupTeams, true);
      const startDay = isConmebol ? 88 : 54;
      groupRounds.forEach((pairs, idx) => {
        const day = startDay + idx * 14;
        pairs.forEach(([h, a]) => addFix(club.continentalId!, `Grupos R${idx + 1}`, day, h, a));
      });
    }
  }

  fixtures.sort((a, b) => a.dayIndex - b.dayIndex);
  return { fixtures, standings, cupTies };
}

export function createCareerFromClub(club: Club, managerName = 'Técnico'): CareerSave {
  const db = getMergedDatabase();
  const season = 2026;
  const players: Player[] = db.players.map((p) => ({ ...p }));
  const clubPlayers = players.filter((p) => p.clubId === club.id);
  const { lineup, bench } = pickBestLineup(clubPlayers, '4-3-3');

  const sortedByOvr = [...clubPlayers].sort((a, b) => b.overall - a.overall);
  const captainId = sortedByOvr[0]?.id ?? null;
  const attacker = sortedByOvr.find((p) => p.pos === 'ATA' || p.pos === 'MEI') ?? sortedByOvr[0];
  const mid = sortedByOvr.find((p) => p.pos === 'MEI' || p.pos === 'MC') ?? sortedByOvr[0];

  const schedule = buildSeasonSchedule(club, season, db.clubs);

  const career: CareerSave = {
    id: `car_${club.id}_${Date.now()}`,
    clubId: club.id,
    clubName: club.name,
    managerName,
    season,
    currentDay: 1,
    formation: '4-3-3',
    budget: club.budget,
    lineup,
    bench,
    captainId,
    penaltyTakerId: attacker?.id ?? null,
    freeKickTakerId: mid?.id ?? null,
    cornerTakerId: mid?.id ?? null,
    players,
    fixtures: schedule.fixtures,
    standings: schedule.standings,
    cupTies: schedule.cupTies,
    offers: [],
    jobOffers: [],
    trophies: [],
    finances: [
      {
        dayIndex: 1,
        dateLabel: dayIndexToDateLabel(1, season),
        description: 'Cota inicial de patrocínio da temporada',
        amount: Math.round(club.budget * 0.08),
        category: 'patrocinio'
      }
    ],
    clubLeagueOverrides: {},
    seasonFinished: false,
    updatedAt: new Date().toISOString()
  };

  return career;
}

export function getNextUserFixture(career: CareerSave): Fixture | null {
  return (
    career.fixtures.find(
      (f) => !f.played && (f.homeClubId === career.clubId || f.awayClubId === career.clubId)
    ) ?? null
  );
}

/**
 * Simula uma partida da IA com base na força dos elencos
 */
export function simulateAiMatch(
  fix: Fixture,
  players: Player[],
  clubs: Club[]
): { homeGoals: number; awayGoals: number; penalties: { home: number; away: number } | null; events: NonNullable<Fixture['goalEvents']> } {
  const sHome = getClubStrength(fix.homeClubId, players, clubs) + 2;
  const sAway = getClubStrength(fix.awayClubId, players, clubs);
  const diff = (sHome - sAway) / 14;

  const sampleGoals = (lambda: number) => {
    let g = 0;
    const clamped = Math.max(0.35, Math.min(3.4, lambda));
    const L = Math.exp(-clamped);
    let p = 1;
    do {
      g++;
      p *= Math.random();
    } while (p > L && g < 7);
    return g - 1;
  };

  const homeGoals = sampleGoals(1.35 + diff * 0.65);
  const awayGoals = sampleGoals(1.15 - diff * 0.55);

  const events: NonNullable<Fixture['goalEvents']> = [];
  const pickScorer = (cid: string) => {
    const candidates = players.filter((p) => p.clubId === cid && p.pos !== 'GOL');
    if (!candidates.length) return { id: undefined, name: 'Atacante' };
    const weighted = candidates.filter((p) => p.pos === 'ATA' || p.pos === 'MEI');
    const pool = weighted.length ? weighted : candidates;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return { id: chosen.id, name: chosen.name };
  };

  for (let i = 0; i < homeGoals; i++) {
    const s = pickScorer(fix.homeClubId);
    events.push({ minute: Math.floor(Math.random() * 88) + 2, clubId: fix.homeClubId, scorerId: s.id, scorerName: s.name });
  }
  for (let i = 0; i < awayGoals; i++) {
    const s = pickScorer(fix.awayClubId);
    events.push({ minute: Math.floor(Math.random() * 88) + 2, clubId: fix.awayClubId, scorerId: s.id, scorerName: s.name });
  }
  events.sort((a, b) => a.minute - b.minute);

  let penalties: { home: number; away: number } | null = null;
  if (fix.isKnockout && homeGoals === awayGoals) {
    const hWin = Math.random() < 0.5 + diff * 0.08;
    penalties = hWin ? { home: 5, away: 4 } : { home: 3, away: 4 };
  }

  return { homeGoals, awayGoals, penalties, events };
}

function updateStandingFromFixture(standings: Record<string, StandingRow[]>, fix: Fixture): void {
  const table = standings[fix.competitionId];
  if (!table || fix.homeGoals === null || fix.awayGoals === null) return;
  const hRow = table.find((r) => r.clubId === fix.homeClubId);
  const aRow = table.find((r) => r.clubId === fix.awayClubId);
  if (!hRow || !aRow) return;

  hRow.played += 1;
  aRow.played += 1;
  hRow.gf += fix.homeGoals;
  hRow.ga += fix.awayGoals;
  aRow.gf += fix.awayGoals;
  aRow.ga += fix.homeGoals;

  if (fix.homeGoals > fix.awayGoals) {
    hRow.won += 1;
    hRow.points += 3;
    aRow.lost += 1;
    hRow.form = [...hRow.form.slice(-4), 'V'];
    aRow.form = [...aRow.form.slice(-4), 'D'];
  } else if (fix.awayGoals > fix.homeGoals) {
    aRow.won += 1;
    aRow.points += 3;
    hRow.lost += 1;
    hRow.form = [...hRow.form.slice(-4), 'D'];
    aRow.form = [...aRow.form.slice(-4), 'V'];
  } else {
    hRow.drawn += 1;
    aRow.drawn += 1;
    hRow.points += 1;
    aRow.points += 1;
    hRow.form = [...hRow.form.slice(-4), 'E'];
    aRow.form = [...aRow.form.slice(-4), 'E'];
  }
}

/**
 * Resolve progressão de copas / mata-mata (gera Semifinais e Finais automaticamente)
 */
function progressKnockoutsIfNeeded(career: CareerSave): void {
  const cupIds = [...new Set(career.cupTies.map((t) => t.competitionId))];
  let nextSeq = career.fixtures.length + 100;

  for (const compId of cupIds) {
    const ties = career.cupTies.filter((t) => t.competitionId === compId);

    for (const tie of ties) {
      if (tie.winnerClubId) continue;
      const fxs = tie.fixtureIds.map((fid) => career.fixtures.find((f) => f.id === fid)).filter(Boolean) as Fixture[];
      if (fxs.length === 0 || fxs.some((f) => !f.played)) continue;

      if (fxs.length === 1) {
        const f = fxs[0];
        if ((f.homeGoals ?? 0) > (f.awayGoals ?? 0)) tie.winnerClubId = f.homeClubId;
        else if ((f.awayGoals ?? 0) > (f.homeGoals ?? 0)) tie.winnerClubId = f.awayClubId;
        else if (f.penalties) tie.winnerClubId = f.penalties.home > f.penalties.away ? f.homeClubId : f.awayClubId;
        else tie.winnerClubId = f.homeClubId;
      } else {
        const [l1, l2] = fxs;
        const aggHome = (l1.homeGoals ?? 0) + (l2.awayGoals ?? 0);
        const aggAway = (l1.awayGoals ?? 0) + (l2.homeGoals ?? 0);
        if (aggHome > aggAway) tie.winnerClubId = tie.homeClubId;
        else if (aggAway > aggHome) tie.winnerClubId = tie.awayClubId;
        else if (l2.penalties) {
          tie.winnerClubId = l2.penalties.home > l2.penalties.away ? l2.homeClubId : l2.awayClubId;
        } else {
          tie.winnerClubId = tie.homeClubId;
        }
      }
    }

    const qfTies = ties.filter((t) => t.stageName === 'Quartas de Final');
    const sfTies = ties.filter((t) => t.stageName === 'Semifinal');
    if (qfTies.length >= 2 && qfTies.every((t) => t.winnerClubId) && sfTies.length === 0) {
      const winners = qfTies.map((t) => t.winnerClubId!);
      const compName = COMPETITIONS.find((c) => c.id === compId)?.shortName || compId;
      const baseDay = Math.max(career.currentDay + 10, 175);
      for (let i = 0; i + 1 < winners.length; i += 2) {
        const h = winners[i];
        const a = winners[i + 1];
        const f1: Fixture = {
          id: `fix_${career.season}_${nextSeq++}`,
          competitionId: compId,
          competitionName: compName,
          roundLabel: 'Semifinal (Ida)',
          dayIndex: baseDay,
          dateLabel: dayIndexToDateLabel(baseDay, career.season),
          homeClubId: h,
          awayClubId: a,
          played: false,
          homeGoals: null,
          awayGoals: null,
          leg: 1
        };
        const f2: Fixture = {
          id: `fix_${career.season}_${nextSeq++}`,
          competitionId: compId,
          competitionName: compName,
          roundLabel: 'Semifinal (Volta)',
          dayIndex: baseDay + 7,
          dateLabel: dayIndexToDateLabel(baseDay + 7, career.season),
          homeClubId: a,
          awayClubId: h,
          played: false,
          homeGoals: null,
          awayGoals: null,
          isKnockout: true,
          leg: 2,
          firstLegFixtureId: f1.id
        };
        career.fixtures.push(f1, f2);
        career.cupTies.push({
          id: `tie_sf_${compId}_${i}_${career.season}`,
          competitionId: compId,
          stageName: 'Semifinal',
          homeClubId: h,
          awayClubId: a,
          fixtureIds: [f1.id, f2.id]
        });
      }
    }

    const finalTies = ties.filter((t) => t.stageName === 'Final');
    if (sfTies.length >= 2 && sfTies.every((t) => t.winnerClubId) && finalTies.length === 0) {
      const winners = sfTies.map((t) => t.winnerClubId!);
      const compName = COMPETITIONS.find((c) => c.id === compId)?.shortName || compId;
      const finalDay = Math.max(career.currentDay + 12, 235);
      const f: Fixture = {
        id: `fix_${career.season}_${nextSeq++}`,
        competitionId: compId,
        competitionName: compName,
        roundLabel: 'Final Única',
        dayIndex: finalDay,
        dateLabel: dayIndexToDateLabel(finalDay, career.season),
        homeClubId: winners[0],
        awayClubId: winners[1],
        played: false,
        homeGoals: null,
        awayGoals: null,
        isKnockout: true
      };
      career.fixtures.push(f);
      career.cupTies.push({
        id: `tie_final_${compId}_${career.season}`,
        competitionId: compId,
        stageName: 'Final',
        homeClubId: winners[0],
        awayClubId: winners[1],
        fixtureIds: [f.id]
      });
    }
  }

  // Liga MX Liguilla: ao terminar as 17 rodadas do Apertura, gera Quartas/Semis/Final automaticamente
  const mexRegular = career.fixtures.filter((f) => f.competitionId === 'mex_ligamx');
  const hasLiguilla = career.cupTies.some((t) => t.competitionId === 'mex_liguilla');
  if (mexRegular.length > 0 && mexRegular.every((f) => f.played) && !hasLiguilla) {
    const sorted = sortStandings(career.standings['mex_ligamx'] || []).slice(0, 8);
    if (sorted.length === 8) {
      const pairs: Array<[number, number]> = [[0, 7], [1, 6], [2, 5], [3, 4]];
      const baseDay = career.currentDay + 8;
      pairs.forEach(([i1, i2], idx) => {
        const h = sorted[i1].clubId;
        const a = sorted[i2].clubId;
        const f1: Fixture = {
          id: `fix_${career.season}_${nextSeq++}`,
          competitionId: 'mex_liguilla',
          competitionName: 'Liguilla',
          roundLabel: 'Quartas (Ida)',
          dayIndex: baseDay,
          dateLabel: dayIndexToDateLabel(baseDay, career.season),
          homeClubId: a,
          awayClubId: h,
          played: false,
          homeGoals: null,
          awayGoals: null,
          leg: 1
        };
        const f2: Fixture = {
          id: `fix_${career.season}_${nextSeq++}`,
          competitionId: 'mex_liguilla',
          competitionName: 'Liguilla',
          roundLabel: 'Quartas (Volta)',
          dayIndex: baseDay + 5,
          dateLabel: dayIndexToDateLabel(baseDay + 5, career.season),
          homeClubId: h,
          awayClubId: a,
          played: false,
          homeGoals: null,
          awayGoals: null,
          isKnockout: true,
          leg: 2,
          firstLegFixtureId: f1.id
        };
        career.fixtures.push(f1, f2);
        career.cupTies.push({
          id: `tie_lig_qf_${idx}_${career.season}`,
          competitionId: 'mex_liguilla',
          stageName: 'Quartas de Final',
          homeClubId: a,
          awayClubId: h,
          fixtureIds: [f1.id, f2.id]
        });
      });
    }
  }

  // Argentina Playoffs (Trofeo de Campeones / Playoffs Liga Profesional) ao concluir Apertura+Clausura
  const argRegular = career.fixtures.filter((f) => f.competitionId === 'arg_primera');
  const hasArgPlayoffs = career.cupTies.some((t) => t.competitionId === 'arg_trofeo');
  if (argRegular.length > 0 && argRegular.every((f) => f.played) && !hasArgPlayoffs) {
    const sorted = sortStandings(career.standings['arg_primera'] || []).slice(0, 8);
    if (sorted.length === 8) {
      const pairs: Array<[number, number]> = [[0, 7], [1, 6], [2, 5], [3, 4]];
      const baseDay = career.currentDay + 6;
      pairs.forEach(([i1, i2], idx) => {
        const h = sorted[i1].clubId;
        const a = sorted[i2].clubId;
        const f1: Fixture = {
          id: `fix_${career.season}_${nextSeq++}`,
          competitionId: 'arg_trofeo',
          competitionName: 'Playoffs ARG',
          roundLabel: 'Quartas (Jogo Único)',
          dayIndex: baseDay,
          dateLabel: dayIndexToDateLabel(baseDay, career.season),
          homeClubId: h,
          awayClubId: a,
          played: false,
          homeGoals: null,
          awayGoals: null,
          isKnockout: true
        };
        career.fixtures.push(f1);
        career.cupTies.push({
          id: `tie_arg_qf_${idx}_${career.season}`,
          competitionId: 'arg_trofeo',
          stageName: 'Quartas de Final',
          homeClubId: h,
          awayClubId: a,
          fixtureIds: [f1.id]
        });
      });
    }
  }

  career.fixtures.sort((a, b) => a.dayIndex - b.dayIndex);
}

/**
 * Registra o resultado de uma partida do usuário e simula todos os jogos pendentes até aquela data
 */
export function applyMatchOutcome(
  career: CareerSave,
  fixtureId: string,
  result: {
    homeGoals: number;
    awayGoals: number;
    penalties?: { home: number; away: number } | null;
    events: NonNullable<Fixture['goalEvents']>;
    yellowPlayerIds?: string[];
    redPlayerIds?: string[];
    injuredPlayerIds?: string[];
    playedPlayerIds?: string[];
  }
): CareerSave {
  const db = getMergedDatabase();
  const effectiveClubs = getEffectiveClubs(career, db.clubs);
  const next: CareerSave = JSON.parse(JSON.stringify(career));
  const userFix = next.fixtures.find((f) => f.id === fixtureId);
  if (!userFix) return career;

  userFix.played = true;
  userFix.homeGoals = result.homeGoals;
  userFix.awayGoals = result.awayGoals;
  userFix.penalties = result.penalties || null;
  userFix.goalEvents = result.events;

  if (userFix.competitionId in next.standings && !userFix.isKnockout) {
    updateStandingFromFixture(next.standings, userFix);
  }

  const playedSet = new Set(result.playedPlayerIds || next.lineup);
  const yellowSet = new Set(result.yellowPlayerIds || []);
  const redSet = new Set(result.redPlayerIds || []);
  const injSet = new Set(result.injuredPlayerIds || []);

  for (const pl of next.players) {
    if (pl.clubId !== next.clubId) continue;

    if (pl.suspendedMatches > 0) pl.suspendedMatches -= 1;
    if (pl.injuredDays > 0) pl.injuredDays = Math.max(0, pl.injuredDays - 5);

    if (playedSet.has(pl.id)) {
      pl.seasonApps += 1;
      pl.fitness = Math.max(58, pl.fitness - (7 + Math.floor(Math.random() * 6)));
    } else if (pl.injuredDays === 0) {
      pl.fitness = Math.min(100, pl.fitness + 10);
    }

    if (yellowSet.has(pl.id)) {
      pl.yellowCards += 1;
      if (pl.yellowCards % 3 === 0) pl.suspendedMatches += 1;
    }
    if (redSet.has(pl.id)) pl.suspendedMatches += 1;
    if (injSet.has(pl.id)) pl.injuredDays = 10 + Math.floor(Math.random() * 14);
  }

  for (const ev of result.events) {
    if (ev.scorerId) {
      const scorer = next.players.find((p) => p.id === ev.scorerId);
      if (scorer) {
        scorer.seasonGoals += 1;
        scorer.careerGoals += 1;
        scorer.morale = Math.min(100, scorer.morale + 3);
      }
    }
    if (ev.assistName) {
      const assister = next.players.find((p) => p.name === ev.assistName && p.clubId === ev.clubId);
      if (assister) assister.seasonAssists += 1;
    }
  }

  const userClub = effectiveClubs.find((c) => c.id === next.clubId);
  if (userFix.homeClubId === next.clubId && userClub) {
    const ticketIncome = Math.round((userClub.stadiumCapacity || 35000) * 18);
    next.budget += ticketIncome;
    next.finances.unshift({
      dayIndex: userFix.dayIndex,
      dateLabel: userFix.dateLabel,
      description: `Bilheteria: ${userClub.stadium} (${userFix.competitionName})`,
      amount: ticketIncome,
      category: 'bilheteria'
    });
  }

  const weeklyWage = next.players.filter((p) => p.clubId === next.clubId).reduce((a, p) => a + p.wage, 0);
  if (weeklyWage > 0) {
    next.budget = Math.max(0, next.budget - weeklyWage);
    next.finances.unshift({
      dayIndex: userFix.dayIndex,
      dateLabel: userFix.dateLabel,
      description: 'Folha salarial do elenco',
      amount: -weeklyWage,
      category: 'salarios'
    });
  }

  for (const fx of next.fixtures) {
    if (fx.played || fx.dayIndex > userFix.dayIndex) continue;
    if (fx.homeClubId === next.clubId || fx.awayClubId === next.clubId) continue;

    const sim = simulateAiMatch(fx, next.players, effectiveClubs);
    fx.played = true;
    fx.homeGoals = sim.homeGoals;
    fx.awayGoals = sim.awayGoals;
    fx.penalties = sim.penalties;
    fx.goalEvents = sim.events;

    for (const ev of sim.events) {
      if (ev.scorerId) {
        const scorer = next.players.find((p) => p.id === ev.scorerId);
        if (scorer) {
          scorer.seasonGoals += 1;
          scorer.careerGoals += 1;
        }
      }
    }

    if (fx.competitionId in next.standings && !fx.isKnockout) {
      updateStandingFromFixture(next.standings, fx);
    }
  }

  next.currentDay = Math.max(next.currentDay, userFix.dayIndex + 1);

  const curMonth = dayIndexToMonth(next.currentDay);
  const mySquad = next.players.filter((p) => p.clubId === next.clubId);
  if (mySquad.length > 13 && next.offers.filter((o) => o.status === 'pending').length < 3 && Math.random() < 0.25) {
    const target = mySquad[Math.floor(Math.random() * mySquad.length)];
    const buyer = effectiveClubs.find((c) => c.id !== next.clubId && c.budget >= target.marketValue);
    if (target && buyer && target.marketValue > 0 && [1, 2, 3, 6, 7, 8, 12].includes(curMonth)) {
      const offer: TransferOffer = {
        id: `off_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        type: 'incoming_buy',
        playerId: target.id,
        fromClubId: buyer.id,
        toClubId: next.clubId,
        fee: Math.round(target.marketValue * (0.95 + Math.random() * 0.25)),
        wageOffer: target.wage,
        createdDay: next.currentDay,
        status: 'pending'
      };
      next.offers.unshift(offer);
    }
  }

  progressKnockoutsIfNeeded(next);

  const healthyLineup = next.lineup.filter((id) => {
    const p = next.players.find((pl) => pl.id === id);
    return p && p.injuredDays === 0 && p.suspendedMatches === 0;
  });
  if (healthyLineup.length < 11) {
    const pool = next.players
      .filter((p) => p.clubId === next.clubId && p.injuredDays === 0 && p.suspendedMatches === 0 && !healthyLineup.includes(p.id))
      .sort((a, b) => b.overall - a.overall);
    for (const p of pool) {
      if (healthyLineup.length >= 11) break;
      healthyLineup.push(p.id);
    }
    next.lineup = healthyLineup;
  }

  if (!getNextUserFixture(next)) {
    next.seasonFinished = true;
    const myClub = effectiveClubs.find((c) => c.id === next.clubId);
    if (myClub) {
      const mainTable = sortStandings(next.standings[myClub.leagueId] || []);
      if (mainTable[0]?.clubId === next.clubId) {
        const comp = COMPETITIONS.find((c) => c.id === myClub.leagueId);
        next.trophies.push({
          season: next.season,
          competitionId: myClub.leagueId,
          competitionName: comp?.name || myClub.leagueId,
          clubId: myClub.id,
          clubName: myClub.name
        });
        next.budget += 15000000;
      }
      for (const tie of next.cupTies) {
        if ((tie.stageName === 'Final' || tie.stageName === 'Final Estadual') && tie.winnerClubId === next.clubId) {
          const comp = COMPETITIONS.find((c) => c.id === tie.competitionId);
          next.trophies.push({
            season: next.season,
            competitionId: tie.competitionId,
            competitionName: comp?.name || tie.competitionId,
            clubId: myClub.id,
            clubName: myClub.name
          });
          next.budget += 8000000;
        }
      }
    }

    const jobOffers: JobOffer[] = effectiveClubs
      .filter((c) => c.id !== next.clubId)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((c) => ({
        id: `job_${c.id}_${next.season}`,
        clubId: c.id,
        budget: c.budget,
        wageOffer: 120000 + Math.round(c.reputation * 1000),
        reason: `Projeto esportivo para a temporada ${next.season + 1}`
      }));
    next.jobOffers = jobOffers;
  }

  return next;
}

/**
 * Calcula promoção e rebaixamento ao encerrar uma temporada e retorna o novo mapa clubLeagueOverrides
 */
function resolvePromotionAndRelegation(
  career: CareerSave,
  effectiveClubs: Club[],
  targetClubId: string
): { overrides: Record<string, string>; summaryNote?: string } {
  const overrides: Record<string, string> = { ...(career.clubLeagueOverrides || {}) };
  const currentClub = effectiveClubs.find((c) => c.id === career.clubId);
  if (!currentClub) return { overrides };

  const curLeague = currentClub.leagueId;
  const sortedMain = sortStandings(career.standings[curLeague] || []);
  let summaryNote: string | undefined;

  for (const pair of LEAGUE_PROMOTION_PAIRS) {
    if (curLeague !== pair.upper && curLeague !== pair.lower) continue;

    const upperClubs = effectiveClubs.filter((c) => c.leagueId === pair.upper);
    const lowerClubs = effectiveClubs.filter((c) => c.leagueId === pair.lower);

    let relegatedIds: string[] = [];
    let promotedIds: string[] = [];

    if (curLeague === pair.upper) {
      relegatedIds = sortedMain.slice(-pair.slots).map((r) => r.clubId);
      promotedIds = [...lowerClubs]
        .sort((a, b) => (b.reputation + Math.random() * 6) - (a.reputation + Math.random() * 6))
        .slice(0, pair.slots)
        .map((c) => c.id);
    } else {
      // Usuário está na divisão inferior
      if (pair.lower === 'bra_serie_d') {
        const sfWinners = career.cupTies
          .filter((t) => t.competitionId === 'bra_serie_d' && t.stageName === 'Semifinal' && t.winnerClubId)
          .map((t) => t.winnerClubId!);
        const topGroup = sortedMain.slice(0, pair.slots).map((r) => r.clubId);
        promotedIds = [...new Set([...sfWinners, ...topGroup])].slice(0, pair.slots);
      } else {
        promotedIds = sortedMain.slice(0, pair.slots).map((r) => r.clubId);
      }
      relegatedIds = [...upperClubs]
        .sort((a, b) => (a.reputation + Math.random() * 6) - (b.reputation + Math.random() * 6))
        .slice(0, pair.slots)
        .map((c) => c.id);
    }

    relegatedIds.forEach((cid) => {
      overrides[cid] = pair.lower;
    });
    promotedIds.forEach((cid) => {
      overrides[cid] = pair.upper;
    });

    const upperName = COMPETITIONS.find((c) => c.id === pair.upper)?.shortName || pair.upper;
    const lowerName = COMPETITIONS.find((c) => c.id === pair.lower)?.shortName || pair.lower;

    if (targetClubId === career.clubId) {
      if (promotedIds.includes(career.clubId)) {
        summaryNote = `Acesso conquistado! ${currentClub.name} disputará a ${upperName} em ${career.season + 1}.`;
      } else if (relegatedIds.includes(career.clubId)) {
        summaryNote = `Rebaixamento confirmado: ${currentClub.name} disputará a ${lowerName} em ${career.season + 1}.`;
      }
    }
  }

  return { overrides, summaryNote };
}

export function advanceSeason(career: CareerSave, switchToClubId?: string): CareerSave {
  const db = getMergedDatabase();
  const nextSeason = career.season + 1;
  const prevEffectiveClubs = getEffectiveClubs(career, db.clubs);
  const targetClubId = switchToClubId || career.clubId;

  const { overrides, summaryNote } = resolvePromotionAndRelegation(career, prevEffectiveClubs, targetClubId);
  const nextEffectiveClubs = getEffectiveClubs({ clubLeagueOverrides: overrides }, db.clubs);
  const targetClub = nextEffectiveClubs.find((c) => c.id === targetClubId) || CLUBS[0];

  const nextPlayers: Player[] = career.players.map((p) => {
    const aged = p.age + 1;
    let ovr = p.overall;
    if (aged <= 24 && p.overall < p.potential) ovr = Math.min(p.potential, p.overall + 1 + Math.floor(Math.random() * 2));
    else if (aged >= 33) ovr = Math.max(60, p.overall - 1);

    return {
      ...p,
      age: aged,
      overall: ovr,
      fitness: 96,
      injuredDays: 0,
      yellowCards: 0,
      suspendedMatches: 0,
      seasonGoals: 0,
      seasonAssists: 0,
      seasonApps: 0
    };
  });

  const clubPlayers = nextPlayers.filter((p) => p.clubId === targetClub.id);
  const { lineup, bench } = pickBestLineup(clubPlayers, career.formation);
  const schedule = buildSeasonSchedule(targetClub, nextSeason, nextEffectiveClubs);

  return {
    ...career,
    clubId: targetClub.id,
    clubName: targetClub.name,
    season: nextSeason,
    currentDay: 1,
    budget: switchToClubId ? targetClub.budget : career.budget + Math.round(targetClub.budget * 0.18),
    lineup,
    bench,
    players: nextPlayers,
    fixtures: schedule.fixtures,
    standings: schedule.standings,
    cupTies: schedule.cupTies,
    clubLeagueOverrides: overrides,
    seasonSummaryNote: summaryNote,
    jobOffers: [],
    seasonFinished: false,
    updatedAt: new Date().toISOString()
  };
}
