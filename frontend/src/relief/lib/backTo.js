/** For the `ref` of a list: when the visitor comes back from a result, the list opens where that result is. */
export const backTo = element => element?.querySelector('[data-last]')?.scrollIntoView({ block: 'center' });
