import { Competition } from '../types/game';

const BRA_STATES: Array<[string, string, string]> = [
  ['bra_est_sp', 'Paulistão (SP)', 'São Paulo'],
  ['bra_est_rj', 'Cariocão (RJ)', 'Rio de Janeiro'],
  ['bra_est_mg', 'Mineiro (MG)', 'Minas Gerais'],
  ['bra_est_rs', 'Gauchão (RS)', 'Rio Grande do Sul'],
  ['bra_est_pr', 'Paranaense (PR)', 'Paraná'],
  ['bra_est_ba', 'Baiano (BA)', 'Bahia'],
  ['bra_est_pe', 'Pernambucano (PE)', 'Pernambuco'],
  ['bra_est_ce', 'Cearense (CE)', 'Ceará'],
  ['bra_est_go', 'Goiano (GO)', 'Goiás'],
  ['bra_est_sc', 'Catarinense (SC)', 'Santa Catarina'],
  ['bra_est_pa', 'Paraense (PA)', 'Pará'],
  ['bra_est_al', 'Alagoano (AL)', 'Alagoas'],
  ['bra_est_mt', 'Mato-Grossense (MT)', 'Mato Grosso'],
  ['bra_est_rn', 'Potiguar (RN)', 'Rio Grande do Norte'],
  ['bra_est_pb', 'Paraibano (PB)', 'Paraíba'],
  ['bra_est_ma', 'Maranhense (MA)', 'Maranhão'],
  ['bra_est_se', 'Sergipano (SE)', 'Sergipe'],
  ['bra_est_pi', 'Piauiense (PI)', 'Piauí'],
  ['bra_est_es', 'Capixaba (ES)', 'Espírito Santo'],
  ['bra_est_df', 'Candangão (DF)', 'Distrito Federal'],
  ['bra_est_ms', 'Sul-Mato-Grossense (MS)', 'Mato Grosso do Sul'],
  ['bra_est_am', 'Amazonense (AM)', 'Amazonas'],
  ['bra_est_to', 'Tocantinense (TO)', 'Tocantins'],
  ['bra_est_ro', 'Rondoniense (RO)', 'Rondônia'],
  ['bra_est_ac', 'Acreano (AC)', 'Acre'],
  ['bra_est_ap', 'Amapaense (AP)', 'Amapá'],
  ['bra_est_rr', 'Roraimense (RR)', 'Roraima']
];

export const COMPETITIONS: Competition[] = [
  // ================= BRASIL NACIONAIS (2026) =================
  {
    id: 'bra_serie_a',
    name: 'Brasileirão Série A',
    shortName: 'Série A',
    country: 'BRA',
    type: 'league',
    tier: 1,
    teamsCount: 20,
    format: 'Pontos corridos em 38 rodadas (turno e returno)',
    seasonWindow: 'Jan–Dez 2026',
    zones: [
      { from: 1, to: 4, label: 'Libertadores (Grupos)', color: '#10b981' },
      { from: 5, to: 6, label: 'Pré-Libertadores', color: '#38bdf8' },
      { from: 7, to: 12, label: 'Sul-Americana', color: '#a78bfa' },
      { from: 17, to: 20, label: 'Rebaixamento Série B', color: '#ef4444' }
    ]
  },
  {
    id: 'bra_serie_b',
    name: 'Brasileirão Série B',
    shortName: 'Série B',
    country: 'BRA',
    type: 'league',
    tier: 2,
    teamsCount: 20,
    format: 'Pontos corridos (38 rodadas) — 4 sobem à Série A, 4 caem à Série C',
    seasonWindow: 'Mar–Nov 2026',
    zones: [
      { from: 1, to: 4, label: 'Acesso Série A', color: '#10b981' },
      { from: 17, to: 20, label: 'Rebaixamento Série C', color: '#ef4444' }
    ]
  },
  {
    id: 'bra_serie_c',
    name: 'Brasileirão Série C',
    shortName: 'Série C',
    country: 'BRA',
    type: 'league',
    tier: 3,
    teamsCount: 20,
    format: '19 rodadas + Quadrangular de acesso (4 sobem à Série B, 4 caem à Série D)',
    seasonWindow: 'Abr–Out 2026',
    zones: [
      { from: 1, to: 4, label: 'Acesso Série B', color: '#10b981' },
      { from: 5, to: 8, label: 'Quadrangular', color: '#38bdf8' },
      { from: 17, to: 20, label: 'Rebaixamento Série D', color: '#ef4444' }
    ]
  },
  {
    id: 'bra_serie_d',
    name: 'Brasileirão Série D',
    shortName: 'Série D',
    country: 'BRA',
    type: 'league',
    tier: 4,
    teamsCount: 96,
    format: 'Formato 2026 (96 clubes em 16 grupos regionais de 6 + mata-mata de acesso)',
    seasonWindow: 'Abr–Set 2026',
    zones: [
      { from: 1, to: 2, label: 'Classificado ao Mata-Mata / Acesso Série C', color: '#10b981' },
      { from: 3, to: 4, label: 'Mata-Mata (Top 4 do grupo)', color: '#38bdf8' }
    ]
  },
  {
    id: 'bra_copa_brasil',
    name: 'Copa do Brasil',
    shortName: 'Copa BR',
    country: 'BRA',
    type: 'cup',
    tier: 1,
    teamsCount: 92,
    format: 'Eliminatória nacional com final em jogo único em 2026',
    seasonWindow: 'Fev–Dez 2026'
  },
  {
    id: 'bra_supercopa',
    name: 'Supercopa Rei do Brasil',
    shortName: 'Supercopa',
    country: 'BRA',
    type: 'supercup',
    tier: 1,
    teamsCount: 2,
    format: 'Jogo único (Campeão Série A x Campeão Copa do Brasil)',
    seasonWindow: 'Fev 2026'
  },

  // 27 ESTADUAIS + COPAS ESTADUAIS
  ...BRA_STATES.map(([id, shortName, state]) => ({
    id,
    name: `Campeonato ${shortName}`,
    shortName,
    country: 'BRA',
    state,
    type: 'state' as const,
    tier: 1,
    teamsCount: 12,
    format: 'Fase classificatória (somente clubes da federação estadual) + Final',
    seasonWindow: 'Jan–Mar 2026'
  })),
  {
    id: 'bra_copas_estaduais',
    name: 'Copas Estaduais (Copa Paulista / FGF / Rio)',
    shortName: 'Copas Est.',
    country: 'BRA',
    type: 'state_cup',
    tier: 2,
    teamsCount: 16,
    format: 'Torneio de 2º semestre com vaga na Copa do Brasil e Série D',
    seasonWindow: 'Jul–Nov 2026'
  },

  // ================= ARGENTINA (2026) =================
  {
    id: 'arg_primera',
    name: 'Liga Profesional de Fútbol',
    shortName: 'Liga ARG',
    country: 'ARG',
    type: 'league',
    tier: 1,
    teamsCount: 30,
    format: 'Apertura e Clausura (Zonas A e B de 15 clubes) + Playoffs (Oitavas à Final)',
    seasonWindow: 'Jan–Dez 2026',
    zones: [
      { from: 1, to: 3, label: 'Playoffs + Libertadores', color: '#10b981' },
      { from: 4, to: 8, label: 'Playoffs + Sul-Americana', color: '#38bdf8' },
      { from: 14, to: 15, label: 'Rebaixamento Primera Nacional', color: '#ef4444' }
    ]
  },
  {
    id: 'arg_primera_nacional',
    name: 'Primera Nacional (Argentina)',
    shortName: 'Prim. Nacional',
    country: 'ARG',
    type: 'league',
    tier: 2,
    teamsCount: 36,
    format: '2 zonas de 18 clubes + Final pelo título e Torneio Reducido de acesso',
    seasonWindow: 'Fev–Nov 2026',
    zones: [
      { from: 1, to: 2, label: 'Acesso Liga Profesional', color: '#10b981' },
      { from: 3, to: 8, label: 'Reducido pelo Acesso', color: '#38bdf8' }
    ]
  },
  {
    id: 'arg_copa',
    name: 'Copa Argentina',
    shortName: 'Copa ARG',
    country: 'ARG',
    type: 'cup',
    tier: 1,
    teamsCount: 64,
    format: 'Eliminatória nacional com vaga na Libertadores',
    seasonWindow: 'Fev–Nov 2026'
  },
  {
    id: 'arg_trofeo',
    name: 'Trofeo de Campeones (ARG)',
    shortName: 'Trofeo ARG',
    country: 'ARG',
    type: 'supercup',
    tier: 1,
    teamsCount: 2,
    format: 'Campeão Apertura x Campeão Clausura',
    seasonWindow: 'Dez 2026'
  },

  // ================= SUL-AMERICANAS =================
  {
    id: 'conmebol_libertadores',
    name: 'CONMEBOL Libertadores',
    shortName: 'Libertadores',
    country: 'CONMEBOL',
    type: 'continental',
    tier: 1,
    teamsCount: 32,
    format: 'Fase de grupos + Oitavas, Quartas, Semis (ida/volta) e Final única',
    seasonWindow: 'Fev–Nov 2026'
  },
  {
    id: 'conmebol_sulamericana',
    name: 'CONMEBOL Sul-Americana',
    shortName: 'Sul-Americana',
    country: 'CONMEBOL',
    type: 'continental',
    tier: 2,
    teamsCount: 32,
    format: 'Grupos + Playoffs + Mata-mata até Final única',
    seasonWindow: 'Mar–Nov 2026'
  },
  {
    id: 'conmebol_recopa',
    name: 'Recopa Sul-Americana',
    shortName: 'Recopa',
    country: 'CONMEBOL',
    type: 'supercup',
    tier: 1,
    teamsCount: 2,
    format: 'Ida e volta (Campeão Libertadores x Campeão Sul-Americana)',
    seasonWindow: 'Fev 2026'
  },

  // ================= EUROPA UEFA =================
  {
    id: 'uefa_ucl',
    name: 'UEFA Champions League',
    shortName: 'Champions',
    country: 'UEFA',
    type: 'continental',
    tier: 1,
    teamsCount: 36,
    format: 'Fase de Liga + Playoffs + Oitavas até Final única',
    seasonWindow: 'Set–Mai'
  },
  {
    id: 'uefa_uel',
    name: 'UEFA Europa League',
    shortName: 'Europa Lg',
    country: 'UEFA',
    type: 'continental',
    tier: 2,
    teamsCount: 36,
    format: 'Fase de Liga + Mata-mata até Final única',
    seasonWindow: 'Set–Mai'
  },
  {
    id: 'uefa_uecl',
    name: 'UEFA Conference League',
    shortName: 'Conference',
    country: 'UEFA',
    type: 'continental',
    tier: 3,
    teamsCount: 36,
    format: 'Fase de Liga + Mata-mata até Final única',
    seasonWindow: 'Set–Mai'
  },
  {
    id: 'uefa_supercup',
    name: 'Supercopa da UEFA',
    shortName: 'UEFA Super',
    country: 'UEFA',
    type: 'supercup',
    tier: 1,
    teamsCount: 2,
    format: 'Jogo único (Campeão Champions x Campeão Europa League)',
    seasonWindow: 'Ago'
  },

  // ================= INGLATERRA (2026/27) =================
  {
    id: 'eng_pl', name: 'Premier League', shortName: 'Premier', country: 'ENG', type: 'league', tier: 1, teamsCount: 20,
    format: 'Pontos corridos (38 rodadas)', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 4, label: 'Champions League', color: '#10b981' },
      { from: 5, to: 6, label: 'Europa / Conference', color: '#38bdf8' },
      { from: 18, to: 20, label: 'Rebaixamento Championship', color: '#ef4444' }
    ]
  },
  {
    id: 'eng_championship', name: 'EFL Championship', shortName: 'Championship', country: 'ENG', type: 'league', tier: 2, teamsCount: 24,
    format: 'Pontos corridos (46 rodadas) — Top 2 + vencedor dos playoffs sobem', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 2, label: 'Acesso Direto Premier League', color: '#10b981' },
      { from: 3, to: 6, label: 'Playoffs de Acesso', color: '#38bdf8' },
      { from: 22, to: 24, label: 'Zona de Rebaixamento', color: '#ef4444' }
    ]
  },
  { id: 'eng_facup', name: 'FA Cup', shortName: 'FA Cup', country: 'ENG', type: 'cup', tier: 1, teamsCount: 64, format: 'Eliminatória inglesa', seasonWindow: 'Ago–Mai' },
  { id: 'eng_shield', name: 'FA Community Shield', shortName: 'Shield', country: 'ENG', type: 'supercup', tier: 1, teamsCount: 2, format: 'Supercopa da Inglaterra', seasonWindow: 'Ago' },

  // ================= ESPANHA (2026/27) =================
  {
    id: 'esp_laliga', name: 'La Liga', shortName: 'La Liga', country: 'ESP', type: 'league', tier: 1, teamsCount: 20,
    format: 'Pontos corridos (38 rodadas)', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 4, label: 'Champions League', color: '#10b981' },
      { from: 5, to: 6, label: 'Europa / Conference', color: '#38bdf8' },
      { from: 18, to: 20, label: 'Rebaixamento Segunda División', color: '#ef4444' }
    ]
  },
  {
    id: 'esp_segunda', name: 'Segunda División (LaLiga Hypermotion)', shortName: 'LaLiga 2', country: 'ESP', type: 'league', tier: 2, teamsCount: 22,
    format: 'Pontos corridos (42 rodadas) — Top 2 + Playoff sobem à La Liga', seasonWindow: 'Ago–Jun',
    zones: [
      { from: 1, to: 2, label: 'Acesso Direto La Liga', color: '#10b981' },
      { from: 3, to: 6, label: 'Playoffs de Acesso', color: '#38bdf8' },
      { from: 19, to: 22, label: 'Zona de Rebaixamento', color: '#ef4444' }
    ]
  },
  { id: 'esp_copa', name: 'Copa del Rey', shortName: 'Copa del Rey', country: 'ESP', type: 'cup', tier: 1, teamsCount: 64, format: 'Eliminatória espanhola', seasonWindow: 'Out–Abr' },
  { id: 'esp_supercopa', name: 'Supercopa de España', shortName: 'Supercopa ESP', country: 'ESP', type: 'supercup', tier: 1, teamsCount: 4, format: 'Final Four', seasonWindow: 'Jan' },

  // ================= ITÁLIA (2026/27) =================
  {
    id: 'ita_serie_a', name: 'Serie A (Itália)', shortName: 'Serie A ITA', country: 'ITA', type: 'league', tier: 1, teamsCount: 20,
    format: 'Pontos corridos (38 rodadas)', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 4, label: 'Champions League', color: '#10b981' },
      { from: 5, to: 6, label: 'Europa / Conference', color: '#38bdf8' },
      { from: 18, to: 20, label: 'Rebaixamento Serie B', color: '#ef4444' }
    ]
  },
  {
    id: 'ita_serie_b', name: 'Serie B (Itália)', shortName: 'Serie B ITA', country: 'ITA', type: 'league', tier: 2, teamsCount: 20,
    format: 'Pontos corridos (38 rodadas) — 3 sobem à Serie A', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 2, label: 'Acesso Direto Serie A', color: '#10b981' },
      { from: 3, to: 8, label: 'Playoffs de Acesso', color: '#38bdf8' },
      { from: 17, to: 20, label: 'Zona de Rebaixamento', color: '#ef4444' }
    ]
  },
  { id: 'ita_coppa', name: 'Coppa Italia', shortName: 'Coppa ITA', country: 'ITA', type: 'cup', tier: 1, teamsCount: 44, format: 'Eliminatória italiana', seasonWindow: 'Ago–Mai' },
  { id: 'ita_supercoppa', name: 'Supercoppa Italiana', shortName: 'Supercoppa ITA', country: 'ITA', type: 'supercup', tier: 1, teamsCount: 4, format: 'Final Four', seasonWindow: 'Jan' },

  // ================= ALEMANHA (2026/27) =================
  {
    id: 'ger_bundesliga', name: 'Bundesliga', shortName: 'Bundesliga', country: 'GER', type: 'league', tier: 1, teamsCount: 18,
    format: 'Pontos corridos (34 rodadas)', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 4, label: 'Champions League', color: '#10b981' },
      { from: 5, to: 6, label: 'Europa / Conference', color: '#38bdf8' },
      { from: 16, to: 18, label: 'Playoff / Rebaixamento 2. BL', color: '#ef4444' }
    ]
  },
  {
    id: 'ger_bundesliga_2', name: '2. Bundesliga', shortName: '2. Bundesliga', country: 'GER', type: 'league', tier: 2, teamsCount: 18,
    format: 'Pontos corridos (34 rodadas) — 2 diretos + 3º no playoff', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 2, label: 'Acesso Direto Bundesliga', color: '#10b981' },
      { from: 3, to: 3, label: 'Playoff de Acesso', color: '#38bdf8' },
      { from: 16, to: 18, label: 'Zona de Rebaixamento', color: '#ef4444' }
    ]
  },
  { id: 'ger_pokal', name: 'DFB-Pokal', shortName: 'DFB-Pokal', country: 'GER', type: 'cup', tier: 1, teamsCount: 64, format: 'Eliminatória alemã', seasonWindow: 'Ago–Mai' },
  { id: 'ger_supercup', name: 'DFL-Supercup', shortName: 'Supercup GER', country: 'GER', type: 'supercup', tier: 1, teamsCount: 2, format: 'Supercopa da Alemanha', seasonWindow: 'Ago' },

  // ================= FRANÇA (2026/27) =================
  {
    id: 'fra_ligue1', name: 'Ligue 1', shortName: 'Ligue 1', country: 'FRA', type: 'league', tier: 1, teamsCount: 18,
    format: 'Pontos corridos (34 rodadas)', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 3, label: 'Champions League', color: '#10b981' },
      { from: 4, to: 4, label: 'Pré-Champions', color: '#38bdf8' },
      { from: 16, to: 18, label: 'Playoff / Rebaixamento Ligue 2', color: '#ef4444' }
    ]
  },
  {
    id: 'fra_ligue2', name: 'Ligue 2', shortName: 'Ligue 2', country: 'FRA', type: 'league', tier: 2, teamsCount: 18,
    format: 'Pontos corridos (34 rodadas) — 2 diretos + 3º nos playoffs', seasonWindow: 'Ago–Mai',
    zones: [
      { from: 1, to: 2, label: 'Acesso Direto Ligue 1', color: '#10b981' },
      { from: 3, to: 5, label: 'Playoffs de Acesso', color: '#38bdf8' },
      { from: 16, to: 18, label: 'Zona de Rebaixamento', color: '#ef4444' }
    ]
  },
  { id: 'fra_coupe', name: 'Coupe de France', shortName: 'Coupe FRA', country: 'FRA', type: 'cup', tier: 1, teamsCount: 64, format: 'Eliminatória francesa', seasonWindow: 'Nov–Mai' },
  { id: 'fra_trophee', name: 'Trophée des Champions', shortName: 'Trophée FRA', country: 'FRA', type: 'supercup', tier: 1, teamsCount: 2, format: 'Supercopa da França', seasonWindow: 'Ago' },

  // ================= OUTRAS LIGAS UEFA & CONMEBOL (CLUBES CONTINENTAIS) =================
  { id: 'por_liga', name: 'Liga Portugal', shortName: 'Liga POR', country: 'POR', type: 'league', tier: 1, teamsCount: 18, format: 'Pontos corridos', seasonWindow: 'Ago–Mai' },
  { id: 'ned_eredivisie', name: 'Eredivisie (Países Baixos)', shortName: 'Eredivisie', country: 'NED', type: 'league', tier: 1, teamsCount: 18, format: 'Pontos corridos', seasonWindow: 'Ago–Mai' },
  { id: 'bel_pro', name: 'Pro League (Bélgica)', shortName: 'Pro League', country: 'BEL', type: 'league', tier: 1, teamsCount: 16, format: 'Temporada regular + Playoffs', seasonWindow: 'Jul–Mai' },
  { id: 'sco_prem', name: 'Scottish Premiership', shortName: 'Prem. SCO', country: 'SCO', type: 'league', tier: 1, teamsCount: 12, format: 'Temporada regular + Split', seasonWindow: 'Ago–Mai' },
  { id: 'tur_super', name: 'Süper Lig (Turquia)', shortName: 'Süper Lig', country: 'TUR', type: 'league', tier: 1, teamsCount: 18, format: 'Pontos corridos', seasonWindow: 'Ago–Mai' },
  { id: 'gre_super', name: 'Super League (Grécia)', shortName: 'Super Lg GRE', country: 'GRE', type: 'league', tier: 1, teamsCount: 14, format: 'Temporada regular + Playoffs', seasonWindow: 'Ago–Mai' },
  { id: 'aut_bundesliga', name: 'Bundesliga Austríaca', shortName: 'Bund. AUT', country: 'AUT', type: 'league', tier: 1, teamsCount: 12, format: 'Temporada regular + Playoffs', seasonWindow: 'Ago–Mai' },
  { id: 'ukr_upl', name: 'Premier League da Ucrânia', shortName: 'UPL', country: 'UKR', type: 'league', tier: 1, teamsCount: 16, format: 'Pontos corridos', seasonWindow: 'Ago–Mai' },
  { id: 'cze_liga', name: 'Chance Liga (Rep. Tcheca)', shortName: 'Liga CZE', country: 'CZE', type: 'league', tier: 1, teamsCount: 16, format: 'Temporada regular + Playoffs', seasonWindow: 'Jul–Mai' },
  { id: 'nor_eliteserien', name: 'Eliteserien (Noruega)', shortName: 'Eliteserien', country: 'NOR', type: 'league', tier: 1, teamsCount: 16, format: 'Pontos corridos', seasonWindow: 'Abr–Nov' },
  { id: 'den_super', name: 'Superliga Dinamarquesa', shortName: 'Superliga DEN', country: 'DEN', type: 'league', tier: 1, teamsCount: 12, format: 'Temporada regular + Playoffs', seasonWindow: 'Jul–Mai' },
  { id: 'sui_super', name: 'Super League Suíça', shortName: 'Super Lg SUI', country: 'SUI', type: 'league', tier: 1, teamsCount: 12, format: 'Temporada regular + Split', seasonWindow: 'Jul–Mai' },

  { id: 'uru_primera', name: 'Primera División (Uruguai)', shortName: 'Uruguaio', country: 'URU', type: 'league', tier: 1, teamsCount: 16, format: 'Apertura, Intermedio e Clausura', seasonWindow: 'Fev–Nov 2026' },
  { id: 'col_primera', name: 'Categoría Primera A (Colômbia)', shortName: 'Colombiano', country: 'COL', type: 'league', tier: 1, teamsCount: 20, format: 'Apertura e Finalización', seasonWindow: 'Jan–Dez 2026' },
  { id: 'chi_primera', name: 'Primera División (Chile)', shortName: 'Chileno', country: 'CHI', type: 'league', tier: 1, teamsCount: 16, format: 'Pontos corridos (30 rodadas)', seasonWindow: 'Fev–Nov 2026' },
  { id: 'par_primera', name: 'División de Honor (Paraguai)', shortName: 'Paraguaio', country: 'PAR', type: 'league', tier: 1, teamsCount: 12, format: 'Apertura e Clausura', seasonWindow: 'Jan–Dez 2026' },
  { id: 'ecu_ligapro', name: 'LigaPro (Equador)', shortName: 'LigaPro ECU', country: 'ECU', type: 'league', tier: 1, teamsCount: 16, format: 'Fases + Hexagonal Final', seasonWindow: 'Fev–Dez 2026' },
  { id: 'per_liga1', name: 'Liga 1 (Peru)', shortName: 'Liga 1 PER', country: 'PER', type: 'league', tier: 1, teamsCount: 18, format: 'Apertura e Clausura', seasonWindow: 'Jan–Nov 2026' },
  { id: 'bol_primera', name: 'División Profesional (Bolívia)', shortName: 'Boliviano', country: 'BOL', type: 'league', tier: 1, teamsCount: 16, format: 'Torneio Anual', seasonWindow: 'Fev–Dez 2026' },

  // ================= MÉXICO =================
  {
    id: 'mex_ligamx',
    name: 'Liga MX (Apertura & Clausura)',
    shortName: 'Liga MX',
    country: 'MEX',
    type: 'league',
    tier: 1,
    teamsCount: 18,
    format: '17 rodadas regulares (Apertura + Clausura) + Liguilla (Top 8)',
    seasonWindow: 'Jul–Dez / Jan–Mai',
    zones: [{ from: 1, to: 8, label: 'Classificado à Liguilla', color: '#10b981' }]
  },
  {
    id: 'mex_liguilla',
    name: 'Liguilla Liga MX',
    shortName: 'Liguilla',
    country: 'MEX',
    type: 'playoff',
    tier: 1,
    teamsCount: 8,
    format: 'Quartas (1x8, 2x7, 3x6, 4x5), Semis e Final ida/volta',
    seasonWindow: 'Nov–Dez / Mai'
  },
  {
    id: 'mex_campeon',
    name: 'Campeón de Campeones',
    shortName: 'Campeón MX',
    country: 'MEX',
    type: 'supercup',
    tier: 1,
    teamsCount: 2,
    format: 'Campeão Apertura x Campeão Clausura',
    seasonWindow: 'Jul'
  }
];
