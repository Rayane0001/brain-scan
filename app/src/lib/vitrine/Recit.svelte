<script lang="ts">
	import { donnees } from '@brainscan/moteur/donnees.ts';
	import { repondre, trancher } from '@brainscan/moteur/moteur.ts';
	import { parcours } from '#lib/panneau/parcours.svelte.ts';
	import { creerSession } from '#lib/panneau/session.svelte.ts';
	import { enumerer } from '#lib/responsables.ts';
	import { en, l, t } from '#lib/traduire.ts';
	import Apercu from './Apercu.svelte';
	import Branchement from './Branchement.svelte';
	import Film from './Film.svelte';
	import Probleme from './Probleme.svelte';
	import Reparation from './Reparation.svelte';

	// The landing sells with the product itself: the film, the real brain replaying the demo, then the same case drawn
	// as three diagrams. Every word and number in them comes from the engine, so they hold without JS.
	const session = creerSession(donnees);
	const journee = parcours(session, en());
	const { cible, question, valeur } = journee;

	const section = session.section;
	const avant = repondre(cible, donnees.sections);
	if (!('refus' in avant)) throw new Error('Vitrine : le fait cible devrait être en conflit');
	const decide = trancher(cible, valeur, 'visiteur', donnees.recus).fait;
	const apres = repondre(decide, donnees.sections);
	if ('refus' in apres) throw new Error('Vitrine : le fait tranché devrait avoir une réponse');

	const recus = donnees.recus.filter((r) => r.fait === cible.id && r.valeur_donnee !== valeur);
	if (recus.length === 0) throw new Error('Vitrine : aucune réponse déjà donnée à réparer');
	const pages = avant.enonces.map((e) => ({ valeur: e.valeur, page: section(e.section).page, url: section(e.section).url }));
	const valeurs = [...new Set(pages.map((p) => p.valeur))];
</script>

<section class="heros borne">
	<h1>{t('Votre entreprise se contredit.', 'Your company contradicts itself.')}</h1>
	<p class="lede">{t('Brain Scan repère les documents qui ne disent pas la même chose, avant que votre IA ne donne la mauvaise réponse.', 'Brain Scan spots the documents that do not say the same thing, before your AI gives the wrong answer.')}</p>
	<a class="bouton cta" href={l('/scan?demo')}>{t('Voir la démo', 'See the demo')}</a>
	<p class="note">{t('Six étapes, sans compte', 'Six steps, no account')}</p>
</section>

<Film />

<section class="cas borne" aria-labelledby="t-cas">
	<h2 id="t-cas">{t('2024 : le chatbot d’Air Canada contredit le site d’Air Canada.', '2024: Air Canada’s chatbot contradicts Air Canada’s website.')}</h2>
	<div>
		<p>{t('Un client suit le chatbot. Le tribunal tient la compagnie pour responsable de ce que dit son IA.', 'A customer follows the chatbot. The tribunal holds the airline responsible for what its AI says.')}</p>
		<p class="note">
			<a href="https://www.canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html">Moffatt v. Air Canada, 2024 BCCRT 149</a>
			· <a href={l('/coller?cas=air-canada')}>{t('Rejouer ce cas dans Brain Scan', 'Replay this case in Brain Scan')}</a>
		</p>
	</div>
</section>

<Apercu {session} {journee} />

<Probleme
	{question}
	{pages}
	reponses={valeurs.length}
	unite={cible.unite}
	donnee={recus[0].valeur_donnee}
	recus={recus.length}
	responsables={enumerer(session.responsables(cible))}
/>

<Reparation
	{question}
	unite={cible.unite}
	{valeur}
	{valeurs}
	fausses={pages.filter((p) => p.valeur !== valeur)}
	personnes={[...new Set(recus.map((r) => r.destinataire))]}
	source={apres.source}
/>

<Branchement {question} reponse={`${apres.valeur}\u00a0${apres.unite}`} source={apres.source} pages={pages.length} />

<style>
	/* The hero says one thing and offers one action: centred, nothing beside it. */
	.heros {
		display: grid;
		justify-items: center;
		gap: var(--s-lg);
		padding-block: var(--s-3xl) var(--s-2xl);
		text-align: center;
	}
	h1 {
		max-width: 16ch;
		font-size: clamp(2.6rem, 6.2vw, 6rem);
		text-wrap: balance;
	}
	.lede {
		max-width: 46ch;
		font-size: clamp(1.1rem, 1.6vw, 1.4rem);
		text-wrap: balance;
	}
	.note {
		max-width: none;
		color: var(--discret);
		font-size: 0.9rem;
	}

	/* One real case, told in two sentences: why a contradiction is not a detail. */
	.cas {
		display: grid;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		gap: var(--s-2xl);
		align-items: end;
		padding-block: var(--s-3xl);
		border-top: var(--trait);
	}
	.cas h2 {
		max-width: 20ch;
		text-wrap: balance;
	}
	.cas div {
		display: grid;
		gap: var(--s-md);
	}
	.cas p:first-child {
		font-size: 1.15rem;
	}

	@media (max-width: 60rem) {
		.heros {
			padding-block: var(--s-2xl) var(--s-xl);
		}
		.cas {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--s-xl);
			align-items: start;
			padding-block: var(--s-2xl);
		}
	}
</style>
