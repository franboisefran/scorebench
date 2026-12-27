<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('challenge_enrollments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('challenge_id')->constrained()->cascadeOnDelete();
            $table->foreignId('candidate_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('enrolled_at');
            $table->timestamps();

            $table->unique(['challenge_id', 'candidate_id']);
        });

        // Garante que candidatos que já enviaram submissões continuem vinculados como inscritos
        DB::table('submissions')
            ->select(['challenge_id', 'candidate_id', 'submitted_at', 'created_at'])
            ->get()
            ->each(function (object $row): void {
                $now = now();

                DB::table('challenge_enrollments')->insertOrIgnore([
                    'challenge_id' => $row->challenge_id,
                    'candidate_id' => $row->candidate_id,
                    'enrolled_at' => $row->submitted_at ?? $row->created_at ?? $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('challenge_enrollments');
    }
};
