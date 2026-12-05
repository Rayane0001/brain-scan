<script lang="ts">
	import { progression, type Correction, type EtatCorrection } from '@brainscan/moteur/rappel/index.ts';
	import type { Lab } from './lab.svelte.ts';

	let { lab }: { lab: Lab } = $props();
	const PAR_PAGE = 50;
	const etats: EtatCorrection[] = ['a_rediger', 'proposee', 'approuvee', 'envoyee_simulee', 'rejetee', 'revue_manuelle', 'obsolete'];
	let choix = $state('');
	let page = $state(0);
	let motif = $state('Doublon signalé');
	let injectee = $state('{"objet": "Mise à jour", "corps": "Ancienne valeur 20, nouvelle {{VALEUR}}. {{SOURCE}}"}');
	let raisons = $state.raw<string[]>([]);

	const incidents = $derived(Object.values(lab.registre.incidents));
	const incident = $derived(lab.registre.incidents[choix] ?? incidents.at(-1));
	const corrections = $derived(incident ? Object.values(incident.corrections) : []);
	const pages = $derived(Math.max(1, Math.ceil(corrections.length / PAR_PAGE)));
	const courante = $derived(Math.min(page, pages - 1));
	const visibles = $derived(corrections.slice(courante * PAR_PAGE, (courante + 1) * PAR_PAGE));
	const compte = $derived(incident ? progression(incident) : null);
	const journal = $derived(lab.registre.journal.slice(-20).reverse());

	function proposer(c: Correction, brut: 'secours' | 'injecte') {
		let sortie: unknown = 'secours';
		if (brut === 'injecte') {
			try { sortie = JSON.parse(injectee); } catch { sortie = injectee; }
		}
		raisons = lab.proposer(c, sortie);
	}
	function toutProposer() {
		for (const c of corrections) if (c.etat === 'a_rediger') lab.proposer(lab.registre.incidents[c.incident].corrections[c.id], 'secours');
	}
	const cible = (c: Correction) => c.cible.type === 'page' ? `page ${c.cible.section}` : `${c.cible.destinataire} (${c.cible.recus.length} reçu·s)`;
</script>

<section aria-labelledby="t-workflow">
	<h2 id="t-workflow">5 · Simulateur de workflow</h2>
	<p class="note">Chaque bouton appelle <code>appliquer</code> du moteur ; les boutons restent actifs pour montrer les refus. Les envois sont simulés.</p>
	<div class="actions">
		<button class="primaire" onclick={() => lab.ouvrir()}>Ouvrir l’incident depuis l’impact</button>
		<button onclick={() => lab.changerDecision()}>Changer la décision (nouvelle version)</button>
		{#if incident}
			<button onclick={toutProposer}>Proposer tout (secours)</button>
			<button onclick={() => lab.appliquer({ type: 'approuverTout', incident: incident.id, version: incident.version })}>Approuver tout</button>
			<button onclick={() => lab.appliquer({ type: 'clore', incident: incident.id })}>Clore</button>
		{/if}
	</div>
	{#if lab.refus}<p class="ko" role="alert" data-testid="refus">Refus — {lab.refus}</p>{/if}
	{#if raisons.length}<p class="ko">Validation : {raisons.join(' ')}</p>{/if}

	{#if incident && compte}
		<div class="actions">
			<label>Incident
				<select bind:value={() => incident.id, (v) => (choix = v)}>
					{#each incidents as i (i.id)}<option value={i.id}>{i.id} · {i.statut}</option>{/each}
				</select>
			</label>
			<label>Motif de rejet <input bind:value={motif} /></label>
		</div>
		<p class="chiffres" data-testid="progression">
			{#each etats as e (e)}<span>{e} <b>{compte[e]}</b></span>{/each}
		</p>
		<label>Sortie injectée pour « Proposer (injectée) »
			<textarea rows="2" bind:value={injectee}></textarea>
		</label>
		<div class="actions">
			<span>{corrections.length} corrections · page {courante + 1}/{pages}</span>
			<button onclick={() => (page = Math.max(0, courante - 1))} disabled={courante === 0}>Précédente</button>
			<button onclick={() => (page = Math.min(pages - 1, courante + 1))} disabled={courante >= pages - 1}>Suivante</button>
		</div>
		<table>
			<thead><tr><th>Correction</th><th>Cible</th><th>État</th><th>Texte</th><th>Actions</th></tr></thead>
			<tbody>
				{#each visibles as c (c.id)}
					<tr>
						<td>{c.id} · v{c.version}</td>
						<td>{cible(c)}</td>
						<td>{c.etat}</td>
						<td>{#if c.proposition}<span class="badge {c.proposition.mode}">{c.proposition.mode}</span> {c.proposition.texte.split('\n')[0]}{/if}</td>
						<td class="boutons">
							<button onclick={() => proposer(c, 'secours')}>Proposer (secours)</button>
							<button onclick={() => proposer(c, 'injecte')}>Proposer (injectée)</button>
							<button onclick={() => lab.appliquer({ type: 'approuver', id: c.id, version: incident.version })}>Approuver</button>
							<button onclick={() => lab.appliquer({ type: 'approuver', id: c.id, version: incident.version - 1 })}>Approuver (version périmée)</button>
							<button onclick={() => lab.appliquer({ type: 'rejeter', id: c.id, motif })}>Rejeter</button>
							<button onclick={() => lab.appliquer({ type: 'revue', id: c.id })}>Revue</button>
							<button onclick={() => lab.appliquer({ type: 'envoyer', id: c.id })}>Envoyer (simulé)</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	<h3>Journal d’audit ({lab.registre.journal.length} événements, 20 derniers)</h3>
	<table>
		<thead><tr><th>Heure</th><th>Type</th><th>Incident</th><th>Correction</th><th>Version</th></tr></thead>
		<tbody>
			{#each journal as e, i (i)}
				<tr><td>{e.t.slice(11, 23)}</td><td>{e.type}</td><td>{e.incident}</td><td>{e.correction ?? '—'}</td><td>{e.version}</td></tr>
			{/each}
		</tbody>
	</table>
</section>

<style>
	.boutons { display: flex; flex-wrap: wrap; gap: 0.2rem; }
	.boutons button { font-size: 0.72rem; padding: 0.15rem 0.3rem; }
</style>
