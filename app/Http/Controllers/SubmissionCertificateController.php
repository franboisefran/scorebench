<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Certificates\SubmissionCertificateAction;
use App\Models\Submission;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class SubmissionCertificateController extends Controller
{
    public function __invoke(
        Submission $submission,
        SubmissionCertificateAction $certificateAction,
    ): Response {
        $submission->loadMissing(['challenge', 'candidate']);

        Gate::authorize('downloadCertificate', $submission);

        $data = $certificateAction->build($submission);

        $pdf = Pdf::loadView('certificates.submission', $data)
            ->setPaper('a4', 'landscape');

        $pdf = Pdf::setOptions([
            'isRemoteEnabled' => false,
            'isPhpEnabled' => false,
        ])->loadView('certificates.submission', $data)
            ->setPaper('a4', 'landscape');

        $filename = sprintf(
            'certificado-%s-%s.pdf',
            Str::slug($submission->challenge->slug),
            Str::slug($submission->candidate->name),
        );

        return $pdf->download($filename);
    }
}
