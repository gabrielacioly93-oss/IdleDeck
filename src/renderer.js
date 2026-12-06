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
tabs.forEach((tab, index) => { if (!tab.partition) tab.partition = index === 0 ? 'persist:idledeck' : 'persist:idledeck-' + tab.id; });
let active = saved?.active || tabs[0].id;
const views = new Map();
const $ = id => document.getElementById(id);
function persist() { localStorage.setItem(STORAGE, JSON.stringify({ tabs, active })); }
function current() { return tabs.find(t => t.id === active); }
function output(message, error = false) {
  const line = document.createElement('div');
  if (error) line.className = 'error';
  line.textContent = '[' + new Date().toLocaleTimeString() + '] ' + message;
  $('output').appendChild(line); $('output').scrollTop = $('output').scrollHeight;
}
function setAddressValue(value) { if (active) $('address').value = value || ''; }
function makeView(tab) {
  const view = document.createElement('webview');
  view.className = 'gameview'; view.setAttribute('partition', tab.partition || ('persist:idledeck-' + tab.id));
  view.setAttribute('allowpopups', ''); view.src = tab.url;
  view.addEventListener('page-title-updated', e => { tab.name = e.title || tab.name; persist(); drawTabs(); });
  view.addEventListener('did-navigate', e => { tab.url = e.url; persist(); if (active === tab.id) setAddressValue(e.url); if (/accounts[.]google[.]com/i.test(e.url)) output('O Google bloqueia o login dentro de navegador integrado. Use Navegador comum e continue o login no Chrome/Edge.', true); });
  view.addEventListener('did-navigate-in-page', e => { tab.url = e.url; persist(); if (active === tab.id) setAddressValue(e.url); });
  view.addEventListener('console-message', e => { if (active === tab.id) output('[página] ' + e.message, e.level >= 2); });
  view.addEventListener('did-fail-load', e => { if (active === tab.id && e.errorCode !== -3) output('Falha ao carregar: ' + e.errorDescription, true); });
  $('browserarea').appendChild(view); views.set(tab.id, view); return view;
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
  for (const [id, view] of views) if (!known.has(id)) { view.remove(); views.delete(id); }
  for (const tab of tabs) if (tab.url && !views.has(tab.id)) makeView(tab);
  for (const [id, view] of views) view.style.display = id === active ? 'flex' : 'none';
  drawTabs();
  const tab = current(); $('welcome').classList.toggle('hide', !!tab?.url);
  $('address').value = tab?.url || ''; $('script').value = tab?.code || '';
  $('context').textContent = tab?.url || 'Aguardando jogo';
  $('back').disabled = !views.has(active); $('forward').disabled = !views.has(active);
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
  render();
}
$('newtab').onclick = newTab; $('go').onclick = navigate;
$('openExternal').onclick = async () => {
  const tab = current();
  if (!tab?.url) { output('Abra um jogo antes de usar o navegador comum.', true); return; }
  const result = await window.idledeck.openExternal(tab.url);
  if (result.ok) output('Jogo aberto no navegador padrão. A sessão desse navegador é independente das abas do IdleDeck.');
  else output(result.message, true);
};
$('checkUpdates').onclick = async () => {
  output('Verificando atualizações…');
  const result = await window.idledeck.checkUpdates();
  if (result.status === 'unconfigured') output('Atualizações aguardam a publicação do projeto no GitHub.');
};
window.idledeck.onUpdateStatus(data => {
  if (data.status === 'checking') return;
  if (data.status === 'available') output('Nova versão ' + data.version + ' encontrada; baixando…');
  else if (data.status === 'downloading') output('Baixando atualização: ' + data.percent + '%');
  else if (data.status === 'downloaded') {
    output('Versão ' + data.version + ' pronta. Clique em Instalar atualização.');
    $('checkUpdates').textContent = 'Instalar atualização';
    $('checkUpdates').onclick = () => window.idledeck.installUpdate();
  } else if (data.status === 'current') output('IdleDeck já está atualizado (' + data.version + ').');
  else if (data.status === 'error') output('Falha na atualização: ' + data.message, true);
});$('address').addEventListener('keydown', e => { if (e.key === 'Enter') navigate(); });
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




