import { avanceAutorise } from '#lib/server/rappel/garde.ts';

/** Advanced mode (simulations, injected outputs, benchmarks): open in dev or when RAPPEL_LABO=1. */
export const laboOuvert = () => avanceAutorise();
