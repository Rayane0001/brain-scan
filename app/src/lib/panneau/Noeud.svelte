<script lang="ts">
	import { t } from '#lib/traduire.ts';
	import { DES_DOCUMENTS, type TypeLien } from '@brainscan/moteur/types.ts';
	import { TYPES } from './types-noeud.ts';
	import type { Session } from './session.svelte.ts';

	// Day-to-day upkeep of one node: rename it, check its links, add one. Folded away while a fact is on screen.
	let { session }: { session: Session } = $props();

	const RELATIONS: Record<TypeLien, string> = {
		enonce: 'tiré des documents',
		depend: 'dépendance',
		appartient: 'appartenance'
	};

	const noeud = $derived(session.noeudChoisi);
	const liens = $derived(noeud ? session.liens.filter((l) => l.source === noeud.id || l.cible === noeud.id) : []);
	const autre = (lien: { source: string; cible: string }) => (lien.source === noeud?.id ? lien.cible : lien.source);
	const libelle = (id: string) => session.noeuds.find((n) => n.id === id)?.libelle ?? id;
	const libres = $derived(
		noeud
			? session.noeuds
					.filter((n) => n.id !== noeud.id && !liens.some((l) => autre(l) === n.id))
					.sort((a, b) => a.libelle.localeCompare(b.libelle, 'fr'))
			: []
	);
</script>

{#if noeud}
	<section id="noeud" aria-labelledby="titre-noeud">
		{#if !session.faitChoisi}
			<div class="tete">
				<h2>{noeud.libelle}</h2>
				<button class="discret fermer" aria-keyshortcuts="Escape" title={t('Fermer (Échap)', 'Close (Esc)')} onclick={() => session.selectionner(null)}>{t('Fermer', 'Close')}</button>
			</div>
		{/if}
		<details open={!session.faitChoisi}>
			<summary>
				<span class="etiquette" id="titre-noeud">{t('Gérer ce nœud', 'Manage this node')}</span>
				<span class="trace">{TYPES[noeud.type]} · {noeud.domaine} · {liens.length} {t('lien', 'link')}{liens.length > 1 ? 's' : ''}</span>
			</summary>

			{#key noeud.id}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						session.renommer(noeud.id, String(new FormData(e.currentTarget).get('libelle')));
					}}
				>
					<label for="libelle">{t('Libellé', 'Label')}</label>
					<div class="champ">
						<!-- `pattern` refuses a label made of spaces only, which `required` alone lets through. -->
						<input id="libelle" name="libelle" value={noeud.libelle} required pattern=".*\S.*" maxlength="50" />
						<button>{t('Renommer', 'Rename')}</button>
					</div>
				</form>
			{/key}

			{#if liens.length}
				<ul>
					{#each liens as lien (lien.source + lien.cible)}
						<li>
							<div>
								<button class="voisin" onclick={() => session.selectionner(autre(lien))}>{libelle(autre(lien))}</button>
								<span class="trace">{RELATIONS[lien.type]}{lien.valide ? '' : t(' · lien proposé, à valider', ' · proposed link, to approve')}</span>
								{#if lien.raison && !lien.valide}<span class="trace">{lien.raison}</span>{/if}
							</div>
							{#if lien.type !== 'enonce'}
								<div class="actions">
									{#if !lien.valide}
										<button onclick={() => session.validerLien(lien.source, lien.cible)}>{t('Valider', 'Approve')}</button>
									{/if}
									<button class="discret" onclick={() => session.supprimerLien(lien.source, lien.cible)}>{t('Supprimer', 'Delete')}</button>
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}

			{#if libres.length}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						session.lier(noeud.id, String(new FormData(e.currentTarget).get('cible')));
					}}
				>
					<label for="cible">{t('Lier à un autre nœud', 'Link to another node')}</label>
					<div class="champ">
						<select id="cible" name="cible">
							{#each libres as n (n.id)}
								<option value={n.id}>{n.libelle}</option>
							{/each}
						</select>
						<button>{t('Lier', 'Link')}</button>
					</div>
				</form>
			{/if}

			<p class="fin">
				{#if DES_DOCUMENTS.includes(noeud.type)}
					<span class="trace">{t('Vient des documents : il change quand on les réimporte.', 'Comes from the documents: it changes when they are imported again.')}</span>
				{:else}
					<button class="discret" onclick={() => session.supprimer(noeud.id)}>{t('Supprimer ce nœud', 'Delete this node')}</button>
				{/if}
			</p>
		</details>
	</section>
{/if}

<style>
	.tete {
		margin-bottom: 0.5rem;
	}
	summary {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.8rem;
		padding: 0.3rem 0;
		cursor: pointer;
	}
	/* A flex summary loses its marker: draw one that turns when the block opens. */
	summary::before {
		content: '';
		align-self: center;
		width: 0.4em;
		height: 0.4em;
		border: solid var(--accord);
		border-width: 0 2px 2px 0;
		rotate: -45deg;
		transition: rotate 0.15s;
	}
	details[open] > summary::before {
		rotate: 45deg;
	}
	form,
	.fin {
		margin-top: 0.9rem;
	}
	ul {
		margin-top: 0.9rem;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		padding: 0.45rem 0;
		border-top: 1px solid var(--surface-2);
	}
	/* The neighbour reads as a link to it, with the kind of relation under its name. */
	.voisin {
		justify-content: flex-start;
		min-height: 2rem;
		padding: 0;
		font: 600 0.95rem/1.3 var(--mono);
		text-align: left;
		overflow-wrap: anywhere;
		text-decoration: underline 1px;
		text-underline-offset: 0.2em;
		color: var(--accord);
		background: none;
	}
	li > div:first-child {
		min-width: 0;
	}
	li .trace {
		display: block;
	}
	.actions {
		display: flex;
		flex: none;
		gap: 0.4rem;
	}
	@media (hover: hover) {
		.voisin:hover {
			color: var(--encre);
			background: none;
		}
	}
</style>
