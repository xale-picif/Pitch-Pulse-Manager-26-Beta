import { Club, Player, PlayerPosition } from '../types/game';

const FIRST_NAMES_BRA = [
  'Lucas', 'Matheus', 'Gabriel', 'Rafael', 'Bruno', 'Gustavo', 'Felipe', 'Pedro', 'João', 'Vinícius',
  'Thiago', 'Rodrigo', 'Eduardo', 'Henrique', 'Leonardo', 'Caio', 'Igor', 'Murilo', 'Danilo', 'André',
  'Diego', 'Renan', 'Luan', 'Vitor', 'Guilherme', 'Caíque', 'Kauã', 'Cauã', 'Breno', 'Yago',
  'Enzo', 'Nicolas', 'Samuel', 'Davi', 'Arthur', 'Heitor', 'Bernardo', 'Ruan', 'Yuri', 'Patrick',
  'Douglas', 'Leandro', 'Fábio', 'Marcelo', 'Márcio', 'Wellington', 'Jefferson', 'Everton', 'Emerson', 'Robson',
  'Jhonatan', 'Wesley', 'Jean', 'Maicon', 'Cleiton', 'Jonas', 'Tiago', 'Alex', 'Alexandre', 'César',
  'Ramon', 'Erick', 'Alan', 'Allan', 'Daniel', 'Luiz', 'Paulo', 'Marcos', 'Sérgio', 'Ricardo'
];

const LAST_NAMES_BRA = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima',
  'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha', 'Ribeiro', 'Alves', 'Monteiro', 'Mendes',
  'Barros', 'Freitas', 'Barbosa', 'Pinto', 'Moura', 'Cavalcanti', 'Dias', 'Castro', 'Campos', 'Cardoso',
  'Teixeira', 'Correia', 'Ferreira', 'Moreira', 'Nogueira', 'Machado', 'Vieira', 'Batista', 'Farias', 'Lopes',
  'Borges', 'Ramos', 'Nunes', 'Rezende', 'Soares', 'Guimarães', 'Cunha', 'Pires', 'Tavares', 'Duarte',
  'Santana', 'Melo', 'Pinheiro', 'Bezerra', 'Viana', 'Coelho', 'Siqueira', 'Brito', 'Andrade', 'Assis',
  'Aguiar', 'Bastos', 'Queiroz', 'Miranda', 'Azevedo', 'Fonseca', 'Neves', 'Vasconcelos', 'Marques', 'Chagas'
];

const FIRST_NAMES_HISPANIC = [
  'Santiago', 'Mateo', 'Nicolás', 'Facundo', 'Agustín', 'Tomás', 'Lautaro', 'Joaquín', 'Nahuel', 'Ezequiel',
  'Ignacio', 'Lucas', 'Martín', 'Franco', 'Ramiro', 'Gonzalo', 'Sebastián', 'Emiliano', 'Rodrigo', 'Iván',
  'Diego', 'Carlos', 'Juan', 'Andrés', 'Alejandro', 'Mauricio', 'Esteban', 'Leandro', 'Cristian', 'Federico'
];

const LAST_NAMES_HISPANIC = [
  'González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez', 'García', 'Sánchez',
  'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Benítez', 'Acosta', 'Medina',
  'Herrera', 'Suárez', 'Aguirre', 'Giménez', 'Molina', 'Castro', 'Ríos', 'Vega', 'Rojas', 'Navarro'
];

const POSITION_TEMPLATE: PlayerPosition[] = [
  'GOL', 'GOL', 'GOL',
  'ZAG', 'ZAG', 'ZAG', 'ZAG',
  'LD', 'LD',
  'LE', 'LE',
  'VOL', 'VOL', 'VOL',
  'MC', 'MC', 'MC',
  'MEI', 'MEI',
  'ATA', 'ATA', 'ATA'
];

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function calcMarketValueAndWage(ovr: number, age: number): { marketValue: number; wage: number } {
  const base = Math.pow(Math.max(2, ovr - 46), 2.1) * 14000;
  const ageFactor = age <= 22 ? 1.32 : age <= 27 ? 1.15 : age <= 31 ? 0.85 : 0.45;
  const marketValue = Math.max(45000, Math.round((base * ageFactor) / 5000) * 5000);
  const wage = Math.max(1500, Math.round((marketValue * 0.0075) / 500) * 500);
  return { marketValue, wage };
}

/**
 * Gera elenco fictício determinístico e persistente (22 jogadores: 3 GOL, 8 DEF, 8 MEI, 3 ATA)
 * para clubes de divisões inferiores (abaixo da 2ª divisão).
 */
export function generateDeterministicLowerDivisionSquad(
  club: Club,
  usedSignatures?: Set<string>
): Player[] {
  const rng = mulberry32(fnv1aHash(`pp26_generic_squad_v1::${club.id}`));
  const players: Player[] = [];
  const baseOvr = Math.max(54, Math.min(68, club.reputation));
  const usedLocalNames = new Set<string>();

  const neighborPool =
    club.country === 'BRA' ? ['ARG', 'URU', 'PAR', 'COL'] : ['URU', 'PAR', 'CHI', 'COL'];

  POSITION_TEMPLATE.forEach((pos, idx) => {
    // Idade entre 16 e 36 anos com distribuição realista
    const ageRoll = rng();
    let age: number;
    if (ageRoll < 0.22) age = 16 + Math.floor(rng() * 5); // 16..20
    else if (ageRoll < 0.65) age = 21 + Math.floor(rng() * 7); // 21..27
    else if (ageRoll < 0.90) age = 28 + Math.floor(rng() * 5); // 28..32
    else age = 33 + Math.floor(rng() * 4); // 33..36

    const isForeign = rng() < 0.06;
    const nationality = isForeign ? neighborPool[Math.floor(rng() * neighborPool.length)] : club.country;

    // Nome determinístico sem colisões dentro do clube ou globalmente
    let fullName = '';
    for (let attempt = 0; attempt < 24; attempt++) {
      if (nationality === 'BRA') {
        const f1 = FIRST_NAMES_BRA[Math.floor(rng() * FIRST_NAMES_BRA.length)];
        const l1 = LAST_NAMES_BRA[Math.floor(rng() * LAST_NAMES_BRA.length)];
        const l2 = LAST_NAMES_BRA[Math.floor(rng() * LAST_NAMES_BRA.length)];
        fullName = attempt > 2 || rng() < 0.35 ? `${f1} ${l1} ${l2}` : `${f1} ${l1}`;
        if (l1 === l2) fullName = `${f1} ${l1}`;
      } else {
        const f1 = FIRST_NAMES_HISPANIC[Math.floor(rng() * FIRST_NAMES_HISPANIC.length)];
        const l1 = LAST_NAMES_HISPANIC[Math.floor(rng() * LAST_NAMES_HISPANIC.length)];
        const l2 = LAST_NAMES_HISPANIC[Math.floor(rng() * LAST_NAMES_HISPANIC.length)];
        fullName = attempt > 2 ? `${f1} ${l1} ${l2}` : `${f1} ${l1}`;
      }
      const sig = `${fullName.toLowerCase()}::${nationality}::${age}`;
      if (!usedLocalNames.has(sig) && (!usedSignatures || !usedSignatures.has(sig))) {
        usedLocalNames.add(sig);
        usedSignatures?.add(sig);
        break;
      }
    }

    // Titulares vs Reservas mantendo OVR compatível com Série C/D
    const isStarterTier = idx === 0 || idx === 3 || idx === 4 || idx === 7 || idx === 9 || idx === 11 || idx === 14 || idx === 17 || idx === 19 || idx === 20;
    const delta = isStarterTier ? Math.floor(rng() * 4) - 1 : Math.floor(rng() * 5) - 5;
    const ovr = Math.max(50, Math.min(72, baseOvr + delta));
    const potBoost = age <= 20 ? 7 + Math.floor(rng() * 6) : age <= 24 ? 3 + Math.floor(rng() * 5) : age <= 28 ? Math.floor(rng() * 2) : 0;
    const potential = Math.min(82, ovr + potBoost);
    const { marketValue, wage } = calcMarketValueAndWage(ovr, age);

    const jerseyNumbers = [1, 12, 23, 3, 4, 13, 14, 2, 22, 6, 16, 5, 15, 25, 8, 18, 28, 10, 20, 9, 7, 11];
    const number = jerseyNumbers[idx] ?? idx + 1;

    players.push({
      id: `${club.id}_gen_${idx + 1}`,
      clubId: club.id,
      number,
      name: fullName,
      pos,
      nationality,
      age,
      overall: ovr,
      potential,
      marketValue,
      wage,
      contractUntil: 2027 + Math.floor(rng() * 3),
      fitness: 90 + Math.floor(rng() * 10),
      morale: 75 + Math.floor(rng() * 16),
      injuredDays: 0,
      yellowCards: 0,
      suspendedMatches: 0,
      seasonGoals: 0,
      seasonAssists: 0,
      seasonApps: 0,
      careerGoals: 0
    });
  });

  return players;
}
