import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Admin screens need a signed-in user; others are sent to the sign-in screen and brought back afterwards. */
export const signedIn: CanActivateFn = (_route, state) =>
  inject(AuthService).session() ? true : inject(Router).createUrlTree(['/admin/login'], { queryParams: { next: state.url } });

/** The sign-in screen is not shown to someone already signed in. */
export const signedOut: CanActivateFn = () => inject(AuthService).session() ? inject(Router).createUrlTree(['/admin']) : true;
