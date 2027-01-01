import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { loadConfig } from './app/core/api';
import { installDropdowns } from './app/shared/dropdowns';

// addresses once looked like /#/admin: links sent or saved that way still open the same page
if (location.hash.startsWith('#/')) history.replaceState(null, '', new URL(location.hash.slice(2) || '.', document.baseURI));
installDropdowns();
loadConfig()
  .then(() => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
