<div align="center">

<img src="assets/banner.png" alt="ScoreBench Banner" width="100%" />

# 🏆 ScoreBench

*Plataforma full-stack de gestão de desafios técnicos com homologação auditável, avaliação cega (Blind Review), motor de fórmulas determinístico e certificados PDF verificáveis*

<p>
  <a href="#sobre">✨ sobre</a> •
  <a href="#capturas">📸 capturas</a> •
  <a href="#funcionalidades">🗂️ funcionalidades</a> •
  <a href="#stack">🔧 stack</a> •
  <a href="#rodar">🚀 rodar localmente</a> •
  <a href="#testes">🧪 testes</a>
</p>

<p>
  <a href="https://github.com/franboisefran/scorebench/actions/workflows/tests.yml"><img src="https://img.shields.io/github/actions/workflow/status/franboisefran/scorebench/tests.yml?branch=main&style=for-the-badge&label=TESTS&labelColor=18181B" alt="Tests" /></a>
  <a href="https://github.com/franboisefran/scorebench/actions/workflows/lint.yml"><img src="https://img.shields.io/github/actions/workflow/status/franboisefran/scorebench/lint.yml?branch=main&style=for-the-badge&label=LINT&labelColor=18181B" alt="Lint" /></a>
  <img src="https://img.shields.io/badge/LICENSE-MIT-FACC15?style=for-the-badge&labelColor=18181B" alt="MIT License" />
</p>

<p>
  <img src="https://img.shields.io/badge/PHP-8.4-777BB4?style=for-the-badge&labelColor=18181B" alt="PHP 8.4" />
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?style=for-the-badge&labelColor=18181B" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&labelColor=18181B" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&labelColor=18181B" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-v4-06B6D4?style=for-the-badge&labelColor=18181B" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&labelColor=18181B" alt="PostgreSQL 16" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&labelColor=18181B" alt="Docker Compose" />
</p>

</div>

---

<a id="sobre"></a>
## ✨ Sobre o projeto

O **ScoreBench** cobre o ciclo completo de desafios e provas técnicas — da publicação do edital e composição de banca até a homologação com recursos, distribuição cega entre avaliadores, cálculo determinístico de notas e emissão de certificados PDF com validação pública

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

- **Usuários, papéis e convites (`ADMIN`, `EVALUATOR`, `CANDIDATE`):** controle de acesso centralizado em Laravel Policies, criação de contas com gerador de senha e checklist de requisitos, exclusão segura com travas de integridade, convites dedicados para banca e candidatos (com preview e revogação) e inscrição em um clique antes do envio;
- **Ciclo de vida e governança de desafios:** transições controladas entre `DRAFT`, `OPEN`, `EVALUATING` e `CLOSED`, critérios configuráveis, encerramento antecipado protegido, retenção via soft-delete e **retificações públicas de edital** com auto-diff e notificações por e-mail e in-app;
- **Homologação, recursos e trilha de auditoria:** indeferimento em 3 níveis (com opção de recurso e reenvio dentro do prazo), trava de homologações aprovadas, reversão auditada e histórico completo em `homologation_events`;
- **Avaliação cega (*Blind Review*):** ocultação automática da identidade do candidato para avaliadores, entrega restrita a pacote `.zip` com nome anonimizado (`submissao-{id}.zip`) e alertas preventivos contra vazamento de identidade;
- **Motor de fórmulas dinâmicas (`FormulaEngine`):** parsing e cálculo seguro de expressões matemáticas customizáveis por critério (ex.: `(arquitetura * 0.5) + (testes * 0.35) + (doc * 0.15)`);
- **Alocação balanceada e ranking determinístico (`EvaluatorAllocator` & `RankingCalculator`):** distribuição automática de submissões homologadas entre a banca, alerta de divergência entre notas, desempates consistentes por ordem de critérios e exportação de **relatórios PDF**;
- **Certificados PDF verificáveis (`DomPDF`):** geração em A4 paisagem diferenciando automaticamente **Premiação (1º Ouro, 2º Prata, 3º Bronze)** e **Participação**, com validação pública em `/certificates/verify` e `/certificates/{code}` via código assinado com HMAC-SHA256 (`SB-YYYY-XXXX-HASH`);
- **Proteção e confiabilidade:** rate limiting dedicado nas rotas sensíveis (`submissions`, `pdf-exports`, `invitations`, `certificate-verify` e autenticação) e suíte automatizada de testes e lint em CI

---

<a id="stack"></a>
## 🔧 Stack

| Camada | Tecnologias |
| :--- | :--- |
| **Back-end** | PHP 8.4 (`^8.2`), Laravel 13, Inertia.js v3, Ziggy, DomPDF (`barryvdh/laravel-dompdf`) |
| **Front-end** | React 19, TypeScript 5.9, Tailwind CSS v4, Radix UI, Lucide Icons, Vite 8 |
| **Banco de dados** | PostgreSQL 16 (Docker) / SQLite `:memory:` (suíte de testes) |
| **Infra & Qualidade** | Docker Compose, Mailpit (SMTP local), Pest 5, Laravel Pint, ESLint 9, Prettier, GitHub Actions |

---

<a id="rodar"></a>
## 🚀 Rodando localmente com Docker

### Pré-requisitos
- Docker e Docker Compose

### Passo a passo

1. **Clone o repositório e configure o ambiente:**
   ```bash
   git clone [https://github.com/franboisefran/scorebench.git](https://github.com/franboisefran/scorebench.git)
   cd scorebench
   cp .env.example .env
   ```

2. **Construa as imagens e instale as dependências PHP:**
   ```bash
   docker compose build
   docker compose run --rm app composer install
   ```

3. **Suba os containers (`postgres`, `mailpit`, `app` e `vite`):**
   ```bash
   docker compose up -d
   ```
   > O container `vite` instala automaticamente as dependências Node (`npm install`) e sobe o servidor de desenvolvimento na porta `5173`.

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

---

<a id="testes"></a>
## 🧪 Testes e qualidade de código

```bash
# Testes de feature e unidade (Pest)
docker compose exec app php artisan test

# Formatação e lint (PHP + TypeScript/React)
docker compose exec app ./vendor/bin/pint --test
docker compose exec app npx tsc --noEmit
docker compose exec app npx eslint .
```

---

<a id="licenca"></a>
## 📄 Licença

Distribuído sob a licença **MIT**. Consulte o arquivo [`LICENSE`](LICENSE) para mais informações.

---

<p align="center">
  Feito com ☕ e bordas grossas por <a href="https://franboisefran.github.io/thats_that_me_fran/">Fran</a> • <a href="https://www.linkedin.com/in/francielleferrari/">LinkedIn</a>
</p>
