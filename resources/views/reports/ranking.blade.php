<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>Ranking — {{ $challenge->title }}</title>
    <style>
        @page {
            size: a4 landscape;
            margin: 12mm;
        }

        body {
            margin: 0;
            padding: 0;
            font-family: "DejaVu Sans", sans-serif;
            color: #111111;
            font-size: 10.5px;
        }

        .header-box {
            border-top: 2px solid #111111;
            border-left: 2px solid #111111;
            border-right: 5px solid #111111;
            border-bottom: 5px solid #111111;
            background-color: #fbf8f2;
            margin-bottom: 12px;
        }

        .topbar {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2px solid #111111;
            background-color: #fcd34d;
        }

        .topbar td {
            padding: 6px 12px;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 9px;
            font-weight: bold;
            letter-spacing: 1px;
            text-transform: uppercase;
        }

        .header-body {
            padding: 10px 12px;
        }

        h1 {
            margin: 0 0 4px 0;
            font-size: 16px;
            font-weight: bold;
        }

        .meta {
            margin: 0;
            font-size: 9.5px;
            color: #333333;
            line-height: 1.5;
        }

        .code {
            display: inline-block;
            padding: 1px 5px;
            border: 1px solid #111111;
            background-color: #ffffff;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8.5px;
            font-weight: bold;
        }

        table.data {
            width: 100%;
            border-collapse: collapse;
        }

        table.data th {
            background-color: #fbf8f2;
            border: 1.5px solid #111111;
            padding: 6px 7px;
            text-align: left;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8px;
            text-transform: uppercase;
        }

        table.data td {
            border: 1px solid #111111;
            padding: 6px 7px;
            vertical-align: middle;
            font-size: 9.5px;
        }

        .num {
            text-align: right;
            font-family: "DejaVu Sans Mono", monospace;
        }

        .badge {
            display: inline-block;
            padding: 2px 6px;
            border: 1.5px solid #111111;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8px;
            font-weight: bold;
            text-transform: uppercase;
        }

        .badge-pass { background-color: #86efac; }
        .badge-fail { background-color: #fda4af; }
        .badge-warn { background-color: #fde68a; }

        .footer {
            margin-top: 14px;
            padding-top: 7px;
            border-top: 1.5px dashed #111111;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8px;
            color: #555555;
        }
    </style>
</head>
<body>
    <div class="header-box">
        <table class="topbar">
            <tr>
                <td>SCOREBENCH // CLASSIFICAÇÃO OFICIAL</td>
                <td style="text-align: right;">EMITIDO EM {{ $issuedAt }}</td>
            </tr>
        </table>
        <div class="header-body">
            <h1>{{ $challenge->title }}</h1>
            <p class="meta">
                Status: <strong>{{ $challenge->status->label() }}</strong>
                • Fórmula: <span class="code">{{ $challenge->formula }}</span>
                @if ($challenge->passing_score !== null)
                    • Nota de corte: <strong>{{ number_format($challenge->passing_score, 2, ',', '.') }}</strong>
                @endif
                @if ($isBlind)
                    • <strong>Avaliação cega ativa (identidades mascaradas)</strong>
                @endif
            </p>
        </div>
    </div>

    @if (empty($rows))
        <p>Nenhuma submissão elegível para classificação até o momento</p>
    @else
        <table class="data">
            <thead>
                <tr>
                    <th style="width: 7%;">Pos.</th>
                    <th>Submissão</th>
                    <th>Candidato</th>
                    @foreach ($challenge->criteria as $criterion)
                        <th class="num">{{ $criterion->name }}</th>
                    @endforeach
                    <th class="num" style="width: 7%;">Aval.</th>
                    <th class="num" style="width: 10%;">Nota final</th>
                    @if ($challenge->passing_score !== null)
                        <th style="width: 13%;">Resultado</th>
                    @endif
                    @if ($showDivergence)
                        <th style="width: 12%;">Divergência</th>
                    @endif
                </tr>
            </thead>
            <tbody>
                @foreach ($rows as $row)
                    <tr>
                        <td>
                            @if ($row['position'] !== null)
                                <strong>#{{ $row['position'] }}</strong>
                            @else
                                Pendente
                            @endif
                        </td>
                        <td><strong>{{ $row['submission_title'] }}</strong></td>
                        <td>{{ $row['candidate_name'] }}</td>
                        @foreach ($challenge->criteria as $criterion)
                            <td class="num">
                                {{ $row['final_score'] !== null ? number_format($row['criterion_averages'][$criterion->key] ?? 0, 2, ',', '.') : '—' }}
                            </td>
                        @endforeach
                        <td class="num">{{ $row['completed_evaluations_count'] }}</td>
                        <td class="num">
                            <strong>{{ $row['final_score'] !== null ? number_format($row['final_score'], 2, ',', '.') : '—' }}</strong>
                        </td>
                        @if ($challenge->passing_score !== null)
                            <td>
                                @if ($row['passed'] === true)
                                    <span class="badge badge-pass">Aprovado</span>
                                @elseif ($row['passed'] === false)
                                    <span class="badge badge-fail">Não classificado</span>
                                @else
                                    —
                                @endif
                            </td>
                        @endif
                        @if ($showDivergence)
                            <td>
                                @if ($row['has_divergence'])
                                    <span class="badge badge-warn">Δ {{ number_format($row['score_spread'], 2, ',', '.') }}</span>
                                @else
                                    —
                                @endif
                            </td>
                        @endif
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <div class="footer">
        Classificação determinística gerada pela plataforma ScoreBench em {{ $issuedAt }} (America/Sao_Paulo)
        Desempate: Nota final → {{ $challenge->criteria->pluck('name')->implode(' → ') }} → Data de envio
    </div>
</body>
</html>