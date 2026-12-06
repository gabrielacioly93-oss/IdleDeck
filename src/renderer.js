const STORAGE = 'idledeck.desktop.v1';
const EXAMPLE = `async () => {
  const ESPERA_TROCA = 500;
  const normalBall = "Ultra Ball";
  const shinyBall = "Ultra Ball";
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  let ultimoRowShiny = null;
  async function tick() {
    try {
      const row = document.querySelector(".cap-row");
      if (!row) return;
      const throwBtn = row.querySelector(".cap-throw:not([disabled])");
      if (!throwBtn) return;
      const ehShiny = row.querySelector(".cap-name .cap-tier") !== null;
      const bolaAlvo = ehShiny ? shinyBall : normalBall;
      const chip = document.querySelector('.cap-chip[title="' + bolaAlvo + '"]');
      if (!chip) { console.warn('[Capture] Bola "' + bolaAlvo + '" não encontrada.'); return; }
      if (ehShiny) {
        if (ultimoRowShiny !== row) {
          const nome = row.querySelector(".cap-name")?.textContent.trim() || "";
          console.log("[Capture] Shiny detectado:", nome);
          ultimoRowShiny = row;
        }
      } else { ultimoRowShiny = null; }
      if (!chip.classList.contains("on")) { chip.click(); await sleep(ESPERA_TROCA); }
      throwBtn.click();
    } catch (e) { console.error("[Capture] Erro:", e); }
  }
  setInterval(tick, 100);
}`;
const saved = JSON.parse(localStorage.getItem(STORAGE) || 'null');
let tabs = saved?.tabs || [{ id: crypto.randomUUID(), name: 'Poké Idle Online', url: 'https://pokeidle.online/game/?entry=home', code: EXAMPLE }];
tabs.forEach((tab, index) => {
  if (!tab.partition) tab.partition = index === 0 ? 'persist:idledeck' : 'persist:idledeck-' + tab.id;
  if (!Number.isFinite(Number(tab.zoom))) tab.zoom = 1;
});
let active = saved?.active || tabs[0].id;
let layoutCount = Math.max(1, Math.min(6, Number(saved?.layoutCount) || 1));
let layoutMode = saved?.layoutMode === 'row' ? 'row' : 'grid';
let economyMode = saved?.economyMode === true;
let cleanMode = saved?.cleanMode === true;
const views = new Map();
const panes = new Map();
const paneBodies = new Map();
const $ = id => document.getElementById(id);
function persist() { localStorage.setItem(STORAGE, JSON.stringify({ tabs, active, layoutCount, layoutMode, economyMode, cleanMode })); }
function current() { return tabs.find(t => t.id === active); }
function output(message, error = false) {
  const line = document.createElement('div');
  if (error) line.className = 'error';
  line.textContent = '[' + new Date().toLocaleTimeString() + '] ' + message;
  $('output').appendChild(line); $('output').scrollTop = $('output').scrollHeight;
}
function setAddressValue(value) { if (active) $('address').value = value || ''; }
function makePane(tab) {
  const pane = document.createElement('section');
  pane.className = 'gamepane';
  const header = document.createElement('div');
  header.className = 'panehead';
  const title = document.createElement('button');
  title.className = 'panetitle';
  title.title = 'Ativar esta aba para controles e console';
  title.textContent = tab.name;
  title.onclick = () => { active = tab.id; render(); };
  const body = document.createElement('div');
  body.className = 'panecontent';
  header.appendChild(title); pane.append(header, body); $('browserarea').appendChild(pane);
  panes.set(tab.id, pane); paneBodies.set(tab.id, body);
  return pane;
}
function showPaneMessage(tab, heading, message, buttonLabel = '', action = null) {
  const body = paneBodies.get(tab.id);
  if (!body || views.has(tab.id)) return;
  body.replaceChildren();
  const card = document.createElement('div'); card.className = 'pane-message';
  const title = document.createElement('strong'); title.textContent = heading;
  const description = document.createElement('span'); description.textContent = message;
  card.append(title, description);
  if (buttonLabel && action) {
    const button = document.createElement('button'); button.className = 'primary'; button.textContent = buttonLabel; button.onclick = action; card.append(button);
  }
  body.appendChild(card);
}
function makeView(tab) {
  const pane = panes.get(tab.id) || makePane(tab);
  const body = paneBodies.get(tab.id);
  const title = pane.querySelector('.panetitle');
  const view = document.createElement('webview');
  view.className = 'gameview'; view.setAttribute('partition', tab.partition || ('persist:idledeck-' + tab.id));
  view.setAttribute('allowpopups', '');
  view.addEventListener('dom-ready', () => { try { view.setZoomFactor(tab.zoom || 1); } catch (error) { output('Não foi possível aplicar o zoom: ' + error.message, true); } });
  view.addEventListener('focus', () => { if (active !== tab.id) { active = tab.id; render(); } });
  view.src = tab.url;
  view.addEventListener('page-title-updated', e => { tab.name = e.title || tab.name; title.textContent = tab.name; persist(); drawTabs(); });
  view.addEventListener('did-navigate', e => { tab.url = e.url; persist(); if (active === tab.id) setAddressValue(e.url); if (/accounts[.]google[.]com/i.test(e.url)) output('O Google bloqueia o login dentro de navegador integrado. Use Navegador comum e continue o login no Chrome/Edge.', true); });
  view.addEventListener('did-navigate-in-page', e => { tab.url = e.url; persist(); if (active === tab.id) setAddressValue(e.url); });
  view.addEventListener('console-message', e => { if (active === tab.id) output('[página] ' + e.message, e.level >= 2); });
  view.addEventListener('did-fail-load', e => { if (active === tab.id && e.errorCode !== -3) output('Falha ao carregar: ' + e.errorDescription, true); });
  body.replaceChildren(view);
  views.set(tab.id, view); return view;
}
function drawTabs() {
  const host = $('tabs'); host.replaceChildren();
  for (const tab of tabs) {
    const button = document.createElement('div'); button.className = 'tab' + (tab.id === active ? ' active' : '');
    const title = document.createElement('span'); title.className = 'tabname'; title.textContent = tab.name;
    const close = document.createElement('span'); close.className = 'tabx'; close.title = 'Fechar'; close.textContent = '×';
    button.append(title, close);
    button.onclick = e => { if (e.target === close) closeTab(tab.id); else { active = tab.id; render(); } };
    host.appendChild(button);
  }
}
function render() {
  const known = new Set(tabs.map(t => t.id));
  for (const [id] of panes) if (!known.has(id)) {
    views.get(id)?.remove(); panes.get(id)?.remove();
    views.delete(id); panes.delete(id); paneBodies.delete(id);
  }
  const activeIndex = tabs.findIndex(tab => tab.id === active);
  const ordered = activeIndex < 0 ? tabs : tabs.slice(activeIndex).concat(tabs.slice(0, activeIndex));
  const visible = ordered.slice(0, layoutCount);
  const visibleIds = new Set(visible.map(tab => tab.id));
  for (const tab of tabs) {
    if (!panes.has(tab.id)) makePane(tab);
    if (!tab.url) {
      const oldView = views.get(tab.id);
      if (oldView) { oldView.remove(); views.delete(tab.id); }
      showPaneMessage(tab, 'Nova aba', 'Abra um jogo por este endereço.', 'Usar esta aba', () => { active = tab.id; render(); $('address').focus(); });
    } else if (economyMode && !visibleIds.has(tab.id)) {
      const oldView = views.get(tab.id);
      if (oldView) { oldView.remove(); views.delete(tab.id); }
      showPaneMessage(tab, 'Modo econômico', 'Esta aba será recarregada quando entrar na grade. O jogo pode pausar enquanto isso.');
    } else if (!views.has(tab.id)) {
      makeView(tab);
    }
  }
  for (const [id, pane] of panes) {
    pane.classList.toggle('visible', visibleIds.has(id));
    pane.classList.toggle('active', id === active);
  }
  const columns = layoutMode === 'row' ? Math.max(1, visible.length) : visible.length <= 2 ? Math.max(1, visible.length) : visible.length <= 4 ? 2 : 3;
  $('browserarea').style.setProperty('--grid-columns', String(columns));
  $('browserarea').style.setProperty('--grid-rows', String(Math.max(1, Math.ceil(visible.length / columns))));
  drawTabs();
  const tab = current();
  $('address').value = tab?.url || ''; $('script').value = tab?.code || '';
  $('context').textContent = tab?.url || 'Aguardando jogo';
  $('back').disabled = !views.has(active); $('forward').disabled = !views.has(active);
  $('layoutCount').value = String(layoutCount); $('layoutMode').value = layoutMode;
  $('economyMode').classList.toggle('selected', economyMode);
  $('economyMode').setAttribute('aria-pressed', String(economyMode));
  $('cleanToggle').textContent = cleanMode ? '▣ Sair tela limpa' : '▣ Tela limpa';
  document.body.classList.toggle('clean-mode', cleanMode);
  $('exitClean').classList.toggle('hide', !cleanMode);
  $('zoomLabel').textContent = Math.round((tab?.zoom || 1) * 100) + '%';
  $('zoomOut').disabled = !views.has(active); $('zoomIn').disabled = !views.has(active); $('zoomReset').disabled = !views.has(active);
  persist();
}
function newTab() { const id = crypto.randomUUID(); const tab = { id, name: 'Nova aba', url: '', code: '', partition: 'persist:idledeck-' + id }; tabs.push(tab); active = tab.id; render(); }
function closeTab(id) {
  if (tabs.length === 1) { tabs = [{ id: crypto.randomUUID(), name: 'Nova aba', url: '', code: '' }]; active = tabs[0].id; }
  else { tabs = tabs.filter(t => t.id !== id); if (active === id) active = tabs[Math.max(0, tabs.length - 1)].id; }
  render();
}
function normaliseUrl(text) {
  let value = text.trim(); if (!value) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = 'https://' + value;
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}
function navigate() {
  const value = normaliseUrl($('address').value); if (value === null) { output('URL inválida. Use um endereço http:// ou https://.', true); return; }
  if (!value) return; const tab = current(); tab.url = value;
  if (tab.name === 'Nova aba') tab.name = new URL(value).hostname;
  const existingView = views.get(tab.id);
  if (existingView) existingView.src = value;
  render();
}
$('newtab').onclick = newTab; $('go').onclick = navigate;
$('layoutCount').addEventListener('change', () => { layoutCount = Math.max(1, Math.min(6, Number($('layoutCount').value) || 1)); render(); });
$('layoutMode').addEventListener('change', () => { layoutMode = $('layoutMode').value === 'row' ? 'row' : 'grid'; render(); });
$('economyMode').onclick = () => {
  economyMode = !economyMode;
  if (economyMode) output('Modo econômico: abas fora da grade são descarregadas e recarregadas quando selecionadas. O progresso local do jogo pode pausar.');
  else output('Modo econômico desligado: todas as abas abertas permanecem carregadas.');
  render();
};
$('cleanToggle').onclick = () => { cleanMode = !cleanMode; render(); };
$('exitClean').onclick = () => { cleanMode = false; render(); };
function changeZoom(delta) {
  const tab = current(), view = views.get(active);
  if (!tab || !view) return;
  tab.zoom = Math.max(0.5, Math.min(2, Math.round(((tab.zoom || 1) + delta) * 10) / 10));
  try { view.setZoomFactor(tab.zoom); }
  catch (error) { output('Não foi possível alterar o zoom: ' + error.message, true); return; }
  $('zoomLabel').textContent = Math.round(tab.zoom * 100) + '%';
  persist();
}
$('zoomOut').onclick = () => changeZoom(-0.1);
$('zoomIn').onclick = () => changeZoom(0.1);
$('zoomReset').onclick = () => { const tab = current(); if (tab) { tab.zoom = 1; changeZoom(0); } };
$('openExternal').onclick = async () => {
  const tab = current();
  if (!tab?.url) { output('Abra um jogo antes de usar o navegador comum.', true); return; }
  const result = await window.idledeck.openExternal(tab.url);
  if (result.ok) output('Jogo aberto no navegador padrão. A sessão desse navegador é independente das abas do IdleDeck.');
  else output(result.message, true);
};
let updateReady = false;
let updateTimeout;
let updateReset;
function setUpdateButton(label, title = '') {
  $('checkUpdates').textContent = label;
  $('checkUpdates').title = title || label;
}
function resetUpdateButton(delay = 5000) {
  clearTimeout(updateReset);
  updateReset = setTimeout(() => {
    if (!updateReady) { setUpdateButton('⟳ Atualizações', 'Verificar atualizações'); $('checkUpdates').disabled = false; }
  }, delay);
}
async function checkUpdates() {
  if (updateReady) {
    $('checkUpdates').disabled = true;
    setUpdateButton('Reiniciando…', 'Fechando o IdleDeck para aplicar a atualização');
    output('Aplicando atualização e reiniciando o IdleDeck…');
    window.idledeck.installUpdate();
    return;
  }
  $('checkUpdates').disabled = true;
  setUpdateButton('Verificando…', 'Consultando GitHub Releases');
  output('Verificando atualizações…');
  clearTimeout(updateTimeout);
  updateTimeout = setTimeout(() => {
    $('checkUpdates').disabled = false;
    setUpdateButton('Tentar novamente', 'A verificação demorou mais que o esperado');
  }, 45000);
  let result;
  try { result = await window.idledeck.checkUpdates(); }
  catch (error) { result = { status: 'error', message: error?.message || String(error) }; }
  if (result.status === 'unconfigured') {
    clearTimeout(updateTimeout); $('checkUpdates').disabled = false;
    setUpdateButton('Sem configuração', 'O repositório de atualizações não está configurado');
    output('A verificação de atualizações funciona na versão instalada do IdleDeck.', true); resetUpdateButton();
  } else if (result.status === 'error') {
    clearTimeout(updateTimeout); $('checkUpdates').disabled = false;
    setUpdateButton('Falha ao verificar', result.message || 'Falha na verificação');
    output('Falha na atualização: ' + (result.message || 'Erro desconhecido'), true); resetUpdateButton();
  }
}
$('checkUpdates').onclick = checkUpdates;
window.idledeck.onUpdateStatus(data => {
  if (data.status === 'checking') return;
  if (data.status === 'available') {
    clearTimeout(updateTimeout); updateReady = false;
    setUpdateButton('Baixando ' + data.version + '…', 'Nova versão encontrada');
    output('Nova versão ' + data.version + ' encontrada; baixando…');
  }
  else if (data.status === 'downloading') {
    setUpdateButton('Baixando ' + data.percent + '%', 'Download da atualização');
  }
  else if (data.status === 'downloaded') {
    clearTimeout(updateTimeout); updateReady = false; $('checkUpdates').disabled = true;
    setUpdateButton('Aplicando ' + data.version + '…', 'O IdleDeck vai reiniciar automaticamente para concluir a atualização');
    output('Download concluído. O IdleDeck vai reiniciar e aplicar a versão ' + data.version + ' automaticamente.');
  } else if (data.status === 'current') {
    clearTimeout(updateTimeout); updateReady = false; $('checkUpdates').disabled = false;
    setUpdateButton('Atualizado ' + data.version, 'Você já está na versão mais recente');
    output('IdleDeck já está atualizado (' + data.version + ').'); resetUpdateButton();
  } else if (data.status === 'error') {
    clearTimeout(updateTimeout); updateReady = false; $('checkUpdates').disabled = false;
    setUpdateButton('Falha ao verificar', data.message || 'Falha na atualização');
    output('Falha na atualização: ' + (data.message || 'Erro desconhecido'), true); resetUpdateButton();
  }
});
window.idledeck.onPerformanceMetrics(data => {
  $('metrics').textContent = 'RAM ' + data.memoryMb + ' MB · CPU ' + Number(data.cpuPercent).toFixed(1) + '%';
  $('metrics').title = 'Soma da memória dos processos do IdleDeck; CPU normalizada pelo total de núcleos.';
});
$('address').addEventListener('keydown', e => { if (e.key === 'Enter') navigate(); });
$('back').onclick = () => views.get(active)?.goBack(); $('forward').onclick = () => views.get(active)?.goForward(); $('reload').onclick = () => views.get(active)?.reload();
$('script').addEventListener('input', () => { const tab = current(); if (tab) { tab.code = $('script').value; persist(); } });
$('save').onclick = () => { const tab = current(); if (tab) { tab.code = $('script').value; persist(); output('Código salvo para esta aba.'); } };
function normaliseScript(code) {
  const source = code.trim();
  // Aceita a função async sem parênteses de abertura, mas com o fechamento de IIFE: async () => { ... })();
  if (/^async\s*\(\s*\)\s*=>\s*\{/.test(source) && /\}\s*\)\s*\(\s*\)\s*;?$/.test(source)) {
    return source.replace(/\}\s*\)\s*\(\s*\)\s*;?$/, '}');
  }
  return source;
}
$('run').onclick = async () => {
  const view = views.get(active), code = $('script').value;
  if (!view) { output('Abra um jogo antes de executar código.', true); return; }
  if (!code.trim()) { output('Cole um código JavaScript primeiro.', true); return; }
  try {
    const source = normaliseScript(code);
    const task = `(async()=>{const src=${JSON.stringify(source)};let value;try{value=(0,eval)('('+src+')')}catch(e){const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;return await new AsyncFunction(src)()}if(typeof value==='function')return await value();return await value})()`;
    const result = await view.executeJavaScript(task);
    output(result === undefined ? 'Executado.' : (typeof result === 'string' ? result : JSON.stringify(result)));
  } catch (error) {
    const message = error?.message || String(error);
    output(/SyntaxError|Unexpected token|Invalid or unexpected token/i.test(message)
      ? 'Erro de sintaxe no código: ' + message
      : 'Falha ao executar código: ' + message, true);
  }
};
$('clear').onclick = () => $('output').replaceChildren();
$('collapse').onclick = () => { $('bottom').classList.toggle('closed'); $('collapse').textContent = $('bottom').classList.contains('closed') ? 'Mostrar' : 'Ocultar'; };
$('toggleConsole').onclick = () => $('bottom').classList.toggle('closed');
render();




