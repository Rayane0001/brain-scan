import { executerBenchmark, type MessageBenchmark, type RequeteWorker } from './benchmark.ts';

type PortWorker = {
	onmessage: ((event: MessageEvent<RequeteWorker>) => void) | null;
	postMessage(message: MessageBenchmark): void;
};

const port = self as unknown as PortWorker;
let annulationDemandee = false;

port.onmessage = ({ data }) => {
	if (data.type === 'arreter') {
		annulationDemandee = true;
		return;
	}
	annulationDemandee = false;
	void executerBenchmark(data, () => annulationDemandee, (fait, essais) => {
		port.postMessage({ type: 'progres', fait, essais });
	}).then(
		(mesure) => port.postMessage({ type: 'resultat', mesure }),
		(error: unknown) => port.postMessage({
			type: 'erreur',
			message: error instanceof Error ? error.message : String(error)
		})
	);
};
