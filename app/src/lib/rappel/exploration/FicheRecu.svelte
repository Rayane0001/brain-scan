<script lang="ts">
	import type { Incident, RecuClasse } from '@brainscan/moteur/rappel/index.ts';
	import { correctionDuRecu, valeurApplicable } from './affichage.ts';
	import { LIBELLES, type SourceRappel } from './source.ts';

	let { ligne, incident, source, onfermer }: { ligne: RecuClasse | null; incident: Incident; source: SourceRappel; onfermer: () => void } = $props();
	let dialogue = $state<HTMLDialogElement>();

	$effect(() => {
		if (ligne && dialogue && !dialogue.open) dialogue.showModal();
		if (!ligne && dialogue?.open) dialogue.close();
	});

	const ORIGINES = { session: 'Session', synthetique: 'Synthétique (simulation)', importe: 'Importé' } as const;
	const ETATS = {
		a_rediger: 'À rédiger', proposee: 'À approuver', approuvee: 'Approuvée', envoyee_simulee: 'Envoyée (simulation)',
		rejetee: 'Rejetée', revue_manuelle: 'En revue manuelle', obsolete: 'Obsolète'
	} as const;
	const fait = $derived(source.donnees.faits.find((f) => f.id === incident.fait));
	const unite = $derived(fait?.unite ?? '');
	const fiche = $derived.by(() => {
		if (!ligne) return null;
		const { recu, classement, preuve } = ligne;
		const section = source.donnees.sections.find((s) => s.id === recu.section);
		const applicable = valeurApplicable(ligne, incident.resolution);
		const correction = correctionDuRecu(incident, recu.id);
		const texte = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
		const avecUnite = (v: string | null) => (v === null ? null : `${v} ${unite}`.trim());
		return {
			classement, preuve,
			champs: [
				['Identifiant', texte(recu.id)],
				['Question', texte(recu.question)],
				['Valeur communiquée', avecUnite(texte(recu.valeur_donnee))],
				['Valeur applicable', avecUnite(applicable)],
				['Date de la réponse', texte(recu.date)],
				['Source', section ? `${section.page} · ${section.titre}` : null],
				['Version de la source', texte(recu.commit) && section && recu.commit !== section.commit
					? `${recu.commit} au moment de la réponse (actuelle : ${section.commit})` : texte(recu.commit)],
				['Assistant', texte(recu.via)],
				['Destinataire (pseudonyme)', texte(recu.destinataire)],
				['Origine', ORIGINES[recu.origine] ?? null],
				['Incident', `${fait?.sujet ?? incident.fait} · décision v${incident.version}`],
				['Correction', correction ? ETATS[correction.etat] : null]
			] as [string, string | null][]
		};
	});
</script>

<dialog bind:this={dialogue} class="fiche" aria-labelledby="fiche-titre" onclose={onfermer}
	onclick={(e) => e.target === dialogue && dialogue?.close()}>
	{#if fiche}
		<div class="ui contenu">
			<header>
				<p class="pastille" style:--teinte={LIBELLES[fiche.classement].couleur}>{LIBELLES[fiche.classement].court}</p>
				<h2 id="fiche-titre">Reçu {ligne?.recu.id}</h2>
				<button class="discret" onclick={() => dialogue?.close()} aria-label="Fermer la fiche">Fermer</button>
			</header>
			<section class="verdict">
				<h3>{LIBELLES[fiche.classement].long}</h3>
				<p>{fiche.preuve}</p>
				<p class="code">Verdict du moteur : <span>{fiche.classement}</span></p>
			</section>
			<dl>
				{#each fiche.champs as [nom, valeur] (nom)}
					<dt>{nom}</dt>
					<dd>{#if valeur === null}<span class="inconnu">inconnu</span>{:else}{valeur}{/if}</dd>
				{/each}
			</dl>
			<p class="note">Un reçu ne se modifie pas : cette fiche montre ce qui a été enregistré, tel quel.</p>
		</div>
	{/if}
</dialog>

<style>
	.fiche {
		margin: 0 0 0 auto; height: 100dvh; max-height: 100dvh; width: min(30rem, 100vw);
		padding: 0; border: 0; color: var(--encre); background: var(--fond);
		box-shadow: -1px 0 0 var(--surface-2), -24px 0 48px rgb(0 0 0 / 0.45);
	}
	.fiche::backdrop { background: rgb(3 15 12 / 0.6); }
	.contenu { display: grid; gap: 1.1rem; padding: 1.2rem 1.3rem 2rem; }
	header { display: grid; grid-template-columns: 1fr auto; gap: 0.3rem 1rem; align-items: center; }
	header .pastille { grid-column: 1; }
	h2 { grid-column: 1; margin: 0; font-size: 1.1rem; overflow-wrap: anywhere; }
	header button { grid-row: 1 / span 2; grid-column: 2; }
	.verdict { display: grid; gap: 0.35rem; padding: 0.9rem 1rem; border-radius: 0.75rem; background: var(--surface); }
	.verdict h3 { margin: 0; font-size: 0.95rem; }
	.code { font-size: 0.8rem; color: var(--discret); }
	.code span { font-family: var(--police-code); }
	.note { font-size: 0.8rem; color: var(--discret); }
	dl { display: grid; grid-template-columns: minmax(8rem, auto) 1fr; gap: 0.5rem 1rem; margin: 0; }
	dt { font-size: 0.8rem; color: var(--discret); }
	dd { margin: 0; overflow-wrap: anywhere; }
	.inconnu { color: var(--discret); font-style: italic; }
	.pastille { display: inline-flex; align-items: center; gap: 0.4rem; margin: 0; font-size: 0.8rem; font-weight: 600; }
	.pastille::before { content: ''; width: 0.65rem; height: 0.65rem; border-radius: 50%; background: var(--teinte); }
	@media (max-width: 640px) {
		.fiche { margin: auto 0 0; width: 100vw; max-width: 100vw; height: auto; max-height: 88dvh; border-radius: 1rem 1rem 0 0; }
		dl { grid-template-columns: 1fr; gap: 0.1rem; }
		dd { margin-bottom: 0.5rem; }
	}
	@media (prefers-reduced-motion: no-preference) {
		.fiche[open] { animation: entree 0.18s ease-out; }
		@keyframes entree { from { translate: 2rem 0; opacity: 0; } }
	}
</style>
