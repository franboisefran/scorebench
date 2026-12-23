<?php

declare(strict_types=1);

use App\Enums\HomologationStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('submissions', function (Blueprint $table): void {
            $table->string('homologation_status', 32)
                ->default(HomologationStatus::PENDING->value)
                ->index()
                ->after('submitted_at');
            $table->text('homologation_notes')->nullable()->after('homologation_status');
            $table->timestamp('homologated_at')->nullable()->after('homologation_notes');
            $table->foreignId('homologated_by')
                ->nullable()
                ->after('homologated_at')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('submissions', function (Blueprint $table): void {
            $table->dropForeign(['homologated_by']);
            $table->dropIndex(['homologation_status']);
            $table->dropColumn([
                'homologation_status',
                'homologation_notes',
                'homologated_at',
                'homologated_by',
            ]);
        });
    }
};
