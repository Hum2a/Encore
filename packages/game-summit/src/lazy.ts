import { loadSummitContent } from '#summit-content';
export { loadSummitContent, loadAllSummitContent } from '#summit-content';

/** Load the pinned content before exposing synchronous GameModule methods. */
export async function loadSummitModule(id: string, withText = true) {
  await loadSummitContent(id, withText);
  const { createSummitModule } = await import('./summit-module.js');
  return createSummitModule(id);
}
