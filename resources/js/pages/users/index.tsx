import { ConfirmActionModal } from '@/components/scorebench/confirm-action-modal';
import { MetricCard } from '@/components/scorebench/metric-card';
import { CreateUserModal } from '@/components/scorebench/users/create-user-modal';
import { type ManagedUserItem, type RoleOption } from '@/components/scorebench/users/types';
import { UserDetailModal } from '@/components/scorebench/users/user-detail-modal';
import { UsersListSection } from '@/components/scorebench/users/users-list-section';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { type UserRole } from '@/types/scorebench';
import { Head, router, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useCallback, useState } from 'react';

interface UsersIndexProps {
    users: ManagedUserItem[];
    roleOptions: RoleOption[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Usuários',
        href: '/users',
    },
];

export default function UsersIndex({ users, roleOptions }: UsersIndexProps) {
    const { auth, errors: pageErrors = {} } = usePage<SharedData & { errors?: Record<string, string> }>().props;
    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
    const [deletingUserId, setDeletingUserId] = useState<number | null>(null);
    const [userToDelete, setUserToDelete] = useState<ManagedUserItem | null>(null);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

    const selectedUser = selectedUserId !== null ? (users.find((u) => u.id === selectedUserId) ?? null) : null;

    const closeCreateModal = useCallback(() => setCreateModalOpen(false), []);
    const closeDetailModal = useCallback(() => setSelectedUserId(null), []);

    function handleRoleChange(userId: number, newRole: UserRole): void {
        setUpdatingUserId(userId);
        router.patch(
            `/users/${userId}/role`,
            { role: newRole },
            {
                preserveScroll: true,
                onFinish: () => setUpdatingUserId(null),
            },
        );
    }

    function handleConfirmDelete(): void {
        if (!userToDelete) {
            return;
        }

        const targetId = userToDelete.id;

        router.delete(`/users/${targetId}`, {
            preserveScroll: true,
            onStart: () => setDeletingUserId(targetId),
            onSuccess: () => {
                setUserToDelete(null);
                if (selectedUserId === targetId) {
                    setSelectedUserId(null);
                }
            },
            onFinish: () => setDeletingUserId(null),
        });
    }

    const roleCounts: Record<'all' | UserRole, number> = {
        all: users.length,
        evaluator: users.filter((u) => u.role === 'evaluator').length,
        candidate: users.filter((u) => u.role === 'candidate').length,
        admin: users.filter((u) => u.role === 'admin').length,
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Usuários" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
                {/* Cabeçalho */}
                <div className="nb-card overflow-hidden p-0">
                    <div className="nb-topbar">
                        <span className="font-mono text-[11px] font-black tracking-widest uppercase opacity-75">SCOREBENCH // GESTÃO DE ACESSOS</span>
                        <span className="font-mono text-[11px] font-bold opacity-60">
                            {roleCounts.all} {roleCounts.all === 1 ? 'conta' : 'contas'}
                        </span>
                    </div>

                    <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Usuários</h1>
                            <p className="mt-1 text-sm opacity-80">
                                Cadastre membros da banca avaliadora ou altere o perfil de acesso das contas existentes
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setCreateModalOpen(true)}
                            className="nb-btn nb-btn-info shrink-0 whitespace-nowrap"
                        >
                            <Plus className="size-4" />
                            Novo usuário
                        </button>
                    </div>
                </div>

                {/* Resumo */}
                <div className="grid gap-4 sm:grid-cols-3">
                    <MetricCard label="Avaliadores" value={roleCounts.evaluator} hint="disponíveis para banca" tone="info" />
                    <MetricCard label="Candidatos" value={roleCounts.candidate} hint="participantes" tone="warning" />
                    <MetricCard label="Administradores" value={roleCounts.admin} hint="gestão total" tone="danger" />
                </div>

                {(pageErrors.delete || pageErrors.role) && (
                    <div className="nb-card bg-rose-200 px-4 py-3 text-xs font-bold text-neutral-950">{pageErrors.delete ?? pageErrors.role}</div>
                )}

                <UsersListSection
                    users={users}
                    roleOptions={roleOptions}
                    roleCounts={roleCounts}
                    currentUserId={auth.user?.id}
                    updatingUserId={updatingUserId}
                    deletingUserId={deletingUserId}
                    onOpenDetail={setSelectedUserId}
                    onRoleChange={handleRoleChange}
                    onRequestDelete={setUserToDelete}
                />
            </div>

            <UserDetailModal
                user={selectedUser}
                roleOptions={roleOptions}
                currentUserId={auth.user?.id}
                updatingUserId={updatingUserId}
                deletingUserId={deletingUserId}
                suspendEscape={userToDelete !== null}
                onClose={closeDetailModal}
                onRoleChange={handleRoleChange}
                onRequestDelete={setUserToDelete}
            />

            {userToDelete && (
                <ConfirmActionModal
                    open={Boolean(userToDelete)}
                    processing={deletingUserId === userToDelete.id}
                    kicker="SCOREBENCH // EXCLUIR USUÁRIO"
                    title={`Excluir ${userToDelete.name}?`}
                    description={`A conta ${userToDelete.email} (${userToDelete.role_label}) será removida permanentemente da plataforma`}
                    consequences={[
                        'Inscrições, vínculos de banca sem avaliações lançadas, convites e notificações desta conta serão removidos',
                        'Esta ação não pode ser desfeita',
                    ]}
                    confirmLabel="Excluir usuário"
                    confirmStyle="nb-btn-danger"
                    tone="rose"
                    onClose={() => setUserToDelete(null)}
                    onConfirm={handleConfirmDelete}
                />
            )}

            <CreateUserModal open={createModalOpen} roleOptions={roleOptions} onClose={closeCreateModal} />
        </AppLayout>
    );
}