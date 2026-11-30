import React, { useState } from 'react';
import { CareerSave, Club, FormationName, Player, PlayerPosition } from '../types/game';
import { COUNTRIES } from '../data/countries';
import { formatMoney, getSettings } from '../services/storage';
import { PlayerAvatar } from './ClubCrest';

const FORMATION_ROWS: Record<FormationName, PlayerPosition[][]> = {
  '4-3-3': [['ATA', 'ATA', 'ATA'], ['MC', 'VOL', 'MEI'], ['LE', 'ZAG', 'ZAG', 'LD'], ['GOL']],
  '4-4-2': [['ATA', 'ATA'], ['MEI', 'MC', 'VOL', 'MC'], ['LE', 'ZAG', 'ZAG', 'LD'], ['GOL']],
  '4-2-3-1': [['ATA'], ['ATA', 'MEI', 'ATA'], ['VOL', 'VOL'], ['LE', 'ZAG', 'ZAG', 'LD'], ['GOL']],
  '3-5-2': [['ATA', 'ATA'], ['LE', 'MC', 'MEI', 'VOL', 'LD'], ['ZAG', 'ZAG', 'ZAG'], ['GOL']],
  '5-3-2': [['ATA', 'ATA'], ['MC', 'VOL', 'MEI'], ['LE', 'ZAG', 'ZAG', 'ZAG', 'LD'], ['GOL']]
};

interface PitchTacticsProps {
  career: CareerSave;
  club: Club;
  onUpdateCareer: (next: CareerSave) => void;
  onNotify: (msg: string) => void;
}

export const PitchTactics: React.FC<PitchTacticsProps> = ({ career, club, onUpdateCareer, onNotify }) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const currency = getSettings().currency;

  const squad = career.players
    .filter((p) => p.clubId === club.id)
    .sort((a, b) => b.overall - a.overall);

  const starters = squad.filter((p) => career.lineup.includes(p.id));
  const usedIds = new Set<string>();
  const rows = FORMATION_ROWS[career.formation] || FORMATION_ROWS['4-3-3'];

  const handleFormationChange = (f: FormationName) => {
    onUpdateCareer({ ...career, formation: f });
    onNotify(`Formação alterada para ${f}.`);
  };

  const handleSwapOrToggle = (player: Player) => {
    if (player.injuredDays > 0) {
      onNotify(`${player.name} está lesionado por ${player.injuredDays} dias.`);
      return;
    }
    if (player.suspendedMatches > 0) {
      onNotify(`${player.name} está suspenso.`);
      return;
    }

    if (!selectedPlayerId) {
      setSelectedPlayerId(player.id);
      return;
    }

    if (selectedPlayerId === player.id) {
      setSelectedPlayerId(null);
      return;
    }

    const p1InLineup = career.lineup.includes(selectedPlayerId);
    const p2InLineup = career.lineup.includes(player.id);

    let newLineup = [...career.lineup];
    if (p1InLineup && !p2InLineup) {
      newLineup = newLineup.map((id) => (id === selectedPlayerId ? player.id : id));
    } else if (!p1InLineup && p2InLineup) {
      newLineup = newLineup.map((id) => (id === player.id ? selectedPlayerId : id));
    } else if (!p1InLineup && !p2InLineup) {
      setSelectedPlayerId(player.id);
      return;
    } else {
      // Both in lineup: swap order
      const i1 = newLineup.indexOf(selectedPlayerId);
      const i2 = newLineup.indexOf(player.id);
      [newLineup[i1], newLineup[i2]] = [newLineup[i2], newLineup[i1]];
    }

    const newBench = squad
      .filter((p) => !newLineup.includes(p.id))
      .slice(0, 7)
      .map((p) => p.id);

    onUpdateCareer({ ...career, lineup: newLineup, bench: newBench });
    setSelectedPlayerId(null);
    onNotify('Escalação atualizada.');
  };

  const handleTraining = (focus: 'fisico' | 'tatico' | 'finalizacao') => {
    const updatedPlayers = career.players.map((p) => {
      if (p.clubId !== club.id) return p;
      if (focus === 'fisico') {
        return {
          ...p,
          fitness: p.injuredDays === 0 ? Math.min(100, p.fitness + 6) : p.fitness,
          morale: Math.min(100, p.morale + 2)
        };
      }
      const boostChance = p.age <= 24 && p.overall < p.potential ? 0.25 : 0.08;
      const gained = Math.random() < boostChance && p.overall < p.potential ? 1 : 0;
      return {
        ...p,
        overall: p.overall + gained,
        fitness: Math.max(60, p.fitness - 3),
        morale: Math.min(100, p.morale + 3)
      };
    });
    onUpdateCareer({ ...career, players: updatedPlayers });
    const label = focus === 'fisico' ? 'Recuperação Física' : focus === 'tatico' ? 'Treino Tático' : 'Finalização & Chutes';
    onNotify(`${label} aplicado ao elenco.`);
  };

  const healthyStarters = starters.filter((p) => p.injuredDays === 0 && p.suspendedMatches === 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">Elenco e Tática</h1>
          <p className="text-sm text-slate-400">
            Clique em um jogador e depois em outro para trocar entre titulares e reservas ({career.lineup.length}/11).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={career.formation}
            onChange={(e) => handleFormationChange(e.target.value as FormationName)}
            className="bg-[#111A22] border border-[#243545] rounded-lg px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 outline-none"
          >
            {(Object.keys(FORMATION_ROWS) as FormationName[]).map((f) => (
              <option key={f} value={f}>
                Formação {f}
              </option>
            ))}
          </select>
          <button
            onClick={() => handleTraining('fisico')}
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#16222C] border border-[#243545] text-slate-200 hover:border-emerald-500 transition-colors"
          >
            Treino Físico (+Condição)
          </button>
          <button
            onClick={() => handleTraining('tatico')}
            className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#16222C] border border-[#243545] text-slate-200 hover:border-emerald-500 transition-colors"
          >
            Treino Tático (+Evolução)
          </button>
        </div>
      </div>

      {squad.length === 0 ? (
        <div className="bg-[#111A22] border border-[#223242] rounded-xl p-6 text-sm text-slate-300">
          Este clube ainda não possui elenco individual importado na base inicial. Você pode importar um pacote JSON completo em
          Banco de Dados no Menu Principal, ou jogar normalmente usando a força tática oficial do clube ({club.reputation} OVR).
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Campo Tático + Funções */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-semibold text-white">Prancheta ({career.formation})</span>
                <span className="text-xs text-emerald-400 font-num">{healthyStarters.length}/11 aptos</span>
              </div>

              <div className="pitch-turf border-2 border-white/20 rounded-xl p-4 min-h-[370px] flex flex-col justify-between">
                {rows.map((line, lineIdx) => (
                  <div key={lineIdx} className="flex justify-around items-center gap-1">
                    {line.map((slotPos, slotIdx) => {
                      let chosen = starters.find((p) => !usedIds.has(p.id) && p.pos === slotPos);
                      if (!chosen) chosen = starters.find((p) => !usedIds.has(p.id));
                      if (chosen) usedIds.add(chosen.id);
                      const isSel = chosen && selectedPlayerId === chosen.id;

                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => chosen && handleSwapOrToggle(chosen)}
                          className={`flex flex-col items-center gap-1 p-1 rounded-lg transition-transform ${
                            isSel ? 'scale-110 ring-2 ring-amber-400 bg-black/40' : 'hover:scale-105'
                          }`}
                        >
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold border-2 shadow"
                            style={{
                              backgroundColor: club.colors[0],
                              borderColor: isSel ? '#fbbf24' : '#34d399',
                              color: '#ffffff'
                            }}
                          >
                            {chosen ? chosen.overall : slotPos}
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-[#090E12]/90 text-[11px] font-semibold text-slate-100 max-w-[74px] truncate">
                            {chosen ? chosen.name.split(' ').slice(-1)[0] : slotPos}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Batedores e Capitão */}
            <div className="bg-[#111A22] border border-[#223242] rounded-xl p-4 grid grid-cols-2 gap-3">
              {(
                [
                  ['Capitão', 'captainId'],
                  ['Pênaltis', 'penaltyTakerId'],
                  ['Faltas', 'freeKickTakerId'],
                  ['Escanteios', 'cornerTakerId']
                ] as const
              ).map(([label, field]) => (
                <label key={field} className="block">
                  <span className="block text-xs text-slate-400 mb-1">{label}</span>
                  <select
                    value={career[field] || ''}
                    onChange={(e) => onUpdateCareer({ ...career, [field]: e.target.value || null })}
                    className="w-full bg-[#0D141B] border border-[#243545] rounded-lg px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
                  >
                    {squad.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.name} ({pl.overall})
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>

          {/* Lista Completa do Plantel */}
          <div className="lg:col-span-7 bg-[#111A22] border border-[#223242] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-white">Plantel ({squad.length} atletas)</h2>
              {selectedPlayerId && (
                <button
                  onClick={() => setSelectedPlayerId(null)}
                  className="text-xs text-amber-400 hover:underline"
                >
                  Cancelar seleção de troca
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#223242] text-xs text-slate-400">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Jogador</th>
                    <th className="py-2 px-2">Pos</th>
                    <th className="py-2 px-2">OVR</th>
                    <th className="py-2 px-2">POT</th>
                    <th className="py-2 px-2">Físico</th>
                    <th className="py-2 px-2">Valor</th>
                    <th className="py-2 pl-2 text-right">Escalação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2734]">
                  {squad.map((pl) => {
                    const isStarter = career.lineup.includes(pl.id);
                    const isSelected = selectedPlayerId === pl.id;
                    const natFlag = COUNTRIES[pl.nationality]?.flag || pl.nationality;

                    return (
                      <tr
                        key={pl.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-amber-500/10' : isStarter ? 'bg-emerald-500/[0.04]' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-num text-xs text-slate-400">{pl.number}</td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <PlayerAvatar player={pl} clubColors={club.colors} />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-100 truncate">
                                {pl.name} <span className="text-xs font-normal text-slate-400">{natFlag}</span>
                              </div>
                              <div className="text-xs text-slate-400">
                                {pl.age} anos
                                {pl.injuredDays > 0 && <span className="text-red-400"> · Lesão ({pl.injuredDays}d)</span>}
                                {pl.suspendedMatches > 0 && <span className="text-amber-400"> · Suspenso</span>}
                                {career.captainId === pl.id && <span className="text-emerald-400"> · Capitão</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-num text-xs font-semibold text-slate-300">{pl.pos}</td>
                        <td className="py-2.5 px-2 font-num font-bold text-emerald-400">{pl.overall}</td>
                        <td className="py-2.5 px-2 font-num text-slate-300">{pl.potential}</td>
                        <td className="py-2.5 px-2 font-num text-xs">
                          <span className={pl.fitness >= 80 ? 'text-emerald-400' : pl.fitness >= 65 ? 'text-amber-400' : 'text-red-400'}>
                            {pl.fitness}%
                          </span>
                        </td>
                        <td className="py-2.5 px-2 font-num text-xs text-slate-300">{formatMoney(pl.marketValue, currency)}</td>
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            onClick={() => handleSwapOrToggle(pl)}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                              isSelected
                                ? 'bg-amber-500 text-slate-950'
                                : isStarter
                                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                                  : 'bg-[#182531] text-slate-300 border border-[#263849] hover:border-emerald-500'
                            }`}
                          >
                            {isSelected ? 'Selecionado' : isStarter ? 'Titular' : 'Reserva'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
