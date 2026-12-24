<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('challenges', function (Blueprint $table): void {
            $table->text('closure_reason')->nullable()->after('closed_at');
            $table->string('closure_document_path')->nullable()->after('closure_reason');
            $table->string('closure_document_original_name')->nullable()->after('closure_document_path');
            $table->unsignedBigInteger('closure_document_size')->nullable()->after('closure_document_original_name');
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::table('challenges', function (Blueprint $table): void {
            $table->dropSoftDeletes();
            $table->dropColumn([
                'closure_reason',
                'closure_document_path',
                'closure_document_original_name',
                'closure_document_size',
            ]);
        });
    }
};
