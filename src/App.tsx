import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Database,
  DollarSign,
  Home,
  Play,
  RefreshCw,
  Settings as SettingsIcon,
  Shield,
  Sliders,
  TrendingUp,
  Trophy,
  Users,
  BarChart3
} from 'lucide-react';
import { CareerSave, CareerTab, Club, Fixture, GameSettings, MainView } from './types/game';
import { COUNTRIES } from './data/countries';
import {
  auditDatabase,
  deleteCareer,
  formatMoney,
  getActiveCareer,
  getCareers,
  getMergedDatabase,
  getSettings,
  importJsonPack,
  saveCareer,
  saveSettings,
  setActiveCareerId
} from './services/storage';
import {
  advanceSeason,
  applyMatchOutcome,
  createCareerFromClub,
  getClubStrength,
  getEffectiveClubs,
  getNextUserFixture,
  simulateAiMatch,
  sortStandings
} from './engine/seasonEngine';
import { ClubCrest, KitPreviewSvg } from './components/ClubCrest';
import { PitchTactics } from './components/PitchTactics';
import { MatchEngine2D } from './components/MatchEngine2D';
import {
  CalendarView,
  CupsView,
  FinancesView,
  MarketView,
  StatsView,
  TablesView
} from './components/CareerViews';

export default function App() {
  const [view, setView] = useState<MainView>('menu');
  const [careerTab, setCareerTab] = useState<CareerTab>('home');
  const [activeCareer, setActiveCareer] = useState<CareerSave | null>(() => getActiveCareer());
  const [careersList, setCareersList] = useState<CareerSave[]>(() => getCareers());
  const [settings, setSettingsState] = useState<GameSettings>(() => getSettings());
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [clubSearch, setClubSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [leagueFilter, setLeagueFilter] = useState('ALL');
  const [compFilter, setCompFilter] = useState('ALL');
  const [inspectedClub, setInspectedClub] = useState<Club | null>(null);

  // Database import
  const [jsonInput, setJsonInput] = useState('');

  // Live Match State
  const [playingFixture, setPlayingFixture] = useState<Fixture | null>(null);

  const db = useMemo(() => getMergedDatabase(), [view, jsonInput]);
  const audit = useMemo(() => auditDatabase(), [db]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const persistCareer = (next: CareerSave) => {
    const saved = saveCareer(next);
    setActiveCareer(saved);
    setCareersList(getCareers());
  };

  const handleStartCareer = (club: Club) => {
    const created = createCareerFromClub(club);
    persistCareer(created);
    setInspectedClub(null);
    setView('career');
    setCareerTab('home');
    notify(`Carreira iniciada com ${club.name}!`);
  };

  const handleLoadCareer = (id: string) => {
    setActiveCareerId(id);
    const loaded = getActiveCareer();
    setActiveCareer(loaded);
    setView('career');
    setCareerTab('home');
  };

  const handleDeleteCareer = (id: string) => {
    deleteCareer(id);
    setCareersList(getCareers());
    setActiveCareer(getActiveCareer());
    notify('Carreira removida.');
  };

  const handleSimulateNextFixture = (fix: Fixture) => {
    if (!activeCareer) return;
    const effClubs = getEffectiveClubs(activeCareer, db.clubs);
    const sim = simulateAiMatch(fix, activeCareer.players, effClubs);
    const updated = applyMatchOutcome(activeCareer, fix.id, {
      homeGoals: sim.homeGoals,
      awayGoals: sim.awayGoals,
      penalties: sim.penalties,
      events: sim.events
    });
    persistCareer(updated);
    const h = effClubs.find((c) => c.id === fix.homeClubId);
    const a = effClubs.find((c) => c.id === fix.awayClubId);
    notify(`Resultado: ${h?.short} ${sim.homeGoals} - ${sim.awayGoals} ${a?.short}`);
  };

  const handleFinishLiveMatch = (result: Parameters<typeof applyMatchOutcome>[2]) => {
    if (!activeCareer || !playingFixture) return;
    const updated = applyMatchOutcome(activeCareer, playingFixture.id, result);
    persistCareer(updated);
    setPlayingFixture(null);
    notify(`Partida encerrada: ${result.homeGoals} - ${result.awayGoals}`);
  };

  // Se estiver em partida 2D ativa
  if (playingFixture && activeCareer) {
    const effClubs = getEffectiveClubs(activeCareer, db.clubs);
    const homeClub = effClubs.find((c) => c.id === playingFixture.homeClubId)!;
    const awayClub = effClubs.find((c) => c.id === playingFixture.awayClubId)!;
    const homePlayers = activeCareer.players.filter((p) => p.clubId === homeClub.id);
    const awayPlayers = activeCareer.players.filter((p) => p.clubId === awayClub.id);

    return (
      <MatchEngine2D
        fixture={playingFixture}
        homeClub={homeClub}
        awayClub={awayClub}
        userClubId={activeCareer.clubId}
        homePlayers={homePlayers}
        awayPlayers={awayPlayers}
        userFormation={activeCareer.formation}
        userLineupIds={activeCareer.lineup}
        userBenchIds={activeCareer.bench}
        onFinishMatch={handleFinishLiveMatch}
        onExitMatch={() => setPlayingFixture(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#090E12] text-slate-100">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-[#15222E] border border-emerald-500/60 text-white px-4 py-2.5 rounded-xl shadow-2xl text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Modal de Detalhes do Clube */}
      {inspectedClub && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectedClub(null)}
        >
          <div
            className="w-full max-w-xl max-h-[86vh] overflow-y-auto bg-[#111A22] border border-[#243545] rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ClubCrest club={inspectedClub} size="lg" />
                <div>
                  <h2 className="font-display text-2xl font-bold text-white">{inspectedClub.name}</h2>
                  <p className="text-xs text-slate-400">
                    {COUNTRIES[inspectedClub.country]?.flag} {inspectedClub.city} · Estádio {inspectedClub.stadium}
                  </p>
                </div>
              </div>
              <button onClick={() => setInspectedClub(null)} className="px-3 py-1.5 rounded-lg border border-[#243545] text-xs text-slate-300">
                Fechar
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-[#0D141B] border border-[#1E2C3A] rounded-lg p-3">
                <div className="font-num text-xl font-extrabold text-emerald-400">
                  {getClubStrength(inspectedClub.id, db.players, db.clubs)}
                </div>
                <div className="text-xs text-slate-400">Força Geral</div>
              </div>
              <div className="bg-[#0D141B] border border-[#1E2C3A] rounded-lg p-3">
                <div className="font-num text-xl font-extrabold text-white">
                  {formatMoney(inspectedClub.budget, settings.currency)}
                </div>
                <div className="text-xs text-slate-400">Orçamento</div>
              </div>
              <div className="bg-[#0D141B] border border-[#1E2C3A] rounded-lg p-3">
                <div className="font-num text-xl font-extrabold text-sky-400">
                  {db.players.filter((p) => p.clubId === inspectedClub.id).length}
                </div>
                <div className="text-xs text-slate-400">Atletas 2026</div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-400">Jogadores Cadastrados</h3>
                <span className="text-xs font-semibold text-emerald-400">
                  {inspectedClub.leagueId === 'bra_serie_c' || inspectedClub.leagueId === 'bra_serie_d'
                    ? 'Elenco da Divisão'
                    : 'Elenco Oficial 2026'}
                </span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-[#1A2734] text-xs">
                {db.players.filter((p) => p.clubId === inspectedClub.id).length === 0 ? (
                  <p className="text-slate-400 py-2">
                    Nenhum jogador vinculado. Use a importação JSON se desejar personalizar o elenco.
                  </p>
                ) : (
                  db.players
                    .filter((p) => p.clubId === inspectedClub.id)
                    .sort((a, b) => b.overall - a.overall)
                    .map((pl) => (
                      <div key={pl.id} className="py-1.5 flex items-center justify-between">
                        <span>
                          <span className="font-num text-slate-400 mr-2">{pl.pos}</span>
                          <span className="font-semibold text-white">{pl.name}</span>
                        </span>
                        <span className="font-num text-emerald-400 font-bold">OVR {pl.overall}</span>
                      </div>
                    ))
                )}
              </div>
            </div>

            <button
              onClick={() => handleStartCareer(inspectedClub)}
              className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors"
            >
              Assumir Comando de {inspectedClub.name}
            </button>
          </div>
        </div>
      )}

      {/* ======================== MENU PRINCIPAL ======================== */}
      {view === 'menu' && (
        <main className="min-h-screen flex items-center justify-center p-5 md:p-8 bg-[radial-gradient(circle_at_18%_12%,rgba(16,185,129,0.16),transparent_42%),radial-gradient(circle_at_85%_85%,rgba(56,189,248,0.08),transparent_40%)]">
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 bg-[#111A22] border border-[#223242] rounded-2xl p-7 md:p-9 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <div className="text-xs font-semibold text-emerald-400 tracking-wide">
                  Temporada 2026 · Futebol Mundial Interativo
                </div>
                <h1 className="font-display text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-[0.95] text-balance">
                  PitchPulse <span className="text-emerald-400">Manager 26</span>
                </h1>
                <p className="text-sm md:text-base text-slate-300 leading-relaxed max-w-xl">
                  Gerencie clubes reais do Brasil, América do Sul, Europa e México ao longo de temporadas completas integradas —
                  com escalações táticas, mercado de transferências, copas eliminatórias e partidas jogáveis em tempo real.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#1E2C3A]">
                <div>
                  <div className="font-num text-2xl font-extrabold text-emerald-400">{audit.totalClubs}</div>
                  <div className="text-xs text-slate-400">Clubes cadastrados</div>
                </div>
                <div>
                  <div className="font-num text-2xl font-extrabold text-white">{audit.totalCompetitions}</div>
                  <div className="text-xs text-slate-400">Competições</div>
                </div>
                <div>
                  <div className="font-num text-2xl font-extrabold text-sky-400">{audit.totalPlayers}</div>
                  <div className="text-xs text-slate-400">Jogadores 2026</div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#0F171F] border border-[#223242] rounded-2xl p-6 flex flex-col justify-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-slate-200 mb-1">Acesso Rápido</h2>

              <button
                onClick={() => setView('club-select')}
                className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 transition-colors"
              >
                <span className="flex items-center gap-2.5"><Play className="w-4 h-4" /> Nova Carreira</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                disabled={!activeCareer}
                onClick={() => {
                  setView('career');
                  setCareerTab('home');
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#16222C] border border-[#243545] text-white font-semibold text-sm hover:border-emerald-500 disabled:opacity-40 transition-colors"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    Continuar Carreira {activeCareer ? `(${activeCareer.clubName})` : ''}
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                onClick={() => setView('load-careers')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#16222C] border border-[#243545] text-slate-200 font-semibold text-sm hover:border-emerald-500 transition-colors"
              >
                <span className="flex items-center gap-2.5"><Users className="w-4 h-4 text-slate-400" /> Carregar Carreira ({careersList.length})</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setView('club-select')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#16222C] border border-[#243545] text-slate-200 font-semibold text-sm hover:border-emerald-500 transition-colors"
              >
                <span className="flex items-center gap-2.5"><Shield className="w-4 h-4 text-slate-400" /> Selecionar Clube</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setView('competitions')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#16222C] border border-[#243545] text-slate-200 font-semibold text-sm hover:border-emerald-500 transition-colors"
              >
                <span className="flex items-center gap-2.5"><Trophy className="w-4 h-4 text-slate-400" /> Competições</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setView('database')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#16222C] border border-[#243545] text-slate-200 font-semibold text-sm hover:border-emerald-500 transition-colors"
              >
                <span className="flex items-center gap-2.5"><Database className="w-4 h-4 text-slate-400" /> Banco de Dados</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => setView('settings')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-[#223242] text-slate-300 font-semibold text-sm hover:border-slate-400 transition-colors"
              >
                <span className="flex items-center gap-2.5"><SettingsIcon className="w-4 h-4 text-slate-400" /> Configurações</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </section>
          </div>
        </main>
      )}

      {/* ======================== SELEÇÃO DE CLUBE ======================== */}
      {view === 'club-select' && (
        <div className="max-w-7xl mx-auto p-5 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-white">Selecionar Clube — Temporada 2026</h1>
              <p className="text-sm text-slate-400">Escolha qualquer clube para iniciar sua carreira integrada.</p>
            </div>
            <button onClick={() => setView('menu')} className="px-4 py-2 rounded-lg border border-[#243545] text-sm font-semibold hover:border-emerald-500">
              Voltar ao Menu
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
            <input
              value={clubSearch}
              onChange={(e) => setClubSearch(e.target.value)}
              placeholder="Buscar clube por nome ou cidade..."
              className="flex-1 min-w-[220px] bg-[#111A22] border border-[#223242] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
            <select
              value={countryFilter}
              onChange={(e) => {
                setCountryFilter(e.target.value);
                setLeagueFilter('ALL');
              }}
              className="bg-[#111A22] border border-[#223242] rounded-xl px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              <option value="ALL">Todos os países</option>
              {[...new Set(db.clubs.map((c) => c.country))].map((code) => (
                <option key={code} value={code}>
                  {COUNTRIES[code]?.flag} {COUNTRIES[code]?.name || code}
                </option>
              ))}
            </select>
            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              className="bg-[#111A22] border border-[#223242] rounded-xl px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            >
              <option value="ALL">Todas as ligas</option>
              {db.competitions
                .filter((c) => c.type === 'league' && (countryFilter === 'ALL' || c.country === countryFilter))
                .map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {db.clubs
              .filter((c) => (countryFilter === 'ALL' ? true : c.country === countryFilter))
              .filter((c) => (leagueFilter === 'ALL' ? true : c.leagueId === leagueFilter))
              .filter((c) =>
                !clubSearch ||
                c.name.toLowerCase().includes(clubSearch.toLowerCase()) ||
                c.city.toLowerCase().includes(clubSearch.toLowerCase())
              )
              .map((club) => {
                const ovr = getClubStrength(club.id, db.players, db.clubs);
                const squadCount = db.players.filter((p) => p.clubId === club.id).length;
                const league = db.competitions.find((l) => l.id === club.leagueId);
                return (
                  <article key={club.id} className="bg-[#111A22] border border-[#223242] hover:border-emerald-500/70 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubCrest club={club} size="md" />
                        <div className="min-w-0">
                          <h2 className="font-bold text-white truncate">{club.name}</h2>
                          <div className="text-xs text-slate-400 truncate">
                            {COUNTRIES[club.country]?.flag} {club.city} · {club.stadium}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {league?.name} · {squadCount} atletas {league && league.tier <= 2 ? 'reais' : ''}
                          </div>
                        </div>
                      </div>
                      <span className="font-num text-sm font-extrabold text-emerald-400 shrink-0">OVR {ovr}</span>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#1C2A37] text-xs">
                      <span className="text-slate-400">
                        Caixa: <strong className="font-num text-slate-200">{formatMoney(club.budget, settings.currency)}</strong>
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setInspectedClub(club)}
                          className="px-3 py-1.5 rounded-lg border border-[#253646] text-slate-300 font-semibold hover:text-white"
                        >
                          Detalhes
                        </button>
                        <button
                          onClick={() => handleStartCareer(club)}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold hover:bg-emerald-400"
                        >
                          Escolher
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
      )}

      {/* ======================== COMPETIÇÕES ======================== */}
      {view === 'competitions' && (
        <div className="max-w-6xl mx-auto p-5 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold text-white">Competições & Regulamentos 2026</h1>
              <p className="text-sm text-slate-400">{db.competitions.length} campeonatos e copas cadastrados.</p>
            </div>
            <button onClick={() => setView('menu')} className="px-4 py-2 rounded-lg border border-[#243545] text-sm font-semibold">
              Voltar ao Menu
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 bg-[#111A22] border border-[#223242] rounded-xl p-1.5 w-fit">
            {[
              ['ALL', 'Todas'],
              ['league', 'Ligas Nacionais'],
              ['continental', 'Continentais'],
              ['cup', 'Copas Nacionais'],
              ['state', 'Estaduais Brasil (27)'],
              ['supercup', 'Supercopas'],
              ['playoff', 'Liguilla MX']
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setCompFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                  compFilter === key ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {db.competitions
              .filter((c) => compFilter === 'ALL' || c.type === compFilter)
              .map((comp) => (
                <div key={comp.id} className="bg-[#111A22] border border-[#223242] rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-bold text-white">{comp.name}</h2>
                    <span className="text-xs font-num text-emerald-400 whitespace-nowrap">{comp.seasonWindow}</span>
                  </div>
                  <p className="text-xs text-slate-400">{comp.format}</p>
                  <div className="text-xs text-slate-500">
                    {comp.country} · {comp.teamsCount} clubes · {comp.type}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ======================== CARREGAR CARREIRAS ======================== */}
      {view === 'load-careers' && (
        <div className="max-w-5xl mx-auto p-5 md:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-3xl font-bold text-white">Carreiras Salvas</h1>
              <p className="text-sm text-slate-400">Salvamento automático ativo em localStorage.</p>
            </div>
            <button onClick={() => setView('menu')} className="px-4 py-2 rounded-lg border border-[#243545] text-sm font-semibold">
              Voltar ao Menu
            </button>
          </div>

          {careersList.length === 0 ? (
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-6 text-sm text-slate-400">
              Nenhuma carreira salva ainda. Crie uma em Nova Carreira.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {careersList.map((c) => {
                const cl = db.clubs.find((x) => x.id === c.clubId);
                return (
                  <div key={c.id} className="bg-[#111A22] border border-[#223242] rounded-xl p-4 flex flex-col justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {cl && <ClubCrest club={cl} size="md" />}
                      <div>
                        <h2 className="font-bold text-white">{c.clubName}</h2>
                        <div className="text-xs text-slate-400">
                          Temporada {c.season} · Formação {c.formation} · {c.trophies.length} títulos
                        </div>
                        <div className="text-xs text-slate-500">
                          Atualizado em {new Date(c.updatedAt).toLocaleString('pt-BR')}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleLoadCareer(c.id)}
                        className="flex-1 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
                      >
                        Carregar Carreira
                      </button>
                      <button
                        onClick={() => handleDeleteCareer(c.id)}
                        className="px-4 py-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 font-semibold text-xs"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================== BANCO DE DADOS & ESCUDOS ======================== */}
      {view === 'database' && (
        <div className="max-w-5xl mx-auto p-5 md:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-3xl font-bold text-white">Banco de Dados & Integridade</h1>
              <p className="text-sm text-slate-400">Auditoria completa 2026 sem jogadores duplicados e com elencos completos em todas as divisões.</p>
            </div>
            <button onClick={() => setView('menu')} className="px-4 py-2 rounded-lg border border-[#243545] text-sm font-semibold">
              Voltar ao Menu
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
              <div className="font-num text-2xl font-extrabold text-white">{audit.totalClubs}</div>
              <div className="text-xs text-slate-400">Clubes</div>
            </div>
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
              <div className="font-num text-2xl font-extrabold text-white">{audit.totalPlayers}</div>
              <div className="text-xs text-slate-400">Jogadores únicos</div>
            </div>
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
              <div className="font-num text-2xl font-extrabold text-emerald-400">{audit.clubsWithSquad}</div>
              <div className="text-xs text-slate-400">Clubes com elenco</div>
            </div>
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
              <div className={`font-num text-2xl font-extrabold ${audit.issues.length === 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {audit.issues.length}
              </div>
              <div className="text-xs text-slate-400">Conflitos detectados</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-white">Cobertura & Identidade Visual</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Todos os clubes das 1ª e 2ª divisões contam com elencos reais atualizados, enquanto as divisões inferiores possuem elencos persistentes próprios. Os identificadores visuais utilizam as cores oficiais e siglas de cada clube em CSS puro.
              </p>
              <div className="text-xs font-num text-emerald-400">
                {audit.clubsWithSquad}/{audit.totalClubs} clubes com elenco ativo (20–28 atletas)
              </div>
            </div>

            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-white">Importar / Exportar Pacote JSON</h2>
              <textarea
                rows={4}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{"clubs": [], "players": []}'
                className="w-full bg-[#090E12] border border-[#223242] rounded-lg p-2.5 text-xs font-num outline-none focus:border-emerald-500"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const res = importJsonPack(jsonInput);
                    if (!res.ok) notify(res.error);
                    else {
                      notify(`Importado: +${res.addedClubs} clubes e +${res.addedPlayers} atletas.`);
                      setJsonInput('');
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                >
                  Importar JSON
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify({ clubs: db.clubs, players: db.players }, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'pitchpulse-2026.json';
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#1A2835] border border-[#2E4559] text-slate-200 font-semibold text-xs"
                >
                  Exportar Banco
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================== CONFIGURAÇÕES ======================== */}
      {view === 'settings' && (
        <div className="max-w-xl mx-auto p-5 md:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-3xl font-bold text-white">Configurações</h1>
            <button onClick={() => setView('menu')} className="px-4 py-2 rounded-lg border border-[#243545] text-sm font-semibold">
              Voltar ao Menu
            </button>
          </div>

          <div className="bg-[#111A22] border border-[#223242] rounded-xl p-6 space-y-4 text-sm">
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1">Moeda</span>
              <select
                value={settings.currency}
                onChange={(e) => setSettingsState({ ...settings, currency: e.target.value as GameSettings['currency'] })}
                className="w-full bg-[#090E12] border border-[#223242] rounded-lg px-3 py-2 outline-none"
              >
                <option value="BRL">Real Brasileiro (R$)</option>
                <option value="EUR">Euro (€)</option>
                <option value="USD">Dólar (US$)</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-xs text-slate-400 mb-1">Duração da Partida 2D</span>
              <select
                value={settings.matchDurationMin}
                onChange={(e) => setSettingsState({ ...settings, matchDurationMin: Number(e.target.value) as GameSettings['matchDurationMin'] })}
                className="w-full bg-[#090E12] border border-[#223242] rounded-lg px-3 py-2 outline-none"
              >
                <option value={2}>2 minutos (Rápida)</option>
                <option value={3}>3 minutos (Padrão)</option>
                <option value={4}>4 minutos (Completa)</option>
                <option value={5}>5 minutos (Estendida)</option>
              </select>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => setSettingsState({ ...settings, soundEnabled: e.target.checked })}
              />
              <span>Efeitos sonoros de apito, chute e gol</span>
            </label>

            <button
              onClick={() => {
                saveSettings(settings);
                notify('Configurações salvas!');
              }}
              className="w-full py-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400"
            >
              Salvar Configurações
            </button>
          </div>
        </div>
      )}

      {/* ======================== HUB DA CARREIRA ======================== */}
      {view === 'career' && activeCareer && (() => {
        const effClubs = getEffectiveClubs(activeCareer, db.clubs);
        const myClub = effClubs.find((c) => c.id === activeCareer.clubId)!;
        const myLeague = db.competitions.find((l) => l.id === myClub.leagueId);
        const nextFix = getNextUserFixture(activeCareer);
        const oppClub = nextFix
          ? effClubs.find((c) => c.id === (nextFix.homeClubId === myClub.id ? nextFix.awayClubId : nextFix.homeClubId))
          : null;
        const leagueRows = sortStandings(activeCareer.standings[myClub.leagueId] || []);
        const myPos = leagueRows.findIndex((r) => r.clubId === myClub.id) + 1;

        const navItems: Array<{ id: CareerTab; label: string; icon: React.ReactNode }> = [
          { id: 'home', label: 'Início', icon: <Home className="w-4 h-4" /> },
          { id: 'squad', label: 'Elenco', icon: <Sliders className="w-4 h-4" /> },
          { id: 'market', label: 'Mercado', icon: <TrendingUp className="w-4 h-4" /> },
          { id: 'table', label: 'Tabela', icon: <BarChart3 className="w-4 h-4" /> },
          { id: 'calendar', label: 'Calendário', icon: <Calendar className="w-4 h-4" /> },
          { id: 'cups', label: 'Copas', icon: <Trophy className="w-4 h-4" /> },
          { id: 'stats', label: 'Estatísticas', icon: <Users className="w-4 h-4" /> },
          { id: 'finances', label: 'Finanças', icon: <DollarSign className="w-4 h-4" /> }
        ];

        return (
          <div className="flex min-h-screen">
            {/* Sidebar Desktop */}
            <aside className="hidden md:flex w-60 bg-[#0F171F] border-r border-[#223242] p-4 flex-col gap-4 sticky top-0 h-screen shrink-0">
              <div className="px-2 py-1">
                <div className="font-display text-xl font-extrabold text-white tracking-tight">PitchPulse 26</div>
                <div className="text-xs text-emerald-400 font-semibold">Temporada {activeCareer.season}</div>
              </div>

              <div className="bg-[#141F29] border border-[#223242] rounded-xl p-3 flex items-center gap-2.5">
                <ClubCrest club={myClub} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{myClub.name}</div>
                  <div className="text-xs text-slate-400 truncate">{myLeague?.shortName} · {myPos > 0 ? `${myPos}º lugar` : ''}</div>
                </div>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setCareerTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                      careerTab === item.id
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                        : 'text-slate-400 hover:bg-[#16222C] hover:text-white'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>

              <button
                onClick={() => setView('menu')}
                className="w-full py-2.5 rounded-lg border border-[#243545] text-xs font-semibold text-slate-300 hover:text-white"
              >
                Menu Principal
              </button>
            </aside>

            {/* Conteúdo Principal */}
            <main className="flex-1 p-4 md:p-7 pb-24 md:pb-8 max-w-6xl mx-auto w-full">
              {/* Navegação complementar no mobile */}
              <div className="md:hidden flex items-center justify-between gap-2 mb-4 pb-3 border-b border-[#1E2C3A] overflow-x-auto">
                <div className="flex items-center gap-1.5 shrink-0">
                  {(
                    [
                      ['cups', 'Copas'],
                      ['stats', 'Estatísticas'],
                      ['finances', 'Finanças']
                    ] as const
                  ).map(([tid, lbl]) => (
                    <button
                      key={tid}
                      onClick={() => setCareerTab(tid)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                        careerTab === tid ? 'bg-emerald-500 text-slate-950' : 'bg-[#111A22] border border-[#223242] text-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setView('menu')}
                  className="px-3 py-1.5 rounded-lg border border-[#243545] text-xs font-semibold text-slate-300 whitespace-nowrap shrink-0"
                >
                  Menu
                </button>
              </div>
              {careerTab === 'home' && (
                <div className="space-y-6">
                  {/* Cabeçalho do Clube */}
                  <div className="bg-[#111A22] border border-[#223242] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <ClubCrest club={myClub} size="lg" />
                      <div>
                        <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white">{myClub.name}</h1>
                        <p className="text-sm text-slate-400">
                          {COUNTRIES[myClub.country]?.flag} {myClub.city} · Estádio {myClub.stadium} · Formação {activeCareer.formation}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <KitPreviewSvg colors={myClub.colors} />
                      <div className="text-right">
                        <div className="font-num text-2xl font-extrabold text-emerald-400">
                          OVR {getClubStrength(myClub.id, activeCareer.players, effClubs)}
                        </div>
                        <div className="text-xs text-slate-400 font-num">{formatMoney(activeCareer.budget, settings.currency)}</div>
                      </div>
                    </div>
                  </div>

                  {activeCareer.seasonSummaryNote && (
                    <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-xl px-4 py-3 text-sm font-semibold text-emerald-300">
                      {activeCareer.seasonSummaryNote}
                    </div>
                  )}

                  {/* Próxima Partida ou Fim de Temporada */}
                  {activeCareer.seasonFinished ? (
                    <div className="bg-[#111A22] border border-emerald-500/40 rounded-2xl p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h2 className="font-display text-3xl font-bold text-white">Temporada {activeCareer.season} Concluída</h2>
                          <p className="text-sm text-slate-300">
                            Posição final na {myLeague?.name}: <strong className="text-emerald-400">{myPos}º lugar</strong> · Títulos na carreira: {activeCareer.trophies.length}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            const next = advanceSeason(activeCareer);
                            persistCareer(next);
                            notify(`Temporada ${next.season} iniciada!`);
                          }}
                          className="px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm hover:bg-emerald-400"
                        >
                          Avançar para Temporada {activeCareer.season + 1}
                        </button>
                      </div>

                      {activeCareer.jobOffers.length > 0 && (
                        <div className="pt-4 border-t border-[#223242] space-y-3">
                          <h3 className="text-sm font-bold text-slate-200">Propostas para Trocar de Clube</h3>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {activeCareer.jobOffers.map((job) => {
                              const jc = db.clubs.find((x) => x.id === job.clubId);
                              if (!jc) return null;
                              return (
                                <div key={job.id} className="bg-[#0B1117] border border-[#223242] rounded-xl p-3.5 space-y-3">
                                  <div className="flex items-center gap-2.5">
                                    <ClubCrest club={jc} size="sm" />
                                    <div>
                                      <div className="font-bold text-sm text-white">{jc.name}</div>
                                      <div className="text-xs text-slate-400">Orçamento {formatMoney(jc.budget, settings.currency)}</div>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => {
                                      const switched = advanceSeason(activeCareer, jc.id);
                                      persistCareer(switched);
                                      notify(`Você assumiu ${jc.name} para ${switched.season}!`);
                                    }}
                                    className="w-full py-2 rounded-lg bg-[#1A2835] border border-[#2E4559] text-xs font-bold text-emerald-400 hover:border-emerald-500"
                                  >
                                    Aceitar Convite
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : nextFix && oppClub ? (
                    <div className="bg-[#111A22] border border-[#223242] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-6">
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-emerald-400">
                          Próxima Partida · {nextFix.competitionName} · {nextFix.roundLabel}
                        </div>
                        <div className="text-xs text-slate-400">{nextFix.dateLabel}</div>
                        <div className="flex items-center gap-4 pt-2">
                          <div className="flex items-center gap-2">
                            <ClubCrest club={myClub} size="md" />
                            <span className="font-bold text-lg text-white">{myClub.short}</span>
                          </div>
                          <span className="font-num text-slate-500 font-bold">vs</span>
                          <div className="flex items-center gap-2">
                            <ClubCrest club={oppClub} size="md" />
                            <span className="font-bold text-lg text-white">{oppClub.short}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2.5">
                        <button
                          onClick={() => setPlayingFixture(nextFix)}
                          className="px-6 py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm hover:bg-emerald-400 transition-colors flex items-center gap-2"
                        >
                          <Play className="w-4 h-4" /> Jogar Partida 2D
                        </button>
                        <button
                          onClick={() => handleSimulateNextFixture(nextFix)}
                          className="px-4 py-3.5 rounded-xl bg-[#1A2835] border border-[#2E4559] text-slate-200 font-bold text-sm hover:border-emerald-500"
                        >
                          Avançar / Simular Rodada
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* Resumo rápido de KPIs + Sala de Troféus */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
                      <div className="text-xs text-slate-400">Posição na Liga</div>
                      <div className="font-num text-2xl font-extrabold text-white mt-1">{myPos > 0 ? `${myPos}º` : '-'}</div>
                    </div>
                    <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
                      <div className="text-xs text-slate-400">Jogos Disputados</div>
                      <div className="font-num text-2xl font-extrabold text-white mt-1">
                        {activeCareer.fixtures.filter((f) => f.played && (f.homeClubId === myClub.id || f.awayClubId === myClub.id)).length}
                      </div>
                    </div>
                    <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
                      <div className="text-xs text-slate-400">Propostas Pendentes</div>
                      <div className="font-num text-2xl font-extrabold text-amber-400 mt-1">
                        {activeCareer.offers.filter((o) => o.status === 'pending').length}
                      </div>
                    </div>
                    <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
                      <div className="text-xs text-slate-400">Troféus Conquistados</div>
                      <div className="font-num text-2xl font-extrabold text-emerald-400 mt-1">{activeCareer.trophies.length}</div>
                    </div>
                  </div>
                </div>
              )}

              {careerTab === 'squad' && (
                <PitchTactics
                  career={activeCareer}
                  club={myClub}
                  onUpdateCareer={persistCareer}
                  onNotify={notify}
                />
              )}

              {careerTab === 'market' && (
                <MarketView
                  career={activeCareer}
                  clubs={effClubs}
                  onUpdateCareer={persistCareer}
                  onNotify={notify}
                />
              )}

              {careerTab === 'table' && <TablesView career={activeCareer} clubs={effClubs} />}

              {careerTab === 'calendar' && (
                <CalendarView
                  career={activeCareer}
                  clubs={effClubs}
                  onPlayFixture={(f) => setPlayingFixture(f)}
                  onSimulateNext={handleSimulateNextFixture}
                />
              )}

              {careerTab === 'cups' && <CupsView career={activeCareer} clubs={effClubs} />}

              {careerTab === 'stats' && <StatsView career={activeCareer} clubs={effClubs} />}

              {careerTab === 'finances' && <FinancesView career={activeCareer} clubs={effClubs} />}
            </main>

            {/* Menu Inferior Mobile */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0F171F]/95 backdrop-blur-md border-t border-[#223242] grid grid-cols-5 h-16 px-1">
              {[
                { id: 'home' as CareerTab, label: 'Início', icon: <Home className="w-4 h-4" /> },
                { id: 'squad' as CareerTab, label: 'Elenco', icon: <Sliders className="w-4 h-4" /> },
                { id: 'table' as CareerTab, label: 'Tabela', icon: <BarChart3 className="w-4 h-4" /> },
                { id: 'calendar' as CareerTab, label: 'Agenda', icon: <Calendar className="w-4 h-4" /> },
                { id: 'market' as CareerTab, label: 'Mercado', icon: <TrendingUp className="w-4 h-4" /> }
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setCareerTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                    careerTab === item.id ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        );
      })()}
    </div>
  );
}
