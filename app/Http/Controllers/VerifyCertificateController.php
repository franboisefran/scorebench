<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Certificates\SubmissionCertificateAction;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VerifyCertificateController extends Controller
{
    public function __invoke(
        Request $request,
        SubmissionCertificateAction $certificateAction,
        ?string $code = null,
    ): Response {
        $inputCode = trim((string) ($code ?? $request->query('code', '')));
        $certificate = null;
        $status = 'idle';

        if ($inputCode !== '') {
            if (mb_strlen($inputCode) <= 128) {
                $certificate = $certificateAction->verify($inputCode);
            }

            $status = $certificate !== null ? 'valid' : 'invalid';
        }

        return Inertia::render('certificates/verify', [
            'queryCode' => $inputCode,
            'status' => $status,
            'certificate' => $certificate,
        ]);
    }
}
