# IdleDeck para Windows

App desktop com navegador Chromium integrado, abas e console JavaScript independente por aba. Cada aba tem cookies próprios, para manter logins diferentes. O código fornecido vem na primeira aba e só executa quando você clicar em **Executar**.

## Instalador

Baixe a versão mais recente em [GitHub Releases](https://github.com/gabrielacioly93-oss/IdleDeck/releases/latest).

## Console de código

O console executa JavaScript no contexto da página selecionada e aceita funções assíncronas (`async () => { ... }`) e IIFEs (`(async () => { ... })();`). Também normaliza o fechamento `})();` quando o código começa diretamente com `async () => {`, formato comum ao copiar scripts.

## Contas e login Google

Google bloqueia autenticação iniciada dentro de navegadores integrados. Para uma conta conectada com Google, o botão **Navegador comum** abre o jogo no Chrome/Edge padrão; essa sessão externa não é compartilhada com as abas do IdleDeck. Contas autenticadas com usuário e senha podem usar as abas separadas do app.

## Atualizações automáticas

O app consulta os GitHub Releases de `gabrielacioly93-oss/IdleDeck`. Ao encontrar nova versão, baixa o instalador e oferece **Instalar atualização**.

Para publicar uma versão: mantenha este projeto no repositório indicado, atualize `version` em `package.json`, crie uma tag `v<versão>` e envie a tag. O workflow `.github/workflows/release.yml` cria o instalador e publica os arquivos de atualização. O app só encontrará updates depois que o repositório e pelo menos um release existirem.

## Desenvolver localmente

```powershell
npm ci
npm start
npm run dist
```

Use apenas scripts em que confia. Código executado na página pode interagir com a sessão e os dados que o próprio site expõe.

