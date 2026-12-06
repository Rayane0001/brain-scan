<script lang="ts">
	import Cerveau from '@brainscan/cerveau/Cerveau3D.svelte';
	import Forme from '@brainscan/cerveau/Forme.svelte';
	import { corpus, donnees } from '@brainscan/moteur/donnees.ts';
	import { conflits, repondre, trancher } from '@brainscan/moteur/moteur.ts';
	import { jour, messageRappel } from '#lib/assistant/reparation.ts';
	import { parcours } from '#lib/panneau/parcours.svelte.ts';
	import { creerSession } from '#lib/panneau/session.svelte.ts';

	// The landing tells the demo journey while the real brain replays it: each chapter that reaches
	// the middle of the screen plays its demo step. The words come from the engine, so they hold without JS.
	const session = creerSession(donnees);
	const journee = parcours(session);
	const { cible, question, valeur } = journee;

	const section = session.section;
	const avant = repondre(cible, donnees.sections);
	if (!('refus' in avant)) throw new Error('Vitrine : le fait cible devrait être en conflit');
	const decide = trancher(cible, valeur, 'visiteur', donnees.recus).fait;
	const apres = repondre(decide, donnees.sections);
	if ('refus' in apres) throw new Error('Vitrine : le fait tranché devrait avoir une réponse');

	const recus = donnees.recus.filter((r) => r.fait === cible.id && r.valeur_donnee !== valeur);
	const pagesFausses = cible.enonces.filter((e) => e.valeur !== valeur).length;
	const valeurs = new Set(cible.enonces.map((e) => e.valeur)).size;
	if (recus.length === 0) throw new Error('Vitrine : aucune réponse déjà donnée à réparer');

	const etape = (n: number) => (el: HTMLElement) => {
		const io = new IntersectionObserver(([e]) => e.isIntersecting && journee.aller(n), { rootMargin: '-49% 0px -50% 0px' });
		io.observe(el);
		return () => io.disconnect();
	};
</script>

<div class="scene borne">
	<div class="recit">
		<section class="heros chapitre" {@attach etape(1)}>
			<h1>Votre entreprise se contredit.</h1>
			<p class="lede">Brain Scan trouve où, empêche votre IA de le répéter, puis répare.</p>
			<div class="actions">
				<a class="bouton cta" href="/scan?demo">Lancer la démo</a>
				<a class="bouton discret" href="/connecter">Brancher votre IA</a>
			</div>
			<p class="preuve">
				En direct sur Nordia, une entreprise fictive : {donnees.sections.length} pages, {conflits(donnees.faits).length}
				contradictions.
			</p>
			<p class="preuve">
				Et sur du réel :
				<a href="/scan?corpus=vca&demo">les documents officiels de ce hackathon</a>, {conflits(corpus.vca.faits).length} contradictions.
				Ou <a href="/coller">collez vos propres documents</a>.
			</p>
			<figure class="echelle">
				<div class="barre" aria-hidden="true"></div>
				<figcaption><span>en conflit</span><span>à réparer</span><span>accordé</span></figcaption>
			</figure>
		</section>

		<section class="chapitre" id="refus" aria-labelledby="t-refus" {@attach etape(2)}>
			<h2 id="t-refus">{cible.enonces.length} pages, {valeurs} réponses.</h2>
			<ul class="valeurs">
				{#each avant.enonces as e (e.section)}
					<li>
						<strong>{e.valeur}&nbsp;{cible.unite}</strong>
						<a href={section(e.section).url}>{section(e.section).page}</a>
					</li>
				{/each}
			</ul>
			<div class="bulle">
				<p class="question">{question}</p>
				<p><Forme etat="conflit" /> Je ne réponds pas : ces pages se contredisent.</p>
			</div>
			<p>Un chatbot classique cite l’une au hasard. Brain Scan refuse et montre pourquoi.</p>
		</section>

		<section class="chapitre" aria-labelledby="t-trancher" {@attach etape(3)}>
			<h2 id="t-trancher">Un humain choisit la bonne valeur : {valeur}&nbsp;{cible.unite}.</h2>
			<p>
				Votre IA avait déjà répondu {recus[0].valeur_donnee}&nbsp;{cible.unite}, {recus.length} fois. Chaque réponse a laissé un
				reçu : Brain Scan sait qui prévenir.
			</p>
			<table class="recus">
				<caption>Réponses déjà données</caption>
				<thead><tr><th>Date</th><th>Question</th><th>Destinataire</th></tr></thead>
				<tbody>
					{#each recus as r (r.id)}
						<tr><td>{jour(r.date)}</td><td>{r.question}</td><td>{r.destinataire}</td></tr>
					{/each}
				</tbody>
			</table>
		</section>

		<section class="chapitre" aria-labelledby="t-reparer" {@attach etape(5)}>
			<h2 id="t-reparer">Réparé, source à l’appui.</h2>
			<p class="verdict">
				<strong>{apres.valeur}&nbsp;{apres.unite}</strong>
				<a href={apres.source.url}>{apres.source.page}, {apres.source.titre}</a>
			</p>
			<dl class="bilan">
				<div><dt>{pagesFausses}</dt><dd>pages corrigées</dd></div>
				<div><dt>{recus.length}</dt><dd>personnes prévenues</dd></div>
			</dl>
			<figure class="message">
				<blockquote>{messageRappel(recus[0], decide, apres.source)}</blockquote>
				<figcaption>Le message reçu par {recus[0].destinataire}</figcaption>
			</figure>
		</section>
	</div>

	<div class="cerveau">
		<Cerveau
			noeuds={session.noeuds}
			liens={session.liens}
			etats={session.etats}
			selection={session.selection}
			chemin={session.chemin}
			onde={session.onde}
			onselect={session.selectionner}
			halo
		/>
	</div>
</div>

<style>
	.scene {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: var(--s-2xl);
	}
	.recit {
		grid-area: 1 / 1;
	}
	.cerveau {
		grid-area: 1 / 2;
		position: sticky;
		top: var(--nav);
		align-self: start;
		height: calc(100dvh - var(--nav));
		margin-right: calc(-1 * var(--gouttiere));
		/* The brain fades into the page on every side instead of sitting in a frame. */
		mask-image: radial-gradient(closest-side, var(--fond) 60%, transparent);
	}
	/* No WebGL: the brain's list fallback, masked and clipped, would read as broken; the story carries the page. */
	.scene:has(:global(.erreur)) {
		grid-template-columns: minmax(0, 1fr);
	}
	.scene:has(:global(.erreur)) .cerveau {
		display: none;
	}
	.scene:has(:global(.erreur)) .recit {
		padding-top: 0;
	}
	/* Its controls and captions belong to the app; here the story beside it does the talking. */
	.cerveau :global(:is(.outils, .legende, .consigne)) {
		display: none;
	}
	.chapitre {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: var(--s-lg);
		min-height: calc(100dvh - var(--nav));
		padding-block: var(--s-3xl);
		box-sizing: border-box;
	}
	.heros {
		padding-block: var(--s-xl);
	}
	.lede {
		font-size: clamp(1.1rem, 1.6vw, 1.35rem);
		max-width: 30ch;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-sm);
	}
	.preuve {
		color: var(--discret);
		font-size: 0.9rem;
	}
	/* The brain's colour bar: the three states a human reads, from conflict to agreed. */
	.echelle {
		width: min(100%, 24rem);
		margin: 0;
	}
	.barre {
		height: 0.3rem;
		background: var(--spectre);
		border-radius: 999px;
	}
	.echelle figcaption {
		display: flex;
		justify-content: space-between;
		margin-top: var(--s-xs);
		font-size: 0.8rem;
		color: var(--discret);
	}

	/* The scan: one lavender slice sweeps the brain on arrival, the machine reading the company. */
	.cerveau::before {
		content: '';
		position: absolute;
		inset: 0 0 auto;
		z-index: 1;
		height: 22%;
		background: linear-gradient(transparent, color-mix(in oklab, var(--machine) 14%, transparent) 92%, var(--machine) 99%, transparent);
		opacity: 0;
		pointer-events: none;
		animation: balayage 1.9s 1.4s cubic-bezier(0.3, 0, 0.7, 1) 1;
	}
	@keyframes balayage {
		0% {
			translate: 0 -100%;
			opacity: 1;
		}
		85% {
			opacity: 1;
		}
		100% {
			translate: 0 455%;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cerveau::before {
			display: none;
		}
	}

	.valeurs {
		display: grid;
		border-top: var(--trait);
	}
	.valeurs li {
		display: flex;
		align-items: baseline;
		gap: var(--s-md);
		padding-block: var(--s-sm);
		border-bottom: var(--trait);
	}
	.valeurs strong {
		min-width: 4ch;
		font: 700 clamp(1.9rem, 3vw, 2.75rem) / 1 var(--police-titre);
		letter-spacing: -0.04em;
		font-variant-numeric: tabular-nums;
		color: var(--conflit);
	}
	.bulle {
		display: grid;
		gap: var(--s-xs);
		padding: var(--s-md) var(--s-lg);
		background: var(--surface);
		border: var(--trait);
		border-radius: var(--rayon);
	}
	.question {
		color: var(--discret);
	}
	.bulle p:last-child {
		font-weight: 600;
	}

	.recus {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9rem;
	}
	.recus caption {
		padding-bottom: var(--s-xs);
		text-align: left;
		color: var(--discret);
	}
	.recus th {
		text-align: left;
		font-weight: 600;
		white-space: nowrap;
	}
	.recus :is(th, td) {
		padding: var(--s-sm) var(--s-sm) var(--s-sm) 0;
		vertical-align: top;
		border-bottom: var(--trait);
	}
	.recus td:first-child {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.verdict {
		display: grid;
		justify-items: start;
		gap: var(--s-xs);
	}
	.verdict strong {
		font: 700 clamp(4rem, 8vw, 7.5rem) / 0.95 var(--police-titre);
		letter-spacing: -0.05em;
		color: var(--accord);
	}
	.bilan {
		display: flex;
		gap: var(--s-xl);
		margin: 0;
	}
	.bilan dt {
		font: 700 2.25rem/1 var(--police-titre);
		color: var(--accord);
	}
	.bilan dd {
		margin: 0;
	}
	.message {
		margin: 0;
	}
	.message figcaption {
		margin-top: var(--s-xs);
		font-size: 0.9rem;
		color: var(--discret);
	}


	/* Below 60rem the brain rides on top, the story scrolls under it. */
	@media (max-width: 60rem) {
		.scene {
			grid-template-columns: minmax(0, 1fr);
		}
		.cerveau {
			grid-area: 1 / 1;
			z-index: 10;
			height: var(--cerveau);
			margin-inline: calc(-1 * var(--gouttiere));
			mask-image: none;
		}
		/* The story slides under a fade to the page colour, not under a line; the brain stays opaque so no text shows through. */
		.cerveau::after {
			content: '';
			position: absolute;
			inset: 55% 0 0;
			background: linear-gradient(transparent, var(--fond));
			pointer-events: none;
		}
		.recit {
			padding-top: var(--cerveau);
		}
		.chapitre {
			min-height: calc(100svh - var(--nav) - var(--cerveau));
			padding-block: var(--s-2xl);
		}
		.heros {
			min-height: 0;
			padding-block: var(--s-xl) var(--s-2xl);
		}
	}
</style>
