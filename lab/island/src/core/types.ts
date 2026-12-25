/** The words everybody shares. The written contract is README.md. */
export type Who = 'truck' | 'unicorn';
export const WHO: readonly Who[] = ['truck', 'unicorn'];
export const other = (w: Who): Who => (w === 'truck' ? 'unicorn' : 'truck');
