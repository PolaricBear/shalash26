const SUMMER_METRICS = [
  { key: 'points', current: 'avgPoints', label: 'Очки' },
  { key: 'rebound', current: 'avgRebound', label: 'Подборы' },
  { key: 'assist', current: 'avgAssist', label: 'Ассисты' },
  { key: 'steal', current: 'avgSteal', label: 'Перехваты' },
  { key: 'block', current: 'avgBlock', label: 'Блокшоты' },
  { key: 'turnover', current: 'avgTurnover', label: 'Потери', lower: true },
  { key: 'foul', current: 'avgFoul', label: 'Фолы свои', lower: true },
  { key: 'oppFoul', current: 'avgOppFoul', label: 'Фолы чужие' },
  { key: 'plusMinus', current: 'avgPlusMinus', label: '+/−' },
  { key: 'kpi', current: 'avgKPI', teamCurrent: 'kpi', label: 'KPI' },
  { key: 'shot1', current: 'shot1Pct', label: '1-очк.', pct: true },
  { key: 'shot2', current: 'shot2Pct', label: '2-очк.', pct: true },
  { key: 'shot3', current: 'shot3Pct', label: '3-очк.', pct: true },
  { key: 'shotOnPlay', current: 'shotOnPlay', label: 'С игры', pct: true },
];

const SUMMER_PRIMARY_KEYS = [
  'points',
  'rebound',
  'assist',
  'steal',
  'turnover',
  'plusMinus',
  'kpi',
  'shotOnPlay',
];

function summerEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

function summerFormat(value, percent = false) {
  if (value == null || Number.isNaN(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return percent ? `${text}%` : text;
}

function summerGamesWord(count) {
  const value = Math.abs(Number(count) || 0);
  const mod100 = value % 100;
  const mod10 = value % 10;
  if (mod100 > 10 && mod100 < 20) return `${value} игр`;
  if (mod10 === 1) return `${value} игра`;
  if (mod10 >= 2 && mod10 <= 4) return `${value} игры`;
  return `${value} игр`;
}

function summerDelta(past, current, metric) {
  if (past == null || current == null) return { text: '—', cls: 'summer-neu' };
  const value = Math.round((current - past) * 10) / 10;
  if (value === 0) return { text: '0', cls: 'summer-neu' };
  const better = metric.lower ? value < 0 : value > 0;
  return {
    text: `${value > 0 ? '+' : ''}${summerFormat(value)}`,
    cls: better ? 'summer-pos' : 'summer-neg',
  };
}

function summerNormalizeName(name) {
  return String(name || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function summerCurrentValue(current, metric, isTeam) {
  if (!current) return null;
  const key = isTeam && metric.teamCurrent ? metric.teamCurrent : metric.current;
  return current[key] ?? null;
}

function summerCells(past, current, metrics, isTeam = false) {
  return metrics.map(metric => {
    const pastValue = past ? past[metric.key] : null;
    const currentValue = summerCurrentValue(current, metric, isTeam);
    const delta = summerDelta(pastValue, currentValue, metric);
    return {
      ...metric,
      pastValue,
      currentValue,
      pastText: summerFormat(pastValue, metric.pct),
      currentText: summerFormat(currentValue, metric.pct),
      deltaText: delta.text,
      deltaClass: delta.cls,
    };
  });
}

function summerTrendMarkup(cell) {
  if (cell.currentValue == null) {
    return '<span class="summer-neu" title="Нет данных нового турнира">—</span>';
  }
  if (cell.deltaClass === 'summer-pos') {
    return `<span class="summer-pos" title="Стало лучше">▲&nbsp;${cell.currentText}</span>`;
  }
  if (cell.deltaClass === 'summer-neg') {
    return `<span class="summer-neg" title="Стало хуже">▼&nbsp;${cell.currentText}</span>`;
  }
  return `<span class="summer-neu" title="Без изменений">→&nbsp;${cell.currentText}</span>`;
}

function summerCurrentTeam() {
  return currentTeams.find(team => /шал/i.test(team.name)) || null;
}

function summerPlayerRows() {
  const byId = new Map();
  const byName = new Map();
  currentPlayers.forEach(player => {
    if (player.personId) byId.set(player.personId, player);
    byName.set(summerNormalizeName(player.name), player);
  });

  return PAST_SEASON.players
    .map(player => ({
      name: player.name,
      past: player,
      current: byId.get(player.personId) || byName.get(summerNormalizeName(player.name)) || null,
    }))
    .sort((a, b) => (b.past.kpi ?? -Infinity) - (a.past.kpi ?? -Infinity));
}

function summerBar(cell) {
  const max = Math.max(Math.abs(cell.pastValue || 0), Math.abs(cell.currentValue || 0), 0.0001);
  const pastWidth = cell.pastValue == null ? 0 : Math.abs(cell.pastValue) / max * 100;
  const currentWidth = cell.currentValue == null ? 0 : Math.abs(cell.currentValue) / max * 100;
  return `
    <div class="reference-bar">
      <span class="reference-label">${summerEscape(cell.label)}</span>
      <span class="reference-value">${cell.pastText}</span>
      <span class="reference-track">
        <span class="reference-fill summer" style="width:${pastWidth}%"></span>
        <span class="reference-fill current" style="width:${currentWidth}%"></span>
      </span>
      <span class="reference-value current">${cell.currentText}</span>
      <span class="reference-delta ${cell.deltaClass}">${cell.deltaText}</span>
    </div>`;
}

function renderClassicReference(team, players) {
  const teamCards = summerCells(PAST_SEASON.team, team, SUMMER_METRICS, true)
    .map(cell => `
      <article class="summer-classic-card">
        <span>${summerEscape(cell.label)}</span>
        <strong>${cell.pastText}</strong>
        <small>${summerTrendMarkup(cell)}</small>
      </article>`)
    .join('');

  const playerRows = players.map(player => {
    const cells = summerCells(
      player.past,
      player.current,
      SUMMER_METRICS.filter(metric => SUMMER_PRIMARY_KEYS.includes(metric.key)),
    );
    return `
      <tr>
        <td>${summerEscape(player.name)}</td>
        ${cells.map(cell => `<td>${cell.pastText}<span class="sub">${summerTrendMarkup(cell)}</span></td>`).join('')}
      </tr>`;
  }).join('');

  const headers = SUMMER_PRIMARY_KEYS
    .map(key => SUMMER_METRICS.find(metric => metric.key === key))
    .map(metric => `<th>${summerEscape(metric.label)} <span class="sub">лето / новый</span></th>`)
    .join('');

  return `
    <div class="summer-classic-grid">${teamCards}</div>
    <div class="table-wrap">
      <table class="summer-player-table">
        <thead><tr><th>Игрок</th>${headers}</tr></thead>
        <tbody>${playerRows}</tbody>
      </table>
    </div>`;
}

function renderBarsReference(team, players) {
  const metrics = SUMMER_METRICS.filter(metric => SUMMER_PRIMARY_KEYS.includes(metric.key));
  const teamBars = summerCells(PAST_SEASON.team, team, metrics, true).map(summerBar).join('');
  const playerBars = players.map(player => `
    <article class="reference-player">
      <h3>${summerEscape(player.name)}</h3>
      <p>${summerGamesWord(player.past.games)} летом${player.current ? ` · ${summerGamesWord(player.current.games)} сейчас` : ''}</p>
      ${summerCells(player.past, player.current, metrics).map(summerBar).join('')}
    </article>`).join('');
  return `<div class="reference-bars">${teamBars}</div>${playerBars}`;
}

function renderLedgerReference(team, players) {
  const metrics = SUMMER_METRICS.filter(metric => SUMMER_PRIMARY_KEYS.includes(metric.key));
  const groups = metrics.map(metric => `<th class="group" colspan="3">${summerEscape(metric.label)}</th>`).join('');
  const subheads = metrics.map(() => '<th>Лето</th><th>Сейчас</th><th>Δ</th>').join('');
  const teamRow = summerCells(PAST_SEASON.team, team, metrics, true)
    .map(cell => `<td>${cell.pastText}</td><td>${cell.currentText}</td><td class="${cell.deltaClass}">${cell.deltaText}</td>`)
    .join('');
  const playerRows = players.map(player => {
    const cells = summerCells(player.past, player.current, metrics)
      .map(cell => `<td>${cell.pastText}</td><td>${cell.currentText}</td><td class="${cell.deltaClass}">${cell.deltaText}</td>`)
      .join('');
    return `<tr><td class="sticky-name">${summerEscape(player.name)}</td>${cells}</tr>`;
  }).join('');

  return `
    <div class="reference-ledger">
      <table>
        <thead>
          <tr><th rowspan="2">Строка</th>${groups}</tr>
          <tr>${subheads}</tr>
        </thead>
        <tbody>
          <tr><td class="sticky-name">Команда</td>${teamRow}</tr>
          ${playerRows}
        </tbody>
      </table>
    </div>`;
}

function renderSummerReference(mode) {
  const container = document.getElementById('summerReference');
  if (!container) return;
  const team = summerCurrentTeam();
  const players = summerPlayerRows();

  if (mode === 'bars') {
    container.innerHTML = renderBarsReference(team, players);
    return;
  }
  if (mode === 'ledger') {
    container.innerHTML = renderLedgerReference(team, players);
    return;
  }
  container.innerHTML = renderClassicReference(team, players);
}
