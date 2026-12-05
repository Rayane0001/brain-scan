<script lang="ts">
	import type { TypeLien, TypeNoeud } from '@brainscan/moteur/types.ts';
	import type { Session } from './session.svelte.ts';

	// Day-to-day upkeep of one node: rename it, check its links. Folded away while a fact is on screen.
	let { session }: { session: Session } = $props();

	const TYPES: Record<TypeNoeud, string> = {
		fait: 'Fait',
		section: 'Page',
		equipe: 'Équipe',
		outil: 'Outil',
		processus: 'Processus'
	};
	const RELATIONS: Record<TypeLien, string> = {
		enonce: 'tiré des documents',
		depend: 'dépendance',
		appartient: 'appartenance'
	};

	const noeud = $derived(session.noeudChoisi);
	const liens = $derived(noeud ? session.liens.filter((l) => l.source === noeud.id || l.cible === noeud.id) : []);
	const libelle = (id: string) => session.noeuds.find((n) => n.id === id)?.libelle ?? id;
</script>

{#if noeud}
	<section>
		<details open={!session.faitChoisi}>
			<summary>
				<span class="etiquette">Gérer ce nœud</span>
				{TYPES[noeud.type]} · {noeud.domaine} · {liens.length} lien{liens.length > 1 ? 's' : ''}
			</summary>

			{#key noeud.id}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						session.renommer(noeud.id, String(new FormData(e.currentTarget).get('libelle')));
					}}
				>
					<label for="libelle">Libellé</label>
					<div>
						<input id="libelle" name="libelle" value={noeud.libelle} required />
						<button>Renommer</button>
					</div>
				</form>
			{/key}

			<ul>
				{#each liens as lien (lien.source + lien.cible)}
					{@const autre = lien.source === noeud.id ? lien.cible : lien.source}
					<li>
						<button class="discret" onclick={() => session.selectionner(autre)}>{libelle(autre)}</button>
						<span>{RELATIONS[lien.type]}{lien.valide ? '' : ' · lien proposé, à valider'}</span>
						{#if lien.type !== 'enonce'}
							{#if !lien.valide}
								<button onclick={() => session.validerLien(lien.source, lien.cible)}>Valider</button>
							{/if}
							<button class="discret" onclick={() => session.supprimerLien(lien.source, lien.cible)}>Supprimer</button>
						{/if}
					</li>
				{/each}
			</ul>
		</details>
	</section>
{/if}

<style>
	summary {
		cursor: pointer;
		font-size: 0.85rem;
	}
	summary .etiquette {
		display: block;
		margin-bottom: 0.2rem;
	}
	label {
		display: block;
		margin: 0.8rem 0 0.3rem;
		font-size: 0.9rem;
	}
	form div {
		display: flex;
	}
	input {
		flex: 1;
		min-width: 0;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		padding: 0.6rem 0;
		border-top: 1px solid var(--surface-2);
	}
	li:first-child {
		margin-top: 0.8rem;
	}
	li > button:first-child {
		font-weight: 400;
		font-family: inherit;
		text-align: left;
	}
	span {
		flex: 1;
		font-size: 0.8rem;
		opacity: 0.8;
	}
</style>
