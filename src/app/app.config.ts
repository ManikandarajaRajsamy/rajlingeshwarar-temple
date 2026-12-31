import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withHashLocation, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { StoreService } from './core/store.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // saved data is read from IndexedDB before the first screen is drawn
    provideAppInitializer(() => inject(StoreService).init()),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // Hash routing so in-page section links and the #/admin route work on any static host.
    provideRouter(routes, withHashLocation(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
  ],
};
