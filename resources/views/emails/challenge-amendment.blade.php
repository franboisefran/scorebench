<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Retificação nº {{ $amendmentNumber }} — ScoreBench</title>
</head>
<body style="margin: 0; padding: 24px; background-color: #f6f1e7; font-family: Arial, Helvetica, sans-serif; color: #0f0f0f;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 2px solid #0f0f0f; box-shadow: 4px 4px 0 #0f0f0f;">
        <tr>
            <td style="padding: 16px 24px; background-color: #facc15; border-bottom: 2px solid #0f0f0f;">
                <strong style="font-size: 16px; letter-spacing: 0.04em; text-transform: uppercase;">SCOREBENCH // RETIFICAÇÃO Nº {{ $amendmentNumber }}</strong>
            </td>
        </tr>
        <tr>
            <td style="padding: 24px;">
                <p style="margin: 0 0 12px 0; font-size: 15px;">
                    Olá{{ $recipientName ? ', ' . $recipientName : '' }}!
                </p>

                <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5;">
                    Uma nova retificação foi publicada no edital do desafio <strong>{{ $challenge->title }}</strong>:
                </p>

                <div style="padding: 14px 16px; margin: 0 0 18px 0; background-color: #fef3c7; border: 2px solid #0f0f0f;">
                    <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 4px;">
                        Justificativa da coordenação
                    </div>
                    <div style="font-size: 14px; line-height: 1.5;">
                        {{ $amendment->reason }}
                    </div>
                </div>

                <div style="padding: 14px 16px; margin: 0 0 20px 0; background-color: #faf7f0; border: 2px solid #0f0f0f;">
                    <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 8px;">
                        Alterações registradas
                    </div>
                    @foreach ($amendment->changes as $change)
                        <div style="margin-bottom: 8px; font-size: 13px; line-height: 1.4;">
                            <strong>{{ $change['label'] }}:</strong>
                            <span style="color: #9f1239; text-decoration: line-through;">{{ $change['from'] ?? 'Não definido' }}</span>
                            →
                            <span style="color: #065f46; font-weight: bold;">{{ $change['to'] ?? 'Removido' }}</span>
                        </div>
                    @endforeach
                </div>

                <p style="margin: 0 0 20px 0;">
                    <a href="{{ $challengeUrl }}" style="display: inline-block; padding: 12px 20px; background-color: #facc15; color: #0f0f0f; text-decoration: none; font-weight: bold; font-size: 14px; border: 2px solid #0f0f0f;">
                        Ver retificação no desafio
                    </a>
                </p>

                <p style="margin: 0; font-size: 11px; color: #737373; word-break: break-all;">
                    Publicado em {{ $amendment->created_at->timezone('America/Sao_Paulo')->format('d/m/Y \à\s H:i') }}
                    @if ($amendment->author)
                        por {{ $amendment->author->name }}
                    @endif
                    — {{ $challengeUrl }}
                </p>
            </td>
        </tr>
    </table>
</body>
</html>