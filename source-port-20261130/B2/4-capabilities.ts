/* Cloud (Supabase) mode: features whose backend is intentionally NOT wired yet stay visibly disabled.
   AI/agent conversation and issue duplication are out of the current port scope. */
export const cloudMode=import.meta.env.VITE_HELM_TASK_WRITES==='review-candidate';
export const unwired={thread:cloudMode,duplicate:cloudMode};
