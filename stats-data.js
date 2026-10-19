(function attachStatsData(global) {
  const TEAM_KEY_ALIASES = new Map([
    ['лендраконы', 'драконы'],
  ]);

  function teamKey(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-zа-я0-9]/g, '');
  }

  function canonicalGroupTeamKey(name) {
    const key = teamKey(name);
    return TEAM_KEY_ALIASES.get(key) || key;
  }

  function numeric(value) {
    if (value == null || value === '') return 0;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const parsed = Number(String(value).replace('%', '').replace(',', '.').trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function averageTeamKpi(team) {
    const games = numeric(team?.GameCount);
    return games ? numeric(team?.KPI) / games : 0;
  }

  function playedTimeSeconds(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const text = String(value || '').trim();
    const match = text.match(/^(\d+):(\d{1,2})$/);
    if (match) return Number(match[1]) * 60 + Number(match[2]);
    return numeric(value);
  }

  function playerName(player) {
    const info = player.PersonInfo || player.Person || {};
    const candidates = [
      player.PersonNameRu,
      player.PersonName,
      player.PlayerName,
      player.FullName,
      info.PersonFullNameRu,
      info.PersonNameRu,
      player.LastNameRu && player.FirstNameRu
        ? `${player.LastNameRu} ${player.FirstNameRu}`
        : null,
      info.PersonLastNameRu && info.PersonFirstNameRu
        ? `${info.PersonLastNameRu} ${info.PersonFirstNameRu}`
        : null,
    ];
    return candidates.find(candidate => typeof candidate === 'string' && candidate.trim())?.trim()
      || 'Без имени';
  }

  function teamName(team) {
    const value = team.TeamName;
    if (typeof value === 'string') return value;
    return value?.CompTeamShortNameRu || value?.CompTeamNameRu || value?.TeamName || '';
  }

  function isTargetTeam(team, teamId) {
    return Number(team.TeamID ?? team.TeamId) === Number(teamId)
      || teamName(team).toLowerCase().includes('шал');
  }

  function percentage(goals, attempts) {
    return attempts ? goals / attempts * 100 : null;
  }

  function playerKpi(player) {
    const missed = numeric(player.Shot1) - numeric(player.Goal1)
      + numeric(player.Shot2) - numeric(player.Goal2)
      + numeric(player.Shot3) - numeric(player.Goal3);
    return numeric(player.Points)
      + numeric(player.Rebound)
      + numeric(player.Assist)
      + numeric(player.Steal)
      + numeric(player.Blocks)
      + numeric(player.OpponentFoul)
      - missed
      - numeric(player.Turnover)
      - numeric(player.Foul);
  }

  function createPlayerAccumulator(teamId) {
    const entries = new Map();

    function addGame(data) {
      const teams = data?.GameTeams || [];
      const team = teams.find(candidate => isTargetTeam(candidate, teamId));
      if (!team) return;

      for (const player of team.Players || []) {
        if (!player) continue;
        const name = playerName(player);
        if (name === 'Без имени') continue;
        const personId = player.PersonID ?? player.PersonId ?? player.PersonInfo?.PersonID ?? null;
        const key = personId ? `id:${personId}` : `name:${name.toLowerCase()}`;
        let entry = entries.get(key);
        if (!entry) {
          entry = {
            personId,
            name,
            games: 0,
            playedTime: 0,
            points: 0,
            rebound: 0,
            defRebound: 0,
            offRebound: 0,
            assist: 0,
            steal: 0,
            block: 0,
            turnover: 0,
            foul: 0,
            oppFoul: 0,
            kpi: 0,
            plusMinus: 0,
            shot1: 0,
            goal1: 0,
            shot2: 0,
            goal2: 0,
            shot3: 0,
            goal3: 0,
          };
          entries.set(key, entry);
        }

        entry.games += 1;
        entry.playedTime += playedTimeSeconds(player.PlayedTime ?? player.Seconds);
        entry.points += numeric(player.Points);
        entry.rebound += numeric(player.Rebound);
        entry.defRebound += numeric(player.DefRebound);
        entry.offRebound += numeric(player.OffRebound);
        entry.assist += numeric(player.Assist);
        entry.steal += numeric(player.Steal);
        entry.block += numeric(player.Blocks);
        entry.turnover += numeric(player.Turnover);
        entry.foul += numeric(player.Foul);
        entry.oppFoul += numeric(player.OpponentFoul);
        entry.kpi += playerKpi(player);
        entry.plusMinus += numeric(player.PlusMinus);
        entry.shot1 += numeric(player.Shot1);
        entry.goal1 += numeric(player.Goal1);
        entry.shot2 += numeric(player.Shot2);
        entry.goal2 += numeric(player.Goal2);
        entry.shot3 += numeric(player.Shot3);
        entry.goal3 += numeric(player.Goal3);
      }
    }

    function toPlayers() {
      return [...entries.values()].map(entry => {
        const games = entry.games || 1;
        return {
          personId: entry.personId,
          name: entry.name,
          games: entry.games,
          avgPlayedTime: entry.playedTime / games,
          avgPoints: entry.points / games,
          avgRebound: entry.rebound / games,
          avgDefRebound: entry.defRebound / games,
          avgOffRebound: entry.offRebound / games,
          avgAssist: entry.assist / games,
          avgSteal: entry.steal / games,
          avgBlock: entry.block / games,
          avgTurnover: entry.turnover / games,
          avgFoul: entry.foul / games,
          AvgOpponentFoul: entry.oppFoul / games,
          avgKPI: entry.kpi / games,
          avgPlusMinus: entry.plusMinus / games,
          shot1Pct: percentage(entry.goal1, entry.shot1),
          shot2Pct: percentage(entry.goal2, entry.shot2),
          shot3Pct: percentage(entry.goal3, entry.shot3),
          shotOnPlay: percentage(entry.goal2 + entry.goal3, entry.shot2 + entry.shot3),
        };
      });
    }

    return { addGame, toPlayers };
  }

  global.StatsData = {
    averageTeamKpi,
    canonicalGroupTeamKey,
    createPlayerAccumulator,
  };
}(typeof window === 'undefined' ? globalThis : window));
