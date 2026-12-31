import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { installDropdowns } from './app/shared/dropdowns';

installDropdowns();
bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
