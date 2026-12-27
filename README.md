# ScoreBench

[![Tests](https://github.com/franboisefran/scorebench/actions/workflows/tests.yml/badge.svg)](https://github.com/franboisefran/scorebench/actions/workflows/tests.yml)
[![Lint](https://github.com/franboisefran/scorebench/actions/workflows/lint.yml/badge.svg)](https://github.com/franboisefran/scorebench/actions/workflows/lint.yml)

Plataforma full-stack de **gestão de desafios técnicos, homologação com recursos auditáveis, avaliação cega por banca especializada, motor de fórmulas determinístico e emissão de certificados PDF verificáveis**, construída com estética neo-brutalista.

---

## Principais funcionalidades

- **Gestão de usuários, papéis e convites (`ADMIN`, `EVALUATOR`, `CANDIDATE`):** controle de acesso centralizado em Laravel Policies, criação de contas com gerador de senha e checklist de requisitos, exclusão segura com travas de integridade, convites dedicados para banca e candidatos (com preview e revogação) e inscrição em um clique antes do envio;
- **Ciclo de vida e governança de desafios:** fluxo controlado entre `DRAFT`, `OPEN`, `EVALUATING` e `CLOSED`, com critérios configuráveis, encerramento antecipado protegido, retenção via soft-delete e **retificações públicas de edital** com auto-diff e notificações por e-mail e in-app;
- **Homologação, recursos e trilha de auditoria:** indeferimento em 3 níveis (com opção de recurso e reenvio dentro de prazo), trava de homologações aprovadas, reversão auditada e histórico completo de eventos (`homologation_events`);
- **Avaliação cega (*Blind Review*):** ocultação automática da identidade do candidato para avaliadores, formato restrito a pacote `.zip` com nome anonimizado (`submissao-{id}.zip`) e alertas preventivos contra vazamento de identidade na entrega;
- **Motor de fórmulas dinâmicas (`FormulaEngine`):** parsing e cálculo seguro de expressões matemáticas customizáveis por critério (ex.: `(arquitetura * 0.5) + (testes * 0.35) + (doc * 0.15)`);
- **Alocação balanceada e ranking determinístico (`EvaluatorAllocator` & `RankingCalculator`):** distribuição automática de submissões homologadas entre a banca, consolidação de notas finais, desempates consistentes e exportação de **relatórios PDF**;
- **Certificados PDF verificáveis (`DomPDF`):** geração em A4 paisagem diferenciando automaticamente **Premiação (1º Ouro, 2º Prata, 3º Bronze)** e **Participação**, com validação pública em `/certificates/verify` e `/certificates/{code}` via código determinístico assinado com HMAC-SHA256 (`SB-YYYY-XXXX-HASH`);
- **Proteção e confiabilidade:** rate limiting dedicado nas rotas sensíveis (`submissions`, `pdf-exports`, `invitations`, `certificate-verify` e autenticação) e suíte automatizada de testes e lint em CI

---

## Stack

| Camada | Tecnologias |
| :--- | :--- |
| **Back-end** | PHP 8.4 (`^8.2`), Laravel 13, Inertia.js v3, Ziggy, DomPDF (`barryvdh/laravel-dompdf`) |
| **Front-end** | React 19, TypeScript 5.9, Tailwind CSS v4, Radix UI, Lucide Icons, Vite 8 |
| **Banco de dados** | PostgreSQL 16 (Docker) / SQLite `:memory:` (suíte de testes) |
| **Infra & Ferramentas** | Docker Compose, Mailpit (SMTP local), Pest 5, Laravel Pint, ESLint 9, Prettier, GitHub Actions |

---

## Capturas de tela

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

## Rodando localmente com Docker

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

5. **Acesse os serviços:**
   - **Aplicação web:** `http://localhost:8000`
   - **Validação pública de certificados:** `http://localhost:8000/certificates/verify`
   - **Mailpit (e-mails de convite e notificações):** `http://localhost:8025`

---

## Testes e qualidade de código

```bash
# Testes de feature e unidade (Pest)
docker compose exec app php artisan test

# Formatação e lint (PHP + TypeScript/React)
docker compose exec app ./vendor/bin/pint --test
docker compose exec app npx tsc --noEmit
docker compose exec app npx eslint .
```