<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>{{ $tier['document_title'] }} — {{ $candidateName }}</title>
    <style>
        @page {
            size: a4 landscape;
            margin: 0;
        }

        html, body {
            margin: 0;
            padding: 0;
            width: 297mm;
            height: 210mm;
            background-color: #f4efe6;
            color: #111111;
            font-family: "DejaVu Sans", sans-serif;
            overflow: hidden;
        }

        .frame {
            position: fixed;
            top: 8mm;
            left: 8mm;
            right: 10mm;
            bottom: 10mm;
            background-color: #fbf8f2;
            border-top: 2.5px solid #111111;
            border-left: 2.5px solid #111111;
            border-right: 7px solid #111111;
            border-bottom: 7px solid #111111;
        }

        .layout-table {
            width: 100%;
            border-collapse: collapse;
        }

        /* 1. Topo editorial */
        .topbar-cell {
            height: 11mm;
            background-color: #fbf8f2;
            border-bottom: 2px solid #111111;
            padding: 0 12mm;
            vertical-align: middle;
        }

        .topbar-inner {
            width: 100%;
            border-collapse: collapse;
        }

        .topbar-inner td {
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 9px;
            font-weight: bold;
            letter-spacing: 1.5px;
            text-transform: uppercase;
            color: #222222;
        }

        /* 2. Faixa de cor da premiação */
        .accent-strip-cell {
            height: 3mm;
            border-bottom: 2px solid #111111;
            font-size: 1px;
            line-height: 1px;
        }

        /* 3. Corpo centralizado com altura fixa */
        .body-cell {
            height: 152mm;
            background-color: #ffffff;
            padding: 0 18mm;
            vertical-align: middle;
            text-align: center;
        }

        .badge {
            display: inline-block;
            padding: 5px 16px;
            border-top: 2px solid #111111;
            border-left: 2px solid #111111;
            border-right: 4px solid #111111;
            border-bottom: 4px solid #111111;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 10.5px;
            font-weight: bold;
            letter-spacing: 1.2px;
            text-transform: uppercase;
        }

        .doc-title {
            margin: 12px 0 4px 0;
            font-size: 26px;
            font-weight: bold;
            letter-spacing: 2px;
            text-transform: uppercase;
            line-height: 1.1;
        }

        .doc-sub {
            margin: 0 0 18px 0;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 9.5px;
            color: #555555;
            text-transform: uppercase;
            letter-spacing: 1px;
        }

        .intro {
            margin: 0 0 6px 0;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 9.5px;
            font-weight: bold;
            color: #555555;
            text-transform: uppercase;
            letter-spacing: 1.4px;
        }

        .name-wrap {
            display: inline-block;
            padding: 2px 26px 8px 26px;
            border-bottom: 4px solid #111111;
            margin-bottom: 16px;
        }

        .candidate-name {
            margin: 0;
            font-family: "DejaVu Serif", serif;
            font-size: 30px;
            font-weight: bold;
            letter-spacing: -0.3px;
            line-height: 1.15;
            color: #111111;
        }

        .statement {
            margin: 0 auto 5px auto;
            font-size: 13px;
            line-height: 1.5;
            color: #333333;
        }

        .challenge-name {
            margin: 0 auto 22px auto;
            font-size: 19px;
            font-weight: bold;
            color: #111111;
            line-height: 1.3;
        }

        .meta-table {
            width: 88%;
            margin: 0 auto;
            border-collapse: collapse;
            border-top: 2px solid #111111;
            border-left: 2px solid #111111;
            border-right: 5px solid #111111;
            border-bottom: 5px solid #111111;
            background-color: #fbf8f2;
        }

        .meta-table td {
            padding: 10px 12px;
            border-right: 2px solid #111111;
            text-align: center;
            vertical-align: middle;
        }

        .meta-table td:last-child {
            border-right: none;
        }

        .meta-label {
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.8px;
            color: #555555;
            margin: 0 0 4px 0;
        }

        .meta-value {
            font-size: 13.5px;
            font-weight: bold;
            margin: 0;
            color: #111111;
        }

        /* 4. Rodapé encostado na base da moldura */
        .footer-cell {
            height: 22mm;
            background-color: #fbf8f2;
            border-top: 2px dashed #111111;
            padding: 0 12mm;
            vertical-align: middle;
        }

        .footer-table {
            width: 100%;
            border-collapse: collapse;
        }

        .footer-table td {
            vertical-align: middle;
        }

        .sign-line {
            width: 62mm;
            border-top: 2px solid #111111;
            padding-top: 4px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.6px;
        }

        .sign-sub {
            font-size: 9px;
            color: #555555;
            margin-top: 2px;
        }

        .code-box {
            text-align: right;
            font-family: "DejaVu Sans Mono", monospace;
            font-size: 8.5px;
            font-weight: bold;
            color: #555555;
            letter-spacing: 0.6px;
        }

        .code-pill {
            display: inline-block;
            margin-top: 4px;
            padding: 4px 10px;
            border: 2px solid #111111;
            background-color: #ffffff;
            color: #111111;
            font-size: 10px;
            font-weight: bold;
            letter-spacing: 0.6px;
        }
    </style>
</head>
<body>
    <div class="frame">
        <table class="layout-table">
            <tr>
                <td class="topbar-cell">
                    <table class="topbar-inner">
                        <tr>
                            <td>SCOREBENCH // CERTIFICADO OFICIAL</td>
                            <td style="text-align: right;">EMITIDO EM {{ $issuedAt }}</td>
                        </tr>
                    </table>
                </td>
            </tr>

            <tr>
                <td class="accent-strip-cell" style="background-color: {{ $tier['badge_bg'] }};"> </td>
            </tr>

            <tr>
                <td class="body-cell">
                    <div>
                        <span class="badge" style="background-color: {{ $tier['badge_bg'] }};">
                            {{ $tier['badge_label'] }}
                        </span>
                    </div>

                    <h1 class="doc-title">{{ $tier['document_title'] }}</h1>
                    <p class="doc-sub">Avaliação técnica determinística por banca especializada</p>

                    <p class="intro">Certificamos para os devidos fins que</p>

                    <div class="name-wrap" style="border-bottom-color: {{ $tier['badge_bg'] }};">
                        <p class="candidate-name">{{ $candidateName }}</p>
                    </div>

                    <p class="statement">{{ $tier['statement'] }}:</p>
                    <p class="challenge-name">{{ $challengeTitle }}</p>

                    <table class="meta-table">
                        <tr>
                            <td style="width: 40%;">
                                <p class="meta-label">Projeto submetido</p>
                                <p class="meta-value">{{ $submissionTitle }}</p>
                            </td>
                            <td style="width: 22%;">
                                <p class="meta-label">Trilha</p>
                                <p class="meta-value">{{ $challengeTrack ?: 'Geral' }}</p>
                            </td>
                            <td style="width: 20%;">
                                <p class="meta-label">Nota final</p>
                                <p class="meta-value">{{ $finalScore ?? '—' }}</p>
                            </td>
                            <td style="width: 18%;">
                                <p class="meta-label">Avaliações</p>
                                <p class="meta-value">{{ $evaluationsCount }}</p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>

            <tr>
                <td class="footer-cell">
                    <table class="footer-table">
                        <tr>
                            <td>
                                <div class="sign-line">Plataforma ScoreBench</div>
                                <div class="sign-sub">Classificação verificada por fórmula determinística</div>
                            </td>
                            <td class="code-box">
                                <div>CÓDIGO DE AUTENTICIDADE</div>
                                <div class="code-pill">{{ $verificationCode }}</div>
                                <div style="margin-top: 3px; font-size: 7.5px; color: #666666;">
                                    Valide em {{ config('app.url') }}/certificates/verify
                                </div>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>