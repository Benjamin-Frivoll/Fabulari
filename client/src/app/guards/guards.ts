import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, catchError, of } from 'rxjs';
import { Auth } from '../services/auth';
import { Group } from '../services/group';

// Must be logged in. Anyone else is sent to /login.
export const authGuard: CanActivateFn = () => {
    const auth = inject(Auth);
    const router = inject(Router);

    if (auth.isLoggedIn()) {
        return true;
    }
    return router.createUrlTree(['/login']);
};

// Must be a super admin. Logged-in non-super-admins go to /dashboard,
// logged-out users go to /login.
export const superAdminGuard: CanActivateFn = () => {
    const auth = inject(Auth);
    const router = inject(Router);

    const user = auth.getCurrentUser();
    if (!user) {
        return router.createUrlTree(['/login']);
    }
    if (user.isSuperAdmin) {
        return true;
    }
    return router.createUrlTree(['/dashboard']);
};

// Must be an admin of the group named in the route. Fetches the group and
// checks its admins list. Non-admins are sent to /dashboard.
export const groupAdminGuard: CanActivateFn = (route) => {
    const auth = inject(Auth);
    const groupService = inject(Group);
    const router = inject(Router);

    const user = auth.getCurrentUser();
    if (!user) {
        return router.createUrlTree(['/login']);
    }

    const groupId = route.paramMap.get('groupId');
    if (!groupId) {
        return router.createUrlTree(['/dashboard']);
    }

    return groupService.getGroup(groupId).pipe(
        map(group => {
            const isAdmin = group.admins.some((a: any) => (a._id || a) === user.id);
            return isAdmin ? true : router.createUrlTree(['/dashboard']);
        }),
        catchError(() => of(router.createUrlTree(['/dashboard'])))
    );
};