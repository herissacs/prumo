# Configurar o login do Prumo no Supabase

São quatro etapas, feitas uma vez só no painel do Supabase (e no Google, para o login com Google). Os nomes dos menus podem mudar um pouco com o tempo.

## 1. Criar o banco de dados

1. No painel do Supabase, abra o projeto **prumo**.
2. No menu da esquerda, clique em **SQL Editor**.
3. Abra o arquivo [`supabase/configurar.sql`](supabase/configurar.sql) deste repositório, copie tudo e cole no editor.
4. Clique em **Run**. Deve aparecer "Success".

Isso cria a tabela `cofres` (um por pessoa, com os dados já criptografados) e as regras que deixam cada pessoa ver só o próprio cofre.

## 2. Dizer ao Supabase onde o site está

1. Vá em **Authentication → URL Configuration**.
2. Em **Site URL**, coloque: `https://herissacs.github.io/prumo/`
3. Em **Redirect URLs**, adicione:
   - `https://herissacs.github.io/prumo/`
   - `http://localhost:8000/` (para testar no computador)
4. Salve.

Sem isso, os links de confirmação de e-mail e o login com Google não voltam para o site.

## 3. Login com e-mail e senha

Já vem ligado. Em **Authentication → Sign In / Providers → Email**, deixe **Confirm email** ligado: quem cria conta recebe um e-mail para confirmar.

O plano gratuito do Supabase manda poucos e-mails por hora. Para muitas pessoas se cadastrando ao mesmo tempo, configure um serviço de e-mail próprio em **Authentication → Emails → SMTP Settings**.

## 4. Login com Google

### No Google Cloud
1. Acesse [console.cloud.google.com](https://console.cloud.google.com) e crie um projeto chamado **Prumo**.
2. Vá em **APIs e serviços → Tela de consentimento OAuth** (ou **Google Auth Platform**) e configure:
   - Tipo: **Externo**
   - Nome do app: **Prumo**
   - E-mail de suporte: o seu
   - Escopos: os básicos (`email`, `profile`, `openid`)
3. Vá em **Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**
   - **Origens JavaScript autorizadas**: `https://herissacs.github.io`
   - **URIs de redirecionamento autorizados**: `https://hvgiipcsrofstxlhftes.supabase.co/auth/v1/callback`
4. Copie o **ID do cliente** e a **Chave secreta do cliente**.
5. Enquanto o app estiver em "Teste" no Google, só os e-mails cadastrados como **usuários de teste** conseguem entrar. Adicione os e-mails das pessoas do teste, ou publique o app.

### No Supabase
1. Vá em **Authentication → Sign In / Providers → Google**.
2. Ligue **Enable Sign in with Google**.
3. Cole o **Client ID** e o **Client Secret** do passo anterior e salve.

A chave secreta do Google fica **só no Supabase**, nunca no código do site.

## Segurança: o que é público e o que não é

| Item | Pode ficar no código? |
|---|---|
| URL do projeto (`https://hvgiipcsrofstxlhftes.supabase.co`) | Sim |
| Chave publicável (`sb_publishable_...`) | Sim, foi feita para isso |
| Chave secreta (`sb_secret_...` ou `service_role`) | **Nunca** |
| Client Secret do Google | **Nunca** (só no painel do Supabase) |

Os dados de cada pessoa são criptografados no aparelho, com a senha dos dados dela, antes de ir para o Supabase. No painel você vê que as contas existem (e-mails), mas o conteúdo dos cofres aparece embaralhado.
