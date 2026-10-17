
      import { loadSummitModule } from '@encore/game-summit/lazy';
      self.onmessage = async ({ data }) => self.postMessage((await loadSummitModule(data, false)).id);
    