import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { loadConfig } from './app/core/api';
import { installDropdowns } from './app/shared/dropdowns';

installDropdowns();
loadConfig()
  .then(() => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
