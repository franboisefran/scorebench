# ScoreBench

[![Tests](https://github.com/franboisefran/scorebench/actions/workflows/tests.yml/badge.svg)](https://github.com/franboisefran/scorebench/actions/workflows/tests.yml)
[![Lint](https://github.com/franboisefran/scorebench/actions/workflows/lint.yml/badge.svg)](https://github.com/franboisefran/scorebench/actions/workflows/lint.yml)

Plataforma full-stack de **avaliação técnica, motor de fórmulas customizáveis, ranking determinístico e emissão de certificados PDF verificáveis**, construída com estética neo-brutalista.

---

## Principais funcionalidades

- **Gestão de papéis e permissões (`ADMIN`, `EVALUATOR`, `CANDIDATE`):** controle de acesso centralizado em Laravel Policies para criação de desafios, submissões, avaliações e download de certificados.
- **Ciclo de vida de desafios:** fluxo controlado entre `DRAFT`, `OPEN`, `EVALUATING` e `CLOSED`, com critérios configuráveis, regras e anexos.
- **Motor de fórmulas dinâmicas (`FormulaEngine`):** parsing e cálculo seguro de expressões matemáticas por critério (ex.: `(criterion_1 * 0.6) + (criterion_2 * 0.4)`).
- **Alocação de avaliadores (`EvaluatorAllocator`):** distribuição automática e balanceada de submissões entre o pool de avaliadores do desafio.
- **Ranking determinístico (`RankingCalculator`):** consolidação de notas finais, desempates consistentes e classificação oficial.
- **Certificados PDF neo-brutalistas (`DomPDF`):** geração em A4 paisagem com distinção automática entre **Pódio (1º, 2º e 3º lugar)** e **Participação**, protegida por policy e liberada após o encerramento do desafio.
- **Validação pública de autenticidade:** verificação aberta em `/certificates/verify` e `/certificates/{code}` usando código determinístico assinado com HMAC-SHA256 (`SB-YYYY-XXXX-HASH`), sem necessidade de login.

---

## Stack

| Camada | Tecnologias |
| :--- | :--- |
| **Back-end** | PHP 8.4 (`^8.2`), Laravel 13, Inertia.js v3, Ziggy, DomPDF (`barryvdh/laravel-dompdf`) |
| **Front-end** | React 19, TypeScript 5.9, Tailwind CSS v4, Radix UI, Lucide Icons, Vite 8 |
| **Banco de dados** | PostgreSQL 16 (Docker) / SQLite `:memory:` (suíte de testes) |
| **Qualidade & CI** | Pest 5, Laravel Pint, ESLint 9, Prettier, GitHub Actions |

---

## Capturas de tela

> Salve os prints em `docs/screenshots/` com os nomes abaixo (ou ajuste os caminhos conforme preferir).

| Dashboard / Desafios | Ranking oficial |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Ranking](docs/screenshots/ranking.png) |

| Certificado PDF | Validação pública |
| :---: | :---: |
| ![Certificado PDF](docs/screenshots/certificate-pdf.png) | ![Validação pública](docs/screenshots/certificate-verify.png) |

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