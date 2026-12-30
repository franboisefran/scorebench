<div align="center">

<img src="assets/banner.png" alt="ScoreBench Banner" width="100%" />

# 🏆 ScoreBench

*Plataforma full-stack de gestão de desafios técnicos com homologação auditável, avaliação cega (Blind Review), motor de fórmulas determinístico e certificados PDF verificáveis*

<p>
  <a href="#sobre">sobre</a> •
  <a href="#capturas">capturas</a> •
  <a href="#funcionalidades">funcionalidades</a> •
  <a href="#seguranca">segurança</a> •
  <a href="#stack">stack</a> •
  <a href="#rodar">rodar localmente</a> •
  <a href="#testes">testes</a>
</p>

<p>
  <a href="[https://github.com/franboisefran/scorebench/actions/workflows/tests.yml](https://github.com/franboisefran/scorebench/actions/workflows/tests.yml)"><img src="[https://img.shields.io/github/actions/workflow/status/franboisefran/scorebench/tests.yml?branch=main&style=for-the-badge&label=TESTS&labelColor=18181B](https://img.shields.io/github/actions/workflow/status/franboisefran/scorebench/tests.yml?branch=main&style=for-the-badge&label=TESTS&labelColor=18181B)" alt="Tests" /></a>
  <a href="[https://github.com/franboisefran/scorebench/actions/workflows/lint.yml](https://github.com/franboisefran/scorebench/actions/workflows/lint.yml)"><img src="[https://img.shields.io/github/actions/workflow/status/franboisefran/scorebench/lint.yml?branch=main&style=for-the-badge&label=LINT&labelColor=18181B](https://img.shields.io/github/actions/workflow/status/franboisefran/scorebench/lint.yml?branch=main&style=for-the-badge&label=LINT&labelColor=18181B)" alt="Lint" /></a>
  <img src="[https://img.shields.io/badge/LICENSE-MIT-FACC15?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/LICENSE-MIT-FACC15?style=for-the-badge&labelColor=18181B)" alt="MIT License" />
</p>

<p>
  <img src="[https://img.shields.io/badge/PHP-8.4-777BB4?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/PHP-8.4-777BB4?style=for-the-badge&labelColor=18181B)" alt="PHP 8.4" />
  <img src="[https://img.shields.io/badge/Laravel-13-FF2D20?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/Laravel-13-FF2D20?style=for-the-badge&labelColor=18181B)" alt="Laravel 13" />
  <img src="[https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&labelColor=18181B)" alt="React 19" />
  <img src="[https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&labelColor=18181B)" alt="TypeScript" />
  <img src="[https://img.shields.io/badge/Tailwind-v4-06B6D4?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/Tailwind-v4-06B6D4?style=for-the-badge&labelColor=18181B)" alt="Tailwind CSS v4" />
  <img src="[https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&labelColor=18181B)" alt="PostgreSQL 16" />
  <img src="[https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&labelColor=18181B](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&labelColor=18181B)" alt="Docker Compose" />
</p>

</div>

---

<a id="sobre"></a>
## 💻 Sobre o projeto

O **ScoreBench** cobre o ciclo completo de desafios e provas técnicas — da publicação do edital e composição de banca até a homologação com recursos, distribuição cega entre avaliadores, cálculo determinístico de notas, auditoria operacional e emissão de certificados PDF com validação pública

A interface adota uma estética **neo-brutalista** (bordas marcadas, sombras duras e alta legibilidade) voltada para clareza operacional em fluxos densos de triagem, avaliação e auditoria

---

<a id="capturas"></a>
## 📸 Capturas de tela

| Dashboard / Desafios | Submissões e homologação |
| :---: | :---: |
| ![Dashboard](assets/dashboard.png) | ![Submissões e homologação](assets/homologation.png) |

| Avaliação cega (Blind Review) | Ranking oficial |
| :---: | :---: |
| ![Avaliação cega](assets/evaluations.png) | ![Ranking oficial](assets/ranking.png) |

| Certificado PDF | Validação pública |
| :---: | :---: |
| ![Certificado PDF](assets/certificate-pdf.png) | ![Validação pública](assets/certificate-verify.png) |

---

<a id="funcionalidades"></a>
## 🗂️ Funcionalidades

- **Usuários, perfis, avatares e convites (`ADMIN`, `EVALUATOR`, `CANDIDATE`):** controle de acesso centralizado em Laravel Policies, perfis configuráveis (bio, headline, habilidades, links e visibilidade pública/privada), upload de avatar servido via streaming autenticado com remoção automática do storage na exclusão de conta/usuário, convites dedicados para banca e candidatos (com preview e revogação) e inscrição em um clique antes do envio;
- **Ciclo de vida e governança de desafios:** transições controladas entre `DRAFT`, `OPEN`, `EVALUATING` e `CLOSED`, critérios configuráveis, encerramento antecipado protegido, retenção via soft-delete e **retificações públicas de edital** com auto-diff e notificações por e-mail e in-app;
- **Homologação, recursos e histórico de decisões:** indeferimento em 3 níveis (com opção de recurso e reenvio dentro do prazo), trava de homologações aprovadas, reversão auditada e histórico completo em `homologation_events`;
- **Trilha unificada de auditoria (`ChallengeAuditLog`):** central administrativa por desafio em `/challenges/{slug}/audit` registrando eventos de ciclo de vida, governança, convites de banca (inclusive expirações automáticas via scheduler), homologação, recursos e alocações (automáticas e manuais), com filtros por categoria, responsável, busca textual e paginação;
- **Avaliação cega (*Blind Review*):** ocultação automática da identidade do candidato para avaliadores, entrega restrita a pacote `.zip` com nome anonimizado (`submissao-{id}.zip`), bloqueio e mascaramento de `repository_url`, `demo_url`, perfil e avatar do candidato durante avaliações ativas e alertas preventivos contra vazamento de identidade;
- **Motor de fórmulas dinâmicas (`FormulaEngine`):** parsing e cálculo seguro (Shunting-yard / RPN, sem `eval`) de expressões matemáticas customizáveis por critério (ex.: `(arquitetura * 0.5) + (testes * 0.35) + (doc * 0.15)`), com limites de tamanho, tokens, profundidade de parênteses e proteção contra divisão por zero ou overflow;
- **Alocação balanceada, ranking determinístico e exportações operacionais (`EvaluatorAllocator` & `RankingCalculator`):** distribuição automática e manual de submissões homologadas entre a banca, alerta de divergência entre notas, desempates consistentes por ordem de critérios, relatórios **PDF** e exportações **CSV** em padrão PT-BR (BOM UTF-8, separador `;`, vírgula decimal e datas `DD/MM/AAAA HH:MM:SS`) para **Inscritos**, **Submissões e Homologação**, **Matriz de Avaliações** (compatível com *Blind Review*), **Ranking consolidado** e **Trilha de Auditoria**;
- **Certificados PDF verificáveis (`DomPDF`):** geração em A4 paisagem diferenciando automaticamente **Premiação (1º Ouro, 2º Prata, 3º Bronze)** e **Participação**, com validação pública em `/certificates/verify` e `/certificates/{code}` via código assinado com HMAC-SHA256 (`SB-YYYY-XXXX-HASH`);
- **Listagens server-side com busca, filtros e paginação:** consultas paginadas no back-end em Desafios, Avaliações, Usuários, Notificações e Auditoria (`LengthAwarePaginator` + `PaginationPayload`) com sincronização via URL, contadores globais por aba e busca protegida contra vazamento de identidade em *Blind Review*;
- **Central de notificações, preferências e saúde das filas:** envios assíncronos via `ShouldQueue` + `afterCommit()` (com *retry/backoff* e worker dedicado), página `/notifications` com busca, filtros por status/categoria e limpeza em lote, controle granular de e-mails por categoria em `/settings/notifications` e painel administrativo `/queues` para monitorar jobs pendentes, inspecionar *stack traces* de `failed_jobs` e reprocessar ou descartar falhas pela interface;
- **Automações agendadas e lembretes idempotentes (`Scheduler`):** worker dedicado `scheduler` (`schedule:work`) executando expiração automática de convites vencidos (`scorebench:expire-invitations`) e lembretes em fila com controle de unicidade em `scheduled_reminder_logs` (`scorebench:send-reminders`) para prazos de submissão, janela de recursos e cobrança periódica de avaliações pendentes compatível com *Blind Review*

---

<a id="seguranca"></a>
## 🛡️ Segurança e hardening

- **Proteção contra *mass assignment*:** atributos sensíveis (`role`, `email_verified_at`, `notification_preferences`) fora de `$fillable`, atribuídos explicitamente em fluxos autorizados e seeders;
- **Cabeçalhos de segurança e CSP:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` e `Content-Security-Policy` ativa fora do ambiente local;
- **Blindagem de arquivos, PDFs e CSVs:** avatares e pacotes `.zip` armazenados em disco privado e entregues via rotas autorizadas com `nosniff`; `DomPDF` configurado com `isRemoteEnabled: false` e `isPhpEnabled: false`; exportações CSV protegidas contra *CSV Injection* (`CsvExporter`) com escape de células iniciadas por fórmulas (`=`, `+`, `-`, `@`);
- **Rate limiting e governança de rede:** limitadores dedicados em autenticação, configurações, submissões, convites, exportações PDF e verificação de certificados, além de suporte a `TRUSTED_PROXIES` configurável por ambiente;
- **Auditoria contínua no CI:** execução automatizada de `composer audit` e `npm audit --omit=dev` no workflow de lint, junto à suíte Pest (230+ testes).

---

<a id="stack"></a>
## 🔧 Stack

| Camada | Tecnologias |
| :--- | :--- |
| **Back-end** | PHP 8.4 (`^8.2`), Laravel 13, Queues & Scheduler (`database`), Inertia.js v3, Ziggy, DomPDF (`barryvdh/laravel-dompdf`) |
| **Front-end** | React 19, TypeScript 5.9, Tailwind CSS v4, Radix UI, Lucide Icons, Vite 8 |
| **Banco de dados** | PostgreSQL 16 (Docker) / SQLite `:memory:` (suíte de testes) |
| **Infra & Qualidade** | Docker Compose (`app`, `queue`, `scheduler`, `vite`, `postgres`, `mailpit`), Pest 5, Laravel Pint, ESLint 9, Prettier, GitHub Actions |

---

<a id="rodar"></a>
## 🚀 Rodando localmente com Docker

### Pré-requisitos
- Docker e Docker Compose

### Passo a passo

1. **Clone o repositório e configure o ambiente:**
   ```bash
   git clone https://github.com/franboisefran/scorebench.git
   cd scorebench
   cp .env.example .env
   ```

2. **Construa as imagens e instale as dependências PHP:**
   ```bash
   docker compose build
   docker compose run --rm app composer install
   ```

3. **Suba os containers (`postgres`, `mailpit`, `app`, `queue`, `scheduler` e `vite`):**
   ```bash
   docker compose up -d
   ```
   > O container `vite` instala automaticamente as dependências Node (`npm install`) e sobe o servidor de desenvolvimento na porta `5173`; o `queue` executa `php artisan queue:work` para processar envios assíncronos e o `scheduler` roda `php artisan schedule:work` para expiração de convites e lembretes automáticos.

4. **Gere a chave da aplicação e execute as migrações + seeder inicial (`AdminUserSeeder`):**
   ```bash
   docker compose exec app php artisan key:generate
   docker compose exec app php artisan migrate --seed
   ```
   *(Opcional: para popular cenários completos de demonstração nos 4 estágios, rode `docker compose exec app php artisan db:seed --class=DemoSeeder`.)*

5. **Acesse os serviços:**
   - **Aplicação web:** `http://localhost:8000`
   - **Validação pública de certificados:** `http://localhost:8000/certificates/verify`
   - **Mailpit (e-mails de convite e notificações):** `http://localhost:8025`
   - **Logs do worker de filas:** `docker compose logs -f queue`
   - **Logs do scheduler:** `docker compose logs -f scheduler`

---

<a id="testes"></a>
## 📊 Testes e qualidade de código

```bash
# Testes de feature e unidade (Pest)
docker compose exec app php artisan test

# Formatação, tipagem e lint (PHP + TypeScript/React)
docker compose exec app ./vendor/bin/pint --test
docker compose exec app npm run format:check
docker compose exec app npx tsc --noEmit
docker compose exec app npx eslint .

# Auditoria de vulnerabilidades em dependências
docker compose exec app composer audit
docker compose exec app npm audit --omit=dev
```

---

<a id="licenca"></a>
## 📄 Licença

Distribuído sob a licença **MIT** - consulte o arquivo [`LICENSE`](LICENSE) para mais informações

---

<p align="center">
  Feito com ☕ e bordas grossas por <a href="[https://franboisefran.github.io/thats_that_me_fran/](https://franboisefran.github.io/thats_that_me_fran/)">Fran</a> • <a href="[https://www.linkedin.com/in/francielleferrari/](https://www.linkedin.com/in/francielleferrari/)">LinkedIn</a>
</p>