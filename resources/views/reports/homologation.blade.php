<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>Homologação — {{ $challenge->title }}</title>
    <style>
        @page {
            size: a4 portrait;
            margin: 14mm;
        }

        body {
            margin: 0;
            padding: 0;
            font-family: "DejaVu Sans", sans-serif;
            color: #111111;
            font-size: 11px;
        }

        .header-box {
            border-top: 2px solid #111111;
            border-left: 2px solid #111111;
            border-right: 5px solid #111111;
            border-bottom: 5px solid #111111;
            background-color: #fbf8f2;
            margin-bottom: 14px;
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
            padding: 12px;
        }

        h1 {
            margin: 0 0 4px 0;
            font-size: 17px;
            font-weight: bold;
        }

        .subtitle {
            margin: 0;
            font-size: 10px;
            color: #444444;
        }

        .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }

        .summary-table td {
            width: 25%;
            border: 2px solid #111111;
            padding: 8px 10px;
            text-align: center;
            background-color: #ffffff;
        }

        .summary-label {
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8px;
            font-weight: bold;
            text-transform: uppercase;
            color: #555555;
            margin: 0 0 3px 0;
        }

        .summary-value {
            font-size: 16px;
            font-weight: bold;
            margin: 0;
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
            font-size: 8.5px;
            text-transform: uppercase;
        }

        table.data td {
            border: 1px solid #111111;
            padding: 6px 7px;
            vertical-align: top;
            font-size: 9.5px;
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

        .badge-approved { background-color: #86efac; }
        .badge-rejected { background-color: #fda4af; }
        .badge-pending { background-color: #fde68a; }

        .footer {
            margin-top: 16px;
            padding-top: 8px;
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
                <td>SCOREBENCH // RELATÓRIO DE HOMOLOGAÇÃO</td>
                <td style="text-align: right;">EMITIDO EM {{ $issuedAt }}</td>
            </tr>
        </table>
        <div class="header-body">
            <h1>{{ $challenge->title }}</h1>
            <p class="subtitle">
                Status: {{ $challenge->status->label() }}
                @if ($challenge->track)
                    • Trilha: {{ $challenge->track }}
                @endif
                • Slug: /{{ $challenge->slug }}
            </p>
        </div>
    </div>

    <table class="summary-table">
        <tr>
            <td>
                <p class="summary-label">Total</p>
                <p class="summary-value">{{ $counts['total'] }}</p>
            </td>
            <td style="background-color: #ecfdf5;">
                <p class="summary-label">Homologadas</p>
                <p class="summary-value">{{ $counts['approved'] }}</p>
            </td>
            <td style="background-color: #fff1f2;">
                <p class="summary-label">Indeferidas</p>
                <p class="summary-value">{{ $counts['rejected'] }}</p>
            </td>
            <td style="background-color: #fffbeb;">
                <p class="summary-label">Pendentes</p>
                <p class="summary-value">{{ $counts['pending'] }}</p>
            </td>
        </tr>
    </table>

    @if ($submissions->isEmpty())
        <p>Nenhuma submissão registrada para este desafio até o momento.</p>
    @else
        <table class="data">
            <thead>
                <tr>
                    <th style="width: 6%;">#</th>
                    <th style="width: 24%;">Candidato</th>
                    <th style="width: 25%;">Submissão</th>
                    <th style="width: 14%;">Enviada em</th>
                    <th style="width: 13%;">Situação</th>
                    <th style="width: 18%;">Observação</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($submissions as $index => $submission)
                    @php
                        $badgeClass = match ($submission->homologation_status->value) {
                            'approved' => 'badge-approved',
                            'rejected' => 'badge-rejected',
                            default => 'badge-pending',
                        };
                    @endphp
                    <tr>
                        <td>{{ $index + 1 }}</td>
                        <td>
                            <strong>{{ $submission->candidate->name }}</strong><br>
                            <span style="font-size: 8.5px; color: #555555;">{{ $submission->candidate->email }}</span>
                        </td>
                        <td>{{ $submission->title }}</td>
                        <td>{{ $submission->submitted_at->timezone('America/Sao_Paulo')->format('d/m/Y H:i') }}</td>
                        <td>
                            <span class="badge {{ $badgeClass }}">{{ $submission->homologation_status->label() }}</span>
                        </td>
                        <td>
                            @if ($submission->homologation_notes)
                                {{ $submission->homologation_notes }}
                            @else
                                —
                            @endif

                            @if ($submission->appealStatus()->value !== 'none')
                                <div style="margin-top: 4px; font-size: 8.5px; color: #333333;">
                                    <strong>{{ $submission->appealStatus()->label() }}</strong>
                                    @if ($submission->homologation_appeal_decision_notes)
                                        — {{ $submission->homologation_appeal_decision_notes }}
                                    @endif
                                </div>
                            @elseif ($submission->isRejected() && ! $submission->homologation_appeal_allowed)
                                <div style="margin-top: 4px; font-size: 8.5px; color: #9f1239;">
                                    <strong>Indeferimento definitivo</strong>
                                </div>
                            @endif
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <div class="footer">
        Documento gerado automaticamente pela plataforma ScoreBench em {{ $issuedAt }} (America/Sao_Paulo).
    </div>
</body>
</html>