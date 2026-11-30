import React, { useState } from 'react';
import { CareerSave, Club, Fixture, Player } from '../types/game';
import { COMPETITIONS } from '../data/competitions';
import { COUNTRIES } from '../data/countries';
import { formatMoney, getSettings } from '../services/storage';
import { dayIndexToMonth, getNextUserFixture, sortStandings } from '../engine/seasonEngine';
import { ClubCrest, PlayerAvatar } from './ClubCrest';

/* ========================== MERCADO DE TRANSFERÊNCIAS ========================== */
export const MarketView: React.FC<{
  career: CareerSave;
  clubs: Club[];
  onUpdateCareer: (c: CareerSave) => void;
  onNotify: (msg: string) => void;
}> = ({ career, clubs, onUpdateCareer, onNotify }) => {
  const [tab, setTab] = useState<'buy' | 'free' | 'squad' | 'offers'>('buy');
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState('ALL');
  const currency = getSettings().currency;

  const userClub = clubs.find((c) => c.id === career.clubId)!;
  const country = COUNTRIES[userClub.country];
  const currentMonth = dayIndexToMonth(career.currentDay);
  const windowOpen = !country || country.activeWindowMonths.includes(currentMonth);

  const buyTargets = career.players
    .filter((p) => p.clubId !== null && p.clubId !== career.clubId)
    .filter((p) => (posFilter === 'ALL' ? true : p.pos === posFilter))
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 45);

  const freeAgents = career.players
    .filter((p) => p.clubId === null)
    .filter((p) => (posFilter === 'ALL' ? true : p.pos === posFilter))
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  const mySquad = career.players
    .filter((p) => p.clubId === career.clubId)
    .sort((a, b) => b.overall - a.overall);

  const pendingOffers = career.offers.filter((o) => o.status === 'pending');

  const buyPlayer = (pl: Player, isLoan = false) => {
    if (!windowOpen) {
      onNotify(`Janela de transferências fechada em ${country?.name}. Próxima janela: ${country?.transferWindow}.`);
      return;
    }
    const cost = isLoan ? Math.round(pl.marketValue * 0.18) : pl.marketValue;
    if (career.budget < cost) {
      onNotify(`Orçamento insuficiente (${formatMoney(cost, currency)} necessários).`);
      return;
    }
    const nextPlayers = career.players.map((p) =>
      p.id === pl.id ? { ...p, clubId: career.clubId, contractUntil: career.season + (isLoan ? 1 : 3) } : p
    );
    const next: CareerSave = {
      ...career,
      budget: career.budget - cost,
      players: nextPlayers,
      bench: [...career.bench, pl.id].slice(0, 7),
      finances: [
        {
          dayIndex: career.currentDay,
          dateLabel: `Dia ${career.currentDay}`,
          description: `${isLoan ? 'Empréstimo' : 'Compra'}: ${pl.name}`,
          amount: -cost,
          category: 'transferencia'
        },
        ...career.finances
      ]
    };
    onUpdateCareer(next);
    onNotify(`${pl.name} contratado ${isLoan ? 'por empréstimo' : 'em definitivo'}!`);
  };

  const signFreeAgent = (pl: Player) => {
    const signingFee = pl.wage * 4;
    if (career.budget < signingFee) {
      onNotify('Orçamento insuficiente para luvas de assinatura.');
      return;
    }
    const nextPlayers = career.players.map((p) =>
      p.id === pl.id ? { ...p, clubId: career.clubId, contractUntil: career.season + 2 } : p
    );
    onUpdateCareer({
      ...career,
      budget: career.budget - signingFee,
      players: nextPlayers,
      bench: [...career.bench, pl.id].slice(0, 7)
    });
    onNotify(`${pl.name} assinou como agente livre!`);
  };

  const sellPlayer = (pl: Player) => {
    if (mySquad.length <= 12) {
      onNotify('Você precisa manter pelo menos 12 atletas no elenco.');
      return;
    }
    const buyer = clubs.find((c) => c.id !== career.clubId) || clubs[0];
    const salePrice = Math.round(pl.marketValue * 0.9);
    const nextPlayers = career.players.map((p) => (p.id === pl.id ? { ...p, clubId: buyer.id } : p));
    onUpdateCareer({
      ...career,
      budget: career.budget + salePrice,
      lineup: career.lineup.filter((id) => id !== pl.id),
      bench: career.bench.filter((id) => id !== pl.id),
      players: nextPlayers,
      finances: [
        {
          dayIndex: career.currentDay,
          dateLabel: `Dia ${career.currentDay}`,
          description: `Venda de ${pl.name} para ${buyer.short}`,
          amount: salePrice,
          category: 'transferencia'
        },
        ...career.finances
      ]
    });
    onNotify(`${pl.name} vendido por ${formatMoney(salePrice, currency)}!`);
  };

  const renewContract = (pl: Player) => {
    const newWage = Math.round(pl.wage * 1.12);
    const nextPlayers = career.players.map((p) =>
      p.id === pl.id ? { ...p, wage: newWage, contractUntil: p.contractUntil + 2, morale: Math.min(100, p.morale + 10) } : p
    );
    onUpdateCareer({ ...career, players: nextPlayers });
    onNotify(`Contrato de ${pl.name} renovado até ${pl.contractUntil + 2}!`);
  };

  const handleOfferDecision = (offerId: string, accept: boolean) => {
    const offer = career.offers.find((o) => o.id === offerId);
    if (!offer) return;
    const target = career.players.find((p) => p.id === offer.playerId);

    const updatedOffers = career.offers.map((o) =>
      o.id === offerId ? { ...o, status: accept ? ('accepted' as const) : ('rejected' as const) } : o
    );

    if (accept && target) {
      if (mySquad.length <= 12) {
        onNotify('Elenco no limite mínimo (12 atletas). Recuse ou contrate reposição antes.');
        return;
      }
      const nextPlayers = career.players.map((p) => (p.id === target.id ? { ...p, clubId: offer.fromClubId } : p));
      onUpdateCareer({
        ...career,
        budget: career.budget + offer.fee,
        lineup: career.lineup.filter((id) => id !== target.id),
        bench: career.bench.filter((id) => id !== target.id),
        players: nextPlayers,
        offers: updatedOffers
      });
      onNotify(`Proposta aceita! ${target.name} transferido por ${formatMoney(offer.fee, currency)}.`);
    } else {
      onUpdateCareer({ ...career, offers: updatedOffers });
      onNotify('Proposta recusada.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Mercado de Transferências</h1>
          <p className="text-sm text-slate-400">
            Janela {country?.name}: <span className={windowOpen ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {windowOpen ? 'Aberta' : 'Fechada'}
            </span> ({country?.transferWindow}) · Orçamento: <span className="font-num text-white">{formatMoney(career.budget, currency)}</span>
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#111A22] border border-[#223242] rounded-lg p-1">
          {(
            [
              ['buy', 'Contratar'],
              ['free', `Livres (${freeAgents.length})`],
              ['squad', 'Vender / Renovar'],
              ['offers', `Propostas (${pendingOffers.length})`]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                tab === id ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {(tab === 'buy' || tab === 'free') && (
        <div className="flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar atleta..."
            className="flex-1 min-w-[200px] bg-[#111A22] border border-[#223242] rounded-lg px-3 py-2 text-sm outline-none focus:border-emerald-500"
          />
          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="bg-[#111A22] border border-[#223242] rounded-lg px-3 py-2 text-sm outline-none focus:border-emerald-500"
          >
            <option value="ALL">Todas posições</option>
            {['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'ATA'].map((pos) => (
              <option key={pos} value={pos}>{pos}</option>
            ))}
          </select>
        </div>
      )}

      {tab === 'offers' ? (
        <div className="space-y-3">
          {pendingOffers.length === 0 ? (
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-6 text-sm text-slate-400">
              Nenhuma proposta oficial recebida no momento. Avance na temporada durante a janela de transferências para receber ofertas.
            </div>
          ) : (
            pendingOffers.map((off) => {
              const pl = career.players.find((p) => p.id === off.playerId);
              const fromClub = clubs.find((c) => c.id === off.fromClubId);
              if (!pl || !fromClub) return null;
              return (
                <div key={off.id} className="bg-[#111A22] border border-[#223242] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <ClubCrest club={fromClub} size="sm" />
                    <div>
                      <div className="font-bold text-white">{fromClub.name} quer {pl.name} ({pl.overall})</div>
                      <div className="text-xs text-slate-400">
                        Oferta: <span className="font-num text-emerald-400 font-bold">{formatMoney(off.fee, currency)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleOfferDecision(off.id, true)} className="px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">
                      Aceitar
                    </button>
                    <button onClick={() => handleOfferDecision(off.id, false)} className="px-3.5 py-2 rounded-lg bg-[#1A2835] border border-[#2E4559] text-slate-200 font-bold text-xs">
                      Recusar
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#223242] text-xs text-slate-400">
                <th className="py-2 pr-3">Jogador</th>
                <th className="py-2 px-2">Clube</th>
                <th className="py-2 px-2">Pos</th>
                <th className="py-2 px-2">Idade</th>
                <th className="py-2 px-2">OVR/POT</th>
                <th className="py-2 px-2">Valor</th>
                <th className="py-2 px-2">Salário</th>
                <th className="py-2 pl-2 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2734]">
              {(tab === 'buy' ? buyTargets : tab === 'free' ? freeAgents : mySquad).map((pl) => {
                const plClub = clubs.find((c) => c.id === pl.clubId);
                return (
                  <tr key={pl.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar player={pl} clubColors={plClub?.colors} />
                        <div>
                          <div className="font-semibold text-white">{pl.name}</div>
                          <div className="text-xs text-slate-400">{COUNTRIES[pl.nationality]?.flag || pl.nationality} · Contrato {pl.contractUntil}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-xs text-slate-300">
                      {plClub ? (
                        <div className="flex items-center gap-1.5">
                          <ClubCrest club={plClub} size="xs" />
                          <span>{plClub.short}</span>
                        </div>
                      ) : (
                        'Livre'
                      )}
                    </td>
                    <td className="py-2.5 px-2 font-num text-xs">{pl.pos}</td>
                    <td className="py-2.5 px-2 font-num text-xs">{pl.age}</td>
                    <td className="py-2.5 px-2 font-num text-xs">
                      <span className="text-emerald-400 font-bold">{pl.overall}</span> / {pl.potential}
                    </td>
                    <td className="py-2.5 px-2 font-num text-xs">{formatMoney(pl.marketValue, currency)}</td>
                    <td className="py-2.5 px-2 font-num text-xs text-slate-400">{formatMoney(pl.wage, currency)}/sem</td>
                    <td className="py-2.5 pl-2 text-right">
                      <div className="inline-flex gap-1.5">
                        {tab === 'buy' && (
                          <>
                            <button
                              onClick={() => buyPlayer(pl, false)}
                              className="px-2.5 py-1.5 rounded-md bg-emerald-500 text-slate-950 font-bold text-xs whitespace-nowrap hover:bg-emerald-400"
                            >
                              Comprar
                            </button>
                            <button
                              onClick={() => buyPlayer(pl, true)}
                              className="px-2.5 py-1.5 rounded-md bg-[#1A2835] border border-[#2E4559] text-slate-200 font-semibold text-xs whitespace-nowrap"
                            >
                              Empréstimo
                            </button>
                          </>
                        )}
                        {tab === 'free' && (
                          <button
                            onClick={() => signFreeAgent(pl)}
                            className="px-3 py-1.5 rounded-md bg-emerald-500 text-slate-950 font-bold text-xs whitespace-nowrap"
                          >
                            Contratar Livre
                          </button>
                        )}
                        {tab === 'squad' && (
                          <>
                            <button
                              onClick={() => renewContract(pl)}
                              className="px-2.5 py-1.5 rounded-md bg-[#1A2835] border border-[#2E4559] text-slate-200 font-semibold text-xs whitespace-nowrap"
                            >
                              Renovar
                            </button>
                            <button
                              onClick={() => sellPlayer(pl)}
                              className="px-2.5 py-1.5 rounded-md bg-red-500/20 border border-red-500/40 text-red-200 font-semibold text-xs whitespace-nowrap"
                            >
                              Vender
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* ========================== TABELAS E CLASSIFICAÇÃO ========================== */
export const TablesView: React.FC<{ career: CareerSave; clubs: Club[] }> = ({ career, clubs }) => {
  const compIds = Object.keys(career.standings);
  const [selectedComp, setSelectedComp] = useState<string>(compIds[0] || '');
  const activeCompId = compIds.includes(selectedComp) ? selectedComp : (compIds[0] || '');
  const comp = COMPETITIONS.find((c) => c.id === activeCompId);
  const rows = sortStandings(career.standings[activeCompId] || []);
  const zones = comp?.zones || [];

  const getZoneColor = (pos: number) => zones.find((z) => pos >= z.from && pos <= z.to)?.color;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">{comp?.name || 'Classificação'}</h1>
          <p className="text-sm text-slate-400">{comp?.format}</p>
        </div>

        <div className="flex flex-wrap gap-1 bg-[#111A22] border border-[#223242] rounded-lg p-1">
          {compIds.map((cid) => {
            const c = COMPETITIONS.find((x) => x.id === cid);
            return (
              <button
                key={cid}
                onClick={() => setSelectedComp(cid)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap transition-colors ${
                  activeCompId === cid ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {c?.shortName || cid}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#223242] text-xs text-slate-400">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-4">Clube</th>
              <th className="py-2 px-2">P</th>
              <th className="py-2 px-2">J</th>
              <th className="py-2 px-2">V</th>
              <th className="py-2 px-2">E</th>
              <th className="py-2 px-2">D</th>
              <th className="py-2 px-2">GP</th>
              <th className="py-2 px-2">GC</th>
              <th className="py-2 px-2">SG</th>
              <th className="py-2 pl-2">Forma</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A2734]">
            {rows.map((r, idx) => {
              const pos = idx + 1;
              const club = clubs.find((c) => c.id === r.clubId);
              if (!club) return null;
              const isMine = club.id === career.clubId;
              const zColor = getZoneColor(pos);
              const gd = r.gf - r.ga;

              return (
                <tr key={r.clubId} className={isMine ? 'bg-emerald-500/10' : 'hover:bg-white/[0.02]'}>
                  <td className="py-2.5 pr-2 font-num text-xs font-bold">
                    <span
                      className="inline-block w-1.5 h-4 rounded-sm align-middle mr-2"
                      style={{ backgroundColor: zColor || 'transparent' }}
                    />
                    {pos}
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <ClubCrest club={club} size="xs" />
                      <span className={`font-semibold whitespace-nowrap ${isMine ? 'text-emerald-400' : 'text-slate-100'}`}>
                        {club.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 font-num font-extrabold text-white">{r.points}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{r.played}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{r.won}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{r.drawn}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{r.lost}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{r.gf}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{r.ga}</td>
                  <td className="py-2.5 px-2 font-num text-slate-300">{gd > 0 ? `+${gd}` : gd}</td>
                  <td className="py-2.5 pl-2 font-num text-xs">
                    {r.form.length === 0 ? (
                      <span className="text-slate-500">-</span>
                    ) : (
                      <span className="inline-flex gap-1">
                        {r.form.map((f, i) => (
                          <span
                            key={i}
                            className={f === 'V' ? 'text-emerald-400 font-bold' : f === 'E' ? 'text-amber-400' : 'text-red-400'}
                          >
                            {f}
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {zones.length > 0 && (
          <div className="flex flex-wrap gap-4 mt-4 pt-3 border-t border-[#223242] text-xs text-slate-400">
            {zones.map((z) => (
              <span key={z.label} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: z.color }} />
                {z.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ========================== CALENDÁRIO UNIFICADO ========================== */
export const CalendarView: React.FC<{
  career: CareerSave;
  clubs: Club[];
  onPlayFixture: (f: Fixture) => void;
  onSimulateNext: (f: Fixture) => void;
}> = ({ career, clubs, onPlayFixture, onSimulateNext }) => {
  const [filter, setFilter] = useState<'mine' | 'all'>('mine');
  const nextFix = getNextUserFixture(career);

  const list = career.fixtures.filter((f) =>
    filter === 'mine' ? f.homeClubId === career.clubId || f.awayClubId === career.clubId : true
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Calendário da Temporada {career.season}</h1>
          <p className="text-sm text-slate-400">Todas as competições integradas cronologicamente ao longo do ano.</p>
        </div>
        <div className="flex gap-1 bg-[#111A22] border border-[#223242] rounded-lg p-1">
          <button
            onClick={() => setFilter('mine')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold ${filter === 'mine' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}
          >
            Jogos do Clube
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold ${filter === 'all' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400'}`}
          >
            Todas as Rodadas
          </button>
        </div>
      </div>

      <div className="bg-[#111A22] border border-[#223242] rounded-xl divide-y divide-[#1A2734]">
        {list.slice(0, 120).map((f) => {
          const home = clubs.find((c) => c.id === f.homeClubId);
          const away = clubs.find((c) => c.id === f.awayClubId);
          if (!home || !away) return null;
          const isNext = nextFix?.id === f.id;

          return (
            <div key={f.id} className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${isNext ? 'bg-emerald-500/[0.08]' : ''}`}>
              <div className="text-xs text-slate-400 min-w-[170px]">
                <div className="font-semibold text-slate-200">{f.competitionName} · {f.roundLabel}</div>
                <div>{f.dateLabel}</div>
              </div>

              <div className="flex items-center gap-3 flex-1 justify-center min-w-[220px]">
                <div className="flex items-center gap-2 justify-end flex-1 min-w-0">
                  <span className={`text-sm font-semibold truncate ${home.id === career.clubId ? 'text-emerald-400' : 'text-white'}`}>{home.short}</span>
                  <ClubCrest club={home} size="xs" />
                </div>
                <div className="px-3 py-1 rounded bg-[#090E12] border border-[#243545] font-num text-sm font-bold min-w-[68px] text-center">
                  {f.played ? `${f.homeGoals} - ${f.awayGoals}` : 'vs'}
                </div>
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <ClubCrest club={away} size="xs" />
                  <span className={`text-sm font-semibold truncate ${away.id === career.clubId ? 'text-emerald-400' : 'text-white'}`}>{away.short}</span>
                </div>
              </div>

              <div className="min-w-[155px] text-right">
                {isNext ? (
                  <div className="inline-flex gap-1.5">
                    <button
                      onClick={() => onPlayFixture(f)}
                      className="px-3 py-1.5 rounded-md bg-emerald-500 text-slate-950 font-bold text-xs hover:bg-emerald-400"
                    >
                      Jogar Partida
                    </button>
                    <button
                      onClick={() => onSimulateNext(f)}
                      className="px-2.5 py-1.5 rounded-md bg-[#1A2835] border border-[#2E4559] text-slate-200 font-semibold text-xs"
                    >
                      Simular
                    </button>
                  </div>
                ) : f.played ? (
                  <span className="text-xs text-slate-400 font-num">
                    {f.penalties ? `Pên: ${f.penalties.home}-${f.penalties.away}` : 'Encerrado'}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500">Agendado</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ========================== COPAS E MATA-MATA ========================== */
export const CupsView: React.FC<{ career: CareerSave; clubs: Club[] }> = ({ career, clubs }) => {
  const userClub = clubs.find((c) => c.id === career.clubId)!;
  const relevantComps = COMPETITIONS.filter(
    (c) =>
      c.id === userClub.leagueId ||
      c.id === userClub.stateLeagueId ||
      c.id === userClub.continentalId ||
      (userClub.country === c.country && (c.type === 'cup' || c.type === 'supercup' || c.type === 'playoff'))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Copas e Chaveamentos</h1>
        <p className="text-sm text-slate-400">Competições disputadas por {userClub.name} nesta temporada.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {relevantComps.map((comp) => {
          const ties = career.cupTies.filter((t) => t.competitionId === comp.id);
          return (
            <div key={comp.id} className="bg-[#111A22] border border-[#223242] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-white">{comp.name}</h2>
                <span className="text-xs text-emerald-400 font-semibold">{comp.seasonWindow}</span>
              </div>
              <p className="text-xs text-slate-400">{comp.format}</p>

              {ties.length > 0 && (
                <div className="pt-2 border-t border-[#1D2B38] space-y-2">
                  {ties.map((tie) => {
                    const h = clubs.find((c) => c.id === tie.homeClubId);
                    const a = clubs.find((c) => c.id === tie.awayClubId);
                    const fxs = tie.fixtureIds.map((fid) => career.fixtures.find((x) => x.id === fid)).filter(Boolean) as Fixture[];
                    const scoreStr = fxs
                      .map((fx) => (fx.played ? `${fx.homeGoals}-${fx.awayGoals}` : 'vs'))
                      .join(' / ');
                    const winClub = tie.winnerClubId ? clubs.find((c) => c.id === tie.winnerClubId) : null;

                    return (
                      <div key={tie.id} className="flex items-center justify-between text-xs bg-[#0B1117] border border-[#1E2C3A] rounded-lg px-3 py-2">
                        <span className="text-slate-400">{tie.stageName}</span>
                        <span className="font-semibold text-slate-100">
                          {h?.short} x {a?.short} <span className="font-num text-emerald-400 ml-1">({scoreStr})</span>
                        </span>
                        <span className="text-emerald-400 font-semibold">{winClub ? `Avança: ${winClub.short}` : 'Em andamento'}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ========================== ESTATÍSTICAS ========================== */
export const StatsView: React.FC<{ career: CareerSave; clubs: Club[] }> = ({ career, clubs }) => {
  const topScorers = [...career.players].filter((p) => p.seasonGoals > 0).sort((a, b) => b.seasonGoals - a.seasonGoals).slice(0, 12);
  const topAssists = [...career.players].filter((p) => p.seasonAssists > 0).sort((a, b) => b.seasonAssists - a.seasonAssists).slice(0, 12);
  const userClub = clubs.find((c) => c.id === career.clubId)!;
  const mainTable = career.standings[userClub.leagueId] || [];
  const bestDefense = [...mainTable].filter((r) => r.played > 0).sort((a, b) => a.ga - b.ga).slice(0, 5);
  const recentMatches = career.fixtures
    .filter((f) => f.played && (f.homeClubId === career.clubId || f.awayClubId === career.clubId))
    .slice(-8)
    .reverse();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Estatísticas da Temporada {career.season}</h1>
        <p className="text-sm text-slate-400">Artilharia, assistências, melhor defesa e resultados recentes.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
          <h2 className="font-bold text-white mb-3">Artilheiros</h2>
          {topScorers.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhum gol registrado ainda nesta temporada.</p>
          ) : (
            <div className="divide-y divide-[#1A2734]">
              {topScorers.map((p, idx) => {
                const c = clubs.find((x) => x.id === p.clubId);
                return (
                  <div key={p.id} className="py-2 flex items-center justify-between text-sm">
                    <span>
                      <span className="font-num text-slate-400 mr-2">{idx + 1}.</span>
                      <span className="font-semibold text-white">{p.name}</span>{' '}
                      <span className="text-xs text-slate-400">· {c?.short || 'Livre'}</span>
                    </span>
                    <span className="font-num font-bold text-emerald-400">{p.seasonGoals} gols</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
          <h2 className="font-bold text-white mb-3">Garçons (Assistências) & Melhor Defesa</h2>
          {topAssists.length === 0 ? (
            <p className="text-sm text-slate-400 mb-4">Sem assistências registradas ainda.</p>
          ) : (
            <div className="divide-y divide-[#1A2734] mb-4">
              {topAssists.map((p, idx) => (
                <div key={p.id} className="py-2 flex items-center justify-between text-sm">
                  <span>{idx + 1}. {p.name}</span>
                  <span className="font-num font-bold text-sky-400">{p.seasonAssists} assist.</span>
                </div>
              ))}
            </div>
          )}

          {bestDefense.length > 0 && (
            <div className="pt-3 border-t border-[#223242]">
              <h3 className="text-xs font-bold text-slate-400 mb-2">Defesas menos vazadas ({userClub.leagueId})</h3>
              {bestDefense.map((r) => {
                const c = clubs.find((x) => x.id === r.clubId);
                return (
                  <div key={r.clubId} className="py-1 flex items-center justify-between text-xs">
                    <span>{c?.name}</span>
                    <span className="font-num text-slate-300">{r.ga} gols sofridos ({r.played}J)</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
        <h2 className="font-bold text-white mb-3">Últimos Resultados de {userClub.name}</h2>
        {recentMatches.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhuma partida disputada ainda.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {recentMatches.map((f) => {
              const h = clubs.find((c) => c.id === f.homeClubId);
              const a = clubs.find((c) => c.id === f.awayClubId);
              return (
                <div key={f.id} className="bg-[#0B1117] border border-[#1E2C3A] rounded-lg px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-400">{f.competitionName}</span>
                  <span className="font-semibold text-white">{h?.short} {f.homeGoals} - {f.awayGoals} {a?.short}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/* ========================== FINANÇAS ========================== */
export const FinancesView: React.FC<{ career: CareerSave; clubs: Club[] }> = ({ career, clubs }) => {
  const currency = getSettings().currency;
  const userClub = clubs.find((c) => c.id === career.clubId)!;
  const squad = career.players.filter((p) => p.clubId === career.clubId);
  const weeklyWage = squad.reduce((a, p) => a + p.wage, 0);
  const totalValue = squad.reduce((a, p) => a + p.marketValue, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-white">Finanças de {userClub.name}</h1>
        <p className="text-sm text-slate-400">Controle de caixa, folha salarial e movimentações recentes.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
          <div className="text-xs text-slate-400">Orçamento Disponível</div>
          <div className="font-num text-2xl font-extrabold text-emerald-400 mt-1">{formatMoney(career.budget, currency)}</div>
        </div>
        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
          <div className="text-xs text-slate-400">Folha Salarial Semanal</div>
          <div className="font-num text-2xl font-extrabold text-white mt-1">{formatMoney(weeklyWage, currency)}</div>
        </div>
        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
          <div className="text-xs text-slate-400">Valor de Mercado do Elenco</div>
          <div className="font-num text-2xl font-extrabold text-sky-400 mt-1">{formatMoney(totalValue, currency)}</div>
        </div>
      </div>

      <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
        <h2 className="font-bold text-white mb-3">Extrato Financeiro</h2>
        <div className="divide-y divide-[#1A2734]">
          {career.finances.slice(0, 25).map((rec, i) => (
            <div key={i} className="py-2.5 flex items-center justify-between text-sm">
              <div>
                <div className="text-slate-100 font-medium">{rec.description}</div>
                <div className="text-xs text-slate-400">{rec.dateLabel} · {rec.category}</div>
              </div>
              <span className={`font-num font-bold ${rec.amount >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {rec.amount >= 0 ? '+' : ''}{formatMoney(rec.amount, currency)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
