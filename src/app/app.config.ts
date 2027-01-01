import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { StoreService } from './core/store.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // saved data is read from IndexedDB before the first screen is drawn
    provideAppInitializer(() => inject(StoreService).init()),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Plain addresses such as /admin: the web server answers every page address with index.html.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
  ],
};
