import { beforeEach, describe, expect, it, vi } from 'vitest';

class PanneIA extends Error {
	readonly statut: number;
	constructor(message: string, statut: number) {
		super(message);
		this.statut = statut;
	}
}

const completerJson = vi.hoisted(() => vi.fn());
vi.mock('../ia.ts', () => ({ PanneIA, completerJson, creerClient: () => ({}) }));
const { fournisseurAssistant } = await import('./assistant.ts');

const requete = { but: 'rapport' as const, systeme: 'S', utilisateur: '{}', schema: {}, maxTokens: 100 };

describe('fournisseurAssistant', () => {
	beforeEach(() => completerJson.mockReset());

	it('maps NVIDIA rate-limit and unreachable failures to truthful ErreurIA types', async () => {
		const f = fournisseurAssistant(() => ({}) as never);
		completerJson.mockRejectedValueOnce(new PanneIA('Le modèle est saturé. Réessayez dans un instant.', 503));
		await expect(f.completer(requete)).rejects.toMatchObject({ type: 'limite' });

		completerJson.mockRejectedValueOnce(new PanneIA('Le modèle est injoignable.', 503));
		await expect(f.completer(requete)).rejects.toMatchObject({ type: 'timeout' });

		completerJson.mockRejectedValueOnce(new PanneIA('La clé du modèle est refusée.', 502));
		await expect(f.completer(requete)).rejects.toMatchObject({ type: 'fournisseur' });
	});

	it('forwards a successful completion unchanged', async () => {
		completerJson.mockResolvedValueOnce('{"ok":true}');
		expect(await fournisseurAssistant(() => ({}) as never).completer(requete)).toBe('{"ok":true}');
	});
});
