<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }} — ScoreBench</title>
</head>
<body style="margin: 0; padding: 24px; background-color: #f6f1e7; font-family: Arial, Helvetica, sans-serif; color: #0f0f0f;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 2px solid #0f0f0f; box-shadow: 4px 4px 0 #0f0f0f;">
        <tr>
            <td style="padding: 16px 24px; background-color: {{ $headerBg ?? '#facc15' }}; border-bottom: 2px solid #0f0f0f;">
                <strong style="font-size: 16px; letter-spacing: 0.04em; text-transform: uppercase;">{{ $kicker }}</strong>
            </td>
        </tr>
        <tr>
            <td style="padding: 24px;">
                <p style="margin: 0 0 12px 0; font-size: 15px;">
                    Olá{{ !empty($recipientName) ? ', ' . $recipientName : '' }}!
                </p>

                <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.5;">
                    {{ $intro }}
                </p>

                @if (!empty($highlightText))
                    <div style="padding: 14px 16px; margin: 0 0 18px 0; background-color: {{ $highlightBg ?? '#fef3c7' }}; border: 2px solid #0f0f0f;">
                        @if (!empty($highlightLabel))
                            <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; margin-bottom: 4px;">
                                {{ $highlightLabel }}
                            </div>
                        @endif
                        <div style="font-size: 14px; line-height: 1.5;">
                            {{ $highlightText }}
                        </div>
                    </div>
                @endif

                @if (!empty($details))
                    <div style="padding: 14px 16px; margin: 0 0 20px 0; background-color: #faf7f0; border: 2px solid #0f0f0f;">
                        @foreach ($details as $detail)
                            <div style="margin-bottom: {{ $loop->last ? '0' : '8px' }}; font-size: 13px; line-height: 1.4;">
                                <strong>{{ $detail['label'] }}:</strong> {{ $detail['value'] }}
                            </div>
                        @endforeach
                    </div>
                @endif

                <p style="margin: 0 0 20px 0;">
                    <a href="{{ $actionUrl }}" style="display: inline-block; padding: 12px 20px; background-color: {{ $headerBg ?? '#facc15' }}; color: #0f0f0f; text-decoration: none; font-weight: bold; font-size: 14px; border: 2px solid #0f0f0f;">
                        {{ $actionLabel }}
                    </a>
                </p>

                <p style="margin: 0; font-size: 11px; color: #737373; word-break: break-all;">
                    {{ $footerNote ?? 'ScoreBench' }} — {{ $actionUrl }}
                </p>
            </td>
        </tr>
    </table>
</body>
</html>