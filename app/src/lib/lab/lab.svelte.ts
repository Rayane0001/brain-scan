import { enConflit } from '@brainscan/moteur/moteur.ts';
import {
	analyserImpact, appliquer, contexteCorrection, indexerRecus, rendre, secours, validerProposition,
	type ActionRappel, type Correction, type Impact, type IndexRecus, type RegistreRappel, type Resolution
} from '@brainscan/moteur/rappel/index.ts';
import { genererSynthese, type Melange, type Synthese } from '@brainscan/moteur/rappel/synthese.ts';
import { construireScenario, formDepuisFait, type Corpus, type FormScenario, type Scenario } from './scenario.ts';

export const melangeParDefaut: Melange = {
	correct: 40, incorrect: 30, historique: 10, sansRapport: 5, sansDate: 4, doublonDestinataire: 5, repete: 3, malforme: 3
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export class Lab {
	form: FormScenario;
	erreursScenario = $state.raw<string[]>([]);
	scenario = $state.raw<Scenario | null>(null);
	melange = $state<Melange>({ ...melangeParDefaut });
	graine = $state(42);
	taille = $state(1000);
	synthese = $state.raw<{ pour: Scenario; graine: number; resultat: Synthese } | null>(null);
	index = $state.raw<IndexRecus | null>(null);
	impact = $state.raw<{ resolution: Resolution; donnees: Corpus; resultat: Impact } | null>(null);
	registre = $state.raw<RegistreRappel>({ incidents: {}, journal: [] });
	refus = $state<string | null>(null);
	erreur = $state<string | null>(null);
	erreurImpact = $state<string | null>(null);

	readonly faitInitial: string;
	/** The brain fact the form was last loaded from. */
	faitCharge = $state('');
	readonly corpus: Corpus;

	constructor(corpus: Corpus) {
		const fait = corpus.faits.find(enConflit);
		if (!fait) throw new Error('Aucun conflit public pour le Lab.');
		this.corpus = corpus;
		this.faitInitial = fait.id;
		this.faitCharge = fait.id;
		this.form = $state(formDepuisFait(corpus, fait.id));
		this.construire();
	}

	/** The corpus receipts refer to: the scenario plus the generator's unrelated facts. */
	get donnees(): Corpus | null {
		if (!this.scenario) return null;
		return this.synthese?.pour === this.scenario ? this.synthese.resultat.donnees : this.scenario.donnees;
	}

	construire() {
		const r = construireScenario($state.snapshot(this.form));
		this.erreursScenario = r.ok ? [] : r.erreurs;
		if (r.ok) this.scenario = r.scenario;
	}

	charger(id: string) {
		this.form = formDepuisFait(this.corpus, id);
		this.faitCharge = id;
		this.construire();
	}

	generer() {
		this.erreur = null;
		if (!this.scenario) return void (this.erreur = 'Construisez d’abord un scénario valide.');
		try {
			const resultat = genererSynthese(this.scenario.donnees, this.scenario.resolution,
				{ graine: this.graine, taille: this.taille, melange: $state.snapshot(this.melange) });
			this.synthese = { pour: this.scenario, graine: this.graine, resultat };
			this.index = null;
			this.impact = null;
		} catch (e) {
			this.erreur = message(e);
		}
	}

	analyser() {
		this.erreurImpact = null;
		const donnees = this.donnees;
		if (!this.scenario || !donnees) return void (this.erreurImpact = 'Construisez d’abord un scénario valide.');
		const recus = this.synthese?.pour === this.scenario ? this.synthese.resultat.recus : [];
		try {
			this.index = indexerRecus(recus);
			const resolution = this.scenario.resolution;
			this.impact = { resolution, donnees, resultat: analyserImpact(donnees, resolution, this.index, new Set()) };
		} catch (e) {
			this.erreurImpact = message(e);
		}
	}

	/** One click for a first-time user: build, generate, analyse, open the incident. A new run is a new simulation. */
	lancer() {
		this.refus = null;
		this.construire();
		if (this.erreursScenario.length) return;
		this.generer();
		if (this.erreur) return;
		this.analyser();
		if (this.erreurImpact) return;
		this.registre = { incidents: {}, journal: [] };
		this.ouvrir();
	}

	/** Runs the real reducer; a refusal is shown, never hidden. */
	appliquer(action: ActionRappel): boolean {
		const r = appliquer(this.registre, action, new Date().toISOString());
		if ('refus' in r) {
			this.refus = `${action.type} : ${r.refus}`;
			return false;
		}
		this.refus = null;
		this.registre = r.registre;
		return true;
	}

	ouvrir() {
		if (!this.impact) return void (this.refus = 'Analysez d’abord l’impact.');
		this.appliquer({ type: 'ouvrir', resolution: this.impact.resolution, impact: this.impact.resultat });
	}

	/** Re-decision: the current scenario's decision as the next version of the fact. */
	changerDecision() {
		if (!this.scenario || !this.index || !this.impact) return void (this.refus = 'Analysez d’abord l’impact.');
		const versions = Object.values(this.registre.incidents).filter((i) => i.fait === this.scenario?.resolution.fait).map((i) => i.version);
		const resolution = { ...this.scenario.resolution, version: Math.max(0, ...versions) + 1 };
		const resultat = analyserImpact(this.impact.donnees, resolution, this.index, new Set());
		if (this.appliquer({ type: 'ouvrir', resolution, impact: resultat })) this.impact = { ...this.impact, resolution, resultat };
	}

	/** Drafts a correction with the deterministic fallback or an injected output, validated by the real validator. */
	proposer(correction: Correction, brut: unknown | 'secours'): string[] {
		const incident = this.registre.incidents[correction.incident];
		const corpus = this.impact?.donnees;
		if (!incident || !corpus) return ['Incident ou corpus absent.'];
		try {
			const ctx = contexteCorrection(incident.impact, incident.resolution, correction.cible.type, corpus);
			const fait = corpus.faits.find((f) => f.id === incident.fait);
			const interdites = [...new Set([...(fait?.enonces ?? []).map((e) => e.valeur), incident.resolution.valeurPrecedente ?? ''])]
				.filter((v) => v && v !== incident.resolution.valeur);
			const p = brut === 'secours' ? secours(ctx) : brut;
			const validation = validerProposition(p, ctx, interdites);
			if (!validation.ok) {
				this.refus = validation.raisons.join(' ');
				return validation.raisons;
			}
			const rendu = rendre(validation.proposition, ctx);
			this.appliquer({
				type: 'proposer', id: correction.id,
				proposition: { ...rendu, mode: brut === 'secours' ? 'secours' : 'injecte' }
			});
			return [];
		} catch (e) {
			this.refus = `proposer : ${message(e)}`;
			return [message(e)];
		}
	}
}
