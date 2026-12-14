import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type SubmitEventHandler, useRef } from 'react';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({ password: '' });

    const deleteUser: SubmitEventHandler<HTMLFormElement> = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        clearErrors();
        reset();
    };

    return (
        <div className="nb-card space-y-5 p-6">
            <HeadingSmall title="Excluir conta" description="Exclua permanentemente sua conta e todos os seus dados" />

            <div className="space-y-4 border-2 border-[var(--nb-ink)] bg-red-100 p-4 dark:bg-red-950/40">
                <div className="space-y-0.5 text-red-900 dark:text-red-100">
                    <p className="text-sm font-extrabold uppercase">Atenção</p>
                    <p className="text-sm">Prossiga com cuidado, esta ação não pode ser desfeita.</p>
                </div>

                <Dialog>
                    <DialogTrigger asChild>
                        <button type="button" className="nb-btn bg-red-500 text-white hover:bg-red-600">
                            Excluir conta
                        </button>
                    </DialogTrigger>
                    <DialogContent className="border-2 border-[var(--nb-ink)] shadow-[4px_4px_0_0_var(--nb-ink)]">
                        <DialogTitle className="font-extrabold">Tem certeza de que deseja excluir sua conta?</DialogTitle>
                        <DialogDescription>
                            Após excluir sua conta, todos os seus recursos e dados serão removidos permanentemente. Informe sua senha para confirmar a
                            exclusão.
                        </DialogDescription>
                        <form className="space-y-5" onSubmit={deleteUser}>
                            <div className="grid gap-1.5">
                                <Label htmlFor="password" className="sr-only">
                                    Senha
                                </Label>

                                <PasswordInput
                                    id="password"
                                    name="password"
                                    ref={passwordInput}
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder="Sua senha"
                                    autoComplete="current-password"
                                />

                                <InputError message={errors.password} />
                            </div>

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <button type="button" className="nb-btn" onClick={closeModal}>
                                        Cancelar
                                    </button>
                                </DialogClose>

                                <button type="submit" className="nb-btn bg-red-500 text-white hover:bg-red-600" disabled={processing}>
                                    {processing && <LoaderCircle className="size-4 animate-spin" />}
                                    Excluir conta
                                </button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
