import React, { useEffect, useRef, useState } from 'react';
import { Club, Fixture, FormationName, Player } from '../types/game';
import { playGoalSound, playKickSound, playSaveSound, playWhistleSound } from '../engine/matchAudio';
import { ClubCrest } from './ClubCrest';
import { getSettings } from '../services/storage';

interface MatchEngine2DProps {
  fixture: Fixture;
  homeClub: Club;
  awayClub: Club;
  userClubId: string;
  homePlayers: Player[];
  awayPlayers: Player[];
  userFormation: FormationName;
  userLineupIds: string[];
  userBenchIds: string[];
  onFinishMatch: (result: {
    homeGoals: number;
    awayGoals: number;
    penalties: { home: number; away: number } | null;
    events: NonNullable<Fixture['goalEvents']>;
    yellowPlayerIds: string[];
    redPlayerIds: string[];
    injuredPlayerIds: string[];
    playedPlayerIds: string[];
  }) => void;
  onExitMatch: () => void;
}

interface SimPlayer {
  id: string;
  name: string;
  number: number;
  team: 'home' | 'away';
  isUser: boolean;
  isGk: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  overall: number;
  stamina: number;
  yellow: boolean;
  red: boolean;
}

const W = 920;
const H = 540;
const PITCH_PAD_X = 46;
const PITCH_PAD_Y = 30;
const FIELD_W = W - PITCH_PAD_X * 2;
const FIELD_H = H - PITCH_PAD_Y * 2;
const GOAL_TOP = H / 2 - 58;
const GOAL_BOT = H / 2 + 58;

function getFormationCoords(formation: FormationName, isHome: boolean): Array<[number, number]> {
  // Coordinates in normalized 0..1 attacking left->right for home, right->left for away
  const base: Record<FormationName, Array<[number, number]>> = {
    '4-3-3': [
      [0.05, 0.5],
      [0.22, 0.16], [0.20, 0.38], [0.20, 0.62], [0.22, 0.84],
      [0.42, 0.28], [0.39, 0.50], [0.42, 0.72],
      [0.68, 0.18], [0.74, 0.50], [0.68, 0.82]
    ],
    '4-4-2': [
      [0.05, 0.5],
      [0.22, 0.16], [0.20, 0.38], [0.20, 0.62], [0.22, 0.84],
      [0.44, 0.18], [0.42, 0.40], [0.42, 0.60], [0.44, 0.82],
      [0.72, 0.36], [0.72, 0.64]
    ],
    '4-2-3-1': [
      [0.05, 0.5],
      [0.22, 0.16], [0.20, 0.38], [0.20, 0.62], [0.22, 0.84],
      [0.37, 0.38], [0.37, 0.62],
      [0.56, 0.20], [0.58, 0.50], [0.56, 0.80],
      [0.75, 0.50]
    ],
    '3-5-2': [
      [0.05, 0.5],
      [0.20, 0.25], [0.19, 0.50], [0.20, 0.75],
      [0.43, 0.14], [0.41, 0.36], [0.46, 0.50], [0.41, 0.64], [0.43, 0.86],
      [0.72, 0.36], [0.72, 0.64]
    ],
    '5-3-2': [
      [0.05, 0.5],
      [0.24, 0.14], [0.19, 0.32], [0.18, 0.50], [0.19, 0.68], [0.24, 0.86],
      [0.44, 0.30], [0.42, 0.50], [0.44, 0.70],
      [0.72, 0.36], [0.72, 0.64]
    ]
  };
  return (base[formation] || base['4-3-3']).map(([nx, ny]) => {
    const fx = isHome ? nx : 1 - nx;
    return [PITCH_PAD_X + fx * FIELD_W, PITCH_PAD_Y + ny * FIELD_H];
  });
}

function buildTeamEntities(
  club: Club,
  players: Player[],
  lineupIds: string[] | null,
  formation: FormationName,
  team: 'home' | 'away',
  isUser: boolean
): SimPlayer[] {
  const coords = getFormationCoords(formation, team === 'home');
  let selected: Player[] = [];
  if (lineupIds && lineupIds.length > 0) {
    selected = lineupIds
      .map((id) => players.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));
  }
  if (selected.length < 11) {
    const rest = players
      .filter((p) => !selected.some((s) => s.id === p.id) && p.injuredDays === 0 && p.suspendedMatches === 0)
      .sort((a, b) => b.overall - a.overall);
    selected = [...selected, ...rest].slice(0, 11);
  }

  // Ensure a GK is at index 0
  const gkIdx = selected.findIndex((p) => p.pos === 'GOL');
  if (gkIdx > 0) {
    const [gk] = selected.splice(gkIdx, 1);
    selected.unshift(gk);
  }

  return coords.map(([hx, hy], idx) => {
    const real = selected[idx];
    const num = real?.number ?? idx + 1;
    const ovr = real?.overall ?? club.reputation;
    const nm = real?.name ?? `${club.short} #${num}`;
    const pid = real?.id ?? `${club.id}_slot_${idx}`;
    return {
      id: pid,
      name: nm,
      number: num,
      team,
      isUser,
      isGk: idx === 0,
      x: hx,
      y: hy,
      vx: 0,
      vy: 0,
      homeX: hx,
      homeY: hy,
      overall: ovr,
      stamina: real?.fitness ?? 95,
      yellow: false,
      red: false
    };
  });
}

export const MatchEngine2D: React.FC<MatchEngine2DProps> = ({
  fixture,
  homeClub,
  awayClub,
  userClubId,
  homePlayers,
  awayPlayers,
  userFormation,
  userLineupIds,
  userBenchIds,
  onFinishMatch,
  onExitMatch
}) => {
  const settings = getSettings();
  const totalRealSec = (settings.matchDurationMin || 3) * 60;
  const userSide: 'home' | 'away' = userClubId === homeClub.id ? 'home' : 'away';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);

  const [hud, setHud] = useState({
    minute: 0,
    half: 1 as 1 | 2,
    homeGoals: 0,
    awayGoals: 0,
    commentary: 'Apita o árbitro! Começa a partida!',
    paused: false,
    phase: 'playing' as 'playing' | 'halftime' | 'penalties' | 'fulltime',
    subsUsed: 0
  });

  const [penaltiesState, setPenaltiesState] = useState({
    round: 1,
    turn: 'user' as 'user' | 'ai',
    homeScore: 0,
    awayScore: 0,
    homeHistory: [] as ('O' | 'X')[],
    awayHistory: [] as ('O' | 'X')[],
    lastNote: 'Escolha o canto para cobrar o pênalti!'
  });

  const [subOutId, setSubOutId] = useState<string>('');
  const [subInId, setSubInId] = useState<string>('');
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  // Mutable simulation ref for 60fps loop
  const simRef = useRef<{
    players: SimPlayer[];
    ball: { x: number; y: number; vx: number; vy: number; z: number; vz: number; ownerId: string | null; lastTouchTeam: 'home' | 'away' };
    elapsedSec: number;
    homeGoals: number;
    awayGoals: number;
    half: 1 | 2;
    halftimeShown: boolean;
    phase: 'playing' | 'halftime' | 'penalties' | 'fulltime';
    paused: boolean;
    controlledId: string | null;
    keys: Record<string, boolean>;
    joy: { dx: number; dy: number };
    sprintHeld: boolean;
    events: NonNullable<Fixture['goalEvents']>;
    yellowIds: string[];
    redIds: string[];
    injuredIds: string[];
    playedIds: Set<string>;
    freezeTimer: number;
    commentary: string;
    lastPasserName: string | null;
    lastPasserTeam: 'home' | 'away' | null;
  } | null>(null);

  if (!simRef.current) {
    const hPlayers = buildTeamEntities(
      homeClub,
      homePlayers,
      userSide === 'home' ? userLineupIds : null,
      userSide === 'home' ? userFormation : '4-3-3',
      'home',
      userSide === 'home'
    );
    const aPlayers = buildTeamEntities(
      awayClub,
      awayPlayers,
      userSide === 'away' ? userLineupIds : null,
      userSide === 'away' ? userFormation : '4-4-2',
      'away',
      userSide === 'away'
    );
    const all = [...hPlayers, ...aPlayers];
    const firstControlled = all.find((p) => p.isUser && !p.isGk)?.id ?? null;
    simRef.current = {
      players: all,
      ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, z: 0, vz: 0, ownerId: null, lastTouchTeam: 'home' },
      elapsedSec: 0,
      homeGoals: 0,
      awayGoals: 0,
      half: 1,
      halftimeShown: false,
      phase: 'playing',
      paused: false,
      controlledId: firstControlled,
      keys: {},
      joy: { dx: 0, dy: 0 },
      sprintHeld: false,
      events: [],
      yellowIds: [],
      redIds: [],
      injuredIds: [],
      playedIds: new Set(all.filter((p) => p.isUser).map((p) => p.id)),
      freezeTimer: 0.6,
      commentary: `Bola rolando entre ${homeClub.short} e ${awayClub.short}!`,
      lastPasserName: null,
      lastPasserTeam: null
    };
  }

  const resetPositionsForKickoff = (kickoffTeam: 'home' | 'away') => {
    const s = simRef.current;
    if (!s) return;
    s.players.forEach((p) => {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
    });
    s.ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, z: 0, vz: 0, ownerId: null, lastTouchTeam: kickoffTeam };
    const kicker = s.players.find((p) => p.team === kickoffTeam && !p.isGk && !p.red);
    if (kicker) {
      kicker.x = W / 2 + (kickoffTeam === 'home' ? -18 : 18);
      kicker.y = H / 2;
      if (kicker.isUser) s.controlledId = kicker.id;
    }
    s.freezeTimer = 0.7;
  };

  const getInputVector = () => {
    const s = simRef.current;
    if (!s) return { dx: 0, dy: 0 };
    let dx = s.joy.dx;
    let dy = s.joy.dy;
    if (s.keys['ArrowLeft'] || s.keys['KeyA']) dx -= 1;
    if (s.keys['ArrowRight'] || s.keys['KeyD']) dx += 1;
    if (s.keys['ArrowUp'] || s.keys['KeyW']) dy -= 1;
    if (s.keys['ArrowDown'] || s.keys['KeyS']) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    return { dx, dy };
  };

  const triggerPassOrSwitch = () => {
    const s = simRef.current;
    if (!s || s.phase !== 'playing' || s.paused) return;
    const me = s.players.find((p) => p.id === s.controlledId);
    if (!me) return;

    if (s.ball.ownerId === me.id) {
      // Pass to best aligned teammate
      const dir = getInputVector();
      const attackDirX = me.team === 'home' ? 1 : -1;
      const aimX = dir.dx !== 0 || dir.dy !== 0 ? dir.dx : attackDirX;
      const aimY = dir.dy;
      const mates = s.players.filter((p) => p.team === me.team && p.id !== me.id && !p.red);
      let best = mates[0];
      let bestScore = -9999;
      for (const m of mates) {
        const vx = m.x - me.x;
        const vy = m.y - me.y;
        const dist = Math.hypot(vx, vy) || 1;
        const dot = (vx / dist) * aimX + (vy / dist) * aimY;
        const score = dot * 300 - dist * 0.28;
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
      if (best) {
        // Offside simplified check
        const oppDefs = s.players
          .filter((p) => p.team !== me.team && !p.isGk && !p.red)
          .map((p) => p.x);
        const secondLastOppX =
          me.team === 'home'
            ? Math.max(...oppDefs, W / 2)
            : Math.min(...oppDefs, W / 2);
        const isAheadOfHalf = me.team === 'home' ? best.x > W / 2 : best.x < W / 2;
        const isOffside =
          isAheadOfHalf &&
          ((me.team === 'home' && best.x > secondLastOppX + 14 && best.x > s.ball.x + 14) ||
            (me.team === 'away' && best.x < secondLastOppX - 14 && best.x < s.ball.x - 14));

        if (isOffside && Math.random() < 0.65) {
          playWhistleSound(false);
          s.ball.ownerId = null;
          s.ball.x = best.x;
          s.ball.y = best.y;
          s.ball.vx = 0;
          s.ball.vy = 0;
          s.freezeTimer = 0.7;
          s.commentary = `Impedimento marcado contra ${me.name}!`;
          return;
        }

        const dx = best.x - me.x;
        const dy = best.y - me.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = Math.min(460, Math.max(290, dist * 1.35));
        s.ball.ownerId = null;
        s.ball.vx = (dx / dist) * speed;
        s.ball.vy = (dy / dist) * speed;
        s.ball.vz = 65;
        s.ball.lastTouchTeam = me.team;
        s.lastPasserName = me.name;
        s.lastPasserTeam = me.team;
        s.controlledId = best.id;
        playKickSound(0.45);
        s.commentary = `Passe de ${me.name} para ${best.name}.`;
      }
    } else {
      // Switch to player closest to ball
      const myTeam = s.players.filter((p) => p.isUser && !p.isGk && !p.red && p.id !== me.id);
      let closest = myTeam[0];
      let minD = Infinity;
      for (const p of myTeam) {
        const d = Math.hypot(p.x - s.ball.x, p.y - s.ball.y);
        if (d < minD) {
          minD = d;
          closest = p;
        }
      }
      if (closest) s.controlledId = closest.id;
    }
  };

  const triggerShootOrTackle = () => {
    const s = simRef.current;
    if (!s || s.phase !== 'playing' || s.paused) return;
    const me = s.players.find((p) => p.id === s.controlledId);
    if (!me) return;

    if (s.ball.ownerId === me.id) {
      const targetGoalX = me.team === 'home' ? W - PITCH_PAD_X : PITCH_PAD_X;
      const dir = getInputVector();
      const targetY = H / 2 + dir.dy * 48 + (Math.random() - 0.5) * 26;
      const dx = targetGoalX - me.x;
      const dy = targetY - me.y;
      const dist = Math.hypot(dx, dy) || 1;
      const shotSpeed = 520 + (me.overall - 70) * 4;
      s.ball.ownerId = null;
      s.ball.vx = (dx / dist) * shotSpeed;
      s.ball.vy = (dy / dist) * shotSpeed;
      s.ball.vz = 115;
      s.ball.lastTouchTeam = me.team;
      playKickSound(0.95);
      s.commentary = `CHUTE DE ${me.name.toUpperCase()}!`;
    } else {
      // Lunge / Tackle toward ball
      const dx = s.ball.x - me.x;
      const dy = s.ball.y - me.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < 110) {
        me.x += (dx / dist) * 18;
        me.y += (dy / dist) * 18;
        if (dist < 38) {
          // Check foul chance if opponent owns ball
          const owner = s.players.find((p) => p.id === s.ball.ownerId);
          if (owner && owner.team !== me.team && Math.random() < 0.14) {
            playWhistleSound(false);
            s.ball.ownerId = null;
            s.ball.vx = 0;
            s.ball.vy = 0;
            s.freezeTimer = 0.8;
            if (!me.yellow && Math.random() < 0.45) {
              me.yellow = true;
              s.yellowIds.push(me.id);
              s.commentary = `Falta e Cartão Amarelo para ${me.name}!`;
            } else if (me.yellow && Math.random() < 0.25) {
              me.red = true;
              s.redIds.push(me.id);
              s.commentary = `Segundo amarelo! Cartão Vermelho para ${me.name}!`;
            } else {
              s.commentary = `Falta marcada em ${owner.name}.`;
            }
            return;
          }
          s.ball.ownerId = me.id;
          s.ball.lastTouchTeam = me.team;
          playKickSound(0.35);
          s.commentary = `Desarme limpo de ${me.name}!`;
        }
      }
    }
  };

  const triggerCross = () => {
    const s = simRef.current;
    if (!s || s.phase !== 'playing' || s.paused) return;
    const me = s.players.find((p) => p.id === s.controlledId);
    if (!me || s.ball.ownerId !== me.id) return;

    const targetGoalX = me.team === 'home' ? W - PITCH_PAD_X - 90 : PITCH_PAD_X + 90;
    const dx = targetGoalX - me.x;
    const dy = H / 2 - me.y;
    const dist = Math.hypot(dx, dy) || 1;
    s.ball.ownerId = null;
    s.ball.vx = (dx / dist) * 430;
    s.ball.vy = (dy / dist) * 430;
    s.ball.vz = 175;
    s.ball.lastTouchTeam = me.team;
    s.lastPasserName = me.name;
    s.lastPasserTeam = me.team;
    playKickSound(0.75);
    s.commentary = `Cruzamento na área de ${me.name}!`;
  };

  useEffect(() => {
    playWhistleSound(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if (!simRef.current) return;
      simRef.current.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Space' || e.code === 'KeyJ') triggerPassOrSwitch();
      if (e.code === 'KeyK' || e.code === 'Enter') triggerShootOrTackle();
      if (e.code === 'KeyL') triggerCross();
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') simRef.current.sprintHeld = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!simRef.current) return;
      simRef.current.keys[e.code] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') simRef.current.sprintHeld = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const step = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;
      const s = simRef.current;
      const canvas = canvasRef.current;

      if (s && canvas) {
        if (s.phase === 'playing' && !s.paused) {
          if (s.freezeTimer > 0) {
            s.freezeTimer = Math.max(0, s.freezeTimer - dt);
          } else {
            s.elapsedSec += dt;
            const matchMinute = Math.min(90, Math.floor((s.elapsedSec / totalRealSec) * 90));

            // Halftime at 45'
            if (matchMinute >= 45 && !s.halftimeShown) {
              s.halftimeShown = true;
              s.half = 2;
              s.phase = 'halftime';
              s.paused = true;
              playWhistleSound(true);
              resetPositionsForKickoff('away');
              setHud((prev) => ({
                ...prev,
                minute: 45,
                half: 2,
                phase: 'halftime',
                paused: true,
                commentary: 'Fim do 1º tempo! Ajuste seu time ou faça substituições.'
              }));
            }

            // Fulltime at 90'
            if (s.elapsedSec >= totalRealSec) {
              playWhistleSound(true);
              if (fixture.isKnockout && s.homeGoals === s.awayGoals) {
                s.phase = 'penalties';
                s.paused = true;
                setHud((prev) => ({
                  ...prev,
                  minute: 90,
                  phase: 'penalties',
                  paused: true,
                  commentary: 'Empate no tempo normal! Vamos para a disputa de pênaltis!'
                }));
              } else {
                s.phase = 'fulltime';
                s.paused = true;
                setHud((prev) => ({
                  ...prev,
                  minute: 90,
                  phase: 'fulltime',
                  paused: true,
                  commentary: 'Fim de jogo!'
                }));
              }
            }

            // Update ball physics
            if (s.ball.ownerId) {
              const owner = s.players.find((p) => p.id === s.ball.ownerId);
              if (owner && !owner.red) {
                const faceX = owner.vx !== 0 || owner.vy !== 0 ? Math.sign(owner.vx) : owner.team === 'home' ? 1 : -1;
                s.ball.x = owner.x + faceX * 13;
                s.ball.y = owner.y + 2;
                s.ball.vx = owner.vx;
                s.ball.vy = owner.vy;
                s.ball.z = 0;
              } else {
                s.ball.ownerId = null;
              }
            } else {
              s.ball.x += s.ball.vx * dt;
              s.ball.y += s.ball.vy * dt;
              s.ball.vx *= Math.pow(0.28, dt);
              s.ball.vy *= Math.pow(0.28, dt);
              if (s.ball.z > 0 || s.ball.vz !== 0) {
                s.ball.z += s.ball.vz * dt;
                s.ball.vz -= 420 * dt;
                if (s.ball.z <= 0) {
                  s.ball.z = 0;
                  s.ball.vz = Math.abs(s.ball.vz) > 45 ? -s.ball.vz * 0.35 : 0;
                }
              }
            }

            // Check goals & boundaries
            const inGoalMouthY = s.ball.y >= GOAL_TOP && s.ball.y <= GOAL_BOT;
            if (s.ball.x < PITCH_PAD_X) {
              if (inGoalMouthY) {
                // Away team scored!
                s.awayGoals += 1;
                const scorer = s.players.filter((p) => p.team === 'away' && !p.isGk).sort((a, b) => Math.hypot(a.x - s.ball.x, a.y - s.ball.y) - Math.hypot(b.x - s.ball.x, b.y - s.ball.y))[0];
                s.events.push({
                  minute: Math.max(1, matchMinute),
                  clubId: awayClub.id,
                  scorerId: scorer?.id,
                  scorerName: scorer?.name || awayClub.short,
                  assistName: s.lastPasserTeam === 'away' && s.lastPasserName !== scorer?.name ? s.lastPasserName || undefined : undefined
                });
                playGoalSound();
                s.commentary = `GOL DO ${awayClub.short}! ${scorer?.name || ''} (${Math.max(1, matchMinute)}')`;
                resetPositionsForKickoff('home');
              } else {
                // Goal kick or corner
                s.ball.ownerId = null;
                s.ball.vx = 0;
                s.ball.vy = 0;
                if (s.ball.lastTouchTeam === 'away') {
                  s.ball.x = PITCH_PAD_X + 44;
                  s.ball.y = H / 2;
                  s.commentary = `Tiro de meta para ${homeClub.short}.`;
                } else {
                  s.ball.x = PITCH_PAD_X + 8;
                  s.ball.y = s.ball.y < H / 2 ? PITCH_PAD_Y + 8 : H - PITCH_PAD_Y - 8;
                  s.commentary = `Escanteio para ${awayClub.short}!`;
                }
                s.freezeTimer = 0.5;
              }
            } else if (s.ball.x > W - PITCH_PAD_X) {
              if (inGoalMouthY) {
                s.homeGoals += 1;
                const scorer = s.players.filter((p) => p.team === 'home' && !p.isGk).sort((a, b) => Math.hypot(a.x - s.ball.x, a.y - s.ball.y) - Math.hypot(b.x - s.ball.x, b.y - s.ball.y))[0];
                s.events.push({
                  minute: Math.max(1, matchMinute),
                  clubId: homeClub.id,
                  scorerId: scorer?.id,
                  scorerName: scorer?.name || homeClub.short,
                  assistName: s.lastPasserTeam === 'home' && s.lastPasserName !== scorer?.name ? s.lastPasserName || undefined : undefined
                });
                playGoalSound();
                s.commentary = `GOOOOL DO ${homeClub.short}! ${scorer?.name || ''} (${Math.max(1, matchMinute)}')`;
                resetPositionsForKickoff('away');
              } else {
                s.ball.ownerId = null;
                s.ball.vx = 0;
                s.ball.vy = 0;
                if (s.ball.lastTouchTeam === 'home') {
                  s.ball.x = W - PITCH_PAD_X - 44;
                  s.ball.y = H / 2;
                  s.commentary = `Tiro de meta para ${awayClub.short}.`;
                } else {
                  s.ball.x = W - PITCH_PAD_X - 8;
                  s.ball.y = s.ball.y < H / 2 ? PITCH_PAD_Y + 8 : H - PITCH_PAD_Y - 8;
                  s.commentary = `Escanteio para ${homeClub.short}!`;
                }
                s.freezeTimer = 0.5;
              }
            }

            if (s.ball.y < PITCH_PAD_Y || s.ball.y > H - PITCH_PAD_Y) {
              s.ball.ownerId = null;
              s.ball.y = Math.max(PITCH_PAD_Y + 6, Math.min(H - PITCH_PAD_Y - 6, s.ball.y));
              s.ball.vx *= 0.2;
              s.ball.vy = 0;
              s.commentary = 'Lateral cobrado rapidamente.';
              s.freezeTimer = 0.35;
            }

            // Update players AI & User movement
            const input = getInputVector();
            for (const p of s.players) {
              if (p.red) continue;
              const speedBase = 122 + (p.overall - 70) * 1.45;
              const isControlled = p.id === s.controlledId && p.isUser;

              if (p.isGk) {
                const goalX = p.team === 'home' ? PITCH_PAD_X + 18 : W - PITCH_PAD_X - 18;
                const targetY = Math.max(GOAL_TOP + 6, Math.min(GOAL_BOT - 6, s.ball.y));
                const dy = targetY - p.y;
                p.vx = (goalX - p.x) * 4;
                p.vy = Math.sign(dy) * Math.min(Math.abs(dy) * 5, 165);
                p.x += p.vx * dt;
                p.y += p.vy * dt;

                // GK save / pickup
                const dBall = Math.hypot(s.ball.x - p.x, s.ball.y - p.y);
                if (dBall < 20 && s.ball.ownerId !== p.id && (!s.ball.ownerId || Math.random() < 0.25)) {
                  const fastShot = Math.hypot(s.ball.vx, s.ball.vy) > 300;
                  if (fastShot) {
                    playSaveSound();
                    s.commentary = `Defesaça do goleiro ${p.name}!`;
                  }
                  s.ball.ownerId = p.id;
                  s.ball.lastTouchTeam = p.team;
                  // Immediately clear to teammate after brief moment
                  setTimeout(() => {
                    if (simRef.current && simRef.current.ball.ownerId === p.id) {
                      const mate = simRef.current.players.find((m) => m.team === p.team && !m.isGk && !m.red);
                      if (mate) {
                        const dx = mate.x - p.x;
                        const dy2 = mate.y - p.y;
                        const dist = Math.hypot(dx, dy2) || 1;
                        simRef.current.ball.ownerId = null;
                        simRef.current.ball.vx = (dx / dist) * 340;
                        simRef.current.ball.vy = (dy2 / dist) * 340;
                        if (mate.isUser) simRef.current.controlledId = mate.id;
                        playKickSound(0.5);
                      }
                    }
                  }, 380);
                }
                continue;
              }

              if (isControlled) {
                const sprinting = s.sprintHeld && p.stamina > 12;
                const spd = speedBase * (sprinting ? 1.32 : 1.0);
                if (sprinting && (input.dx !== 0 || input.dy !== 0)) {
                  p.stamina = Math.max(8, p.stamina - 14 * dt);
                } else {
                  p.stamina = Math.min(100, p.stamina + 4 * dt);
                }
                p.vx = input.dx * spd;
                p.vy = input.dy * spd;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
              } else {
                // AI movement
                const teamHasBall =
                  s.ball.ownerId && s.players.find((o) => o.id === s.ball.ownerId)?.team === p.team;
                const dBall = Math.hypot(s.ball.x - p.x, s.ball.y - p.y);
                const closestMateToBall = s.players
                  .filter((m) => m.team === p.team && !m.isGk && !m.red)
                  .sort((a, b) => Math.hypot(a.x - s.ball.x, a.y - s.ball.y) - Math.hypot(b.x - s.ball.x, b.y - s.ball.y))[0];

                let tx = p.homeX;
                let ty = p.homeY;

                if (s.ball.ownerId === p.id && !p.isUser) {
                  // AI carries ball toward opponent goal
                  const goalX = p.team === 'home' ? W - PITCH_PAD_X : PITCH_PAD_X;
                  tx = goalX;
                  ty = H / 2 + Math.sin(s.elapsedSec * 1.4 + p.number) * 65;

                  const distToGoal = Math.hypot(goalX - p.x, H / 2 - p.y);
                  if (distToGoal < 245 && Math.random() < 0.035) {
                    const dx = goalX - p.x;
                    const dy = H / 2 + (Math.random() - 0.5) * 90 - p.y;
                    const d = Math.hypot(dx, dy) || 1;
                    s.ball.ownerId = null;
                    s.ball.vx = (dx / d) * (490 + (p.overall - 70) * 3.5);
                    s.ball.vy = (dy / d) * (490 + (p.overall - 70) * 3.5);
                    s.ball.vz = 100;
                    s.ball.lastTouchTeam = p.team;
                    playKickSound(0.85);
                    s.commentary = `Finalização perigosa de ${p.name}!`;
                  } else if (Math.random() < 0.022) {
                    const forwardMate = s.players.find(
                      (m) =>
                        m.team === p.team &&
                        m.id !== p.id &&
                        !m.isGk &&
                        !m.red &&
                        (p.team === 'home' ? m.x > p.x + 25 : m.x < p.x - 25)
                    );
                    if (forwardMate) {
                      const dx = forwardMate.x - p.x;
                      const dy = forwardMate.y - p.y;
                      const d = Math.hypot(dx, dy) || 1;
                      s.ball.ownerId = null;
                      s.ball.vx = (dx / d) * 340;
                      s.ball.vy = (dy / d) * 340;
                      s.ball.lastTouchTeam = p.team;
                      s.lastPasserName = p.name;
                      s.lastPasserTeam = p.team;
                      playKickSound(0.45);
                    }
                  }
                } else if (closestMateToBall?.id === p.id && (!teamHasBall || !s.ball.ownerId)) {
                  tx = s.ball.x;
                  ty = s.ball.y;
                } else {
                  const shiftX = (s.ball.x - W / 2) * 0.36;
                  const shiftY = (s.ball.y - H / 2) * 0.28;
                  tx = p.homeX + shiftX + (teamHasBall ? (p.team === 'home' ? 45 : -45) : 0);
                  ty = p.homeY + shiftY;
                }

                const dx = tx - p.x;
                const dy = ty - p.y;
                const d = Math.hypot(dx, dy);
                if (d > 4) {
                  const aiSpd = speedBase * 0.88;
                  p.vx = (dx / d) * aiSpd;
                  p.vy = (dy / d) * aiSpd;
                  p.x += p.vx * dt;
                  p.y += p.vy * dt;
                } else {
                  p.vx = 0;
                  p.vy = 0;
                }

                // Auto switch controlled user if user team gains ball
                if (p.isUser && s.ball.ownerId === p.id && s.controlledId !== p.id) {
                  s.controlledId = p.id;
                }
                if (!p.isUser && dBall < 14 && s.ball.z < 28 && !s.ball.ownerId) {
                  s.ball.ownerId = p.id;
                  s.ball.lastTouchTeam = p.team;
                }
              }

              p.x = Math.max(PITCH_PAD_X + 6, Math.min(W - PITCH_PAD_X - 6, p.x));
              p.y = Math.max(PITCH_PAD_Y + 6, Math.min(H - PITCH_PAD_Y - 6, p.y));

              // Ball pickup / steal
              const dBall = Math.hypot(s.ball.x - p.x, s.ball.y - p.y);
              if (dBall < 15 && s.ball.z < 30) {
                if (!s.ball.ownerId) {
                  s.ball.ownerId = p.id;
                  s.ball.lastTouchTeam = p.team;
                  if (p.isUser) s.controlledId = p.id;
                } else if (s.ball.ownerId !== p.id) {
                  const curOwner = s.players.find((o) => o.id === s.ball.ownerId);
                  if (curOwner && curOwner.team !== p.team && Math.random() < 0.06) {
                    s.ball.ownerId = p.id;
                    s.ball.lastTouchTeam = p.team;
                    if (p.isUser) s.controlledId = p.id;
                    playKickSound(0.3);
                  }
                }
              }
            }
          }
        }

        // Draw frame
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawPitch(ctx, s, homeClub, awayClub);
        }

        hudSyncAcc += dt;
        if (hudSyncAcc >= 0.15) {
          hudSyncAcc = 0;
          const minute = Math.min(90, Math.floor((s.elapsedSec / totalRealSec) * 90));
          setHud((prev) => ({
            ...prev,
            minute,
            homeGoals: s.homeGoals,
            awayGoals: s.awayGoals,
            commentary: s.commentary
          }));
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [totalRealSec]);

  const handleJoystickMove = (clientX: number, clientY: number) => {
    const base = joystickBaseRef.current;
    const s = simRef.current;
    if (!base || !s) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    s.joy = { dx: dx / maxR, dy: dy / maxR };
  };

  const resetJoystick = () => {
    setKnobPos({ x: 0, y: 0 });
    if (simRef.current) simRef.current.joy = { dx: 0, dy: 0 };
  };

  const handlePenaltyKick = (choice: 'left' | 'center' | 'right') => {
    const corners: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
    const gkChoice = corners[Math.floor(Math.random() * 3)];
    const scored = choice !== gkChoice && Math.random() < 0.88;

    const aiCorner = corners[Math.floor(Math.random() * 3)];
    const userDive = corners[Math.floor(Math.random() * 3)];
    const aiScored = aiCorner !== userDive && Math.random() < 0.84;

    if (scored) playGoalSound();
    else playSaveSound();

    setPenaltiesState((prev) => {
      const nextHomeHist = [...prev.homeHistory, (userSide === 'home' ? scored : aiScored) ? 'O' : 'X'] as ('O' | 'X')[];
      const nextAwayHist = [...prev.awayHistory, (userSide === 'away' ? scored : aiScored) ? 'O' : 'X'] as ('O' | 'X')[];
      const nextHomeScore = nextHomeHist.filter((x) => x === 'O').length;
      const nextAwayScore = nextAwayHist.filter((x) => x === 'O').length;
      const nextRound = prev.round + 1;

      const done =
        (nextHomeHist.length >= 5 && nextAwayHist.length >= 5 && nextHomeScore !== nextAwayScore) ||
        (nextHomeHist.length < 5 && Math.abs(nextHomeScore - nextAwayScore) > 5 - nextHomeHist.length);

      if (done) {
        setTimeout(() => {
          const s = simRef.current!;
          onFinishMatch({
            homeGoals: s.homeGoals,
            awayGoals: s.awayGoals,
            penalties: { home: nextHomeScore, away: nextAwayScore },
            events: s.events,
            yellowPlayerIds: s.yellowIds,
            redPlayerIds: s.redIds,
            injuredPlayerIds: s.injuredIds,
            playedPlayerIds: Array.from(s.playedIds)
          });
        }, 700);
      }

      return {
        round: nextRound,
        turn: 'user',
        homeScore: nextHomeScore,
        awayScore: nextAwayScore,
        homeHistory: nextHomeHist,
        awayHistory: nextAwayHist,
        lastNote: scored ? `GOL! Canto ${choice === 'left' ? 'esquerdo' : choice === 'right' ? 'direito' : 'central'}!` : 'Defendeu o goleiro!'
      };
    });
  };

  const handleMakeSubstitution = () => {
    const s = simRef.current;
    if (!s || !subOutId || !subInId || hud.subsUsed >= 5) return;
    const outIdx = s.players.findIndex((p) => p.id === subOutId);
    const inPlayer = (userSide === 'home' ? homePlayers : awayPlayers).find((p) => p.id === subInId);
    if (outIdx < 0 || !inPlayer) return;

    const old = s.players[outIdx];
    s.players[outIdx] = {
      ...old,
      id: inPlayer.id,
      name: inPlayer.name,
      number: inPlayer.number,
      overall: inPlayer.overall,
      stamina: inPlayer.fitness
    };
    s.playedIds.add(inPlayer.id);
    setSubOutId('');
    setSubInId('');
    setHud((prev) => ({
      ...prev,
      subsUsed: prev.subsUsed + 1,
      commentary: `Substituição: entra ${inPlayer.name} no lugar de ${old.name}.`
    }));
  };

  const userSimPlayers = simRef.current?.players.filter((p) => p.isUser) || [];
  const benchOptions = (userSide === 'home' ? homePlayers : awayPlayers).filter(
    (p) => userBenchIds.includes(p.id) && !simRef.current?.playedIds.has(p.id)
  );

  const finalizeMatch = () => {
    const s = simRef.current!;
    onFinishMatch({
      homeGoals: s.homeGoals,
      awayGoals: s.awayGoals,
      penalties: null,
      events: s.events,
      yellowPlayerIds: s.yellowIds,
      redPlayerIds: s.redIds,
      injuredPlayerIds: s.injuredIds,
      playedPlayerIds: Array.from(s.playedIds)
    });
  };

  const resumeSecondHalf = () => {
    if (!simRef.current) return;
    simRef.current.phase = 'playing';
    simRef.current.paused = false;
    playWhistleSound(false);
    setHud((prev) => ({ ...prev, phase: 'playing', paused: false }));
  };

  const simulateRemaining = () => {
    const s = simRef.current;
    if (!s) return;
    const remainingMin = Math.max(0, 90 - hud.minute);
    const extraHome = Math.random() < (remainingMin / 90) * 0.9 ? 1 : 0;
    const extraAway = Math.random() < (remainingMin / 90) * 0.85 ? 1 : 0;
    s.homeGoals += extraHome;
    s.awayGoals += extraAway;
    if (fixture.isKnockout && s.homeGoals === s.awayGoals) {
      s.phase = 'penalties';
      s.paused = true;
      setHud((prev) => ({ ...prev, minute: 90, homeGoals: s.homeGoals, awayGoals: s.awayGoals, phase: 'penalties', paused: true }));
    } else {
      onFinishMatch({
        homeGoals: s.homeGoals,
        awayGoals: s.awayGoals,
        penalties: null,
        events: s.events,
        yellowPlayerIds: s.yellowIds,
        redPlayerIds: s.redIds,
        injuredPlayerIds: s.injuredIds,
        playedPlayerIds: Array.from(s.playedIds)
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#070B0F] text-slate-100 p-3 md:p-5 flex flex-col gap-3 max-w-6xl mx-auto">
      {/* Placar Superior */}
      <div className="bg-[#111A22] border border-[#223242] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ClubCrest club={homeClub} size="sm" />
          <span className="font-bold text-sm md:text-base truncate">{homeClub.short}</span>
          <div className="px-3 py-1 rounded-lg bg-[#090E12] border border-[#243545] font-num text-lg md:text-xl font-extrabold text-white">
            {hud.homeGoals} - {hud.awayGoals}
          </div>
          <span className="font-bold text-sm md:text-base truncate">{awayClub.short}</span>
          <ClubCrest club={awayClub} size="sm" />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400 hidden sm:inline">{fixture.competitionName} · {fixture.roundLabel}</span>
          <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-num font-bold">
            {hud.minute}&apos; ({hud.half}ºT)
          </span>
          <button
            onClick={() => {
              if (!simRef.current || hud.phase !== 'playing') return;
              simRef.current.paused = !simRef.current.paused;
              setHud((prev) => ({ ...prev, paused: !prev.paused }));
            }}
            className="px-3 py-1.5 rounded-lg bg-[#1A2632] border border-[#2A3B4C] font-semibold hover:border-emerald-500"
          >
            {hud.paused ? 'Continuar' : 'Pausar / Subs'}
          </button>
          <button
            onClick={simulateRemaining}
            className="px-3 py-1.5 rounded-lg bg-[#1A2632] border border-[#2A3B4C] text-slate-300 font-semibold hover:border-amber-500"
          >
            Simular Restante
          </button>
          <button
            onClick={onExitMatch}
            className="px-3 py-1.5 rounded-lg border border-[#2A3B4C] text-slate-400 hover:text-white"
          >
            Sair
          </button>
        </div>
      </div>

      {/* Campo 2D */}
      <div className="relative w-full bg-[#0c3923] border border-[#263C4D] rounded-xl overflow-hidden shadow-2xl">
        <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto max-h-[62vh] block" />

        {/* Overlay de Intervalo / Pausa / Substituições */}
        {(hud.paused && (hud.phase === 'halftime' || hud.phase === 'playing')) && (
          <div className="absolute inset-0 bg-[#090E12]/90 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111A22] border border-[#243545] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold text-white">
                  {hud.phase === 'halftime' ? 'Intervalo (45\')' : 'Pausa Tática'}
                </h3>
                <span className="text-xs font-num text-emerald-400">Subs: {hud.subsUsed}/5</span>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-slate-400">Substituir Jogador em Campo</label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={subOutId}
                    onChange={(e) => setSubOutId(e.target.value)}
                    className="bg-[#0D141B] border border-[#243545] rounded-lg px-2 py-2 text-xs"
                  >
                    <option value="">Sai...</option>
                    {userSimPlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({Math.round(p.stamina)}%)
                      </option>
                    ))}
                  </select>
                  <select
                    value={subInId}
                    onChange={(e) => setSubInId(e.target.value)}
                    className="bg-[#0D141B] border border-[#243545] rounded-lg px-2 py-2 text-xs"
                  >
                    <option value="">Entra...</option>
                    {benchOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.overall})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleMakeSubstitution}
                  disabled={!subOutId || !subInId || hud.subsUsed >= 5}
                  className="w-full py-2 rounded-lg bg-[#1A2835] border border-[#2E4559] text-xs font-bold text-slate-200 disabled:opacity-40 hover:border-emerald-500"
                >
                  Confirmar Substituição
                </button>
              </div>

              <button
                onClick={() => {
                  if (hud.phase === 'halftime') resumeSecondHalf();
                  else {
                    simRef.current!.paused = false;
                    setHud((prev) => ({ ...prev, paused: false }));
                  }
                }}
                className="w-full py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
              >
                {hud.phase === 'halftime' ? 'Iniciar 2º Tempo' : 'Voltar ao Jogo'}
              </button>
            </div>
          </div>
        )}

        {/* Overlay de Pênaltis Interativos */}
        {hud.phase === 'penalties' && (
          <div className="absolute inset-0 bg-[#090E12]/92 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111A22] border border-[#243545] rounded-xl p-5 space-y-4 text-center">
              <h3 className="font-display text-2xl font-bold text-white">Disputa de Pênaltis</h3>
              <div className="flex justify-center items-center gap-6 font-num text-2xl font-extrabold">
                <span>{homeClub.short} {penaltiesState.homeScore}</span>
                <span className="text-slate-500">x</span>
                <span>{penaltiesState.awayScore} {awayClub.short}</span>
              </div>
              <div className="text-xs text-slate-300 space-y-1">
                <div>{homeClub.short}: {penaltiesState.homeHistory.join(' ') || '-'}</div>
                <div>{awayClub.short}: {penaltiesState.awayHistory.join(' ') || '-'}</div>
              </div>
              <p className="text-xs text-emerald-400 font-semibold">{penaltiesState.lastNote}</p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => handlePenaltyKick('left')}
                  className="py-3 rounded-lg bg-[#1A2835] border border-[#2E4559] font-bold text-xs hover:border-emerald-500"
                >
                  Canto Esquerdo
                </button>
                <button
                  onClick={() => handlePenaltyKick('center')}
                  className="py-3 rounded-lg bg-[#1A2835] border border-[#2E4559] font-bold text-xs hover:border-emerald-500"
                >
                  Meio do Gol
                </button>
                <button
                  onClick={() => handlePenaltyKick('right')}
                  className="py-3 rounded-lg bg-[#1A2835] border border-[#2E4559] font-bold text-xs hover:border-emerald-500"
                >
                  Canto Direito
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Overlay de Fim de Jogo */}
        {hud.phase === 'fulltime' && (
          <div className="absolute inset-0 bg-[#090E12]/90 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111A22] border border-[#243545] rounded-xl p-6 text-center space-y-4">
              <h3 className="font-display text-3xl font-bold text-white">Fim de Partida</h3>
              <div className="flex items-center justify-center gap-5">
                <div className="flex flex-col items-center gap-1">
                  <ClubCrest club={homeClub} size="md" />
                  <span className="text-sm font-bold">{homeClub.short}</span>
                </div>
                <div className="font-num text-4xl font-extrabold text-emerald-400">
                  {hud.homeGoals} - {hud.awayGoals}
                </div>
                <div className="flex flex-col items-center gap-1">
                  <ClubCrest club={awayClub} size="md" />
                  <span className="text-sm font-bold">{awayClub.short}</span>
                </div>
              </div>
              <button
                onClick={finalizeMatch}
                className="w-full py-3 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
              >
                Salvar Resultado e Continuar Carreira
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Narrador + Controles Touch / Teclado */}
      <div className="bg-[#111A22] border border-[#223242] rounded-xl p-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Joystick Virtual Touch/Mouse */}
          <div
            ref={joystickBaseRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleJoystickMove(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pointerType === 'touch') handleJoystickMove(e.clientX, e.clientY);
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="w-24 h-24 rounded-full bg-[#090E12] border-2 border-[#2A3C4E] relative touch-none select-none shrink-0"
          >
            <div
              className="w-10 h-10 rounded-full bg-emerald-500 shadow-lg pointer-events-none absolute left-1/2 top-1/2"
              style={{
                transform: `translate(calc(-50% + ${knobPos.x}px), calc(-50% + ${knobPos.y}px))`
              }}
            />
          </div>

          <div className="space-y-1 text-xs">
            <div className="font-semibold text-emerald-400">{hud.commentary}</div>
            <div className="text-slate-400 hidden sm:block">
              Teclado: WASD/Setas mover · Espaço/J passe ou trocar · K/Enter chute ou desarme · L cruzamento · Shift correr
            </div>
          </div>
        </div>

        {/* Botões de Ação Touch */}
        <div className="grid grid-cols-2 gap-2 w-full sm:w-auto">
          <button
            type="button"
            onPointerDown={triggerPassOrSwitch}
            className="px-4 py-3 rounded-lg bg-emerald-500 text-slate-950 font-extrabold text-xs active:scale-95 transition-transform"
          >
            PASSE / TROCAR
          </button>
          <button
            type="button"
            onPointerDown={triggerShootOrTackle}
            className="px-4 py-3 rounded-lg bg-red-500 text-white font-extrabold text-xs active:scale-95 transition-transform"
          >
            CHUTE / DESARME
          </button>
          <button
            type="button"
            onPointerDown={triggerCross}
            className="px-4 py-2.5 rounded-lg bg-[#1A2835] border border-[#2E4559] text-slate-100 font-bold text-xs active:scale-95"
          >
            CRUZAMENTO
          </button>
          <button
            type="button"
            onPointerDown={() => {
              if (simRef.current) simRef.current.sprintHeld = true;
            }}
            onPointerUp={() => {
              if (simRef.current) simRef.current.sprintHeld = false;
            }}
            onPointerLeave={() => {
              if (simRef.current) simRef.current.sprintHeld = false;
            }}
            className="px-4 py-2.5 rounded-lg bg-[#1A2835] border border-[#2E4559] text-slate-100 font-bold text-xs active:scale-95"
          >
            CORRER
          </button>
        </div>
      </div>
    </div>
  );
};

function drawPitch(
  ctx: CanvasRenderingContext2D,
  s: NonNullable<React.RefObject<any>['current']>,
  homeClub: Club,
  awayClub: Club
) {
  ctx.clearRect(0, 0, W, H);

  // Striped grass
  const stripes = 12;
  const stripeW = FIELD_W / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0d4728' : '#10512e';
    ctx.fillRect(PITCH_PAD_X + i * stripeW, PITCH_PAD_Y, stripeW + 1, FIELD_H);
  }

  // Outer pitch surround
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH_PAD_X, PITCH_PAD_Y, FIELD_W, FIELD_H);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(W / 2, PITCH_PAD_Y);
  ctx.lineTo(W / 2, H - PITCH_PAD_Y);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 62, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty areas
  ctx.strokeRect(PITCH_PAD_X, H / 2 - 118, 128, 236);
  ctx.strokeRect(W - PITCH_PAD_X - 128, H / 2 - 118, 128, 236);

  // Six-yard boxes
  ctx.strokeRect(PITCH_PAD_X, H / 2 - 58, 46, 116);
  ctx.strokeRect(W - PITCH_PAD_X - 46, H / 2 - 58, 46, 116);

  // Goals
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(PITCH_PAD_X - 16, GOAL_TOP, 16, GOAL_BOT - GOAL_TOP);
  ctx.fillRect(W - PITCH_PAD_X, GOAL_TOP, 16, GOAL_BOT - GOAL_TOP);
  ctx.strokeRect(PITCH_PAD_X - 16, GOAL_TOP, 16, GOAL_BOT - GOAL_TOP);
  ctx.strokeRect(W - PITCH_PAD_X, GOAL_TOP, 16, GOAL_BOT - GOAL_TOP);

  // Players
  for (const p of s.players as SimPlayer[]) {
    if (p.red) continue;
    const [c1, c2] = p.team === 'home' ? homeClub.colors : awayClub.colors;
    const isControlled = p.id === s.controlledId && p.isUser;

    if (isControlled) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Shadow
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 10, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();

    // Jersey circle
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = p.isGk ? '#f59e0b' : c1;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c2;
    ctx.stroke();

    // Number
    ctx.fillStyle = p.isGk ? '#090e12' : '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y);

    // Controlled player name tag
    if (isControlled || s.ball.ownerId === p.id) {
      ctx.fillStyle = 'rgba(9,14,18,0.85)';
      ctx.fillRect(p.x - 28, p.y - 26, 56, 12);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 9px sans-serif';
      ctx.fillText(p.name.split(' ').slice(-1)[0].slice(0, 10), p.x, p.y - 20);
    }
  }

  // Ball shadow & ball
  ctx.beginPath();
  ctx.ellipse(s.ball.x, s.ball.y + 5, 6, 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();

  const ballDrawY = s.ball.y - s.ball.z * 0.25;
  const ballR = 5.5 + s.ball.z * 0.015;
  ctx.beginPath();
  ctx.arc(s.ball.x, ballDrawY, ballR, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#090e12';
  ctx.stroke();
}
