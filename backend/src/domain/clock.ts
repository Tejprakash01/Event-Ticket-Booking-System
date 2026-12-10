/** Source of the current time; injected into services so time-based rules are testable. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
