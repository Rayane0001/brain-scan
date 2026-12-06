<script lang="ts">
	import './exploration.css';
	import { grouperRecus, interrogerRecus, type Classement, type CleGroupe, type RecuClasse, type RequeteRecus } from '@brainscan/moteur/rappel/index.ts';
	import FicheRecu from './FicheRecu.svelte';
	import Provenance from './Provenance.svelte';
	import { CLASSEMENTS, incidentActif, LIBELLES, type SourceRappel } from './source.ts';

	let { source, incident: idIncident = null }: { source: SourceRappel; incident?: string | null } = $props();

	const incident = $derived(incidentActif(source, idIncident));
	const recus = $derived(incident?.impact.recus ?? []);
	const assistants = $derived([...new Set(recus.map((r) => r.recu.via))].sort());
	const uniques = $derived(grouperRecus(recus, 'destinataire').length);
	const unite = $derived(incident ? source.donnees.faits.find((f) => f.id === incident.fait)?.unite ?? '' : '');

	let texte = $state('');
	let choisis = $state<Classement[]>([]);
	let via = $state<string[]>([]);
	let du = $state('');
	let au = $state('');
	let tri = $state<NonNullable<RequeteRecus['tri']>>('date');
	let ordre = $state<'asc' | 'desc'>('desc');
	let page = $state(1);
	let parPage = $state(25);
	let regrouper = $state<CleGroupe | ''>('');
	let ouvert = $state.raw<RecuClasse | null>(null);

	const requete = $derived<RequeteRecus>({ texte, classements: choisis, via, du, au, tri, ordre, page, parPage });
	const resultat = $derived.by(() => {
		try {
			return { ok: true as const, ...interrogerRecus(recus, requete) };
		} catch (e) {
			return { ok: false as const, erreur: e instanceof Error ? e.message : String(e) };
		}
	});
	const groupes = $derived(regrouper ? grouperRecus(recus, regrouper) : []);
	const filtres = $derived(!!(texte || choisis.length || via.length || du || au));

	// Changing what is asked returns to the first page; reading the next page keeps the filters.
	const filtrer = (f: () => void) => () => { f(); page = 1; };
	const basculer = (c: Classement) => filtrer(() => (choisis = choisis.includes(c) ? choisis.filter((x) => x !== c) : [...choisis, c]))();
	const effacer = filtrer(() => { texte = ''; choisis = []; via = []; du = ''; au = ''; });
	const nombre = (n: number) => n.toLocaleString('fr-FR');
	const REGROUPEMENTS: [CleGroupe, string][] = [
		['classement', 'Verdict'], ['section', 'Source'], ['via', 'Assistant'], ['fait', 'Fait'], ['mois', 'Mois'], ['destinataire', 'Destinataire']
	];
	const libelleGroupe = (cle: string) => {
		if (regrouper === 'classement') return LIBELLES[cle as Classement]?.court ?? cle;
		if (regrouper === 'section') {
			const s = source.donnees.sections.find((x) => x.id === cle);
			return s ? `${s.page} · ${s.titre}` : `Source inconnue (${cle})`;
		}
		if (regrouper === 'fait') return source.donnees.faits.find((f) => f.id === cle)?.sujet ?? cle;
		return cle;
	};
</script>

<section class="ui exploration explorateur" aria-labelledby="explorateur-titre">
	<div class="entete">
		<h2 id="explorateur-titre">Explorateur de reçus</h2>
		<Provenance {source} />
	</div>

	{#if !incident}
		<p class="vide">Aucun incident ouvert : les {nombre(source.recus.length)} reçus de cette source seront classés dès qu’une contradiction sera tranchée.</p>
	{:else}
		<div class="chiffres" aria-label="Résumé">
			<p class="chiffre"><b>{nombre(recus.length)}</b><span>reçus analysés</span></p>
			<p class="chiffre"><b>{nombre(uniques)}</b><span>destinataires uniques</span></p>
			<p class="chiffre"><b style:color="var(--conflit)">{nombre(incident.impact.destinataires.length)}</b><span>personnes à corriger</span></p>
			<p class="chiffre"><b>{nombre(incident.impact.compteurs.doublons)}</b><span>doublons écartés</span></p>
		</div>

		<div class="recherche">
			<label for="explorateur-texte" class="sr">Rechercher un reçu</label>
			<input id="explorateur-texte" type="search" placeholder="Rechercher : question, destinataire, identifiant" bind:value={texte} oninput={() => (page = 1)} />
		</div>
		<div class="onglets" role="group" aria-label="Filtrer par verdict">
			{#each CLASSEMENTS as c (c)}
				{#if incident.impact.compteurs[c] > 0}
					<button class="discret" aria-pressed={choisis.includes(c)} onclick={() => basculer(c)}>
						<span class="pastille" style:--teinte={LIBELLES[c].couleur}>{LIBELLES[c].court}</span>
						<span class="mono">{nombre(incident.impact.compteurs[c])}</span>
					</button>
				{/if}
			{/each}
		</div>
		<details class="plus">
			<summary>Plus de filtres et tri</summary>
			<div class="grille">
				<fieldset>
					<legend>Assistant</legend>
					{#each assistants as a (a)}
						<label class="case"><input type="checkbox" value={a} bind:group={via} onchange={() => (page = 1)} /> {a}</label>
					{/each}
				</fieldset>
				<div><label for="explorateur-du">Du</label><input id="explorateur-du" type="date" bind:value={du} oninput={() => (page = 1)} /></div>
				<div><label for="explorateur-au">Au</label><input id="explorateur-au" type="date" bind:value={au} oninput={() => (page = 1)} /></div>
				<div>
					<label for="explorateur-tri">Trier par</label>
					<select id="explorateur-tri" bind:value={tri}>
						<option value="date">Date</option><option value="classement">Verdict</option><option value="destinataire">Destinataire</option>
					</select>
				</div>
				<div>
					<label for="explorateur-ordre">Ordre</label>
					<select id="explorateur-ordre" bind:value={ordre}><option value="desc">Décroissant</option><option value="asc">Croissant</option></select>
				</div>
				<div>
					<label for="explorateur-groupe">Regrouper par</label>
					<select id="explorateur-groupe" bind:value={regrouper}>
						<option value="">Aucun regroupement</option>
						{#each REGROUPEMENTS as [cle, nom] (cle)}<option value={cle}>{nom}</option>{/each}
					</select>
				</div>
			</div>
		</details>

		{#if !resultat.ok}
			<p role="alert">{resultat.erreur}</p>
		{:else if regrouper}
			<table class="groupes">
				<caption class="sr">Reçus regroupés</caption>
				<thead><tr><th scope="col">{REGROUPEMENTS.find(([c]) => c === regrouper)?.[1]}</th><th scope="col">Reçus</th><th scope="col">Destinataires uniques</th></tr></thead>
				<tbody>
					{#each groupes.slice(0, 50) as g (g.cle)}
						<tr><td>{libelleGroupe(g.cle)}</td><td class="mono">{nombre(g.total)}</td><td class="mono">{nombre(g.destinataires)}</td></tr>
					{/each}
				</tbody>
			</table>
			{#if groupes.length > 50}<p class="trace">50 premiers groupes sur {nombre(groupes.length)}.</p>{/if}
		{:else}
			<p class="trace" aria-live="polite">
				{nombre(resultat.total)} reçu{resultat.total > 1 ? 's' : ''}{filtres ? ' correspondent' : ''} · page {resultat.page} sur {resultat.pages}
				{#if filtres}<button class="lien" onclick={effacer}>Effacer les filtres</button>{/if}
			</p>
			{#if resultat.total === 0}
				<p class="vide">Aucun reçu ne correspond à ces filtres.</p>
			{:else}
				<ul class="lignes">
					{#each resultat.lignes as l (l.recu.id + l.recu.date + l.recu.destinataire)}
						<li>
							<button class="ligne" onclick={() => (ouvert = l)} aria-label="Ouvrir le reçu {l.recu.id}">
								<span class="pastille" style:--teinte={LIBELLES[l.classement].couleur}>{LIBELLES[l.classement].court}</span>
								<span class="valeur">{`${l.recu.valeur_donnee} ${unite}`.trim()}</span>
								<span class="qui">{l.recu.destinataire || 'destinataire inconnu'}</span>
								<span class="quand mono">{l.recu.date || 'date inconnue'}</span>
								<span class="via">{l.recu.via}</span>
							</button>
						</li>
					{/each}
				</ul>
				<nav class="pages" aria-label="Pages de reçus">
					<button class="discret" disabled={resultat.page <= 1} onclick={() => (page = resultat.page - 1)}>Précédente</button>
					<span class="mono">{resultat.page} / {resultat.pages}</span>
					<button class="discret" disabled={resultat.page >= resultat.pages} onclick={() => (page = resultat.page + 1)}>Suivante</button>
					<label class="par-page">Par page
						<select bind:value={parPage} onchange={() => (page = 1)}>{#each [25, 50, 100] as n (n)}<option value={n}>{n}</option>{/each}</select>
					</label>
				</nav>
			{/if}
		{/if}
		<FicheRecu ligne={ouvert} {incident} {source} onfermer={() => (ouvert = null)} />
	{/if}
</section>

<style>
	.recherche input { width: 100%; box-sizing: border-box; }
	.onglets button[aria-pressed='true'] .pastille::before { box-shadow: 0 0 0 2px var(--fond); }
	.plus summary { cursor: pointer; font-size: 0.85rem; color: var(--discret); padding: 0.3rem 0; }
	.plus[open] summary { margin-bottom: 0.7rem; }
	.grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: 0.8rem 1rem; align-items: end; }
	.grille input, .grille select { width: 100%; box-sizing: border-box; }
	fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 0.2rem; }
	legend { font-size: 0.9rem; margin-bottom: 0.35rem; }
	.case { display: flex; align-items: center; gap: 0.4rem; margin: 0; }
	.case input { min-height: auto; }
	.lignes { display: grid; gap: 0.3rem; }
	.ligne {
		width: 100%; min-height: 2.9rem; display: grid; grid-template-columns: 9.5rem 5.5rem 1fr 7rem minmax(6rem, 10rem);
		gap: 0.8rem; justify-content: stretch; text-align: left; border-radius: 0.6rem;
		color: var(--encre); background: var(--fond); box-shadow: inset 0 0 0 1px var(--surface-2); font-weight: 400;
	}
	.ligne > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.valeur { font-family: var(--police-code); font-weight: 600; }
	.via, .quand { color: var(--discret); }
	@media (hover: hover) {
		.ligne:hover:not(:disabled) { color: var(--encre); background: var(--surface); box-shadow: inset 0 0 0 1px var(--encre); }
	}
	.pages { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
	.par-page { display: flex; align-items: center; gap: 0.5rem; margin: 0 0 0 auto; font-size: 0.85rem; }
	.groupes { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
	.groupes th { text-align: left; font-weight: 600; color: var(--discret); font-size: 0.78rem; padding: 0.4rem 0.5rem; }
	.groupes td { padding: 0.5rem; border-top: 1px solid var(--surface-2); }
	@media (max-width: 640px) {
		.ligne { grid-template-columns: 1fr auto; grid-template-rows: auto auto; gap: 0.15rem 0.6rem; padding: 0.55rem 0.8rem; }
		.via { display: none; }
		.par-page { margin: 0; }
	}
</style>
