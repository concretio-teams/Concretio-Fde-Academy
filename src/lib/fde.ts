// The pages that belong to the FDE Program, the built-in course 1 of Concretio Academy.
// The menu shows them only while you are inside the FDE Program, and the FDE setup questions are asked
// only when someone first opens one of them.
export const FDE_ROUTES = new Set([
  'fde', 'start', 'journey', 'salesforce', 'wall', 'tiers', 'setup', 'path', 'lesson', 'resources', 'glossary',
  'playground', 'knowledge', 'assignments', 'final', 'progress', 'certificate',
]);
export const isFdeRoute = (first: string | undefined) => !!first && FDE_ROUTES.has(first);
export const APP_NAME = 'Concretio Academy';
