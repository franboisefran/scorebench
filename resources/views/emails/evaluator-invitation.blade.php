<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Convite de Avaliador — ScoreBench</title>
</head>
<body style="margin: 0; padding: 24px; background-color: #f6f1e7; font-family: Arial, Helvetica, sans-serif; color: #0f0f0f;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 2px solid #0f0f0f; box-shadow: 4px 4px 0 #0f0f0f;">
        <tr>
            <td style="padding: 16px 24px; background-color: #facc15; border-bottom: 2px solid #0f0f0f;">
                <strong style="font-size: 16px; letter-spacing: 0.04em; text-transform: uppercase;">SCOREBENCH // CONVITE DE BANCA</strong>
            </td>
        </tr>
        <tr>
            <td style="padding: 24px;">
                <p style="margin: 0 0 12px 0; font-size: 15px;">
                    Olá{{ $invitation->name ? ', ' . $invitation->name : '' }}!
                </p>

                <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5;">
                    <strong>{{ $invitation->inviter->name }}</strong> convidou você para compor a banca avaliadora do desafio técnico:
                </p>

                <div style="padding: 14px 16px; margin: 0 0 20px 0; background-color: #faf7f0; border: 2px solid #0f0f0f;">
                    <div style="font-size: 16px; font-weight: bold; margin-bottom: 4px;">
                        {{ $invitation->challenge->title }}
                    </div>
                    @if ($invitation->challenge->track)
                        <div style="font-size: 12px; color: #404040;">
                            Trilha: {{ $invitation->challenge->track }}
                        </div>
                    @endif
                </div>

                <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.5;">
                    Pelo link abaixo você pode aceitar o convite (criando sua conta de avaliador caso ainda não tenha acesso) ou recusar informando uma justificativa
                </p>

                <p style="margin: 0 0 20px 0;">
                    <a href="{{ $invitationUrl }}" style="display: inline-block; padding: 12px 20px; background-color: #facc15; color: #0f0f0f; text-decoration: none; font-weight: bold; font-size: 14px; border: 2px solid #0f0f0f;">
                        Responder ao convite
                    </a>
                </p>

                <p style="margin: 0 0 8px 0; font-size: 12px; color: #525252;">
                    Este link é válido até <strong>{{ $invitation->expires_at->timezone('America/Sao_Paulo')->format('d/m/Y \à\s H:i') }}</strong>.
                </p>

                <p style="margin: 0; font-size: 11px; color: #737373; word-break: break-all;">
                    Se o botão não abrir, copie e cole no navegador: {{ $invitationUrl }}
                </p>
            </td>
        </tr>
    </table>
</body>
</html>