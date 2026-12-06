# IdleDeck para Windows

App desktop com navegador Chromium integrado, abas e console JavaScript independente por aba. Cada aba tem cookies próprios, para manter logins diferentes. O código fornecido vem na primeira aba e só executa quando você clicar em **Executar**.

## Abas, zoom e desempenho

Escolha de 1 a 6 abas e organize em grade (2×2 ou 3×2) ou em uma linha. A aba ativa aparece junto das próximas. O modo tela limpa oculta as barras do IdleDeck. O modo Economia descarrega páginas fora da grade para reduzir o uso de recursos; jogos que dependem de temporizadores locais podem pausar enquanto estiverem descarregados. Os controles de zoom alteram a escala da página do jogo. O indicador superior soma a memória dos processos do IdleDeck e mostra a CPU normalizada pelo número de núcleos do computador.

Cada painel tem controles para tela cheia e **Interface e indicadores**. Use o seletor visual para ocultar elementos do jogo nessa conta. O indicador de pokébolas soma os números dos elementos `.cap-chip` por padrão; é possível escolher outro seletor. Para XP/hunt, selecione o elemento que mostra o XP. O relógio começa no primeiro ganho de XP detectado e pode ser zerado nas configurações do painel.

## Instalador

Baixe a versão mais recente em [GitHub Releases](https://github.com/gabrielacioly93-oss/IdleDeck/releases/latest).

## Console de código

O console executa JavaScript no contexto da página selecionada e aceita funções assíncronas (`async () => { ... }`) e IIFEs (`(async () => { ... })();`). Também normaliza o fechamento `})();` quando o código começa diretamente com `async () => {`, formato comum ao copiar scripts.

## Contas e login Google

Google bloqueia autenticação iniciada dentro de navegadores integrados. Para uma conta conectada com Google, o botão **Navegador comum** abre o jogo no Chrome/Edge padrão; essa sessão externa não é compartilhada com as abas do IdleDeck. Contas autenticadas com usuário e senha podem usar as abas separadas do app.

## Atualizações automáticas

O app consulta os GitHub Releases de `gabrielacioly93-oss/IdleDeck`. Ao encontrar uma nova versão, baixa o pacote em segundo plano e reinicia o app para aplicar; não é preciso baixar e abrir o instalador manualmente.

Para publicar uma versão: mantenha este projeto no repositório indicado, atualize `version` em `package.json`, crie uma tag `v<versão>` e envie a tag. O workflow `.github/workflows/release.yml` cria o instalador e publica os arquivos de atualização. O app só encontrará updates depois que o repositório e pelo menos um release existirem.

## Desenvolver localmente

```powershell
npm ci
npm start
npm run dist
```

Use apenas scripts em que confia. Código executado na página pode interagir com a sessão e os dados que o próprio site expõe.

