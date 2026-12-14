# Prumo

**Suas finanças no rumo.** App de finanças pessoais que roda direto no navegador, no celular ou no computador. Ele nasceu de uma planilha de controle financeiro e mostra, todo dia, quanto você tem, quanto pode gastar sem deixar o saldo negativo e o que vem pela frente.

## O que ele faz

- **Hoje**: saldo do dia (como começou, contas, gastos), quanto dá para gastar hoje sem o saldo ficar negativo nos próximos 45 dias e as próximas contas.
- **Mês**: o dia a dia com entradas, saídas e saldo, gráfico do saldo, gastos por categoria e busca de lançamentos.
- **A pagar**: cartões (fatura fechada e aberta, parcelas, limite, previsão das próximas faturas), contas fixas, assinaturas e receitas.
- **Caixinhas**: metas com prazo, reserva de emergência, poupança e investimentos, com sugestão de quanto guardar por mês e linha do tempo. O que você não guarda num mês é redistribuído nos meses seguintes.
- **Dicas**: gastos acima do normal, assinaturas e quanto cada corte adianta suas metas, e a revisão do mês anterior.
- **Resumo**: patrimônio, evolução mês a mês, dívidas (quem te deve e quem você deve) e visão anual em tabela.
- **Ajustes**: backup, várias contas (por exemplo Itaú e Nubank), regras do dia a dia, categorias com cores e limites por categoria.
- Também tem simulador "Posso comprar?", importação de extrato OFX, modo escuro e instalação como app no celular.

## Conta e privacidade

- Cada pessoa entra com **Google** ou com **e-mail e senha**, e os dados ficam salvos na conta: o que você lança no celular aparece no computador.
- **Criptografia no aparelho:** antes de sair do aparelho, os dados são trancados com a **senha dos dados**, que é diferente da senha de login. No servidor (Supabase) fica só texto embaralhado: ninguém, nem a dona do projeto, consegue ler sem essa senha.
- **Código de recuperação:** na criação da conta, o app mostra um código. Se a pessoa esquecer a senha dos dados, recupera tudo com ele. **Sem a senha e sem o código, os dados não podem ser recuperados.**
- **Funciona sem internet:** tudo é salvo primeiro no aparelho (também criptografado) e enviado quando a conexão volta. Se a pessoa mexer em dois aparelhos ao mesmo tempo, as mudanças são juntadas item a item.
- **Backup em arquivo** (Ajustes): uma cópia extra em `.json`, sem criptografia.
- **Apagar conta:** em Ajustes, apaga a conta e todos os dados.

Para configurar o Supabase (banco de dados, endereços do site e login com Google), siga o [CONFIGURAR-SUPABASE.md](CONFIGURAR-SUPABASE.md).

## Como publicar no GitHub Pages

1. No repositório, vá em **Settings → Pages**.
2. Em **Build and deployment**, escolha **Deploy from a branch**.
3. Selecione a branch **main** e a pasta **/(root)**. Clique em **Save**.
4. Depois de 1 ou 2 minutos, o site fica disponível em `https://herissacs.github.io/prumo/`.

O GitHub Pages é gratuito para repositórios **públicos**. Em repositório privado, ele precisa de um plano pago do GitHub. Deixar o repositório público mostra só o **código**; os dados de cada pessoa continuam no navegador dela.

## Como instalar no celular

- **Android (Chrome)**: abra o site e toque em **Instalar app** no topo, ou no menu ⋮ → **Adicionar à tela inicial**.
- **iPhone (Safari)**: toque em **Compartilhar** → **Adicionar à Tela de Início**.

Instalado, ele abre como um app e funciona até sem internet.

## Como rodar no computador

Rode um servidor local na pasta do projeto (o login e a criptografia não funcionam abrindo o arquivo direto):

```bash
python3 -m http.server 8000
```

e abra `http://localhost:8000`.

O site publicado fica em **https://herissacs.github.io/prumo/** (depois de ligar o GitHub Pages).

## Estrutura do projeto

Não tem etapa de build: são arquivos HTML, CSS e JavaScript puros. Os scripts são carregados em ordem no `index.html`, e cada um usa funções dos anteriores.

| Arquivo | O que tem |
|---|---|
| `index.html` | A estrutura da página (topo, abas, botão +) |
| `css/estilo.css` | Todo o visual. As cores principais ficam nas variáveis do início |
| `js/vendor/supabase.js` | Biblioteca oficial do Supabase (versão 2.119.2), guardada no projeto para funcionar offline |
| `js/cripto.js` | Criptografia no aparelho: senha dos dados, código de recuperação, chave guardada no aparelho |
| `js/nuvem.js` | Login, telas de entrada, sincronização com o Supabase e as opções da conta |
| `js/utilitarios.js` | Formatação de valores e datas, categorias padrão, contas e o estado `S` |
| `js/armazenamento.js` | Funções que mudam os dados (criar, editar, excluir) e o backup em arquivo |
| `js/calculos.js` | O motor: saldos dia a dia, faturas, resumo do mês, "pode gastar hoje" |
| `js/formularios.js` | Janelas e formulários (lançamento, fixos, cartões, conferir saldo) |
| `js/telas.js` | Telas Hoje, Mês, A pagar e Dicas |
| `js/caixinhas.js` | Caixinhas, linha do tempo das metas e tela de Ajustes |
| `js/dividas.js` | Dívidas |
| `js/busca-e-graficos.js` | Gráfico por categoria e busca |
| `js/importar-ofx.js` | Importação de extrato OFX |
| `js/revisao.js` | Revisão do mês |
| `js/tema.js` | Modo claro e escuro |
| `js/resumo.js` | Patrimônio, visão anual, contas e categorias |
| `js/simulador.js` | Simulador "Posso comprar?" |
| `js/app.js` | Navegação, cliques e inicialização |
| `sw.js` | Faz o app abrir offline. **Aumente a `VERSAO` sempre que mudar algum arquivo** |
| `manifest.webmanifest` e `icones/` | Nome, cores e ícones do app instalado |
| `supabase/configurar.sql` | Cria a tabela dos cofres e as regras de segurança no Supabase |

## Próximos passos (ideias)

- **Análise com IA** das finanças, usando a API do Claude por meio de um servidor próprio.
