<?php

declare(strict_types=1);

use App\Enums\SubmissionFormat;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('challenges', function (Blueprint $table): void {
            $table->string('track', 60)->nullable()->after('description');
            $table->string('difficulty', 20)->nullable()->after('track');
            $table->json('allowed_languages')->nullable()->after('difficulty');
            $table->string('submission_format', 20)
                ->default(SubmissionFormat::BOTH->value)
                ->after('allowed_languages');
            $table->timestamp('submission_deadline')->nullable()->after('submission_format');
            $table->string('starter_url', 2048)->nullable()->after('submission_deadline');
            $table->string('briefing_path', 255)->nullable()->after('starter_url');
            $table->string('briefing_original_name', 255)->nullable()->after('briefing_path');
            $table->unsignedBigInteger('briefing_size')->nullable()->after('briefing_original_name');
        });

        Schema::table('submissions', function (Blueprint $table): void {
            $table->string('tech_stack', 120)->nullable()->after('repository_url');
            $table->string('demo_url', 2048)->nullable()->after('tech_stack');
            $table->string('archive_path', 255)->nullable()->after('demo_url');
            $table->string('archive_original_name', 255)->nullable()->after('archive_path');
            $table->unsignedBigInteger('archive_size')->nullable()->after('archive_original_name');
        });
    }

    public function down(): void
    {
        Schema::table('challenges', function (Blueprint $table): void {
            $table->dropColumn([
                'track',
                'difficulty',
                'allowed_languages',
                'submission_format',
                'submission_deadline',
                'starter_url',
                'briefing_path',
                'briefing_original_name',
                'briefing_size',
            ]);
        });

        Schema::table('submissions', function (Blueprint $table): void {
            $table->dropColumn([
                'tech_stack',
                'demo_url',
                'archive_path',
                'archive_original_name',
                'archive_size',
            ]);
        });
    }
};
