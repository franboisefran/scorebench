import { expect, test, type Page } from '@playwright/test';

const E2E_PASSWORD = process.env.E2E_USER_PASSWORD ?? 'ScoreBenchE2E!2026';

async function login(page: Page, email: string, password: string): Promise<void> {
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).not.toHaveURL(/\/login$/);
}

test('healthcheck /up responde com sucesso', async ({ request }) => {
    const response = await request.get('/up');
    expect(response.ok()).toBeTruthy();
});

test('verificação pública de certificado rejeita código inválido', async ({ page }) => {
    await page.goto('/certificates/verify');

    await expect(page.getByRole('heading', { name: 'Verificar autenticidade de certificado' })).toBeVisible();

    await page.getByPlaceholder('SB-2026-0001-XXXXXXXX').fill('SB-2026-9999-DEADBEEF');
    await page.getByRole('button', { name: 'Verificar código' }).click();

    await expect(page.getByText('Código não encontrado ou inválido')).toBeVisible();
});

test('rota protegida redireciona visitante para o login', async ({ page }) => {
    await page.goto('/challenges');
    await expect(page).toHaveURL(/\/login$/);
});

test('admin navega pelos desafios, auditoria e exporta CSV em padrão PT-BR', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => pageErrors.push(error));

    await login(page, 'admin@scorebench.test', E2E_PASSWORD);

    await page.goto('/challenges');
    await expect(page.locator('a[href*="/challenges/demo-ranking-certificados"]').first()).toBeVisible();

    await page.goto('/challenges/demo-ranking-certificados');
    await expect(page.getByRole('heading').first()).toBeVisible();

    await page.goto('/challenges/demo-ranking-certificados/audit');
    await expect(page.getByRole('heading').first()).toBeVisible();

    const csvResponse = await page.request.get('/challenges/demo-ranking-certificados/exports/evaluations');
    expect(csvResponse.status()).toBe(200);
    expect(csvResponse.headers()['content-type']).toContain('text/csv');

    const rawBytes = await csvResponse.body();
    expect(rawBytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))).toBeTruthy();

    const csvText = rawBytes.toString('utf8');
    expect(csvText).toContain('Submissão;Candidato');
    expect(csvText).toContain('Concluída');

    expect(pageErrors).toEqual([]);
});

test('avaliador acessa desafio em blind review e tem acesso bloqueado a auditoria e exports', async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (error) => pageErrors.push(error));

    await login(page, 'avaliador1@scorebench.test', E2E_PASSWORD);

    await page.goto('/challenges/demo-avaliacao-cega-divergencia');
    await expect(page.getByRole('heading').first()).toBeVisible();

    const exportResponse = await page.request.get('/challenges/demo-avaliacao-cega-divergencia/exports/evaluations');
    expect(exportResponse.status()).toBe(403);

    const auditResponse = await page.request.get('/challenges/demo-avaliacao-cega-divergencia/audit');
    expect(auditResponse.status()).toBe(403);

    expect(pageErrors).toEqual([]);
});