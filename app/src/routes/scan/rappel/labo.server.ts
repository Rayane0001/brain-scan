import { dev } from '$app/env';

/** The advanced mode (simulations, injected outputs, benchmarks) exists only for developers. */
export const laboOuvert = () => dev;
